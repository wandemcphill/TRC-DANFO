/**
 * TRC Danfo — Primary Mountable React Game Module (`TRCDanfoGame`)
 *
 * Self-contained 3D Lagos commercial transport simulation designed to be mounted directly
 * inside The Remnant Clan (TRC) host React application.
 *
 * Host embedding guarantees:
 * - Zero global auth/login UI or competing TRC Wallet implementation
 * - Accepts typed `TRCPlatformBridge` + `TRCPlayerIdentity` from TRC host (with local dev fallback)
 * - Scoped `.trc-danfo-root` styling; fills parent container cleanly via ResizeObserver
 * - Full WebGL/audio/timer cleanup on unmount (safe for route transitions & remounts)
 * - Mirrors phase state on `document.body.dataset.state` (`title` | `playing` | `paused` | `gameover`)
 * - Supports `?autostart=1` query param for automated verification & instant dev launch
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type * as THREE from 'three';
import type {
  TRCPlatformBridge,
  TRCPlayerIdentity,
} from './bridge/TRCPlatformBridge';
import {
  createVerifiedLocalDevelopmentBridge,
  DEFAULT_LOCAL_DEV_PLAYER,
} from './bridge/localDevelopmentAdapter';
import {
  buildDropoffCrowdReaction,
  buildRouteCalloutReaction,
  evaluateFareCollectionAction,
  type CrowdReactionEvent,
  type IssuedTicketRecord,
} from './game/boarding/fareCollectionService';
import type { AnimationActionKey } from './game/characters/mixamoManifest';
import type { MixamoInspectionReport } from './game/characters/mixamoPipeline';
import { formatWorldClock } from './game/clock/worldClock';
import {
  CAREER_STARTING_CAPITAL_NAIRA,
  CONDUCTOR_ROSTER,
  DEFAULT_DRIVER_CUSTOMIZATION,
  DEFAULT_GAME_SETTINGS,
  FUEL_STATIONS,
  INITIAL_AD_CAMPAIGNS,
  INITIAL_CARGO_CONTRACTS,
  MECHANIC_WORKSHOPS,
  VEHICLE_SPECS,
} from './game/config/gameData';
import {
  advanceCareerDay,
  applyRobberyLoss,
  bankCurrentDayCash,
  createInitialEconomyState,
  getEffectiveFuelPricePerLiter,
  purchaseVehicleTransaction,
  recordCargoPayout,
  recordFareCollection,
  recordOperatingExpense,
  sellVehicleTransaction,
} from './game/economy/economyService';
import {
  checkIslandRestrictionViolation,
  createAgberoEncounter,
  createGroupOffer,
  evaluateGroupPickupEligibility,
} from './game/encounters/encounterService';
import {
  LagosEngineController,
  type EngineExternalState,
} from './game/engine/LagosEngineController';
import {
  createInitialSparePartsInventory,
  getEffectiveFuelTankLiters,
  getShopNearestRoadNodeId,
  getVehicleUpgradeModifiers,
  installVehicleUpgrade,
  SPARE_PARTS_CATALOG,
  useSparePartOnVehicle,
  VEHICLE_UPGRADES_CATALOG,
} from './game/maintenance/autoPartsService';
import {
  applyMechanicServiceToVehicle,
  applyRoadsideAssistToVehicle,
  getWorkshopNearestRoadNodeId,
  type MechanicServiceKind,
} from './game/maintenance/maintenanceService';
import {
  clearCareerLocal,
  createFreshCareerSave,
  loadCareerLocal,
  saveCareerLocal,
} from './game/persistence/saveService';
import {
  computeRoutePlan,
  findNearestLocation,
  LAGOS_ROAD_NODES,
  NODE_MAP,
} from './game/roads/roadGraph';
import type {
  ActiveEncounter,
  ActivePassenger,
  AdCampaign,
  AutoDealershipData,
  AutoPartsShopData,
  CareerSaveData,
  CargoContract,
  DanfoDuelSession,
  DriverCustomization,
  EconomyState,
  GamePhase,
  GameSettings,
  HUDTelemetrySnapshot,
  MechanicWorkshopData,
  OwnedVehicle,
  RoutePlan,
  SparePartItemId,
  SparePartsInventory,
  VehicleClassId,
  VehicleUpgradeId,
  WeatherType,
} from './types';
import { AutoPartsShopModal } from './ui/AutoPartsShopModal';
import { AutoShopModal } from './ui/AutoShopModal';
import { BoardingFareOverlay, type BoardingDeskTab } from './ui/BoardingFareOverlay';
import { DriverSetupModal } from './ui/DriverSetupModal';
import { DrivingHUD } from './ui/DrivingHUD';
import { EncounterModal } from './ui/EncounterModal';
import { OperationsHub, type HubTabId } from './ui/OperationsHub';
import { RoadsideMechanicModal } from './ui/RoadsideMechanicModal';
import { TitleScreen } from './ui/TitleScreen';

export interface TRCDanfoGameProps {
  /** Injected TRC host platform bridge. Omit in standalone dev to use local development adapter. */
  platformBridge?: TRCPlatformBridge;
  /** Authenticated player identity supplied by TRC host. */
  player?: TRCPlayerIdentity;
  /** Optional initial game settings overrides from host preferences. */
  initialSettings?: Partial<GameSettings>;
  /** Optional CSS class on the mount container. */
  className?: string;
}

const VALID_HUB_TABS: HubTabId[] = [
  'garage',
  'navigation',
  'ledger',
  'cargo',
  'ads',
  'social',
  'mixamo',
  'settings',
];

function createDefaultTelemetry(
  worldTimeMinutes: number,
  weather: WeatherType,
): HUDTelemetrySnapshot {
  return {
    speedKmh: 0,
    gear: 'N',
    rpmRatio: 0.12,
    fuelLiters: 0,
    fuelTankLiters: 12,
    condition: 100,
    engineHealth: 100,
    tyreHealth: 100,
    brakeHealth: 100,
    engineRunning: true,
    headlightsOn: false,
    wipersOn: false,
    leftIndicator: false,
    rightIndicator: false,
    doorOpen: false,
    onFoot: true,
    currentDistrictName: 'Ojota Motor Park',
    currentStreetName: 'Ikorodu Road (Ojota - Maryland)',
    inRestrictedZone: false,
    inFloodZone: false,
    worldTimeLabel: formatWorldClock(worldTimeMinutes),
    timePhase: 'day',
    weather,
    floodLevel: 0,
    fuelScarcityActive: false,
    cameraMode: 'chase',
    playerX: 3.4,
    playerZ: -174,
    playerHeading: 0,
    nearbyInteractable: null,
    passengersOnBoard: 0,
    vehicleCapacity: 0,
    waitingAtNearbyStop: 0,
    nearestStopId: 'ojota_park',
    nearestStopName: 'Ojota Motor Park',
    distanceToNearestStopM: 6,
    nearestMechanicId: 'mech_ojota_baba',
    nearestMechanicName: 'Baba Ibeji Auto Clinic',
    distanceToNearestMechanicM: 38,
    engineTempC: 86,
    engineWearPercent: 0,
    waitingCommuters: [],
    conductorSpeech: null,
    activeRoute: null,
    nextWaypointDistanceM: 0,
    duelState: null,
  };
}

function inferMixamoActionFromName(fileName: string): AnimationActionKey {
  const low = fileName.toLowerCase();
  if (low.includes('run') || low.includes('sprint')) return 'running';
  if (low.includes('walk')) return 'walking';
  if (low.includes('sit') || low.includes('driv')) return 'sitting';
  if (low.includes('wave') || low.includes('hail')) return 'waving';
  if (low.includes('talk') || low.includes('call') || low.includes('argue')) return 'talking';
  if (low.includes('gestur') || low.includes('point')) return 'gesturing';
  if (low.includes('enter') || low.includes('board')) return 'entering_vehicle';
  if (low.includes('exit') || low.includes('leave')) return 'exiting_vehicle';
  if (low.includes('stand')) return 'standing';
  return 'idle';
}

