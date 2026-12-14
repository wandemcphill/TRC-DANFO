/**
 * TRC Danfo — Bundled GLB Vehicle Asset Catalog, Normalizer & Cached Loader
 *
 * Preserves and loads all 19 real GLB vehicle models supplied in `/public/assets/vehicles/`:
 * - Player Commercial Fleet: Keke Napep, White Korope, Yellow Lagos Danfo, City Transit Bus
 * - Lagos Road Traffic: Okada Motocross Bike, LAWMA-style Garbage Truck, Tourist & School Buses,
 *   SUVs, Luxury & Everyday Sedans, Coupes, Sports Cars, Classic Cars & Street Bicycle.
 *
 * Every GLB is loaded once, uniformly scaled to real-world Lagos dimensions, centered on X/Z,
 * grounded flush at y = 0.01, and cloned across active fleet & AI traffic with zero duplicate fetches.
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { VehicleClassId } from '../../types';
import type { VehicleRig } from './vehicleFactory';

export type TrafficVehicleKind =
  | 'danfo'
  | 'korope'
  | 'keke'
  | 'bus'
  | 'okada'
  | 'bicycle'
  | 'truck'
  | 'suv'
  | 'sedan'
  | 'sports';

export interface VehicleGlbSpec {
  id: string;
  label: string;
  url: string;
  targetLengthM: number;
  yawOffsetRad: number;
  trafficKind: TrafficVehicleKind;
  playerClass?: VehicleClassId;
}

export const VEHICLE_GLB_CATALOG: readonly VehicleGlbSpec[] = [
  // 4 Player Commercial Fleet + AI Commercial Traffic
  {
    id: 'keke_napep',
    label: 'Lagos Keke Napep',
    url: '/assets/vehicles/keke-napep.glb',
    targetLengthM: 2.65,
    yawOffsetRad: 0,
    trafficKind: 'keke',
    playerClass: 'keke_napep',
  },
  {
    id: 'korope_bus',
    label: 'Lagos Korope Minibus',
    url: '/assets/vehicles/korope-bus.glb',
    targetLengthM: 3.35,
    yawOffsetRad: 0,
    trafficKind: 'korope',
    playerClass: 'white_korope',
  },
  {
    id: 'lagos_danfo_bus',
    label: 'Yellow Lagos Danfo Bus',
    url: '/assets/vehicles/lagos-danfo-bus.glb',
    targetLengthM: 4.85,
    yawOffsetRad: 0,
    trafficKind: 'danfo',
    playerClass: 'yellow_danfo',
  },
  {
    id: 'city_transit_bus',
    label: 'Lagos City Transit Bus',
    url: '/assets/vehicles/city-transit-bus.glb',
    targetLengthM: 8.4,
    yawOffsetRad: 0,
    trafficKind: 'bus',
    playerClass: 'lagos_transit',
  },

  // Additional Buses, Commercial Truck, Motorcycle & Bicycle
  {
    id: 'indian_tourist_bus',
    label: 'Intercity Charter Bus',
    url: '/assets/vehicles/indian-tourist-bus.glb',
    targetLengthM: 8.2,
    yawOffsetRad: 0,
    trafficKind: 'bus',
  },
  {
    id: 'yellow_school_bus',
    label: 'Lagos School Bus',
    url: '/assets/vehicles/yellow-school-bus.glb',
    targetLengthM: 8.1,
    yawOffsetRad: 0,
    trafficKind: 'bus',
  },
  {
    id: 'green_garbage_truck',
    label: 'LAWMA Green Garbage Truck',
    url: '/assets/vehicles/green-garbage-truck.glb',
    targetLengthM: 6.8,
    yawOffsetRad: 0,
    trafficKind: 'truck',
  },
  {
    id: 'blue_motocross_bike',
    label: 'Okada / Motocross Bike',
    url: '/assets/vehicles/blue-motocross-bike.glb',
    targetLengthM: 2.15,
    yawOffsetRad: 0,
    trafficKind: 'okada',
  },
  {
    id: 'classic_roadster_bicycle',
    label: 'Street Roadster Bicycle',
    url: '/assets/vehicles/classic-roadster-bicycle.glb',
    targetLengthM: 1.85,
    yawOffsetRad: 0,
    trafficKind: 'bicycle',
  },

  // Lagos Everyday Cars, SUVs, Luxury Sedans, Classics & Island Sports Cars
  {
    id: 'champagne_gold_suv',
    label: 'Champagne Gold SUV',
    url: '/assets/vehicles/champagne-gold-suv.glb',
    targetLengthM: 4.8,
    yawOffsetRad: 0,
    trafficKind: 'suv',
  },
  {
    id: 'champagne_luxury_sedan',
    label: 'Champagne Luxury Sedan',
    url: '/assets/vehicles/champagne-luxury-sedan.glb',
    targetLengthM: 4.75,
    yawOffsetRad: 0,
    trafficKind: 'sedan',
  },
  {
    id: 'green_sedan_car',
    label: 'Green Lagos Sedan',
    url: '/assets/vehicles/green-sedan-car.glb',
    targetLengthM: 4.55,
    yawOffsetRad: 0,
    trafficKind: 'sedan',
  },
  {
    id: 'burgundy_coupe_car',
    label: 'Burgundy Coupe',
    url: '/assets/vehicles/burgundy-coupe-car.glb',
    targetLengthM: 4.5,
    yawOffsetRad: 0,
    trafficKind: 'sedan',
  },
  {
    id: '1940s_convertible_coupe',
    label: 'Classic 1940s Convertible',
    url: '/assets/vehicles/1940s-convertible-coupe.glb',
    targetLengthM: 4.55,
    yawOffsetRad: 0,
    trafficKind: 'sedan',
  },
  {
    id: '1960s_british_roadster',
    label: 'Classic 1960s Roadster',
    url: '/assets/vehicles/1960s-british-roadster.glb',
    targetLengthM: 4.2,
    yawOffsetRad: 0,
    trafficKind: 'sedan',
  },
  {
    id: 'black_sports_car',
    label: 'Black Victoria Island Sports Car',
    url: '/assets/vehicles/black-sports-car.glb',
    targetLengthM: 4.55,
    yawOffsetRad: 0,
    trafficKind: 'sports',
  },
  {
    id: 'blue_sports_car',
    label: 'Blue Sports Car',
    url: '/assets/vehicles/blue-sports-car.glb',
    targetLengthM: 4.5,
    yawOffsetRad: 0,
    trafficKind: 'sports',
  },
  {
    id: '1990s_supercar',
    label: '1990s Exotic Supercar',
    url: '/assets/vehicles/1990s-supercar.glb',
    targetLengthM: 4.55,
    yawOffsetRad: 0,
    trafficKind: 'sports',
  },
  {
    id: 'cyberpunk_sports_car',
    label: 'Futuristic Sports Car',
    url: '/assets/vehicles/cyberpunk-sports-car.glb',
    targetLengthM: 4.65,
    yawOffsetRad: 0,
    trafficKind: 'sports',
  },
] as const;

export const VEHICLE_GLB_BY_ID: Record<string, VehicleGlbSpec> = Object.fromEntries(
  VEHICLE_GLB_CATALOG.map((spec) => [spec.id, spec]),
);

export const PLAYER_CLASS_TO_GLB_ID: Record<VehicleClassId, string> = {
  keke_napep: 'keke_napep',
  white_korope: 'korope_bus',
  yellow_danfo: 'lagos_danfo_bus',
  lagos_transit: 'city_transit_bus',
};

const gltfLoader = new GLTFLoader();
const templateCache = new Map<string, Promise<THREE.Group | null>>();

/**
 * Pure normalization helper: scales any loaded vehicle model uniformly to `targetLengthM`
 * along its forward Z-axis, centers X/Z at 0, and places wheels flush on `y = 0.01`.
 */
