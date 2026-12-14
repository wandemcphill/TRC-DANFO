/**
 * TRC Danfo — Core Simulation, Economy, Road Graph, Encounters, Clock, Mixamo & Bridge Unit Tests
 * Executed via: `npx --yes tsx --test src/games/trc-danfo/tests/core.test.ts`
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  AUTO_DEALERSHIPS,
  AUTO_PARTS_SHOPS,
  BILLBOARD_SLOTS,
  CAREER_STARTING_CAPITAL_NAIRA,
  CONDUCTOR_ROSTER,
  FUEL_STATIONS,
  INITIAL_AD_CAMPAIGNS,
  MECHANIC_WORKSHOPS,
  VEHICLE_SPECS,
} from '../game/config/gameData';
import {
  buildDropoffCrowdReaction,
  buildRouteCalloutReaction,
  calculateTenderedDenomination,
  computeCabinMoodSummary,
  evaluateFareCollectionAction,
  formatTicketSerial,
} from '../game/boarding/fareCollectionService';
import {
  advanceCareerDay,
  applyRobberyLoss,
  bankCurrentDayCash,
  createInitialEconomyState,
  getEffectiveFuelPricePerLiter,
  purchaseVehicleTransaction,
  recordCargoPayout,
  recordFareCollection,
  sellVehicleTransaction,
} from '../game/economy/economyService';
import {
  applyMechanicServiceToVehicle,
  applyRoadsideAssistToVehicle,
  computeEngineWearMetrics,
  computeFuelGaugeMetrics,
  computeMechanicServiceQuotes,
  computeRoadsideAssistQuote,
  findNearestMechanicWorkshop,
} from '../game/maintenance/maintenanceService';
import {
  computeVehicleTradeInValue,
  createInitialSparePartsInventory,
  getEffectiveFuelTankLiters,
  getShopItemPrice,
  getVehicleUpgradeModifiers,
  installVehicleUpgrade,
  useSparePartOnVehicle,
} from '../game/maintenance/autoPartsService';
import {
  calculatePassengerDemand,
  checkIslandRestrictionViolation,
  computeContextualRobberyRisk,
  evaluateGroupPickupEligibility,
} from '../game/encounters/encounterService';
import {
  computeRoutePlan,
  getRoadElevationAt,
  isInIslandRestrictedZone,
  LAGOS_ROAD_NODES,
  NODE_MAP,
} from '../game/roads/roadGraph';
import {
  evaluateWorldLighting,
  formatWorldClock,
  getRoadSurfacePhysics,
  getTimePhase,
} from '../game/clock/worldClock';
import * as THREE from 'three';
import {
  normalizeMixamoBoneName,
  pickPrimaryAnimationClip,
  retargetClipToPrefix,
} from '../game/characters/mixamoPipeline';
import {
  normalizeGlbVehicleModel,
  PLAYER_CLASS_TO_GLB_ID,
  VEHICLE_GLB_CATALOG,
} from '../game/vehicles/vehicleModelLibrary';
import {
  HOUSE_GLB_CATALOG,
  normalizeHouseGlbAsset,
} from '../game/world/houseModelLibrary';
import {
  createFreshCareerSave,
  CURRENT_SAVE_SCHEMA_VERSION,
  migrateCareerSave,
} from '../game/persistence/saveService';
import {
  createVerifiedLocalDevelopmentBridge,
  DEFAULT_LOCAL_DEV_PLAYER,
} from '../bridge/localDevelopmentAdapter';

test('Career starts with ₦480,000 capital and strictly zero free vehicles; Keke purchase leaves ₦30,000', () => {
  const save = createFreshCareerSave('test_driver');
  assert.equal(save.ownedVehicles.length, 0);
  assert.equal(save.economy.bankedSavings, CAREER_STARTING_CAPITAL_NAIRA);
  assert.equal(save.economy.bankedSavings, 480_000);

  // Cannot afford Yellow Danfo (₦1,650,000) on Day 1
  const danfoAttempt = purchaseVehicleTransaction(save.economy, save.ownedVehicles, 'yellow_danfo', '08:15');
  assert.equal(danfoAttempt.ok, false);
  assert.equal(danfoAttempt.ownedVehicles.length, 0);

  // Can purchase starter Keke Napep (₦450,000) leaving ₦30,000 working reserve
  const kekeTx = purchaseVehicleTransaction(save.economy, save.ownedVehicles, 'keke_napep', '08:15');
  assert.equal(kekeTx.ok, true);
  assert.equal(kekeTx.ownedVehicles.length, 1);
  assert.equal(kekeTx.purchasedVehicle?.classId, 'keke_napep');
  assert.equal(kekeTx.economy.bankedSavings, 30_000);
});

test('Strict Robbery Protection Invariant: robbery NEVER touches bankedSavings or historicalEarnings', () => {
  let econ = createInitialEconomyState(); // bankedSavings = 480_000
  econ = recordFareCollection(econ, 12_000, 'Morning Ojota-Yaba trip', '09:10', 4);
  econ = recordCargoPayout(econ, 18_000, 'Electronics delivery', '11:30');

  const bankedBefore = econ.bankedSavings;
  const historicalEarningsBefore = econ.historicalEarnings;
  assert.equal(econ.currentDayCash, 30_000);

  // Bank ₦20,000 into savings, leaving ₦10,000 in vehicle cash
  const bankRes = bankCurrentDayCash(econ, '14:00', 20_000);
  econ = bankRes.economy;
  assert.equal(econ.bankedSavings, bankedBefore + 20_000);
  assert.equal(econ.currentDayCash, 10_000);

  // Trigger 100% robbery loss on vehicle cash
  const robRes = applyRobberyLoss(econ, 1.0, '21:45', 'Late night ambush');
  assert.equal(robRes.stolenNaira, 10_000);
  assert.equal(robRes.economy.currentDayCash, 0);
  // NON-NEGOTIABLE: Banked savings and historical earnings MUST remain strictly unchanged
  assert.equal(robRes.economy.bankedSavings, bankedBefore + 20_000);
  assert.equal(robRes.economy.historicalEarnings, historicalEarningsBefore);
});

test('Connected Lagos road graph routes Ojota -> Marina via bridges and enforces Yellow Danfo Island restriction', () => {
  const routeKorope = computeRoutePlan({
    fromNodeId: 'ojota_park',
    toNodeId: 'marina_cms',
    vehicleClass: 'white_korope',
    weather: 'clear',
    rushHourMultiplier: 1.0,
  });
  assert.ok(routeKorope);
  assert.ok(routeKorope.steps.length >= 3);
  assert.equal(routeKorope.steps.some((s) => s.isRestrictedForVehicle), false);

  const routeDanfo = computeRoutePlan({
    fromNodeId: 'ojota_park',
    toNodeId: 'marina_cms',
    vehicleClass: 'yellow_danfo',
    weather: 'clear',
    rushHourMultiplier: 1.0,
  });
  assert.ok(routeDanfo);
  assert.equal(routeDanfo.steps.some((s) => s.isRestrictedForVehicle), true);

  // Bridge elevations rise above Lagos Lagoon at mid-span
  const tmbElev = getRoadElevationAt(118, 225);
  const carterElev = getRoadElevationAt(-45, 278);
  assert.ok(tmbElev > 8.0, `Expected Third Mainland Bridge mid-span > 8.0m, got ${tmbElev}`);
  assert.ok(carterElev > 5.5, `Expected Carter Bridge mid-span > 5.5m, got ${carterElev}`);

  // Island restriction zone & LASTMA enforcement
  assert.equal(isInIslandRestrictedZone(15, 360), true);
  assert.equal(isInIslandRestrictedZone(0, -170), false);
  const danfoViolation = checkIslandRestrictionViolation({
    vehicleClass: 'yellow_danfo',
    inIslandRestrictedZone: true,
  });
  const koropeViolation = checkIslandRestrictionViolation({
    vehicleClass: 'white_korope',
    inIslandRestrictedZone: true,
  });
  assert.ok(danfoViolation && danfoViolation.fineNaira >= 20_000);
  assert.equal(koropeViolation, null);
});

test('Passenger demand scales with rush hour & rain; group pickup enforces all-or-nothing seats', () => {
  const ojota = NODE_MAP['ojota_park'];
  const rushRain = calculatePassengerDemand({
    node: ojota,
    timePhase: 'day',
    hour24: 8.5,
    weather: 'heavy_rain',
    trafficDensity: 0.6,
  });
  const lateClear = calculatePassengerDemand({
    node: ojota,
    timePhase: 'night',
    hour24: 23.5,
    weather: 'clear',
    trafficDensity: 0.2,
  });
  assert.ok(rushRain > lateClear * 1.8);

  // Keke has 3 seats: with 1 seated passenger, a group of 3 MUST be rejected (all-or-nothing)
  const kekeReject = evaluateGroupPickupEligibility({
    groupSize: 3,
    vehicleClass: 'keke_napep',
    currentOccupancy: 1,
    destinationIsIslandRestricted: false,
  });
  assert.equal(kekeReject.eligible, false);

  const danfoAccept = evaluateGroupPickupEligibility({
    groupSize: 5,
    vehicleClass: 'yellow_danfo',
    currentOccupancy: 4,
    destinationIsIslandRestricted: false,
  });
  assert.equal(danfoAccept.eligible, true);

  // Contextual robbery risk rises at night in heavy rain with suspiciously high fare, but stays < 1.0
  const risk = computeContextualRobberyRisk({
    offeredFareNaira: 9000,
    standardFareNaira: 4000,
    groupSize: 4,
    timePhase: 'night',
    weather: 'heavy_rain',
    isParkWellLit: false,
  });
  assert.ok(risk > 0.55 && risk < 0.9);
});

test('Fuel scarcity & NPC black-market fuel pricing scale accurately across the 7 brands', () => {
  assert.equal(FUEL_STATIONS.length, 7);
  const nigerianOil = FUEL_STATIONS.find((s) => s.brand === 'Nigerian Oil')!;
  const summit = FUEL_STATIONS.find((s) => s.brand === 'Summit Petroleum')!;
  assert.ok(nigerianOil.basePricePerLiter < summit.basePricePerLiter);

  const normalPrice = getEffectiveFuelPricePerLiter(nigerianOil, false, false);
  const scarcityPump = getEffectiveFuelPricePerLiter(nigerianOil, true, false);
  const scarcityBlackMarket = getEffectiveFuelPricePerLiter(nigerianOil, true, true);
  assert.ok(scarcityPump > normalPrice * 1.3);
  assert.ok(scarcityBlackMarket >= normalPrice * 2.5);
});

test('Continuous Day -> Twilight (17:30-19:00) -> Night clock and wet weather traction physics', () => {
  assert.equal(getTimePhase(8 * 60 + 30), 'day');
  assert.equal(getTimePhase(18 * 60 + 15), 'twilight');
  assert.equal(getTimePhase(21 * 60), 'night');
  assert.equal(formatWorldClock(18 * 60 + 5), '06:05 PM');

  const dayLight = evaluateWorldLighting(12 * 60, 'clear');
  const twilightLight = evaluateWorldLighting(18 * 60 + 15, 'clear');
  const nightLight = evaluateWorldLighting(22 * 60, 'heavy_rain');
  assert.ok(dayLight.sunIntensity > twilightLight.sunIntensity);
  assert.equal(twilightLight.headlightsRecommended, true);
  assert.equal(nightLight.streetlightsIntensity, 1.0);

  const dryGrip = getRoadSurfacePhysics('clear', false).tractionFactor;
  const floodGrip = getRoadSurfacePhysics('heavy_rain', true).tractionFactor;
  assert.ok(floodGrip < dryGrip * 0.65);
});

test('Mixamo bone-prefix normalization, mixamorig9 retargeting, and empty Take 001 clip filtering work reliably', () => {
  assert.deepEqual(normalizeMixamoBoneName('mixamorig:LeftArm'), {
    prefix: 'mixamorig:',
    canonical: 'LeftArm',
  });
  assert.deepEqual(normalizeMixamoBoneName('mixamorig9LeftArm'), {
    prefix: 'mixamorig9',
    canonical: 'LeftArm',
  });
  assert.deepEqual(normalizeMixamoBoneName('mixamorig1:RightUpLeg'), {
    prefix: 'mixamorig1:',
    canonical: 'RightUpLeg',
  });
  assert.deepEqual(normalizeMixamoBoneName('Hips'), {
    prefix: '',
    canonical: 'Hips',
  });

  // pickPrimaryAnimationClip must skip 0-second Mixamo "Take 001" stub clips
  const emptyTake = new THREE.AnimationClip('Take 001', 0, []);
  const realClip = new THREE.AnimationClip('mixamo.com', 3.17, [
    new THREE.VectorKeyframeTrack('mixamorig9Hips.position', [0, 1], [0, 99, 0, 0, 99, 0]),
    new THREE.QuaternionKeyframeTrack('mixamorig9Hips.quaternion', [0, 1], [0, 0, 0, 1, 0, 0, 0, 1]),
    new THREE.QuaternionKeyframeTrack('mixamorig9RightArm.quaternion', [0, 1], [0, 0, 0, 1, 0, 0, 0, 1]),
  ]);
  const picked = pickPrimaryAnimationClip([emptyTake, realClip]);
  assert.equal(picked?.name, 'mixamo.com');

  // retargetClipToPrefix converts mixamorig9 -> mixamorig and strips root Hips.position
  const retargeted = retargetClipToPrefix(realClip, 'mixamorig', true);
  assert.equal(retargeted.tracks.length, 2);
  assert.deepEqual(
    retargeted.tracks.map((t) => t.name),
    ['mixamorigHips.quaternion', 'mixamorigRightArm.quaternion'],
  );
});

test('Local Development TRCPlatformBridge enforces idempotency and labels isDevelopmentData=true', async () => {
  const bridge = createVerifiedLocalDevelopmentBridge(DEFAULT_LOCAL_DEV_PLAYER);
  assert.equal(bridge.mode, 'local_development');

  const wBefore = await bridge.wallet.getWalletSummary(DEFAULT_LOCAL_DEV_PLAYER.playerId);
  assert.equal(wBefore.isDevelopmentData, true);
  const startCoins = wBefore.data!.trcCoinBalance;

  const first = await bridge.wallet.requestOperation({
    idempotencyKey: 'idem_test_1',
    operationType: 'gift_transfer',
    amountTrcCoins: 50,
    referenceId: 'gift_test_01',
    memo: 'Test gift',
  });
  const duplicate = await bridge.wallet.requestOperation({
    idempotencyKey: 'idem_test_1',
    operationType: 'gift_transfer',
    amountTrcCoins: 50,
    referenceId: 'gift_test_01',
    memo: 'Test gift duplicate',
  });
  assert.equal(first.status, 'success');
  assert.equal(duplicate.data?.transactionId, first.data?.transactionId);

  const wAfter = await bridge.wallet.getWalletSummary(DEFAULT_LOCAL_DEV_PLAYER.playerId);
  assert.equal(wAfter.data!.trcCoinBalance, startCoins - 50);
});

test('Save schema migration upgrades partial/legacy save data safely', () => {
  const migrated = migrateCareerSave({ playerId: 'trc_99', weather: 'heavy_rain' }, 'fallback');
  assert.equal(migrated.schemaVersion, CURRENT_SAVE_SCHEMA_VERSION);
  assert.equal(migrated.playerId, 'trc_99');
  assert.equal(migrated.weather, 'heavy_rain');
  assert.equal(migrated.economy.bankedSavings, CAREER_STARTING_CAPITAL_NAIRA);

  // Career day rollover auto-banks remaining cash and pays conductor wage
  let econ = createInitialEconomyState();
  econ = recordFareCollection(econ, 15_000, 'Day 1 fares', '17:00', 5);
  const day2 = advanceCareerDay(econ, 3_500, '00:00');
  assert.equal(day2.currentDay, 2);
  assert.equal(day2.currentDayCash, 0);
  assert.equal(day2.bankedSavings, 480_000 + 15_000 - 3_500);
});

test('All Lagos nodes and 4 vehicle specs are defined with progressive pricing', () => {
  assert.ok(LAGOS_ROAD_NODES.length >= 10);
  assert.ok(VEHICLE_SPECS.keke_napep.priceNaira < VEHICLE_SPECS.white_korope.priceNaira);
  assert.ok(VEHICLE_SPECS.white_korope.priceNaira < VEHICLE_SPECS.yellow_danfo.priceNaira);
  assert.ok(VEHICLE_SPECS.yellow_danfo.priceNaira < VEHICLE_SPECS.lagos_transit.priceNaira);
});

test('Bundled GLB vehicle catalog maps all 19 models and normalizes scale, centering, and road grounding', () => {
  assert.equal(VEHICLE_GLB_CATALOG.length, 19);
  assert.equal(PLAYER_CLASS_TO_GLB_ID.keke_napep, 'keke_napep');
  assert.equal(PLAYER_CLASS_TO_GLB_ID.white_korope, 'korope_bus');
  assert.equal(PLAYER_CLASS_TO_GLB_ID.yellow_danfo, 'lagos_danfo_bus');
  assert.equal(PLAYER_CLASS_TO_GLB_ID.lagos_transit, 'city_transit_bus');

  // Verify normalizeGlbVehicleModel scales raw ~1.90m mesh cleanly to 4.85m Danfo and grounds min.y at 0.01m
  const rawMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.88, 1.04, 1.9),
    new THREE.MeshStandardMaterial(),
  );
  rawMesh.position.set(1.5, -3.2, 2.0);
  const normalized = normalizeGlbVehicleModel(rawMesh, 4.85, 0);
  normalized.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(normalized);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  assert.ok(Math.abs(size.z - 4.85) < 0.02, `Expected length ~4.85m, got ${size.z}`);
  assert.ok(Math.abs(box.min.y - 0.01) < 0.01, `Expected grounded min.y ~0.01m, got ${box.min.y}`);
  assert.ok(Math.abs(center.x) < 0.01 && Math.abs(center.z) < 0.01);
});

test('Interactive fare collection issues serial tickets, computes exact change, and triggers authentic crowd reactions', () => {
  const note = calculateTenderedDenomination(350, 'pax_ojota_1');
  assert.ok(note >= 350, `Tendered note ${note} must be >= fare 350`);
  assert.equal(formatTicketSerial(7, 'Yaba Terminus'), 'LAG-YAB-0007');

  const passenger = {
    id: 'pax_test_1',
    name: 'Iya Basira',
    archetype: 'trader' as const,
    originNodeId: 'ojota_park',
    destinationNodeId: 'yaba_bus_stop',
    destinationName: 'Yaba Terminus',
    fareNaira: 350,
    farePaid: false,
    tenderedNaira: 1000,
    seatIndex: 0,
    state: 'seated' as const,
    patience: 85,
    skinTone: '#5a3520',
    shirtColor: '#146b45',
    trouserColor: '#1f2937',
    gender: 'female' as const,
  };

  // Exact change issuance gives ₦650 change, serial ticket, positive mood & cheer reaction
  const exactRes = evaluateFareCollectionAction({
    passenger,
    mode: 'issue_exact',
    originName: 'Ojota Motor Park',
    timeLabel: '08:20 AM',
    ticketSequence: 12,
    conductor: CONDUCTOR_ROSTER[0],
  });
  assert.equal(exactRes.ok, true);
  assert.equal(exactRes.fareCollectedNaira, 350);
  assert.equal(exactRes.changeGivenNaira, 650);
  assert.equal(exactRes.ticket?.ticketNumber, 'LAG-YAB-0012');
  assert.equal(exactRes.updatedPassenger.farePaid, true);
  assert.equal(exactRes.reaction.sentiment, 'cheer');
  assert.ok(exactRes.moodDelta > 0);

  // Double-charging an already ticketed passenger is blocked cleanly
  const dupRes = evaluateFareCollectionAction({
    passenger: exactRes.updatedPassenger,
    mode: 'issue_exact',
    originName: 'Ojota Motor Park',
    timeLabel: '08:21 AM',
    ticketSequence: 13,
    conductor: null,
  });
  assert.equal(dupRes.ok, false);
  assert.equal(dupRes.fareCollectedNaira, 0);

  // Short-changing triggers Lagos cabin protest uproar & steep mood penalty
  const shortRes = evaluateFareCollectionAction({
    passenger,
    mode: 'short_change',
    originName: 'Ojota Motor Park',
    timeLabel: '08:22 AM',
    ticketSequence: 14,
    conductor: null,
  });
  assert.equal(shortRes.ok, true);
  assert.equal(shortRes.changeGivenNaira, 550);
  assert.equal(shortRes.reaction.sentiment, 'protest');
  assert.ok(shortRes.moodDelta <= -15);

  // Cabin mood & unpaid totals compute accurately
  const summary = computeCabinMoodSummary([passenger, exactRes.updatedPassenger], 82);
  assert.equal(summary.unpaidCount, 1);
  assert.equal(summary.unpaidTotalNaira, 350);
  assert.equal(summary.paidCount, 1);
  assert.equal(summary.label, 'Lively & Happy');

  // Conductor callout & drop-off reactions populate cleanly
  const callout = buildRouteCalloutReaction({
    stopName: 'Ojota Motor Park',
    destinationPreview: 'Yaba Terminus',
    conductor: CONDUCTOR_ROSTER[1],
    waitingCount: 3,
    timeLabel: '08:23 AM',
  });
  assert.ok(callout.conductorLine.includes('Smooth Chidi'));
  assert.equal(callout.reaction.sentiment, 'boarding_chatter');

  const dropHappy = buildDropoffCrowdReaction({
    alightedCount: 2,
    stopName: 'Yaba Terminus',
    cabinMoodScore: 80,
    tipNaira: 140,
    timeLabel: '08:35 AM',
  });
  assert.equal(dropHappy.sentiment, 'cheer');
});

test('Fuel Gauge, Engine Wear Meter & Roadside Mechanic Servicing stations compute accurately', () => {
  assert.equal(MECHANIC_WORKSHOPS.length, 5);

  const tx = purchaseVehicleTransaction(createInitialEconomyState(), [], 'keke_napep', '08:15');
  const veh = tx.purchasedVehicle!;
  assert.ok(veh);

  // Degrade vehicle to trigger reserve fuel & elevated wear temperature
  const wornVeh = {
    ...veh,
    fuelLiters: 1.4,
    engineHealth: 26,
    tyreHealth: 52,
    brakeHealth: 48,
    condition: 42,
  };

  const wearMetrics = computeEngineWearMetrics(wornVeh, 0.75, 40);
  assert.equal(wearMetrics.engineWearPercent, 74);
  assert.equal(wearMetrics.status, 'critical');
  assert.equal(wearMetrics.sputterRisk, true);
  assert.ok(wearMetrics.engineTempC >= 105);

  const fuelMetrics = computeFuelGaugeMetrics(
    wornVeh.fuelLiters,
    wornVeh.classId,
    wearMetrics.engineWearPercent,
    wornVeh.installedUpgrades,
  );
  const freshFuelMetrics = computeFuelGaugeMetrics(
    wornVeh.fuelLiters,
    wornVeh.classId,
    0,
    wornVeh.installedUpgrades,
  );
  assert.equal(fuelMetrics.status, 'reserve');
  assert.equal(fuelMetrics.tankCapacityLiters, 12);
  assert.ok(fuelMetrics.burnPenaltyMultiplier > 1.15);
  assert.ok(fuelMetrics.estimatedRangeKm < freshFuelMetrics.estimatedRangeKm);

  // Mechanic bay quotes apply specialty discounts and restore health + log history
  const ojotaBay = MECHANIC_WORKSHOPS.find((w) => w.id === 'mech_ojota_baba')!;
  const quotes = computeMechanicServiceQuotes(wornVeh, ojotaBay);
  const fullQuote = quotes.find((q) => q.id === 'full_service')!;
  assert.ok(fullQuote.costNaira >= 2_800 && !fullQuote.disabled);

  const { updatedVehicle: serviced } = applyMechanicServiceToVehicle({
    vehicle: wornVeh,
    serviceKind: 'full_service',
    workshop: ojotaBay,
    currentDay: 2,
    costNaira: fullQuote.costNaira,
  });
  assert.equal(serviced.engineHealth, 100);
  assert.equal(serviced.tyreHealth, 100);
  assert.equal(serviced.brakeHealth, 100);
  assert.equal(serviced.maintenanceHistory.length, 1);

  // Roadside mobile dispatch patch + jerrycan fuel delivery work deterministically
  const nearest = findNearestMechanicWorkshop(3.4, -174, MECHANIC_WORKSHOPS);
  assert.equal(nearest.workshop.id, 'mech_ojota_baba');
  const roadsideQuote = computeRoadsideAssistQuote(wornVeh, nearest.workshop, nearest.distanceM);
  assert.ok(roadsideQuote.emergencyPatchCostNaira > 0 && roadsideQuote.jerrycanLiters > 0);

  const { updatedVehicle: patched } = applyRoadsideAssistToVehicle({
    vehicle: wornVeh,
    mode: 'emergency_patch',
    nearestWorkshop: nearest.workshop,
    currentDay: 2,
    costNaira: roadsideQuote.emergencyPatchCostNaira,
  });
  assert.ok(patched.engineHealth > wornVeh.engineHealth + 20);

  const { updatedVehicle: fueled } = applyRoadsideAssistToVehicle({
    vehicle: wornVeh,
    mode: 'jerrycan_fuel',
    nearestWorkshop: nearest.workshop,
    currentDay: 2,
    costNaira: roadsideQuote.jerrycanCostNaira,
    litersDelivered: roadsideQuote.jerrycanLiters,
  });
  assert.ok(fueled.fuelLiters > wornVeh.fuelLiters);
});

test('Automobile Parts Shop, Upgrades, Dealership Trade-In & Live Vacant Billboards behave accurately', () => {
  assert.ok(AUTO_DEALERSHIPS.length >= 2);
  assert.ok(AUTO_PARTS_SHOPS.length >= 3);
  assert.ok(BILLBOARD_SLOTS.length >= 8);
  // By default with no adverts booked, every live billboard shows "PLACE YOUR ADVERTS HERE"
  assert.equal(INITIAL_AD_CAMPAIGNS.length, 0);
  assert.ok(BILLBOARD_SLOTS.some((b) => b.format === 'street_panel'));

  // Ladipo market discount beats Island markup
  const ladipo = AUTO_PARTS_SHOPS.find((s) => s.id === 'parts_ladipo_yaba')!;
  const island = AUTO_PARTS_SHOPS.find((s) => s.district === 'marina_island')!;
  assert.ok(
    getShopItemPrice(10_000, ladipo.priceMultiplier) <
      getShopItemPrice(10_000, island.priceMultiplier),
  );

  const tx = purchaseVehicleTransaction(createInitialEconomyState(), [], 'keke_napep', '08:15');
  const baseVeh = { ...tx.purchasedVehicle!, engineHealth: 60, fuelLiters: 4 };

  // Boot spare part restores engine health & decrements inventory
  const inv = createInitialSparePartsInventory();
  const usedOil = useSparePartOnVehicle({
    vehicle: baseVeh,
    inventory: inv,
    partId: 'engine_oil_4l',
    currentDay: 1,
  });
  assert.equal(usedOil.ok, true);
  assert.equal(usedOil.updatedVehicle.engineHealth, 80);
  assert.equal(usedOil.updatedInventory.engine_oil_4l, inv.engine_oil_4l - 1);

  // Permanent upgrades expand fuel tank (+35%) & cut wear/burn multipliers
  const upgTank = installVehicleUpgrade({
    vehicle: usedOil.updatedVehicle,
    upgradeId: 'aux_fuel_tank',
    shop: ladipo,
    currentDay: 1,
    costNaira: 37_800,
  });
  assert.equal(upgTank.ok, true);
  assert.equal(
    getEffectiveFuelTankLiters('keke_napep', upgTank.updatedVehicle.installedUpgrades),
    16.2,
  );
  const upgEco = installVehicleUpgrade({
    vehicle: upgTank.updatedVehicle,
    upgradeId: 'eco_injector',
    shop: ladipo,
    currentDay: 1,
    costNaira: 31_500,
  });
  const mods = getVehicleUpgradeModifiers(upgEco.updatedVehicle.installedUpgrades);
  assert.ok(mods.fuelBurnMultiplier < 0.85);

  // Dealership trade-in valuation rewards installed upgrades and sells cleanly into bankedSavings
  const ojotaDealer = AUTO_DEALERSHIPS[0];
  const baseTradeIn = computeVehicleTradeInValue(baseVeh, ojotaDealer);
  const upgradedTradeIn = computeVehicleTradeInValue(upgEco.updatedVehicle, ojotaDealer);
  assert.ok(upgradedTradeIn > baseTradeIn);

  const sale = sellVehicleTransaction(
    tx.economy,
    [upgEco.updatedVehicle],
    upgEco.updatedVehicle.instanceId,
    upgradedTradeIn,
    ojotaDealer.name,
    '12:30 PM',
  );
  assert.equal(sale.ok, true);
  assert.equal(sale.ownedVehicles.length, 0);
  assert.equal(sale.economy.bankedSavings, tx.economy.bankedSavings + upgradedTradeIn);
});

test('Bundled houses.zip GLB catalog registers all 3 house models and normalizes footprint & grounding', () => {
  assert.equal(HOUSE_GLB_CATALOG.length, 3);
  assert.ok(HOUSE_GLB_CATALOG.some((h) => h.url.endsWith('1-kanal-house.glb')));
  assert.ok(HOUSE_GLB_CATALOG.some((h) => h.url.endsWith('10-marla-house.glb')));
  assert.ok(HOUSE_GLB_CATALOG.some((h) => h.url.endsWith('30x40-house.glb')));

  // Simulated raw GLB mesh centered around origin (like the real houses.zip bounds)
  const rawHouse = new THREE.Mesh(
    new THREE.BoxGeometry(1.89, 1.48, 1.91),
    new THREE.MeshStandardMaterial({ color: 0xe2d5c2, roughness: 0.4, metalness: 0.9 }),
  );
  rawHouse.position.set(0.1, -0.3, -0.2);
  const root = new THREE.Group();
  root.add(rawHouse);

  const normalized = normalizeHouseGlbAsset('marla_duplex', root, 12.2);
  assert.ok(normalized);
  normalized.geometry.computeBoundingBox();
  const box = normalized.geometry.boundingBox!;
  const size = box.getSize(new THREE.Vector3());
  assert.ok(Math.abs(Math.max(size.x, size.z) - 12.2) < 0.05);
  assert.ok(Math.abs(box.min.y) < 0.01, `Expected grounded min.y ~ 0, got ${box.min.y}`);
});