export const TRCDanfoGame: React.FC<TRCDanfoGameProps> = ({
  platformBridge,
  player: injectedPlayer,
  initialSettings,
  className = '',
}) => {
  const player = injectedPlayer || DEFAULT_LOCAL_DEV_PLAYER;

  // Create stable local development bridge when host does not supply a production TRC bridge
  const bridge = useMemo<TRCPlatformBridge>(
    () => platformBridge || createVerifiedLocalDevelopmentBridge(player),
    [platformBridge, player],
  );

  // Authoritative simulation & UI state
  const [phase, setPhase] = useState<GamePhase>('title');
  const [driver, setDriver] = useState<DriverCustomization>({
    ...DEFAULT_DRIVER_CUSTOMIZATION,
    name: player.displayName,
  });
  const [economy, setEconomy] = useState<EconomyState>(() => createInitialEconomyState());
  const [ownedVehicles, setOwnedVehicles] = useState<OwnedVehicle[]>([]);
  const [activeVehicleInstanceId, setActiveVehicleInstanceId] = useState<string | null>(null);
  const [hiredConductorId, setHiredConductorId] = useState<string | null>(null);
  const [passengers, setPassengers] = useState<ActivePassenger[]>([]);
  const [activeRoute, setActiveRoute] = useState<RoutePlan | null>(null);
  const [worldTimeMinutes, setWorldTimeMinutes] = useState<number>(8 * 60 + 15);
  const [weather, setWeather] = useState<WeatherType>('clear');
  const [fuelScarcityActive, setFuelScarcityActive] = useState<boolean>(false);
  const [cargoContracts, setCargoContracts] = useState<CargoContract[]>(() =>
    INITIAL_CARGO_CONTRACTS.map((c) => ({ ...c })),
  );
  const [adCampaigns, setAdCampaigns] = useState<AdCampaign[]>(() =>
    INITIAL_AD_CAMPAIGNS.map((c) => ({ ...c })),
  );
  const [sparePartsInventory, setSparePartsInventory] = useState<SparePartsInventory>(() =>
    createInitialSparePartsInventory(),
  );
  const [settings, setSettings] = useState<GameSettings>(() => ({
    ...DEFAULT_GAME_SETTINGS,
    ...(initialSettings || {}),
  }));

  // Transient UI state
  const [savedCareer, setSavedCareer] = useState<CareerSaveData | null>(null);
  const [hubOpen, setHubOpen] = useState<boolean>(false);
  const [hubTab, setHubTab] = useState<HubTabId>('garage');
  const [boardingDeskOpen, setBoardingDeskOpen] = useState<boolean>(false);
  const [boardingDeskTab, setBoardingDeskTab] = useState<BoardingDeskTab>('boarding');
  const [serviceDeskOpen, setServiceDeskOpen] = useState<boolean>(false);
  const [forcedWorkshopId, setForcedWorkshopId] = useState<string | null>(null);
  const [autoShopOpen, setAutoShopOpen] = useState<boolean>(false);
  const [activeDealershipId, setActiveDealershipId] = useState<string | null>(null);
  const [partsShopOpen, setPartsShopOpen] = useState<boolean>(false);
  const [activePartsShopId, setActivePartsShopId] = useState<string | null>(null);
  const [cabinMoodScore, setCabinMoodScore] = useState<number>(82);
  const [totalTicketsIssued, setTotalTicketsIssued] = useState<number>(0);
  const [lastIssuedTicket, setLastIssuedTicket] = useState<IssuedTicketRecord | null>(null);
  const [crowdReactions, setCrowdReactions] = useState<CrowdReactionEvent[]>([]);
  const [activeEncounter, setActiveEncounter] = useState<ActiveEncounter | null>(null);
  const [spectatorSessionIndex, setSpectatorSessionIndex] = useState<number>(0);
  const [duelState, setDuelState] = useState<DanfoDuelSession | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [pendingRobberyArmed, setPendingRobberyArmed] = useState<boolean>(false);

  const [telemetry, setTelemetry] = useState<HUDTelemetrySnapshot>(() =>
    createDefaultTelemetry(8 * 60 + 15, 'clear'),
  );

  // Refs for stable callbacks inside Three.js engine loop
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<LagosEngineController | null>(null);
  const toastTimerRef = useRef<number>(0);
  const ticketSeqRef = useRef<number>(1);
  const cabinMoodRef = useRef<number>(cabinMoodScore);
  const worldTimeRef = useRef<number>(worldTimeMinutes);
  const economyRef = useRef<EconomyState>(economy);
  const activeVehicleRef = useRef<OwnedVehicle | null>(null);
  const hiredConductorRef = useRef<typeof CONDUCTOR_ROSTER[number] | null>(null);
  const weatherRef = useRef<WeatherType>(weather);
  const cargoContractsRef = useRef<CargoContract[]>(cargoContracts);
  const duelRef = useRef<DanfoDuelSession | null>(duelState);
  const pendingRobberyRef = useRef<boolean>(pendingRobberyArmed);
  const passengersRef = useRef<ActivePassenger[]>(passengers);

  const activeVehicle = useMemo(
    () => ownedVehicles.find((v) => v.instanceId === activeVehicleInstanceId) || null,
    [ownedVehicles, activeVehicleInstanceId],
  );
  const hiredConductor = useMemo(
    () => CONDUCTOR_ROSTER.find((c) => c.id === hiredConductorId) || null,
    [hiredConductorId],
  );

  // Keep refs synced
  cabinMoodRef.current = cabinMoodScore;
  worldTimeRef.current = worldTimeMinutes;
  economyRef.current = economy;
  activeVehicleRef.current = activeVehicle;
  hiredConductorRef.current = hiredConductor;
  weatherRef.current = weather;
  cargoContractsRef.current = cargoContracts;
  duelRef.current = duelState;
  pendingRobberyRef.current = pendingRobberyArmed;
  passengersRef.current = passengers;

  const pushCrowdReaction = useCallback((rx: CrowdReactionEvent) => {
    setCrowdReactions((prev) => [rx, ...prev].slice(0, 8));
    if (rx.moodDelta !== 0) {
      setCabinMoodScore((score) => Math.max(0, Math.min(100, score + rx.moodDelta)));
    }
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4200);
  }, []);

  // Build snapshot payload for saving
  const buildCurrentSave = useCallback(
    (overrides?: Partial<CareerSaveData>): CareerSaveData => ({
      schemaVersion: 1,
      savedAtIso: new Date().toISOString(),
      playerId: player.playerId,
      driver,
      economy,
      ownedVehicles,
      activeVehicleInstanceId,
      hiredConductorId,
      worldTimeMinutes,
      weather,
      fuelScarcityActive,
      adCampaigns,
      sparePartsInventory,
      settings,
      ...(overrides || {}),
    }),
    [
      player.playerId,
      driver,
      economy,
      ownedVehicles,
      activeVehicleInstanceId,
      hiredConductorId,
      worldTimeMinutes,
      weather,
      fuelScarcityActive,
      adCampaigns,
      sparePartsInventory,
      settings,
    ],
  );

  const persistCareer = useCallback(
    async (overrides?: Partial<CareerSaveData>) => {
      const payload = buildCurrentSave(overrides);
      await saveCareerLocal(payload);
      await bridge.persistence.saveCareer(payload);
      await bridge.progression.submitSeasonResult({
        playerId: payload.playerId,
        displayName: payload.driver.name,
        seasonNumber: payload.economy.seasonNumber,
        netProfitNaira: payload.economy.careerNetProfit,
        grossRevenueNaira: payload.economy.historicalEarnings,
        operatingExpensesNaira: payload.economy.historicalExpenses,
        completedTrips: payload.economy.completedTrips,
        primaryVehicle: payload.ownedVehicles[0]?.classId || 'keke_napep',
      });
      setSavedCareer(payload);
    },
    [buildCurrentSave, bridge],
  );

  // Hydrate existing career save on mount + handle optional ?autostart=1
  useEffect(() => {
    let mounted = true;
    (async () => {
      const loaded = await loadCareerLocal(player.playerId);
      if (!mounted) return;
      if (loaded) {
        setSavedCareer(loaded);
      }

      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        if (loaded && loaded.ownedVehicles.length > 0) {
          setDriver(loaded.driver);
          setEconomy(loaded.economy);
          setOwnedVehicles(loaded.ownedVehicles);
          setActiveVehicleInstanceId(loaded.activeVehicleInstanceId || loaded.ownedVehicles[0].instanceId);
          setHiredConductorId(loaded.hiredConductorId);
          setWorldTimeMinutes(loaded.worldTimeMinutes);
          setWeather(loaded.weather);
          setFuelScarcityActive(loaded.fuelScarcityActive);
          setAdCampaigns(loaded.adCampaigns);
          setSparePartsInventory(loaded.sparePartsInventory || createInitialSparePartsInventory());
          setSettings(loaded.settings);
        } else {
          // Autostart mode buys the starter Keke Napep with the ₦480,000 capital so immediate driving tests work
          const fresh = createFreshCareerSave(player.playerId);
          const tx = purchaseVehicleTransaction(fresh.economy, [], 'keke_napep', '08:15');
          setDriver({ ...fresh.driver, name: player.displayName });
          setEconomy(tx.economy);
          setOwnedVehicles(tx.ownedVehicles);
          setActiveVehicleInstanceId(tx.purchasedVehicle?.instanceId || null);
          setSparePartsInventory(fresh.sparePartsInventory || createInitialSparePartsInventory());
        }
        setPhase('playing');
      }
    })();
    return () => {
      mounted = false;
    };
  }, [player.playerId, player.displayName]);

  // Mirror phase to document.body.dataset.state per TRC/testing lifecycle contract
  useEffect(() => {
    const mapped =
      phase === 'title' || phase === 'character_setup'
        ? 'title'
        : phase === 'paused'
          ? 'paused'
          : 'playing';
    document.body.dataset.state = mapped;
    return () => {
      delete document.body.dataset.state;
    };
  }, [phase]);

  // Compute active cargo origin/destination nodes for engine proximity prompts
  const activeCargo = useMemo(
    () => cargoContracts.find((c) => c.status === 'accepted' || c.status === 'picked_up') || null,
    [cargoContracts],
  );

  // Build external state snapshot passed into LagosEngineController
  const engineExternalState: EngineExternalState = useMemo(
    () => ({
      phase:
        hubOpen || activeEncounter || serviceDeskOpen || autoShopOpen || partsShopOpen
          ? 'paused'
          : phase,
      driver,
      activeVehicle,
      hiredConductor,
      passengers,
      activeRoute,
      weather,
      worldTimeMinutes,
      fuelScarcityActive,
      adCampaigns,
      settings,
      spectatorSessionIndex,
      activeCargoOriginId: activeCargo?.status === 'accepted' ? activeCargo.originNodeId : null,
      activeCargoDestId: activeCargo?.status === 'picked_up' ? activeCargo.destinationNodeId : null,
      duelState,
    }),
    [
      hubOpen,
      activeEncounter,
      serviceDeskOpen,
      autoShopOpen,
      partsShopOpen,
      phase,
      driver,
      activeVehicle,
      hiredConductor,
      passengers,
      activeRoute,
      weather,
      worldTimeMinutes,
      fuelScarcityActive,
      adCampaigns,
      settings,
      spectatorSessionIndex,
      activeCargo,
      duelState,
    ],
  );

  // Handle in-world [E] interaction prompts
  const handleWorldInteract = useCallback(
    (interactable: NonNullable<HUDTelemetrySnapshot['nearbyInteractable']>) => {
      const timeLabel = formatWorldClock(worldTimeRef.current);
      const veh = activeVehicleRef.current;

      if (interactable.kind === 'fuel_station') {
        if (!veh) {
          showToast('Buy a vehicle in the Automobile Shop first before refueling.');
          return;
        }
        setActiveEncounter({ kind: 'fuel_station', stationId: interactable.id });
        return;
      }

      if (interactable.kind === 'mechanic') {
        setHubOpen(false);
        setBoardingDeskOpen(false);
        setAutoShopOpen(false);
        setPartsShopOpen(false);
        setForcedWorkshopId(interactable.id);
        setServiceDeskOpen(true);
        return;
      }

      if (interactable.kind === 'auto_shop') {
        setHubOpen(false);
        setBoardingDeskOpen(false);
        setServiceDeskOpen(false);
        setPartsShopOpen(false);
        setActiveDealershipId(interactable.id);
        setAutoShopOpen(true);
        return;
      }

      if (interactable.kind === 'parts_shop') {
        setHubOpen(false);
        setBoardingDeskOpen(false);
        setServiceDeskOpen(false);
        setAutoShopOpen(false);
        setActivePartsShopId(interactable.id);
        setPartsShopOpen(true);
        return;
      }

      if (interactable.kind === 'cargo_pickup') {
        const current = cargoContractsRef.current.find((c) => c.status === 'accepted');
        if (!current) return;
        setCargoContracts((prev) =>
          prev.map((c) => (c.id === current.id ? { ...c, status: 'picked_up' } : c)),
        );
        const route = computeRoutePlan({
          fromNodeId: current.originNodeId,
          toNodeId: current.destinationNodeId,
          vehicleClass: veh?.classId || 'keke_napep',
          weather: weatherRef.current,
          rushHourMultiplier: 1.0,
        });
        setActiveRoute(route);
        showToast(`Loaded "${current.title}". Deliver carefully to ${current.destinationName}!`);
        return;
      }

      if (interactable.kind === 'cargo_dropoff') {
        const current = cargoContractsRef.current.find((c) => c.status === 'picked_up');
        if (!current) return;
        const payout = Math.round(
          (current.negotiatedPriceNaira || current.guidePriceNaira) *
            Math.max(0.65, current.cargoIntegrity / 100),
        );
        setCargoContracts((prev) =>
          prev.map((c) => (c.id === current.id ? { ...c, status: 'delivered' } : c)),
        );
        setEconomy((prev) =>
          recordCargoPayout(prev, payout, `Delivered ${current.title}`, timeLabel),
        );
        setActiveRoute(null);
        showToast(`Cargo delivered! Collected ₦${payout.toLocaleString()} (${current.cargoIntegrity}% integrity).`);
        return;
      }

      if (interactable.kind === 'bus_stop') {
        if (!veh) {
          setHubTab('garage');
          setHubOpen(true);
          showToast('Purchase your first Keke Napep (₦450,000) to carry Lagos passengers.');
          return;
        }
        const engine = engineRef.current;
        if (!engine) return;

        // Open the interactive Boarding & Fare Desk HUD overlay right at the stop
        setBoardingDeskOpen(true);

        // 1. Alight passengers whose destination is this stop
        const alighted = engine.alightPassengersForStop(interactable.id);
        // 2. Board waiting commuters physically walking to the door
        const boardingCount = engine.beginBoardingAtCurrentStop();

        if (alighted.length > 0 && boardingCount > 0) {
          setBoardingDeskTab('fares');
          showToast(`${alighted.length} passenger(s) alighted · ${boardingCount} boarding at ${interactable.label}.`);
        } else if (alighted.length > 0) {
          setBoardingDeskTab('boarding');
          showToast(`${alighted.length} passenger(s) alighted safely at ${interactable.label}.`);
        } else if (boardingCount > 0) {
          setBoardingDeskTab('fares');
          showToast(`${boardingCount} passenger(s) boarding at ${interactable.label} — collect fares in Fare Desk!`);
        } else if (passengersRef.current.some((p) => !p.farePaid)) {
          setBoardingDeskTab('fares');
          showToast(`Uncollected fares on board — issue tickets in the Fare Desk.`);
        } else {
          setBoardingDeskTab('boarding');
          // Offer an All-or-Nothing Group Charter if seats permit
          const spec = VEHICLE_SPECS[veh.classId];
          const freeSeats = spec.capacity - passengersRef.current.length;
          const originNode = NODE_MAP[interactable.id];
          if (originNode && freeSeats >= 3) {
            const candidates = LAGOS_ROAD_NODES.filter(
              (n) =>
                n.isBusStop &&
                n.id !== originNode.id &&
                (!spec.prohibitedOnIslandRestricted || !n.isIslandRestricted),
            );
            const destNode =
              candidates[Math.floor(Math.random() * candidates.length)] || LAGOS_ROAD_NODES[0];
            const offer = createGroupOffer({
              originNode,
              destNode,
              vehicleClass: veh.classId,
              timePhase: telemetry.timePhase,
              weather: weatherRef.current,
              conductor: hiredConductorRef.current,
              currentSimSec: performance.now() / 1000,
            });
            setActiveEncounter({ kind: 'group_offer', offer });
          } else {
            showToast(`Opened Boarding Desk at ${interactable.label}. Call out route to draw commuters.`);
          }
        }
      }
    },
    [showToast, telemetry.timePhase],
  );

  // Mount / Unmount Three.js LagosEngineController once per container lifecycle
  useEffect(() => {
    const container = canvasHostRef.current;
    if (!container) return;

    const controller = new LagosEngineController(container, engineExternalState, {
      onTelemetry: (snap) => {
        setTelemetry(snap);
      },
      onPassengerBoarded: (pax) => {
        const timeLabel = formatWorldClock(worldTimeRef.current);
        setPassengers((prev) => [...prev, pax]);
        const tendered = pax.tenderedNaira ?? pax.fareNaira;
        pushCrowdReaction({
          id: `board_${pax.id}`,
          speakerName: pax.name,
          text:
            tendered > pax.fareNaira
              ? `"Going to ${pax.destinationName} — I have ₦${tendered.toLocaleString()}, hold my change o!"`
              : `"Going to ${pax.destinationName} — exact ₦${pax.fareNaira.toLocaleString()} ready."`,
          sentiment: 'boarding_chatter',
          moodDelta: 2,
          timeLabel,
        });
      },
      onPassengerAlighted: (pax) => {
        const timeLabel = formatWorldClock(worldTimeRef.current);
        setPassengers((prev) => prev.filter((p) => p.id !== pax.id));
        // Completion tip / trip counter increment (higher tip when cabin mood is lively!)
        const tipRate = cabinMoodRef.current >= 70 ? 0.2 : 0.1;
        const tip = Math.round((pax.fareNaira * tipRate) / 10) * 10;
        setEconomy((prev) =>
          recordFareCollection(
            prev,
            tip,
            `Completed drop-off at ${pax.destinationName}`,
            timeLabel,
            1,
          ),
        );
        const dropRx = buildDropoffCrowdReaction({
          alightedCount: 1,
          stopName: pax.destinationName,
          cabinMoodScore: cabinMoodRef.current,
          tipNaira: tip,
          timeLabel,
        });
        pushCrowdReaction(dropRx);
        engineRef.current?.playCrowdReactionSfx(dropRx.sentiment);
      },
      onVehicleDelta: ({ fuelBurned, odometerDeltaKm, wearDelta, collided, collisionImpact }) => {
        const activeId = activeVehicleRef.current?.instanceId;
        if (!activeId) return;
        setOwnedVehicles((prev) =>
          prev.map((v) => {
            if (v.instanceId !== activeId) return v;
            const mods = getVehicleUpgradeModifiers(v.installedUpgrades);
            const nextFuel = Math.max(0, v.fuelLiters - fuelBurned);
            const crashDmg = collided ? Math.min(18, collisionImpact * 1.4) : 0;
            const nextEng = Math.max(
              10,
              v.engineHealth - wearDelta * 0.8 * mods.engineWearMultiplier - crashDmg * 0.5,
            );
            const nextTyre = Math.max(
              10,
              v.tyreHealth - wearDelta * 1.1 * mods.tyreWearMultiplier,
            );
            const nextBrake = Math.max(
              10,
              v.brakeHealth - wearDelta * 0.7 * mods.brakeWearMultiplier,
            );
            const nextCond = Math.round((nextEng + nextTyre + nextBrake) / 3);
            return {
              ...v,
              fuelLiters: nextFuel,
              odometerKm: v.odometerKm + odometerDeltaKm,
              engineHealth: nextEng,
              tyreHealth: nextTyre,
              brakeHealth: nextBrake,
              condition: nextCond,
            };
          }),
        );
        // Reduce fragile cargo integrity on collisions
        if (collided && collisionImpact > 3) {
          setCargoContracts((prev) =>
            prev.map((c) =>
              c.status === 'picked_up'
                ? {
                    ...c,
                    cargoIntegrity: Math.max(35, Math.round(c.cargoIntegrity - collisionImpact * 1.8)),
                  }
                : c,
            ),
          );
        }
      },
      onInteractPressed: (interactable) => {
        handleWorldInteract(interactable);
      },
      onTogglePause: () => {
        setHubOpen((open) => {
          if (open) return false;
          setServiceDeskOpen((svcOpen) => {
            if (svcOpen) return false;
            setAutoShopOpen((autoOpen) => {
              if (autoOpen) return false;
              setPartsShopOpen((partsOpen) => {
                if (partsOpen) return false;
                setBoardingDeskOpen((deskOpen) => {
                  if (deskOpen) return false;
                  setActiveEncounter((enc) => {
                    if (enc && enc.kind !== 'robbery' && enc.kind !== 'enforcement') return null;
                    setPhase((p) => (p === 'playing' ? 'paused' : p === 'paused' ? 'playing' : p));
                    return enc;
                  });
                  return false;
                });
                return false;
              });
              return false;
            });
            return false;
          });
          return false;
        });
      },
      onToggleHub: () => {
        setPhase((p) => {
          if (p === 'playing') {
            setBoardingDeskOpen(false);
            setServiceDeskOpen(false);
            setAutoShopOpen(false);
            setPartsShopOpen(false);
            setHubOpen((o) => !o);
          }
          return p;
        });
      },
      onToggleBoardingDesk: () => {
        setPhase((p) => {
          if (p === 'playing') {
            setHubOpen(false);
            setServiceDeskOpen(false);
            setAutoShopOpen(false);
            setPartsShopOpen(false);
            setBoardingDeskOpen((o) => !o);
          }
          return p;
        });
      },
      onToggleServiceDesk: () => {
        setPhase((p) => {
          if (p === 'playing') {
            setHubOpen(false);
            setBoardingDeskOpen(false);
            setAutoShopOpen(false);
            setPartsShopOpen(false);
            setForcedWorkshopId(null);
            setServiceDeskOpen((o) => !o);
          }
          return p;
        });
      },
      onToggleAutoShop: () => {
        setPhase((p) => {
          if (p === 'playing') {
            setHubOpen(false);
            setBoardingDeskOpen(false);
            setServiceDeskOpen(false);
            setPartsShopOpen(false);
            setActiveDealershipId(null);
            setAutoShopOpen((o) => !o);
          }
          return p;
        });
      },
      onTogglePartsShop: () => {
        setPhase((p) => {
          if (p === 'playing') {
            setHubOpen(false);
            setBoardingDeskOpen(false);
            setServiceDeskOpen(false);
            setAutoShopOpen(false);
            setActivePartsShopId(null);
            setPartsShopOpen((o) => !o);
          }
          return p;
        });
      },
      onIslandRestrictionEntered: () => {
        const veh = activeVehicleRef.current;
        if (!veh) return;
        const violation = checkIslandRestrictionViolation({
          vehicleClass: veh.classId,
          inIslandRestrictedZone: true,
        });
        if (violation) {
          setActiveEncounter(violation);
        }
      },
      onAgberoTriggered: (locationName) => {
        const veh = activeVehicleRef.current;
        if (!veh) return;
        const agb = createAgberoEncounter({
          locationName,
          vehicleClass: veh.classId,
          conductor: hiredConductorRef.current,
        });
        setActiveEncounter(agb);
      },
      onWorldTimeMinuteTick: (newMinutes, wrappedDay) => {
        setWorldTimeMinutes(newMinutes);
        if (wrappedDay) {
          const condWage = hiredConductorRef.current?.dailyWageNaira || 0;
          setEconomy((prev) => advanceCareerDay(prev, condWage, '00:00'));
          showToast('Midnight passed — yesterday’s cash banked safely into savings.');
        }
        // Trigger contextual robbery mid-trip if a high-risk group charter was armed
        if (pendingRobberyRef.current && economyRef.current.currentDayCash > 0) {
          setPendingRobberyArmed(false);
          setActiveEncounter({
            kind: 'robbery',
            id: `rob_${Date.now().toString(36)}`,
            groupSize: 4,
            threatMessage:
              'Halfway down a dimly lit stretch, the charter group suddenly demands today’s fare bag! Your banked savings remain completely protected.',
            conductorAdvice: hiredConductorRef.current
              ? `${hiredConductorRef.current.nickname}: "Oga, remember your bank money safe! We fit distract them or head straight to the police post!"`
              : 'Cooperate to keep the vehicle undamaged, attempt a distraction, or race toward the nearest patrol checkpoint.',
            cashAtRisk: economyRef.current.currentDayCash,
            resolved: false,
          });
        }
      },
      onAdImpressionEstimate: (campaignId, billboardId, impressions, videoPlays) => {
        setAdCampaigns((prev) =>
          prev.map((c) =>
            c.id === campaignId
              ? {
                  ...c,
                  estimatedImpressions: c.estimatedImpressions + impressions,
                  completedVideoPlays: c.completedVideoPlays + videoPlays,
                }
              : c,
          ),
        );
        void bridge.advertising.reportImpressions({
          campaignId,
          billboardId,
          estimatedImpressionsDelta: impressions,
          completedVideoPlaysDelta: videoPlays,
          timePhase: 'day',
          trafficDensity: settings.trafficDensity,
          avgSpeedKmh: 40,
          isSimulationEstimate: true,
        });
      },
    });

    engineRef.current = controller;

    return () => {
      window.clearTimeout(toastTimerRef.current);
      controller.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Push reactive external state updates to LagosEngineController without rebuilding WebGL
  useEffect(() => {
    engineRef.current?.updateExternalState(engineExternalState);
  }, [engineExternalState]);

  // Local Danfo Duel 90-second timer & settlement
  useEffect(() => {
    if (!duelState || duelState.status !== 'active' || phase !== 'playing' || hubOpen) return;
    const id = window.setInterval(() => {
      setDuelState((prev) => {
        if (!prev || prev.status !== 'active') return prev;
        const nextElapsed = prev.elapsedSec + 1;
        // AI rival collects realistic Lagos fares periodically
        const rivalTick = Math.random() < 0.45 ? Math.round(400 + Math.random() * 700) : 0;
        const nextOpp = prev.opponentEarningsNaira + rivalTick;
        if (nextElapsed >= prev.durationSec) {
          const outcome: 'won' | 'lost' | 'draw' =
            prev.playerEarningsNaira > nextOpp
              ? 'won'
              : prev.playerEarningsNaira < nextOpp
                ? 'lost'
                : 'draw';
          void bridge.competition.submitMatchResult({
            opponentName: prev.opponentName,
            routeLabel: 'Lagos Commercial Corridor',
            playerEarningsNaira: prev.playerEarningsNaira,
            opponentEarningsNaira: nextOpp,
            outcome,
            isLocalSimulation: true,
          });
          showToast(
            `Danfo Duel Finished (${outcome.toUpperCase()})! You ₦${prev.playerEarningsNaira.toLocaleString()} vs ${prev.opponentName} ₦${nextOpp.toLocaleString()}.`,
          );
          return {
            ...prev,
            elapsedSec: prev.durationSec,
            opponentEarningsNaira: nextOpp,
            status: outcome === 'won' ? 'won' : 'lost',
          };
        }
        return { ...prev, elapsedSec: nextElapsed, opponentEarningsNaira: nextOpp };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [duelState, phase, hubOpen, bridge, showToast]);

  // Gameplay action handlers
  const handleContinueCareer = useCallback(() => {
    engineRef.current?.unlockAudio();
    if (savedCareer) {
      setDriver(savedCareer.driver);
      setEconomy(savedCareer.economy);
      setOwnedVehicles(savedCareer.ownedVehicles);
      setActiveVehicleInstanceId(savedCareer.activeVehicleInstanceId);
      setHiredConductorId(savedCareer.hiredConductorId);
      setWorldTimeMinutes(savedCareer.worldTimeMinutes);
      setWeather(savedCareer.weather);
      setFuelScarcityActive(savedCareer.fuelScarcityActive);
      setAdCampaigns(savedCareer.adCampaigns);
      setSparePartsInventory(
        savedCareer.sparePartsInventory || createInitialSparePartsInventory(),
      );
      setSettings(savedCareer.settings);
      setPhase('playing');
      if (savedCareer.ownedVehicles.length === 0) {
        setHubTab('garage');
        setHubOpen(true);
      }
    } else {
      setPhase('character_setup');
    }
  }, [savedCareer]);

  const handleStartNewCareer = useCallback(() => {
    engineRef.current?.unlockAudio();
    const fresh = createFreshCareerSave(player.playerId);
    setDriver({ ...fresh.driver, name: player.displayName });
    setEconomy(fresh.economy);
    setOwnedVehicles([]);
    setActiveVehicleInstanceId(null);
    setHiredConductorId(null);
    setPassengers([]);
    setActiveRoute(null);
    setWorldTimeMinutes(fresh.worldTimeMinutes);
    setWeather('clear');
    setFuelScarcityActive(false);
    setAdCampaigns(INITIAL_AD_CAMPAIGNS.map((c) => ({ ...c })));
    setSparePartsInventory(createInitialSparePartsInventory());
    setCargoContracts(INITIAL_CARGO_CONTRACTS.map((c) => ({ ...c })));
    setPhase('character_setup');
  }, [player.playerId, player.displayName]);

  const handleConfirmDriver = useCallback(
    (configuredDriver: DriverCustomization) => {
      setDriver(configuredDriver);
      setPhase('playing');
      // Career starts with ₦480,000 and NO free vehicle — open Dealership so player buys their first Keke Napep!
      setHubTab('garage');
      setHubOpen(true);
      void persistCareer({ driver: configuredDriver });
    },
    [persistCareer],
  );

  const handlePurchaseVehicle = useCallback(
    (classId: VehicleClassId) => {
      const timeLabel = formatWorldClock(worldTimeRef.current);
      const res = purchaseVehicleTransaction(economy, ownedVehicles, classId, timeLabel);
      if (!res.ok || !res.purchasedVehicle) {
        return { ok: false, message: res.reason || 'Unable to complete purchase.' };
      }
      setEconomy(res.economy);
      setOwnedVehicles(res.ownedVehicles);
      setActiveVehicleInstanceId(res.purchasedVehicle.instanceId);
      void persistCareer({
        economy: res.economy,
        ownedVehicles: res.ownedVehicles,
        activeVehicleInstanceId: res.purchasedVehicle.instanceId,
      });
      showToast(
        `Purchased ${VEHICLE_SPECS[classId].name} (${res.purchasedVehicle.plateNumber})! Ready to drive.`,
      );
      return {
        ok: true,
        message: `Purchased ${VEHICLE_SPECS[classId].name} (${res.purchasedVehicle.plateNumber}). Close Operations to start driving!`,
      };
    },
    [economy, ownedVehicles, persistCareer, showToast],
  );

  const handleOpenHub = useCallback((requestedTab?: string) => {
    const resolved: HubTabId =
      requestedTab && VALID_HUB_TABS.includes(requestedTab as HubTabId)
        ? (requestedTab as HubTabId)
        : 'garage';
    setBoardingDeskOpen(false);
    setServiceDeskOpen(false);
    setAutoShopOpen(false);
    setPartsShopOpen(false);
    setHubTab(resolved);
    setHubOpen(true);
  }, []);

  // Roadside Mechanic Servicing, Automobile Shop & Automobile Parts Shop Handlers
  const handleCompleteWorkshopService = useCallback(
    (serviceKind: MechanicServiceKind, workshop: MechanicWorkshopData, costNaira: number) => {
      if (!activeVehicle) return;
      const timeLabel = formatWorldClock(worldTimeRef.current);
      const res = recordOperatingExpense(
        economy,
        costNaira,
        'repair',
        `${workshop.name} — ${serviceKind.replace(/_/g, ' ')}`,
        timeLabel,
        true,
      );
      if (!res.ok) {
        showToast(res.reason || 'Insufficient funds for workshop service.');
        return;
      }
      const { updatedVehicle } = applyMechanicServiceToVehicle({
        vehicle: activeVehicle,
        serviceKind,
        workshop,
        currentDay: economy.currentDay,
        costNaira,
      });
      const nextVehicles = ownedVehicles.map((v) =>
        v.instanceId === activeVehicle.instanceId ? updatedVehicle : v,
      );
      setEconomy(res.economy);
      setOwnedVehicles(nextVehicles);
      engineRef.current?.playEngineRevTuneSfx();
      void persistCareer({ economy: res.economy, ownedVehicles: nextVehicles });
      showToast(
        `${workshop.mechanicName} completed ${serviceKind.replace(/_/g, ' ')} for ₦${costNaira.toLocaleString()}!`,
      );
    },
    [activeVehicle, economy, ownedVehicles, persistCareer, showToast],
  );

  const handleRoadsidePatch = useCallback(
    (workshop: MechanicWorkshopData, costNaira: number) => {
      if (!activeVehicle) return;
      const timeLabel = formatWorldClock(worldTimeRef.current);
      const res = recordOperatingExpense(
        economy,
        costNaira,
        'repair',
        `Roadside mechanic patch (${workshop.name})`,
        timeLabel,
        true,
      );
      if (!res.ok) {
        showToast(res.reason || 'Insufficient funds for roadside patch.');
        return;
      }
      const { updatedVehicle } = applyRoadsideAssistToVehicle({
        vehicle: activeVehicle,
        mode: 'emergency_patch',
        nearestWorkshop: workshop,
        currentDay: economy.currentDay,
        costNaira,
      });
      const nextVehicles = ownedVehicles.map((v) =>
        v.instanceId === activeVehicle.instanceId ? updatedVehicle : v,
      );
      setEconomy(res.economy);
      setOwnedVehicles(nextVehicles);
      engineRef.current?.playMechanicWrenchSfx();
      window.setTimeout(() => engineRef.current?.playEngineRevTuneSfx(), 260);
      void persistCareer({ economy: res.economy, ownedVehicles: nextVehicles });
      showToast(`Mobile mechanic from ${workshop.name} patched engine & cooling!`);
    },
    [activeVehicle, economy, ownedVehicles, persistCareer, showToast],
  );

  const handleRoadsideFuelDelivery = useCallback(
    (workshop: MechanicWorkshopData, liters: number, costNaira: number) => {
      if (!activeVehicle) return;
      const timeLabel = formatWorldClock(worldTimeRef.current);
      const res = recordOperatingExpense(
        economy,
        costNaira,
        'fuel',
        `Emergency roadside jerrycan (${liters}L from ${workshop.name})`,
        timeLabel,
        true,
      );
      if (!res.ok) {
        showToast(res.reason || 'Insufficient funds for roadside fuel.');
        return;
      }
      const { updatedVehicle } = applyRoadsideAssistToVehicle({
        vehicle: activeVehicle,
        mode: 'jerrycan_fuel',
        nearestWorkshop: workshop,
        currentDay: economy.currentDay,
        costNaira,
        litersDelivered: liters,
      });
      const nextVehicles = ownedVehicles.map((v) =>
        v.instanceId === activeVehicle.instanceId ? updatedVehicle : v,
      );
      setEconomy(res.economy);
      setOwnedVehicles(nextVehicles);
      engineRef.current?.playFuelPumpGlugSfx();
      void persistCareer({ economy: res.economy, ownedVehicles: nextVehicles });
      showToast(`Delivered +${liters}L emergency petrol for ₦${costNaira.toLocaleString()}.`);
    },
    [activeVehicle, economy, ownedVehicles, persistCareer, showToast],
  );

  const handleTowToBay = useCallback(
    (workshop: MechanicWorkshopData, costNaira: number) => {
      const timeLabel = formatWorldClock(worldTimeRef.current);
      let nextEcon = economy;
      if (costNaira > 0) {
        const res = recordOperatingExpense(
          economy,
          costNaira,
          'repair',
          `Tow truck recovery to ${workshop.name}`,
          timeLabel,
          true,
        );
        if (!res.ok) {
          showToast(res.reason || 'Insufficient funds for tow recovery.');
          return;
        }
        nextEcon = res.economy;
        setEconomy(nextEcon);
      }
      engineRef.current?.teleportToMechanicBay(workshop.id);
      setForcedWorkshopId(workshop.id);
      void persistCareer({ economy: nextEcon });
      showToast(
        costNaira > 0
          ? `Towed into ${workshop.name} service bay for ₦${costNaira.toLocaleString()}.`
          : `Pulled directly into ${workshop.name} service bay!`,
      );
    },
    [economy, persistCareer, showToast],
  );

  const handleSetGpsToWorkshop = useCallback(
    (workshop: MechanicWorkshopData) => {
      const targetNodeId = getWorkshopNearestRoadNodeId(workshop);
      const fromNodeId = findNearestLocation(telemetry.playerX, telemetry.playerZ).nearestNode.id;
      const route = computeRoutePlan({
        fromNodeId,
        toNodeId: targetNodeId,
        vehicleClass: activeVehicle?.classId || 'keke_napep',
        weather,
        rushHourMultiplier: 1.0,
      });
      if (route) {
        setActiveRoute(route);
      }
      setServiceDeskOpen(false);
      showToast(`GPS locked to ${workshop.name} (${workshop.district.toUpperCase()}).`);
    },
    [activeVehicle?.classId, showToast, telemetry.playerX, telemetry.playerZ, weather],
  );

  const handleUseBootPart = useCallback(
    (partId: SparePartItemId) => {
      if (!activeVehicle) {
        showToast('Get into an owned vehicle before fitting spare parts.');
        return;
      }
      const res = useSparePartOnVehicle({
        vehicle: activeVehicle,
        inventory: sparePartsInventory,
        partId,
        currentDay: economy.currentDay,
      });
      if (!res.ok) {
        showToast(res.reason || 'Could not apply spare part.');
        return;
      }
      const nextVehicles = ownedVehicles.map((v) =>
        v.instanceId === activeVehicle.instanceId ? res.updatedVehicle : v,
      );
      setOwnedVehicles(nextVehicles);
      setSparePartsInventory(res.updatedInventory);
      if (partId === 'fuel_jerrycan_10l') {
        engineRef.current?.playFuelPumpGlugSfx();
      } else {
        engineRef.current?.playMechanicWrenchSfx();
      }
      void persistCareer({
        ownedVehicles: nextVehicles,
        sparePartsInventory: res.updatedInventory,
      });
      showToast(res.summary || 'Applied spare part to vehicle.');
    },
    [activeVehicle, economy.currentDay, ownedVehicles, persistCareer, showToast, sparePartsInventory],
  );

  const handleBuySparePart = useCallback(
    (partId: SparePartItemId, priceNaira: number, shop: AutoPartsShopData) => {
      const part = SPARE_PARTS_CATALOG.find((p) => p.id === partId);
      if (!part) return;
      const timeLabel = formatWorldClock(worldTimeRef.current);
      const res = recordOperatingExpense(
        economy,
        priceNaira,
        'parts',
        `Bought ${part.name} at ${shop.name}`,
        timeLabel,
        true,
      );
      if (!res.ok) {
        showToast(res.reason || 'Insufficient funds to buy spare part.');
        return;
      }
      const nextInv: SparePartsInventory = {
        ...sparePartsInventory,
        [partId]: (sparePartsInventory[partId] || 0) + 1,
      };
      setEconomy(res.economy);
      setSparePartsInventory(nextInv);
      engineRef.current?.playChangeCoinsSfx();
      void persistCareer({ economy: res.economy, sparePartsInventory: nextInv });
      showToast(`Loaded ${part.name} into vehicle boot (₦${priceNaira.toLocaleString()}).`);
    },
    [economy, persistCareer, showToast, sparePartsInventory],
  );

  const handleBuyAndInstallUpgrade = useCallback(
    (upgradeId: VehicleUpgradeId, priceNaira: number, shop: AutoPartsShopData) => {
      if (!activeVehicle) {
        showToast('Purchase and select a vehicle first to install upgrades.');
        return;
      }
      const upg = VEHICLE_UPGRADES_CATALOG.find((u) => u.id === upgradeId);
      if (!upg) return;
      if ((activeVehicle.installedUpgrades || []).includes(upgradeId)) {
        showToast(`${upg.name} is already installed on this vehicle.`);
        return;
      }
      const timeLabel = formatWorldClock(worldTimeRef.current);
      const res = recordOperatingExpense(
        economy,
        priceNaira,
        'parts',
        `Installed ${upg.name} at ${shop.name}`,
        timeLabel,
        true,
      );
      if (!res.ok) {
        showToast(res.reason || 'Insufficient funds for upgrade.');
        return;
      }
      const installed = installVehicleUpgrade({
        vehicle: activeVehicle,
        upgradeId,
        shop,
        currentDay: economy.currentDay,
        costNaira: priceNaira,
      });
      if (!installed.ok) {
        showToast(installed.reason || 'Could not install upgrade.');
        return;
      }
      const nextVehicles = ownedVehicles.map((v) =>
        v.instanceId === activeVehicle.instanceId ? installed.updatedVehicle : v,
      );
      setEconomy(res.economy);
      setOwnedVehicles(nextVehicles);
      engineRef.current?.playMechanicWrenchSfx();
      window.setTimeout(() => engineRef.current?.playEngineRevTuneSfx(), 240);
      void persistCareer({ economy: res.economy, ownedVehicles: nextVehicles });
      showToast(`Installed ${upg.name} (${upg.effectSummary})!`);
    },
    [activeVehicle, economy, ownedVehicles, persistCareer, showToast],
  );

  const handleSellVehicle = useCallback(
    (vehicleInstanceId: string, salePriceNaira: number, dealership: AutoDealershipData) => {
      const target = ownedVehicles.find((v) => v.instanceId === vehicleInstanceId);
      if (!target) return;
      const timeLabel = formatWorldClock(worldTimeRef.current);
      const res = sellVehicleTransaction(
        economy,
        ownedVehicles,
        vehicleInstanceId,
        salePriceNaira,
        dealership.name,
        timeLabel,
      );
      if (!res.ok) {
        showToast(res.reason || 'Could not sell vehicle.');
        return;
      }
      const nextActiveId =
        activeVehicleInstanceId === vehicleInstanceId
          ? res.ownedVehicles[0]?.instanceId || null
          : activeVehicleInstanceId;
      setEconomy(res.economy);
      setOwnedVehicles(res.ownedVehicles);
      setActiveVehicleInstanceId(nextActiveId);
      if (activeVehicleInstanceId === vehicleInstanceId) {
        setPassengers([]);
      }
      engineRef.current?.playChangeCoinsSfx();
      void persistCareer({
        economy: res.economy,
        ownedVehicles: res.ownedVehicles,
        activeVehicleInstanceId: nextActiveId,
      });
      showToast(
        `Sold ${VEHICLE_SPECS[target.classId].name} (${target.plateNumber}) at ${dealership.name} for ₦${salePriceNaira.toLocaleString()}!`,
      );
    },
    [activeVehicleInstanceId, economy, ownedVehicles, persistCareer, showToast],
  );

  const handleSetGpsToDealership = useCallback(
    (dealership: AutoDealershipData) => {
      const targetNodeId = getShopNearestRoadNodeId(dealership.district);
      const fromNodeId = findNearestLocation(telemetry.playerX, telemetry.playerZ).nearestNode.id;
      const route = computeRoutePlan({
        fromNodeId,
        toNodeId: targetNodeId,
        vehicleClass: activeVehicle?.classId || 'keke_napep',
        weather,
        rushHourMultiplier: 1.0,
      });
      if (route) setActiveRoute(route);
      setAutoShopOpen(false);
      showToast(`GPS locked to ${dealership.name}.`);
    },
    [activeVehicle?.classId, showToast, telemetry.playerX, telemetry.playerZ, weather],
  );

  const handleVisitDealership = useCallback(
    (dealership: AutoDealershipData) => {
      engineRef.current?.teleportToAutoShop(dealership.id);
      setActiveDealershipId(dealership.id);
      showToast(`Arrived at ${dealership.name} showroom forecourt.`);
    },
    [showToast],
  );

  const handleSetGpsToPartsShop = useCallback(
    (shop: AutoPartsShopData) => {
      const targetNodeId = getShopNearestRoadNodeId(shop.district);
      const fromNodeId = findNearestLocation(telemetry.playerX, telemetry.playerZ).nearestNode.id;
      const route = computeRoutePlan({
        fromNodeId,
        toNodeId: targetNodeId,
        vehicleClass: activeVehicle?.classId || 'keke_napep',
        weather,
        rushHourMultiplier: 1.0,
      });
      if (route) setActiveRoute(route);
      setPartsShopOpen(false);
      showToast(`GPS locked to ${shop.name}.`);
    },
    [activeVehicle?.classId, showToast, telemetry.playerX, telemetry.playerZ, weather],
  );

  const handleVisitPartsShop = useCallback(
    (shop: AutoPartsShopData) => {
      engineRef.current?.teleportToPartsShop(shop.id);
      setActivePartsShopId(shop.id);
      showToast(`Pulled up at ${shop.name} spare parts depot.`);
    },
    [showToast],
  );

  const handleClearAdCampaign = useCallback(
    (billboardId: string) => {
      const next = adCampaigns.filter((c) => c.billboardId !== billboardId);
      setAdCampaigns(next);
      void persistCareer({ adCampaigns: next });
      showToast('Ad slot cleared — live billboard now shows "PLACE YOUR ADVERTS HERE".');
    },
    [adCampaigns, persistCareer, showToast],
  );

  // Interactive Boarding & Conductor Fare Desk Handlers
  const handleBoardSpecificPassenger = useCallback(
    (worldPassengerId: string) => {
      const ok = engineRef.current?.boardSpecificPassenger(worldPassengerId);
      if (ok) {
        showToast('Passenger walking to door — collect their fare once seated!');
      }
    },
    [showToast],
  );

  const handleBoardAllAtStop = useCallback(() => {
    const count = engineRef.current?.beginBoardingAtCurrentStop() || 0;
    if (count > 0) {
      setBoardingDeskTab('fares');
      showToast(`${count} commuter${count === 1 ? '' : 's'} boarding — switch to Fare & Tickets to issue tickets.`);
    } else {
      showToast('No seats available or no commuters ready at this stop.');
    }
  }, [showToast]);

  const handleConductorCallout = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const added = engine.summonCommutersAtNearestStop();
    const timeLabel = formatWorldClock(worldTimeRef.current);
    const destPreview =
      telemetry.activeRoute?.destinationName ||
      telemetry.waitingCommuters[0]?.destinationName ||
      'Maryland / Yaba';
    const { conductorLine, reaction } = buildRouteCalloutReaction({
      stopName: telemetry.nearestStopName,
      destinationPreview: destPreview,
      conductor: hiredConductorRef.current,
      waitingCount: telemetry.waitingAtNearbyStop + added,
      timeLabel,
    });
    engine.sayConductor(conductorLine);
    pushCrowdReaction(reaction);
    if (added > 0) {
      showToast(`Route callout drew ${added} fresh commuter${added === 1 ? '' : 's'} to ${telemetry.nearestStopName}!`);
    }
  }, [
    pushCrowdReaction,
    showToast,
    telemetry.activeRoute?.destinationName,
    telemetry.nearestStopName,
    telemetry.waitingAtNearbyStop,
    telemetry.waitingCommuters,
  ]);

  const handleCollectFare = useCallback(
    (passengerId: string, mode: 'issue_exact' | 'ask_small_money' | 'short_change') => {
      const target = passengersRef.current.find((p) => p.id === passengerId);
      if (!target) return;
      const timeLabel = formatWorldClock(worldTimeRef.current);
      const seq = ticketSeqRef.current;
      const result = evaluateFareCollectionAction({
        passenger: target,
        mode,
        originName: NODE_MAP[target.originNodeId]?.name || telemetry.nearestStopName,
        timeLabel,
        ticketSequence: seq,
        conductor: hiredConductorRef.current,
      });

      setPassengers((prev) =>
        prev.map((p) => (p.id === passengerId ? result.updatedPassenger : p)),
      );
      pushCrowdReaction(result.reaction);

      if (result.ok && result.ticket) {
        ticketSeqRef.current += 1;
        setTotalTicketsIssued((n) => n + 1);
        setLastIssuedTicket(result.ticket);
        setEconomy((prev) =>
          recordFareCollection(
            prev,
            result.fareCollectedNaira,
            `Ticket #${result.ticket!.ticketNumber} (${target.name} → ${target.destinationName})`,
            timeLabel,
            0,
          ),
        );
        if (duelRef.current && duelRef.current.status === 'active') {
          setDuelState((prev) =>
            prev
              ? { ...prev, playerEarningsNaira: prev.playerEarningsNaira + result.fareCollectedNaira }
              : prev,
          );
        }

        // Layered Audio Feedback: Ticket punch/tear -> change coins -> passenger crowd reaction
        engineRef.current?.playTicketIssueSfx();
        if (result.changeGivenNaira > 0) {
          window.setTimeout(() => engineRef.current?.playChangeCoinsSfx(), 110);
        }
        window.setTimeout(
          () => engineRef.current?.playCrowdReactionSfx(result.reaction.sentiment),
          210,
        );
      } else {
        engineRef.current?.playCrowdReactionSfx(result.reaction.sentiment);
        if (result.reason) showToast(result.reason);
      }
    },
    [pushCrowdReaction, showToast, telemetry.nearestStopName],
  );

  const handleCollectAllFares = useCallback(() => {
    const unpaid = passengersRef.current.filter((p) => !p.farePaid);
    if (unpaid.length === 0) return;

    const timeLabel = formatWorldClock(worldTimeRef.current);
    let totalCollected = 0;
    let totalChangeGiven = 0;
    let totalMoodDelta = 0;
    let latestTicket: IssuedTicketRecord | null = null;
    const updatedMap = new Map<string, ActivePassenger>();

    for (const pax of unpaid) {
      const seq = ticketSeqRef.current;
      const res = evaluateFareCollectionAction({
        passenger: pax,
        mode: 'issue_exact',
        originName: NODE_MAP[pax.originNodeId]?.name || telemetry.nearestStopName,
        timeLabel,
        ticketSequence: seq,
        conductor: hiredConductorRef.current,
      });
      if (res.ok && res.ticket) {
        ticketSeqRef.current += 1;
        totalCollected += res.fareCollectedNaira;
        totalChangeGiven += res.changeGivenNaira;
        totalMoodDelta += res.moodDelta;
        latestTicket = res.ticket;
        updatedMap.set(pax.id, res.updatedPassenger);
      }
    }

    if (updatedMap.size === 0) return;

    setPassengers((prev) => prev.map((p) => updatedMap.get(p.id) || p));
    setTotalTicketsIssued((n) => n + updatedMap.size);
    if (latestTicket) setLastIssuedTicket(latestTicket);
    setEconomy((prev) =>
      recordFareCollection(
        prev,
        totalCollected,
        `Issued ${updatedMap.size} transit tickets (${telemetry.currentDistrictName})`,
        timeLabel,
        0,
      ),
    );
    if (duelRef.current && duelRef.current.status === 'active') {
      setDuelState((prev) =>
        prev ? { ...prev, playerEarningsNaira: prev.playerEarningsNaira + totalCollected } : prev,
      );
    }

    pushCrowdReaction({
      id: `batch_${Date.now().toString(36)}`,
      speakerName: `${updatedMap.size} Passengers`,
      text: `"Sharp conductor! All ${updatedMap.size} tickets issued — ₦${totalCollected.toLocaleString()} settled!"`,
      sentiment: 'cheer',
      moodDelta: Math.min(12, totalMoodDelta),
      timeLabel,
    });

    // Staggered ticket tear + coin + crowd cheer SFX
    engineRef.current?.playTicketIssueSfx();
    if (totalChangeGiven > 0) {
      window.setTimeout(() => engineRef.current?.playChangeCoinsSfx(), 130);
    }
    window.setTimeout(() => engineRef.current?.playCrowdReactionSfx('cheer'), 250);
  }, [pushCrowdReaction, telemetry.currentDistrictName, telemetry.nearestStopName]);

  const handleAlightSpecificPassenger = useCallback((passengerId: string) => {
    engineRef.current?.alightSpecificPassenger(passengerId);
  }, []);

  const handleAlightAtStop = useCallback(() => {
    const alighted = engineRef.current?.alightPassengersForStop(telemetry.nearestStopId) || [];
    if (alighted.length > 0) {
      showToast(`${alighted.length} passenger(s) alighted safely at ${telemetry.nearestStopName}.`);
    }
  }, [showToast, telemetry.nearestStopId, telemetry.nearestStopName]);

  const handleCycleWeather = useCallback(() => {
    const order: WeatherType[] = ['clear', 'overcast', 'light_rain', 'heavy_rain'];
    setWeather((w) => {
      const next = order[(order.indexOf(w) + 1) % order.length];
      showToast(`Lagos Weather: ${next.replace('_', ' ').toUpperCase()}`);
      return next;
    });
  }, [showToast]);

  const handleAdvanceTimePreset = useCallback(() => {
    // Cycle between Morning Rush (08:30), Lagos Twilight (18:10), and Lagos Night (21:30)
    setWorldTimeMinutes((m) => {
      if (m < 17 * 60) {
        showToast('Lagos Twilight (18:10) — Golden dusk & commuter surge');
        return 18 * 60 + 10;
      }
      if (m < 20 * 60) {
        showToast('Lagos Night (21:30) — Headlights, streetlamps & lit billboards');
        return 21 * 60 + 30;
      }
      showToast('Lagos Morning Rush (08:30) — High commuter demand');
      return 8 * 60 + 30;
    });
  }, [showToast]);

  const handleMixamoAssetLoaded = useCallback(
    (payload: {
      object: THREE.Object3D;
      animations: THREE.AnimationClip[];
      report: MixamoInspectionReport;
    }) => {
      const engine = engineRef.current;
      if (!engine) return 'Engine not initialized.';
      if (!payload.report.isAnimationOnly && payload.report.hasSkinnedMesh) {
        const clips: Partial<Record<AnimationActionKey, THREE.AnimationClip>> = {};
        if (payload.animations[0]) {
          clips[inferMixamoActionFromName(payload.report.fileName)] = payload.animations[0];
          if (!clips.idle) clips.idle = payload.animations[0];
        }
        engine.applyMixamoDriver(payload.object, payload.report, clips);
        showToast(`Loaded Mixamo character "${payload.report.fileName}" live as your 3D Driver!`);
        return `Attached skinned character "${payload.report.fileName}" to Player Driver rig (${payload.report.matchedCoreBones}/20 Mixamo bones).`;
      }
      if (payload.animations.length > 0) {
        const actionKey = inferMixamoActionFromName(payload.report.fileName);
        const bound = engine.bindMixamoClipToDriver(actionKey, payload.animations[0]);
        return bound
          ? `Retargeted animation "${payload.report.fileName}" → "${actionKey}" on active Mixamo driver.`
          : `Inspected animation "${payload.report.fileName}" (${actionKey}). Upload a skinned Mixamo character first to preview live.`;
      }
      return `Inspected ${payload.report.fileName} (${payload.report.boneCount} bones).`;
    },
    [showToast],
  );

  // Current nearest road node for route planning
  const nearestNodeId = useMemo(
    () => findNearestLocation(telemetry.playerX, telemetry.playerZ).nearestNode.id,
    [telemetry.playerX, telemetry.playerZ],
  );

  return (
    <div
      className={`trc-danfo-root relative w-full h-full min-h-[540px] overflow-hidden select-none bg-[#0d1117] text-neutral-100 ${className}`}
      data-phase={phase}
    >
      {/* Isolated Full-Bleed Three.js WebGL Mount Container */}
      <div ref={canvasHostRef} className="absolute inset-0 w-full h-full" />

      {/* 1. TITLE SCREEN */}
      {phase === 'title' && (
        <TitleScreen
          player={player}
          bridgeMode={bridge.mode}
          hasSavedCareer={Boolean(savedCareer)}
          savedSummary={
            savedCareer
              ? {
                  day: savedCareer.economy.currentDay,
                  vehiclesCount: savedCareer.ownedVehicles.length,
                  bankedNaira: savedCareer.economy.bankedSavings,
                }
              : undefined
          }
          onContinueCareer={handleContinueCareer}
          onStartNewCareer={handleStartNewCareer}
          onEnterSpectator={() => {
            engineRef.current?.unlockAudio();
            setPhase('spectating');
          }}
        />
      )}

      {/* 2. DRIVER CUSTOMISATION MODAL */}
      {phase === 'character_setup' && (
        <DriverSetupModal
          initialDriver={driver}
          startingCapitalNaira={CAREER_STARTING_CAPITAL_NAIRA}
          onConfirm={handleConfirmDriver}
          onBack={() => setPhase('title')}
        />
      )}

      {/* 3. DRIVING HUD (PLAYING) */}
      {phase === 'playing' && (
        <DrivingHUD
          telemetry={telemetry}
          economy={economy}
          activeVehicle={activeVehicle}
          muted={settings.muted}
          showMinimap={settings.showMinimap}
          showSubtitles={settings.showConductorSubtitles}
          useTouchControls={settings.useTouchControls}
          boardingDeskOpen={boardingDeskOpen}
          serviceDeskOpen={serviceDeskOpen}
          autoShopOpen={autoShopOpen}
          partsShopOpen={partsShopOpen}
          unpaidFareCount={passengers.filter((p) => !p.farePaid).length}
          passengersCount={passengers.length}
          onToggleBoardingDesk={() => {
            engineRef.current?.unlockAudio();
            setHubOpen(false);
            setServiceDeskOpen(false);
            setAutoShopOpen(false);
            setPartsShopOpen(false);
            setBoardingDeskOpen((open) => !open);
          }}
          onToggleServiceDesk={() => {
            engineRef.current?.unlockAudio();
            setHubOpen(false);
            setBoardingDeskOpen(false);
            setAutoShopOpen(false);
            setPartsShopOpen(false);
            setForcedWorkshopId(null);
            setServiceDeskOpen((open) => !open);
          }}
          onToggleAutoShop={() => {
            engineRef.current?.unlockAudio();
            setHubOpen(false);
            setBoardingDeskOpen(false);
            setServiceDeskOpen(false);
            setPartsShopOpen(false);
            setActiveDealershipId(null);
            setAutoShopOpen((open) => !open);
          }}
          onTogglePartsShop={() => {
            engineRef.current?.unlockAudio();
            setHubOpen(false);
            setBoardingDeskOpen(false);
            setServiceDeskOpen(false);
            setAutoShopOpen(false);
            setActivePartsShopId(null);
            setPartsShopOpen((open) => !open);
          }}
          onToggleMute={() => setSettings((s) => ({ ...s, muted: !s.muted }))}
          onCycleCamera={() => {
            const next = engineRef.current?.cycleCameraMode();
            if (next) showToast(`Camera: ${next.toUpperCase()}`);
          }}
          onOpenHub={handleOpenHub}
          onPause={() => setPhase('paused')}
          onInteract={() => {
            if (telemetry.nearbyInteractable) {
              handleWorldInteract(telemetry.nearbyInteractable);
            }
          }}
          onHorn={() => engineRef.current?.triggerHorn()}
          onToggleOnFoot={() => engineRef.current?.toggleOnFoot()}
          onTouchInput={(input) => engineRef.current?.setTouchInput(input)}
          onCycleWeather={handleCycleWeather}
          onAdvanceTimePreset={handleAdvanceTimePreset}
        />
      )}

      {/* 3b. INTERACTIVE PASSENGER BOARDING & CONDUCTOR FARE COLLECTION HUD OVERLAY */}
      {phase === 'playing' &&
        boardingDeskOpen &&
        !hubOpen &&
        !activeEncounter &&
        !serviceDeskOpen &&
        !autoShopOpen &&
        !partsShopOpen && (
          <BoardingFareOverlay
            activeTab={boardingDeskTab}
            onTabChange={setBoardingDeskTab}
            onClose={() => setBoardingDeskOpen(false)}
            activeVehicle={activeVehicle}
            hiredConductor={hiredConductor}
            nearestStopId={telemetry.nearestStopId}
            nearestStopName={telemetry.nearestStopName}
            distanceToNearestStopM={telemetry.distanceToNearestStopM}
            speedKmh={telemetry.speedKmh}
            waitingCommuters={telemetry.waitingCommuters}
            passengers={passengers}
            cabinMoodScore={cabinMoodScore}
            lastIssuedTicket={lastIssuedTicket}
            totalTicketsIssued={totalTicketsIssued}
            crowdReactions={crowdReactions}
            onBoardPassenger={handleBoardSpecificPassenger}
            onBoardAll={handleBoardAllAtStop}
            onConductorCallout={handleConductorCallout}
            onCollectFare={handleCollectFare}
            onCollectAllFares={handleCollectAllFares}
            onAlightPassenger={handleAlightSpecificPassenger}
            onAlightAtStop={handleAlightAtStop}
          />
        )}

      {/* 3c. ROADSIDE MECHANIC REPAIR SHOP & SERVICING STATION MODAL ([M] or Bay [E]) */}
      {phase === 'playing' && serviceDeskOpen && !hubOpen && !activeEncounter && (
        <RoadsideMechanicModal
          activeVehicle={activeVehicle}
          economy={economy}
          sparePartsInventory={sparePartsInventory}
          playerX={telemetry.playerX}
          playerZ={telemetry.playerZ}
          rpmRatio={telemetry.rpmRatio}
          speedKmh={telemetry.speedKmh}
          forcedWorkshopId={forcedWorkshopId}
          onClose={() => {
            setServiceDeskOpen(false);
            setForcedWorkshopId(null);
          }}
          onCompleteWorkshopService={handleCompleteWorkshopService}
          onRoadsidePatch={handleRoadsidePatch}
          onRoadsideFuelDelivery={handleRoadsideFuelDelivery}
          onTowToBay={handleTowToBay}
          onSetGpsToWorkshop={handleSetGpsToWorkshop}
          onUseBootPart={handleUseBootPart}
          onOpenPartsShop={() => {
            setServiceDeskOpen(false);
            setActivePartsShopId(null);
            setPartsShopOpen(true);
          }}
          onPlayWrenchSfx={() => engineRef.current?.playMechanicWrenchSfx()}
        />
      )}

      {/* 3d. AUTOMOBILE DEALERSHIP SHOP MODAL ([G] or Showroom [E]) */}
      {phase === 'playing' && autoShopOpen && !hubOpen && !activeEncounter && (
        <AutoShopModal
          dealershipId={activeDealershipId}
          economy={economy}
          ownedVehicles={ownedVehicles}
          activeVehicle={activeVehicle}
          playerX={telemetry.playerX}
          playerZ={telemetry.playerZ}
          onClose={() => {
            setAutoShopOpen(false);
            setActiveDealershipId(null);
          }}
          onBuyVehicle={handlePurchaseVehicle}
          onSellVehicle={handleSellVehicle}
          onSelectActiveVehicle={(id) => {
            setActiveVehicleInstanceId(id);
            setPassengers([]);
            showToast('Switched active commercial fleet vehicle.');
          }}
          onSetGpsToDealership={handleSetGpsToDealership}
          onVisitDealership={handleVisitDealership}
        />
      )}

      {/* 3e. AUTOMOBILE SPARE PARTS & UPGRADES SHOP MODAL ([U] or Depot [E]) */}
      {phase === 'playing' && partsShopOpen && !hubOpen && !activeEncounter && (
        <AutoPartsShopModal
          shopId={activePartsShopId}
          economy={economy}
          activeVehicle={activeVehicle}
          sparePartsInventory={sparePartsInventory}
          playerX={telemetry.playerX}
          playerZ={telemetry.playerZ}
          onClose={() => {
            setPartsShopOpen(false);
            setActivePartsShopId(null);
          }}
          onBuySparePart={handleBuySparePart}
          onUseBootPart={handleUseBootPart}
          onBuyAndInstallUpgrade={handleBuyAndInstallUpgrade}
          onSetGpsToShop={handleSetGpsToPartsShop}
          onVisitShop={handleVisitPartsShop}
        />
      )}

      {/* 4. SPECTATOR OVERLAY BAR */}
      {phase === 'spectating' && (
        <div className="absolute top-4 inset-x-4 z-20 flex items-center justify-between gap-3 pointer-events-none">
          <div
            className="px-4 py-2.5 rounded border border-white/15 pointer-events-auto flex items-center gap-3 text-xs"
            style={{ backgroundColor: 'rgba(14, 16, 20, 0.92)' }}
          >
            <span className="font-display text-base font-extrabold uppercase text-[#f4b806]">
              Spectating Lagos Traffic
            </span>
            <span className="text-neutral-300">
              {telemetry.currentDistrictName} · {telemetry.worldTimeLabel}
            </span>
            <button
              type="button"
              onClick={() => setSpectatorSessionIndex((i) => (i + 1) % 3)}
              className="px-2.5 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-100 font-semibold cursor-pointer"
            >
              Switch Driver Camera
            </button>
          </div>
          <button
            type="button"
            onClick={() => setPhase(ownedVehicles.length > 0 ? 'playing' : 'title')}
            className="pointer-events-auto px-4 py-2 rounded bg-[#f4b806] hover:bg-[#ffca28] text-neutral-950 font-bold text-xs cursor-pointer"
          >
            Exit Spectator Mode
          </button>
        </div>
      )}

      {/* 5. CONTEXTUAL ENCOUNTER MODAL (Agbero, Group Offer, Robbery, LASTMA, Fuel, Mechanic) */}
      {phase === 'playing' && activeEncounter && (
        <EncounterModal
          encounter={activeEncounter}
          economy={economy}
          activeVehicle={activeVehicle}
          hiredConductor={hiredConductor}
          fuelStation={
            activeEncounter.kind === 'fuel_station'
              ? FUEL_STATIONS.find((s) => s.id === activeEncounter.stationId)
              : undefined
          }
          mechanic={
            activeEncounter.kind === 'mechanic'
              ? MECHANIC_WORKSHOPS.find((m) => m.id === activeEncounter.workshopId)
              : undefined
          }
          fuelScarcityActive={fuelScarcityActive}
          passengersCount={passengers.length}
          onClose={() => setActiveEncounter(null)}
          onAgberoPay={(amount) => {
            const timeLabel = formatWorldClock(worldTimeRef.current);
            const res = recordOperatingExpense(
              economy,
              amount,
              'agbero',
              `Agbero park ticket at ${activeEncounter.kind === 'agbero' ? activeEncounter.locationName : 'Lagos Park'}`,
              timeLabel,
            );
            setEconomy(res.economy);
            setActiveEncounter(null);
            showToast(
              res.ok
                ? `Paid ₦${amount.toLocaleString()} loading ticket. Park cleared.`
                : res.reason || 'Insufficient funds.',
            );
          }}
          onAgberoNegotiate={() => {
            if (activeEncounter.kind !== 'agbero') return;
            setActiveEncounter({
              ...activeEncounter,
              negotiated: true,
              message: `${hiredConductor ? hiredConductor.nickname : 'You'} bargained the levy down to ₦${activeEncounter.negotiatedNaira.toLocaleString()}.`,
            });
          }}
          onAgberoRefuse={() => {
            setActiveEncounter(null);
            if (activeVehicle) {
              setOwnedVehicles((prev) =>
                prev.map((v) =>
                  v.instanceId === activeVehicle.instanceId
                    ? { ...v, condition: Math.max(20, v.condition - 6) }
                    : v,
                ),
              );
            }
            showToast('Pulled off without paying! Agberos banged the vehicle body (-6% condition).');
          }}
          onGroupAccept={() => {
            if (activeEncounter.kind !== 'group_offer' || !activeVehicle) return;
            const offer = activeEncounter.offer;
            const destNode = NODE_MAP[offer.destinationNodeId];
            const check = evaluateGroupPickupEligibility({
              groupSize: offer.groupSize,
              vehicleClass: activeVehicle.classId,
              currentOccupancy: passengers.length,
              destinationIsIslandRestricted: Boolean(destNode?.isIslandRestricted),
            });
            if (!check.eligible) {
              showToast(check.reason || 'Group cannot board.');
              setActiveEncounter(null);
              return;
            }
            const timeLabel = formatWorldClock(worldTimeRef.current);
            const perHead = Math.round(offer.offeredTotalFareNaira / offer.groupSize);
            const groupPax: ActivePassenger[] = Array.from({ length: offer.groupSize }, (_, i) => ({
              id: `grp_${offer.id}_p${i}`,
              name: `Charter Passenger ${i + 1}`,
              archetype: 'commuter',
              originNodeId: offer.originNodeId,
              destinationNodeId: offer.destinationNodeId,
              destinationName: offer.destinationName,
              fareNaira: perHead,
              farePaid: true,
              seatIndex: passengers.length + i,
              state: 'seated',
              patience: 100,
              skinTone: '#5c3621',
              shirtColor: '#2c3e50',
              trouserColor: '#1f2937',
              gender: i % 2 === 0 ? 'male' : 'female',
            }));
            setPassengers((prev) => [...prev, ...groupPax]);
            setEconomy((prev) =>
              recordFareCollection(
                prev,
                offer.offeredTotalFareNaira,
                `Group charter (${offer.groupSize} pax) to ${offer.destinationName}`,
                timeLabel,
                0,
              ),
            );
            const route = computeRoutePlan({
              fromNodeId: offer.originNodeId,
              toNodeId: offer.destinationNodeId,
              vehicleClass: activeVehicle.classId,
              weather,
              rushHourMultiplier: 1.0,
            });
            setActiveRoute(route);
            if (offer.willAttemptRobbery) {
              setPendingRobberyArmed(true);
            }
            setActiveEncounter(null);
            showToast(
              `Boarded ${offer.groupSize} charter passengers for ₦${offer.offeredTotalFareNaira.toLocaleString()} → ${offer.destinationName}.`,
            );
          }}
          onGroupDecline={() => {
            setActiveEncounter(null);
            showToast('Declined the passenger group offer.');
          }}
          onRobberyResolve={(choice) => {
            const timeLabel = formatWorldClock(worldTimeRef.current);
            if (choice === 'cooperate') {
              const { economy: nextEcon, stolenNaira } = applyRobberyLoss(
                economy,
                0.85,
                timeLabel,
                'Roadside robbery — cooperated to protect vehicle',
              );
              setEconomy(nextEcon);
              showToast(
                `Lost ₦${stolenNaira.toLocaleString()} from today’s cash. Banked savings (₦${nextEcon.bankedSavings.toLocaleString()}) remained 100% protected!`,
              );
            } else if (choice === 'distract') {
              const success = Math.random() < (hiredConductor ? 0.65 : 0.4);
              const { economy: nextEcon, stolenNaira } = applyRobberyLoss(
                economy,
                success ? 0.25 : 0.95,
                timeLabel,
                success
                  ? 'Roadside robbery — partial escape via distraction'
                  : 'Roadside robbery — distraction failed',
              );
              setEconomy(nextEcon);
              showToast(
                success
                  ? `Distraction worked! Only ₦${stolenNaira.toLocaleString()} taken; Banked savings untouched.`
                  : `Distraction failed! Lost ₦${stolenNaira.toLocaleString()} today’s cash; Banked savings protected.`,
              );
            } else {
              const escaped = Math.random() < 0.55;
              if (escaped) {
                showToast('Reached Police Patrol Post safely! Threat fled — zero cash lost.');
              } else {
                const { economy: nextEcon, stolenNaira } = applyRobberyLoss(
                  economy,
                  0.65,
                  timeLabel,
                  'Roadside robbery — swerved toward checkpoint',
                );
                setEconomy(nextEcon);
                showToast(
                  `Lost ₦${stolenNaira.toLocaleString()} today’s cash before reaching patrol post. Banked savings protected.`,
                );
              }
            }
            setPassengers((prev) => prev.filter((p) => !p.id.startsWith('grp_')));
            setActiveEncounter(null);
          }}
          onEnforcementPay={(fineNaira) => {
            const timeLabel = formatWorldClock(worldTimeRef.current);
            const res = recordOperatingExpense(
              economy,
              fineNaira,
              'fine',
              'LASTMA Island Restricted Corridor Fine',
              timeLabel,
              true,
            );
            setEconomy(res.economy);
            setActiveEncounter(null);
            // Escort prohibited vehicle back to Mainland side of bridge
            engineRef.current?.teleportToNode('oyingbo_hub');
            showToast(
              `Paid ₦${fineNaira.toLocaleString()} LASTMA fine and returned to Oyingbo Mainland corridor.`,
            );
          }}
          onRefuel={(liters, isBlackMarket, useConductorErrand) => {
            if (activeEncounter.kind !== 'fuel_station' || !activeVehicle) return;
            const st = FUEL_STATIONS.find((s) => s.id === activeEncounter.stationId);
            if (!st) return;
            const unitPrice = getEffectiveFuelPricePerLiter(st, fuelScarcityActive, isBlackMarket);
            const totalCost = liters * unitPrice + (useConductorErrand ? 1_200 : 0);
            const timeLabel = formatWorldClock(worldTimeRef.current);
            const res = recordOperatingExpense(
              economy,
              totalCost,
              'fuel',
              `${isBlackMarket ? 'Black-market' : st.brand} fuel (${liters}L)`,
              timeLabel,
              true,
            );
            if (!res.ok) {
              showToast(res.reason || 'Insufficient funds for fuel.');
              return;
            }
            const maxTank = getEffectiveFuelTankLiters(
              activeVehicle.classId,
              activeVehicle.installedUpgrades,
            );
            setEconomy(res.economy);
            setOwnedVehicles((prev) =>
              prev.map((v) =>
                v.instanceId === activeVehicle.instanceId
                  ? { ...v, fuelLiters: Math.min(maxTank, v.fuelLiters + liters) }
                  : v,
              ),
            );
            engineRef.current?.playFuelPumpGlugSfx();
            setActiveEncounter(null);
            showToast(`Refueled +${liters}L for ₦${totalCost.toLocaleString()}.`);
          }}
          onRepair={(part, cost) => {
            if (!activeVehicle) return;
            const timeLabel = formatWorldClock(worldTimeRef.current);
            const res = recordOperatingExpense(
              economy,
              cost,
              'repair',
              `Mechanic workshop repair (${part})`,
              timeLabel,
              true,
            );
            if (!res.ok) {
              showToast(res.reason || 'Insufficient funds for repair.');
              return;
            }
            setEconomy(res.economy);
            setOwnedVehicles((prev) =>
              prev.map((v) => {
                if (v.instanceId !== activeVehicle.instanceId) return v;
                const eng = part === 'engine' || part === 'full' ? 100 : v.engineHealth;
                const tyr = part === 'tyres' || part === 'full' ? 100 : v.tyreHealth;
                const brk = part === 'brakes' || part === 'full' ? 100 : v.brakeHealth;
                return {
                  ...v,
                  engineHealth: eng,
                  tyreHealth: tyr,
                  brakeHealth: brk,
                  condition: Math.round((eng + tyr + brk) / 3),
                };
              }),
            );
            showToast(`Completed ${part} repair for ₦${cost.toLocaleString()}.`);
          }}
        />
      )}

      {/* 6. OPERATIONS HUB DRAWER (Tab) */}
      {hubOpen && phase === 'playing' && (
        <OperationsHub
          initialTab={hubTab}
          bridge={bridge}
          player={player}
          economy={economy}
          ownedVehicles={ownedVehicles}
          activeVehicle={activeVehicle}
          hiredConductor={hiredConductor}
          activeRoute={activeRoute}
          currentNodeId={nearestNodeId}
          weather={weather}
          fuelScarcityActive={fuelScarcityActive}
          cargoContracts={cargoContracts}
          adCampaigns={adCampaigns}
          duelState={duelState}
          settings={settings}
          onClose={() => setHubOpen(false)}
          onPurchaseVehicle={handlePurchaseVehicle}
          onSelectVehicle={(id) => {
            setActiveVehicleInstanceId(id);
            setPassengers([]);
          }}
          onHireConductor={(cid) => setHiredConductorId(cid)}
          onSelectRoute={(r) => setActiveRoute(r)}
          onTeleportToNode={(nodeId) => {
            engineRef.current?.teleportToNode(nodeId);
            showToast(`Jumped to ${NODE_MAP[nodeId]?.name || nodeId}.`);
          }}
          onBankCash={() => {
            const timeLabel = formatWorldClock(worldTimeRef.current);
            const { economy: nextEcon, depositedNaira } = bankCurrentDayCash(economy, timeLabel);
            setEconomy(nextEcon);
            void persistCareer({ economy: nextEcon });
            if (depositedNaira > 0) {
              showToast(`Banked ₦${depositedNaira.toLocaleString()} into robbery-protected savings.`);
            }
          }}
          onEndShiftNextDay={() => {
            const nextEcon = advanceCareerDay(
              economy,
              hiredConductor?.dailyWageNaira || 0,
              formatWorldClock(worldTimeRef.current),
            );
            setEconomy(nextEcon);
            setWorldTimeMinutes(7 * 60 + 30);
            void persistCareer({ economy: nextEcon, worldTimeMinutes: 7 * 60 + 30 });
            showToast(`Started Career Day ${nextEcon.currentDay} — fresh morning rush in Lagos!`);
          }}
          onAcceptCargo={(contractId, negotiatedPrice) => {
            const target = cargoContracts.find((c) => c.id === contractId);
            if (!target) return;
            setCargoContracts((prev) =>
              prev.map((c) =>
                c.id === contractId
                  ? { ...c, status: 'accepted', negotiatedPriceNaira: negotiatedPrice }
                  : c,
              ),
            );
            const route = computeRoutePlan({
              fromNodeId: nearestNodeId,
              toNodeId: target.originNodeId,
              vehicleClass: activeVehicle?.classId || 'keke_napep',
              weather,
              rushHourMultiplier: 1.0,
            });
            setActiveRoute(route);
          }}
          onBookAdCampaign={async (input) => {
            const res = await bridge.advertising.submitCampaignBooking(input);
            if (res.data) {
              const nextAds = [
                res.data,
                ...adCampaigns.filter((c) => c.billboardId !== res.data!.billboardId),
              ];
              setAdCampaigns(nextAds);
              void persistCareer({ adCampaigns: nextAds });
              showToast(`Live ad published on billboard (${res.data.mediaType.toUpperCase()})!`);
            }
          }}
          onClearAdCampaign={handleClearAdCampaign}
          onStartLocalDuel={() => {
            const rivalNames = ['Emeka Express', 'Seyi Yellow', 'Kazeem 3MB', 'Mama Bola Transit'];
            const opponentName = rivalNames[Math.floor(Math.random() * rivalNames.length)];
            setDuelState({
              id: `duel_${Date.now().toString(36)}`,
              opponentName,
              opponentVehicle: activeVehicle?.classId || 'yellow_danfo',
              routeOriginId: nearestNodeId,
              routeDestId: 'yaba_sabo',
              routeLabel: 'Lagos Mainland Commercial Sprint',
              targetEarningsNaira: 12_000,
              durationSec: 90,
              elapsedSec: 0,
              playerEarningsNaira: 0,
              opponentEarningsNaira: 0,
              status: 'active',
              isLocalSimulation: true,
            });
            showToast(`Danfo Duel started against ${opponentName}! Earn max fares in 90 seconds!`);
          }}
          onJoinSpectator={(idx) => {
            setSpectatorSessionIndex(idx);
            setPhase('spectating');
          }}
          onUpdateSettings={(patch) => setSettings((s) => ({ ...s, ...patch }))}
          onSetWeather={(w) => setWeather(w)}
          onToggleScarcity={() => setFuelScarcityActive((v) => !v)}
          onSaveNow={() => {
            void persistCareer();
          }}
          onResetCareer={() => {
            void clearCareerLocal(player.playerId);
            setSavedCareer(null);
            handleStartNewCareer();
          }}
          onMixamoAssetLoaded={handleMixamoAssetLoaded}
        />
      )}

      {/* 7. PAUSE OVERLAY */}
      {phase === 'paused' && (
        <div
          className="absolute inset-0 z-30 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(8, 10, 14, 0.84)' }}
        >
          <div
            className="w-full max-w-sm rounded border border-white/15 p-6 text-center space-y-4"
            style={{ backgroundColor: '#13161c' }}
          >
            <h2 className="font-display text-3xl font-extrabold uppercase text-[#f4b806] tracking-wide">
              Paused
            </h2>
            <p className="text-xs text-neutral-400">
              {driver.name} · Day {economy.currentDay} · Banked ₦{economy.bankedSavings.toLocaleString()}
            </p>
            <div className="flex flex-col gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setPhase('playing')}
                className="w-full py-2.5 rounded bg-[#f4b806] hover:bg-[#ffca28] text-neutral-950 font-bold text-sm cursor-pointer"
              >
                Resume Driving
              </button>
              <button
                type="button"
                onClick={() => {
                  setPhase('playing');
                  setHubTab('garage');
                  setHubOpen(true);
                }}
                className="w-full py-2.5 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-100 font-semibold text-sm cursor-pointer"
              >
                Operations & Garage
              </button>
              <button
                type="button"
                onClick={async () => {
                  await persistCareer();
                  showToast('Career progress saved locally.');
                }}
                className="w-full py-2.5 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-100 font-semibold text-sm cursor-pointer"
              >
                Save Career
              </button>
              <button
                type="button"
                onClick={() => {
                  setHubOpen(false);
                  setActiveEncounter(null);
                  setPhase('title');
                }}
                className="w-full py-2.5 rounded bg-neutral-900 hover:bg-neutral-800 border border-white/10 text-neutral-300 text-sm cursor-pointer"
              >
                Return to Title
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8. NON-BLOCKING TOAST NOTIFICATION */}
      {toast && (
        <div
          className="absolute bottom-20 left-1/2 -translate-x-1/2 z-40 pointer-events-none px-4 py-2 rounded border border-[#f4b806]/50 text-xs font-semibold text-amber-100 shadow-lg max-w-lg text-center"
          style={{ backgroundColor: 'rgba(14, 16, 20, 0.95)' }}
        >
          {toast}
        </div>
      )}
    </div>
  );
};