export function normalizeGlbVehicleModel(
  rawScene: THREE.Object3D,
  targetLengthM: number,
  yawOffsetRad = 0,
): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.name = 'trc_glb_vehicle_wrapper';

  const pivot = new THREE.Group();
  pivot.add(rawScene);
  if (yawOffsetRad !== 0) {
    pivot.rotation.y = yawOffsetRad;
  }
  pivot.updateMatrixWorld(true);

  const initialBox = new THREE.Box3().setFromObject(pivot);
  const initialSize = initialBox.getSize(new THREE.Vector3());
  const rawLength = Math.max(initialSize.z, 0.01);
  const scale = targetLengthM / rawLength;
  pivot.scale.setScalar(scale);
  pivot.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(pivot);
  const center = scaledBox.getCenter(new THREE.Vector3());
  pivot.position.set(-center.x, -scaledBox.min.y + 0.01, -center.z);

  pivot.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (m && 'envMapIntensity' in m) {
        (m as THREE.MeshStandardMaterial).envMapIntensity = 0.85;
      }
    }
  });

  wrapper.add(pivot);
  return wrapper;
}

/** Loads and caches a normalized GLB vehicle template once per model ID. */
export function loadVehicleGlbTemplate(modelId: string): Promise<THREE.Group | null> {
  const spec = VEHICLE_GLB_BY_ID[modelId];
  if (!spec) return Promise.resolve(null);

  const existing = templateCache.get(modelId);
  if (existing) return existing;

  const promise = gltfLoader
    .loadAsync(spec.url)
    .then((gltf) => normalizeGlbVehicleModel(gltf.scene, spec.targetLengthM, spec.yawOffsetRad))
    .catch(() => null);

  templateCache.set(modelId, promise);
  return promise;
}

/**
 * Replaces the procedural chassis & wheels of a playable `VehicleRig` with its real GLB model
 * while preserving contact shadows, attached Mixamo characters, cameras, and physics pivots.
 */
export async function upgradePlayerVehicleRigWithGlb(
  rig: VehicleRig,
  classId: VehicleClassId,
  isStale: () => boolean,
): Promise<boolean> {
  const modelId = PLAYER_CLASS_TO_GLB_ID[classId];
  const template = await loadVehicleGlbTemplate(modelId);
  if (!template || isStale()) return false;

  // Hide procedural placeholder meshes on root (wheels) and bodyGroup (boxy chassis),
  // preserving contact shadow (`__trcContactShadow`) and any attached human characters (`__trcCharacterRoot`).
  for (const child of rig.root.children) {
    if (child === rig.bodyGroup) continue;
    if (child.userData?.__trcContactShadow) continue;
    child.visible = false;
  }
  for (const child of rig.bodyGroup.children) {
    if (child.userData?.__trcGlbVehicle || child.userData?.__trcCharacterRoot) continue;
    child.visible = false;
  }

  const clone = template.clone(true);
  clone.userData.__trcGlbVehicle = true;
  rig.bodyGroup.add(clone);
  return true;
}

/**
 * Replaces the procedural placeholder mesh of an AI Lagos road traffic agent with its real GLB model,
 * preserving the grounded contact shadow plane underneath.
 */
export async function upgradeTrafficMeshWithGlb(
  targetGroup: THREE.Group,
  modelId: string,
  isStale: () => boolean,
): Promise<boolean> {
  const template = await loadVehicleGlbTemplate(modelId);
  if (!template || isStale()) return false;

  for (const child of targetGroup.children) {
    if (child.userData?.__trcContactShadow || child.userData?.__trcGlbVehicle) continue;
    child.visible = false;
  }

  const clone = template.clone(true);
  clone.userData.__trcGlbVehicle = true;
  targetGroup.add(clone);
  return true;
}

/** Returns all GLB model IDs matching a given AI traffic vehicle kind. */
export function getTrafficGlbIdsForKind(kind: TrafficVehicleKind): string[] {
  return VEHICLE_GLB_CATALOG.filter((s) => s.trafficKind === kind).map((s) => s.id);
}
