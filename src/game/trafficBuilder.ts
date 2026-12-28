import * as THREE from 'three';
import { ProceduralTextures } from './textures';

export type TrafficKind =
  | 'mehran'
  | 'alto'
  | 'cultus'
  | 'bolan'
  | 'ravi'
  | 'civic'
  | 'city'
  | 'corolla'
  | 'yaris'
  | 'hilux'
  | 'swift'
  | 'sportage'
  | 'tucson'
  | 'prado'
  | 'wagonr'
  | 'fortuner'
  | 'pak_bus'
  | 'rickshaw'
  | 'npc_bike'
  | 'npc_cycle';

export const PAKISTANI_CAR_KINDS: TrafficKind[] = [
  'mehran',
  'alto',
  'cultus',
  'bolan',
  'ravi',
  'civic',
  'city',
  'corolla',
  'yaris',
  'hilux',
  'swift',
  'sportage',
  'tucson',
  'prado',
  'wagonr',
  'fortuner',
];

export interface TrafficEntity {
  kind: TrafficKind;
  mesh: THREE.Group;
  lane: number;
  targetLane: number;
  x: number;
  z: number;
  prevZ: number;
  speedMs: number;
  cruiseSpeedMs: number;
  direction: 1 | -1; // -1 = away from player (same dir), +1 = oncoming toward player
  halfW: number;
  halfL: number;
  height: number;
  overtaken: boolean;
  nearMissed: boolean;
  wheels: THREE.Object3D[];
  pedalGroup?: THREE.Object3D;
  laneChangeTimer: number;
  laneChangeDir: -1 | 0 | 1;
  /** 'idle' -> 'blinking' (pre-turn telegraph) -> 'turning' (smooth glide) */
  laneChangeState: 'idle' | 'blinking' | 'turning';
  isBraking: boolean;
  leftBlink?: THREE.MeshStandardMaterial;
  rightBlink?: THREE.MeshStandardMaterial;
  leftBlinkGlow?: THREE.MeshBasicMaterial;
  rightBlinkGlow?: THREE.MeshBasicMaterial;
  brakeMat?: THREE.MeshStandardMaterial;
  isCustomGlb?: boolean;
}

const MEHRAN_COLORS = ['#cbd5e1', '#94a3b8', '#475569', '#9f1239', '#1e40af', '#0f766e', '#64748b'];
const ALTO_COLORS = ['#e2e8f0', '#94a3b8', '#1d4ed8', '#be123c', '#334155', '#0f766e', '#b45309'];
const CULTUS_COLORS = ['#e2e8f0', '#1e3a8a', '#94a3b8', '#9f1239', '#1f2937', '#047857'];
const SWIFT_COLORS = ['#be123c', '#1d4ed8', '#cbd5e1', '#1e293b', '#ca8a04', '#c2410c'];
const WAGONR_COLORS = ['#e2e8f0', '#94a3b8', '#334155', '#0f766e', '#9f1239', '#1d4ed8'];
const COROLLA_COLORS = ['#e2e8f0', '#cbd5e1', '#1f2937', '#475569', '#7f1d1d', '#1e3a8a', '#b45309'];
const CIVIC_COLORS = ['#1e293b', '#cbd5e1', '#9f1239', '#1e40af', '#475569', '#0f766e'];
const CITY_COLORS = ['#e2e8f0', '#94a3b8', '#334155', '#1d4ed8', '#b45309', '#9f1239'];
const YARIS_COLORS = ['#e2e8f0', '#94a3b8', '#9f1239', '#334155', '#0f766e', '#1e40af'];
const SUV_COLORS = ['#e2e8f0', '#1e293b', '#475569', '#64748b', '#1e3a8a', '#7f1d1d', '#b45309'];
const PRADO_COLORS = ['#e2e8f0', '#1e293b', '#475569', '#a8a29e', '#0f766e'];
const HILUX_COLORS = ['#e2e8f0', '#1e293b', '#475569', '#9f1239', '#c2410c', '#1e3a8a'];
const RAVI_COLORS = ['#e2e8f0', '#cbd5e1', '#94a3b8'];
const BUS_COLORS = ['#047857', '#1d4ed8', '#9f1239', '#b45309', '#6d28d9'];
const BIKE_COLORS = ['#be123c', '#1e293b', '#1d4ed8', '#047857', '#c2410c'];
const KURTA_COLORS = ['#f8fafc', '#065f46', '#1d4ed8', '#92400e', '#475569', '#334155'];

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Create a sculpted 3D profile extruded along X (car width)
 * from 2D side-view points in (zWorld, yWorld), where -Z is FRONT and +Z is REAR.
 */
function makeExtrudedSideProfile(
  points: [number, number][],
  width: number,
  bevelSize = 0.04,
  bevelThickness = 0.05,
  bevelSegments = 2
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const innerDepth = Math.max(0.1, width - bevelThickness * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled: bevelSize > 0 && bevelThickness > 0,
    bevelSize,
    bevelThickness,
    bevelSegments,
    curveSegments: 6,
  });
  geo.translate(0, 0, -innerDepth * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function addPlate(
  group: THREE.Group,
  w: number,
  h: number,
  y: number,
  z: number,
  color = '#f8fafc',
  border = '#15803d'
) {
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.04, h + 0.03, 0.025),
    new THREE.MeshStandardMaterial({ color: border, roughness: 0.45 })
  );
  frame.position.set(0, y, z);
  group.add(frame);
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, 0.03),
    new THREE.MeshStandardMaterial({ color, roughness: 0.4 })
  );
  plate.position.set(0, y, z);
  group.add(plate);
}

/** Grounded contact shadow beneath every traffic vehicle for crisp realism */
function addContactShadow(
  group: THREE.Group,
  width: number,
  length: number,
  textures?: ProceduralTextures
) {
  const mat = textures?.contactShadow
    ? new THREE.MeshBasicMaterial({
        map: textures.contactShadow,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
      })
    : new THREE.MeshBasicMaterial({
        color: '#000000',
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(width * 1.18, length * 1.12), mat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.014;
  group.add(shadow);
}

/** High-visibility headlight beam pool on asphalt in front of vehicle (night/tunnel) */
function addHeadlightPool(
  group: THREE.Group,
  width: number,
  frontZ: number,
  isNight: boolean,
  textures?: ProceduralTextures
) {
  if (!isNight) return;
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(width * 1.85, 6.2),
    new THREE.MeshBasicMaterial({
      color: '#fef3c7',
      map: textures?.contactShadow,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, 0.02, frontZ - 3.1);
  group.add(pool);
}

interface CarProfileSpec {
  width: number;
  length: number;
  wheelR: number;
  wheelW: number;
  wheelBaseHalf: number;
  groundY: number;
  beltY: number;
  roofY: number;
  hoodTipZ: number;
  hoodTipY: number;
  windBaseZ: number;
  windTopZ: number;
  rearRoofZ: number;
  rearBaseZ: number;
  rearBaseY: number;
  bodyColor: string;
  blackBumpers?: boolean;
  cladding?: boolean;
  roofRails?: boolean;
  roofRack?: boolean;
  spoiler?: boolean;
  sportyRim?: boolean;
  chromeGrille?: boolean;
  spareWheel?: boolean;
  ledLightBar?: boolean;
  metalness?: number;
  roughness?: number;
  pickupBed?: {
    bedStartZ: number;
    bedFloorY: number;
    bedRailY: number;
    rollBar?: boolean;
  };
}

function getCarProfileSpec(kind: TrafficKind): CarProfileSpec | null {
  switch (kind) {
    case 'mehran':
      return {
        width: 1.54, length: 3.32, wheelR: 0.28, wheelW: 0.18, wheelBaseHalf: 1.06,
        groundY: 0.24, beltY: 0.80, roofY: 1.38,
        hoodTipZ: -1.64, hoodTipY: 0.68, windBaseZ: -0.92, windTopZ: -0.46,
        rearRoofZ: 1.32, rearBaseZ: 1.62, rearBaseY: 0.78,
        bodyColor: pick(MEHRAN_COLORS), blackBumpers: true, chromeGrille: false, metalness: 0.28, roughness: 0.36,
      };
    case 'alto':
      return {
        width: 1.62, length: 3.44, wheelR: 0.29, wheelW: 0.19, wheelBaseHalf: 1.12,
        groundY: 0.24, beltY: 0.84, roofY: 1.46,
        hoodTipZ: -1.70, hoodTipY: 0.70, windBaseZ: -0.98, windTopZ: -0.52,
        rearRoofZ: 1.38, rearBaseZ: 1.68, rearBaseY: 0.84,
        bodyColor: pick(ALTO_COLORS), chromeGrille: false, metalness: 0.45, roughness: 0.25,
      };
    case 'cultus':
      return {
        width: 1.72, length: 3.68, wheelR: 0.31, wheelW: 0.20, wheelBaseHalf: 1.18,
        groundY: 0.25, beltY: 0.86, roofY: 1.44,
        hoodTipZ: -1.82, hoodTipY: 0.68, windBaseZ: -1.04, windTopZ: -0.42,
        rearRoofZ: 1.24, rearBaseZ: 1.80, rearBaseY: 0.82,
        bodyColor: pick(CULTUS_COLORS), chromeGrille: true, sportyRim: true, metalness: 0.56, roughness: 0.22,
      };
    case 'swift':
      return {
        width: 1.78, length: 3.84, wheelR: 0.32, wheelW: 0.22, wheelBaseHalf: 1.24,
        groundY: 0.23, beltY: 0.86, roofY: 1.42,
        hoodTipZ: -1.90, hoodTipY: 0.68, windBaseZ: -1.08, windTopZ: -0.38,
        rearRoofZ: 1.26, rearBaseZ: 1.88, rearBaseY: 0.86,
        bodyColor: pick(SWIFT_COLORS), spoiler: true, sportyRim: true, chromeGrille: false, metalness: 0.64, roughness: 0.19,
      };
    case 'wagonr':
      return {
        width: 1.66, length: 3.60, wheelR: 0.30, wheelW: 0.19, wheelBaseHalf: 1.16,
        groundY: 0.25, beltY: 0.92, roofY: 1.64,
        hoodTipZ: -1.78, hoodTipY: 0.78, windBaseZ: -1.08, windTopZ: -0.68,
        rearRoofZ: 1.54, rearBaseZ: 1.78, rearBaseY: 0.92,
        bodyColor: pick(WAGONR_COLORS), roofRails: true, chromeGrille: true, metalness: 0.48, roughness: 0.26,
      };
    case 'bolan':
      return {
        width: 1.68, length: 3.74, wheelR: 0.28, wheelW: 0.19, wheelBaseHalf: 1.14,
        groundY: 0.26, beltY: 1.02, roofY: 1.76,
        hoodTipZ: -1.86, hoodTipY: 0.90, windBaseZ: -1.84, windTopZ: -1.50,
        rearRoofZ: 1.72, rearBaseZ: 1.86, rearBaseY: 0.96,
        bodyColor: '#f1f5f9', blackBumpers: true, roofRack: true, metalness: 0.22, roughness: 0.42,
      };
    case 'ravi':
      return {
        width: 1.68, length: 3.88, wheelR: 0.29, wheelW: 0.20, wheelBaseHalf: 1.18,
        groundY: 0.26, beltY: 0.92, roofY: 1.68,
        hoodTipZ: -1.92, hoodTipY: 0.88, windBaseZ: -1.90, windTopZ: -1.52,
        rearRoofZ: -0.50, rearBaseZ: 1.92, rearBaseY: 0.94,
        bodyColor: pick(RAVI_COLORS), blackBumpers: true,
        pickupBed: { bedStartZ: -0.44, bedFloorY: 0.64, bedRailY: 1.04, rollBar: false },
        metalness: 0.24, roughness: 0.42,
      };
    case 'civic':
      return {
        width: 1.88, length: 4.64, wheelR: 0.34, wheelW: 0.24, wheelBaseHalf: 1.38,
        groundY: 0.21, beltY: 0.84, roofY: 1.34,
        hoodTipZ: -2.30, hoodTipY: 0.60, windBaseZ: -1.24, windTopZ: -0.34,
        rearRoofZ: 0.88, rearBaseZ: 2.26, rearBaseY: 0.82,
        bodyColor: pick(CIVIC_COLORS), spoiler: true, sportyRim: true, chromeGrille: false, ledLightBar: true, metalness: 0.72, roughness: 0.16,
      };
    case 'city':
      return {
        width: 1.82, length: 4.48, wheelR: 0.33, wheelW: 0.22, wheelBaseHalf: 1.32,
        groundY: 0.23, beltY: 0.86, roofY: 1.40,
        hoodTipZ: -2.22, hoodTipY: 0.64, windBaseZ: -1.16, windTopZ: -0.36,
        rearRoofZ: 0.92, rearBaseZ: 2.18, rearBaseY: 0.84,
        bodyColor: pick(CITY_COLORS), chromeGrille: true, sportyRim: true, metalness: 0.62, roughness: 0.19,
      };
    case 'corolla':
      return {
        width: 1.86, length: 4.58, wheelR: 0.33, wheelW: 0.23, wheelBaseHalf: 1.36,
        groundY: 0.23, beltY: 0.86, roofY: 1.40,
        hoodTipZ: -2.26, hoodTipY: 0.66, windBaseZ: -1.18, windTopZ: -0.38,
        rearRoofZ: 0.94, rearBaseZ: 2.24, rearBaseY: 0.86,
        bodyColor: pick(COROLLA_COLORS), chromeGrille: true, sportyRim: true, metalness: 0.65, roughness: 0.18,
      };
    case 'yaris':
      return {
        width: 1.80, length: 4.40, wheelR: 0.32, wheelW: 0.22, wheelBaseHalf: 1.28,
        groundY: 0.24, beltY: 0.88, roofY: 1.42,
        hoodTipZ: -2.18, hoodTipY: 0.66, windBaseZ: -1.14, windTopZ: -0.36,
        rearRoofZ: 0.92, rearBaseZ: 2.14, rearBaseY: 0.86,
        bodyColor: pick(YARIS_COLORS), chromeGrille: true, metalness: 0.58, roughness: 0.20,
      };
    case 'hilux':
      return {
        width: 1.96, length: 5.06, wheelR: 0.41, wheelW: 0.28, wheelBaseHalf: 1.54,
        groundY: 0.34, beltY: 1.12, roofY: 1.78,
        hoodTipZ: -2.50, hoodTipY: 0.96, windBaseZ: -1.42, windTopZ: -0.78,
        rearRoofZ: 0.52, rearBaseZ: 2.50, rearBaseY: 1.12,
        bodyColor: pick(HILUX_COLORS), cladding: true, chromeGrille: true, sportyRim: true,
        pickupBed: { bedStartZ: 0.58, bedFloorY: 0.78, bedRailY: 1.14, rollBar: true },
        metalness: 0.62, roughness: 0.20,
      };
    case 'sportage':
      return {
        width: 1.94, length: 4.52, wheelR: 0.38, wheelW: 0.25, wheelBaseHalf: 1.34,
        groundY: 0.29, beltY: 1.04, roofY: 1.66,
        hoodTipZ: -2.24, hoodTipY: 0.88, windBaseZ: -1.24, windTopZ: -0.50,
        rearRoofZ: 1.52, rearBaseZ: 2.22, rearBaseY: 1.04,
        bodyColor: pick(SUV_COLORS), cladding: true, roofRails: true, spoiler: true, sportyRim: true, ledLightBar: true, metalness: 0.66, roughness: 0.18,
      };
    case 'tucson':
      return {
        width: 1.94, length: 4.56, wheelR: 0.38, wheelW: 0.25, wheelBaseHalf: 1.36,
        groundY: 0.29, beltY: 1.05, roofY: 1.66,
        hoodTipZ: -2.26, hoodTipY: 0.88, windBaseZ: -1.26, windTopZ: -0.46,
        rearRoofZ: 1.56, rearBaseZ: 2.24, rearBaseY: 1.06,
        bodyColor: pick(SUV_COLORS), cladding: true, roofRails: true, spoiler: true, sportyRim: true, chromeGrille: false, ledLightBar: true, metalness: 0.68, roughness: 0.17,
      };
    case 'prado':
      return {
        width: 2.02, length: 4.82, wheelR: 0.43, wheelW: 0.28, wheelBaseHalf: 1.44,
        groundY: 0.36, beltY: 1.18, roofY: 1.94,
        hoodTipZ: -2.38, hoodTipY: 1.06, windBaseZ: -1.36, windTopZ: -0.78,
        rearRoofZ: 2.04, rearBaseZ: 2.38, rearBaseY: 1.18,
        bodyColor: pick(PRADO_COLORS), cladding: true, roofRails: true, chromeGrille: true, sportyRim: true, spareWheel: true, metalness: 0.62, roughness: 0.19,
      };
    case 'fortuner':
      return {
        width: 2.00, length: 4.78, wheelR: 0.42, wheelW: 0.28, wheelBaseHalf: 1.42,
        groundY: 0.35, beltY: 1.16, roofY: 1.88,
        hoodTipZ: -2.36, hoodTipY: 1.02, windBaseZ: -1.34, windTopZ: -0.68,
        rearRoofZ: 1.86, rearBaseZ: 2.36, rearBaseY: 1.14,
        bodyColor: pick(SUV_COLORS), cladding: true, roofRails: true, chromeGrille: true, sportyRim: true, metalness: 0.66, roughness: 0.18,
      };
    default:
      return null;
  }
}

export interface BuiltTrafficMesh {
  mesh: THREE.Group;
  halfW: number;
  halfL: number;
  height: number;
  wheels: THREE.Object3D[];
  pedalGroup?: THREE.Object3D;
  leftBlink: THREE.MeshStandardMaterial;
  rightBlink: THREE.MeshStandardMaterial;
  leftBlinkGlow: THREE.MeshBasicMaterial;
  rightBlinkGlow: THREE.MeshBasicMaterial;
  brakeMat: THREE.MeshStandardMaterial;
}

export function buildTrafficMesh(
  kind: TrafficKind,
  isNight: boolean,
  textures?: ProceduralTextures
): BuiltTrafficMesh {
  const group = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  let pedalGroup: THREE.Object3D | undefined;

  const tireMat = new THREE.MeshStandardMaterial({
    color: '#14161a',
    bumpMap: textures?.tireTreadBump,
    bumpScale: textures?.tireTreadBump ? 0.03 : 0,
    roughness: 0.9,
    metalness: 0.05,
  });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#dbe3ee', roughness: 0.14, metalness: 0.94, envMapIntensity: 1.45 });
  const steelRimMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.82, roughness: 0.25, envMapIntensity: 1.3 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#eef2f6', roughness: 0.08, metalness: 0.98, envMapIntensity: 1.55 });
  const darkTrimMat = new THREE.MeshStandardMaterial({ color: '#181a1f', roughness: 0.74, metalness: 0.18 });
  const wheelWellMat = new THREE.MeshStandardMaterial({ color: '#090a0d', roughness: 0.95 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#0b1424',
    roughness: 0.05,
    metalness: 0.72,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: '#b91c1c',
    emissive: '#ef4444',
    emissiveIntensity: isNight ? 2.6 : 0.75,
  });
  const brakeMat = new THREE.MeshStandardMaterial({
    color: '#dc2626',
    emissive: '#ff1e1e',
    emissiveIntensity: isNight ? 1.8 : 0.35,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: '#fef9c3',
    emissive: '#fef08a',
    emissiveIntensity: isNight ? 3.8 : 0.9,
  });

  // High-visibility turn signal indicators (unmistakable day & night!)
  const leftBlink = new THREE.MeshStandardMaterial({
    color: '#f59e0b',
    emissive: '#ffae00',
    emissiveIntensity: 0.08,
    roughness: 0.25,
  });
  const rightBlink = new THREE.MeshStandardMaterial({
    color: '#f59e0b',
    emissive: '#ffae00',
    emissiveIntensity: 0.08,
    roughness: 0.25,
  });
  const leftBlinkGlow = new THREE.MeshBasicMaterial({
    color: '#ffae00',
    map: textures?.contactShadow,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const rightBlinkGlow = new THREE.MeshBasicMaterial({
    color: '#ffae00',
    map: textures?.contactShadow,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const addBlinkerWithGlow = (x: number, y: number, z: number, side: -1 | 1, w = 0.28, h = 0.18) => {
    const mat = side === -1 ? leftBlink : rightBlink;
    const glowMat = side === -1 ? leftBlinkGlow : rightBlinkGlow;
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.09), mat);
    lamp.position.set(x, y, z);
    group.add(lamp);

    // Large additive halo flare visible from far away, day and night
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.88), glowMat);
    halo.position.set(x, y, z + (z >= 0 ? 0.08 : -0.08));
    group.add(halo);

    // Side-visible amber marker dot on the outer corner so cars turning beside you telegraph clearly
    const sideDot = new THREE.Mesh(new THREE.BoxGeometry(0.06, h * 0.72, 0.18), mat);
    sideDot.position.set(x + side * (w * 0.42), y, z - (z >= 0 ? 0.08 : -0.08));
    group.add(sideDot);
  };

  const addWheel = (x: number, y: number, z: number, r: number, w: number, sporty = false) => {
    const wg = new THREE.Group();
    const tGeo = new THREE.CylinderGeometry(r, r, w, 16);
    tGeo.rotateZ(Math.PI / 2);
    const t = new THREE.Mesh(tGeo, tireMat);
    t.castShadow = true;
    wg.add(t);

    const rGeo = new THREE.CylinderGeometry(r * 0.64, r * 0.64, w + 0.018, 12);
    rGeo.rotateZ(Math.PI / 2);
    wg.add(new THREE.Mesh(rGeo, sporty ? rimMat : steelRimMat));

    const spokeCount = sporty ? 5 : 4;
    for (let i = 0; i < spokeCount; i++) {
      const sp = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.024, r * 0.96, sporty ? 0.04 : 0.05),
        darkTrimMat
      );
      sp.rotation.x = (i / spokeCount) * Math.PI;
      wg.add(sp);
    }

    wg.position.set(x, y, z);
    group.add(wg);
    wheels.push(wg);
  };

  // === 1. PAKISTANI AUTO RICKSHAW (GREEN/YELLOW 3-WHEELER) ===
  if (kind === 'rickshaw') {
    const greenMat = new THREE.MeshPhysicalMaterial({ color: '#047857', metalness: 0.7, roughness: 0.2, clearcoat: 1.0, clearcoatRoughness: 0.05, envMapIntensity: 1.4 });
    const yellowMat = new THREE.MeshPhysicalMaterial({ color: '#f59e0b', metalness: 0.62, roughness: 0.22, clearcoat: 0.95, clearcoatRoughness: 0.06, envMapIntensity: 1.35 });
    const canvasMat = new THREE.MeshStandardMaterial({ color: '#181a1f', roughness: 0.88 });

    addContactShadow(group, 1.44, 2.48, textures);
    addHeadlightPool(group, 1.1, -1.24, isNight, textures);

    addWheel(0, 0.26, -1.05, 0.26, 0.14);
    addWheel(-0.62, 0.26, 0.78, 0.26, 0.15);
    addWheel(0.62, 0.26, 0.78, 0.26, 0.15);

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.52, 2.25), greenMat);
    base.position.set(0, 0.52, 0.08);
    base.castShadow = true;
    group.add(base);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.15, 2.26), yellowMat);
    stripe.position.set(0, 0.58, 0.08);
    group.add(stripe);

    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.72, 0.54), yellowMat);
    nose.position.set(0, 0.86, -0.92);
    nose.rotation.x = 0.2;
    group.add(nose);

    const win = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.44, 0.06), glassMat);
    win.position.set(0, 1.38, -0.82);
    win.rotation.x = -0.22;
    group.add(win);

    for (const sx of [-0.60, 0.60]) {
      const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.92, 6), chromeMat);
      p1.position.set(sx, 1.22, -0.55);
      group.add(p1);
      const p2 = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.92, 6), chromeMat);
      p2.position.set(sx, 1.22, 0.92);
      group.add(p2);
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.16, 2.02), canvasMat);
    roof.position.set(0, 1.72, 0.14);
    roof.castShadow = true;
    group.add(roof);

    const crown = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.08, 0.18), yellowMat);
    crown.position.set(0, 1.83, -0.75);
    group.add(crown);

    const back = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.72, 0.12), greenMat);
    back.position.set(0, 1.12, 1.14);
    group.add(back);

    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12), headMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(0, 0.76, -1.22);
    group.add(hl);
    for (const sx of [-1, 1] as const) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.06), tailMat);
      tl.position.set(sx * 0.42, 0.62, 1.22);
      group.add(tl);
      addBlinkerWithGlow(sx * 0.58, 0.62, 1.24, sx, 0.18, 0.15);
    }
    addPlate(group, 0.34, 0.16, 0.44, 1.22, '#facc15', '#111827');

    return {
      mesh: group,
      halfW: 0.72,
      halfL: 1.24,
      height: 1.88,
      wheels,
      leftBlink,
      rightBlink,
      leftBlinkGlow,
      rightBlinkGlow,
      brakeMat,
    };
  }

  // === 2. SCULPTED PAKISTANI CARS, SUVs, VANS & PICKUPS (ALL 15 + FORTUNER) ===
  const spec = getCarProfileSpec(kind);
  if (spec) {
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: spec.bodyColor,
      metalness: Math.max(0.68, spec.metalness ?? 0.76),
      roughness: Math.min(0.22, spec.roughness ?? 0.16),
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      reflectivity: 1.0,
      envMapIntensity: 1.5,
    });

    const halfL = spec.length * 0.5;
    const hw = spec.width * 0.5;

    addContactShadow(group, spec.width, spec.length, textures);
    addHeadlightPool(group, spec.width, -halfL, isNight, textures);

    // 2a. Lower Sculpted Body Profile (beveled ExtrudeGeometry)
    const lowerPts: [number, number][] = spec.pickupBed
      ? [
          [-halfL + 0.06, spec.groundY],
          [halfL - 0.04, spec.groundY],
          [halfL, spec.groundY + 0.14],
          [halfL, spec.pickupBed.bedRailY],
          [spec.pickupBed.bedStartZ, spec.pickupBed.bedRailY],
          [spec.windBaseZ, spec.beltY],
          [spec.hoodTipZ, spec.hoodTipY],
          [-halfL, spec.groundY + 0.18],
        ]
      : [
          [-halfL + 0.06, spec.groundY],
          [halfL - 0.06, spec.groundY],
          [halfL, spec.groundY + 0.14],
          [spec.rearBaseZ, spec.rearBaseY],
          [spec.windBaseZ, spec.beltY],
          [spec.hoodTipZ, spec.hoodTipY],
          [-halfL, spec.groundY + 0.16],
        ];

    const lowerMesh = new THREE.Mesh(
      makeExtrudedSideProfile(lowerPts, spec.width, 0.035, 0.06, 2),
      bodyMat
    );
    lowerMesh.castShadow = true;
    lowerMesh.receiveShadow = true;
    group.add(lowerMesh);

    // 2b. Upper Greenhouse / Cabin
    const cabBottom = spec.beltY - 0.04;
    const cabPts: [number, number][] = [
      [spec.windBaseZ + 0.02, cabBottom],
      [spec.rearRoofZ + (spec.pickupBed ? 0.04 : 0.42), cabBottom],
      [spec.rearRoofZ, spec.roofY],
      [spec.windTopZ, spec.roofY],
    ];
    if (cabPts[1][0] > spec.rearBaseZ - 0.04) {
      cabPts[1][0] = spec.rearBaseZ - 0.04;
    }

    const cabWidth = spec.width - 0.16;
    const cabMesh = new THREE.Mesh(
      makeExtrudedSideProfile(cabPts, cabWidth, 0.03, 0.05, 2),
      bodyMat
    );
    cabMesh.castShadow = true;
    group.add(cabMesh);

    // 2c. Recessed Wraparound Tinted Glass Band
    const glassPts: [number, number][] = [
      [cabPts[0][0] + 0.06, cabBottom + 0.04],
      [cabPts[1][0] - 0.06, cabBottom + 0.04],
      [cabPts[2][0] - 0.06, spec.roofY - 0.08],
      [cabPts[3][0] + 0.06, spec.roofY - 0.08],
    ];
    if (glassPts[1][0] > glassPts[0][0] + 0.25) {
      const glassSide = new THREE.Mesh(
        makeExtrudedSideProfile(glassPts, cabWidth + 0.05, 0.015, 0.015, 1),
        glassMat
      );
      group.add(glassSide);

      const wDx = cabPts[3][0] - cabPts[0][0];
      const wDy = spec.roofY - cabBottom;
      const wLen = Math.hypot(wDx, wDy) * 0.88;
      const wAngle = Math.atan2(wDx, wDy);
      const frontWin = new THREE.Mesh(new THREE.BoxGeometry(cabWidth - 0.14, wLen, 0.04), glassMat);
      frontWin.position.set(0, (cabBottom + spec.roofY) * 0.5, (cabPts[0][0] + cabPts[3][0]) * 0.5 - 0.025);
      frontWin.rotation.x = wAngle;
      group.add(frontWin);

      const rDx = cabPts[1][0] - cabPts[2][0];
      const rLen = Math.hypot(rDx, wDy) * 0.86;
      const rAngle = -Math.atan2(rDx, wDy);
      const rearWin = new THREE.Mesh(new THREE.BoxGeometry(cabWidth - 0.14, rLen, 0.04), glassMat);
      rearWin.position.set(0, (cabBottom + spec.roofY) * 0.5, (cabPts[1][0] + cabPts[2][0]) * 0.5 + 0.025);
      rearWin.rotation.x = rAngle;
      group.add(rearWin);

      const bPillarZ = (glassPts[0][0] + glassPts[1][0]) * 0.5;
      const bPillar = new THREE.Mesh(
        new THREE.BoxGeometry(cabWidth + 0.065, spec.roofY - cabBottom - 0.12, 0.10),
        darkTrimMat
      );
      bPillar.position.set(0, (cabBottom + spec.roofY) * 0.5, bPillarZ);
      group.add(bPillar);
    }

    // 2d. Bumpers & Lower SUV Cladding
    const bumperMat = spec.blackBumpers || spec.cladding ? darkTrimMat : bodyMat;
    for (const dir of [-1, 1]) {
      const bmp = new THREE.Mesh(new THREE.BoxGeometry(spec.width + 0.05, 0.19, 0.22), bumperMat);
      bmp.position.set(0, spec.groundY + 0.12, dir * (halfL - 0.05));
      group.add(bmp);
    }
    if (spec.cladding) {
      for (const sx of [-1, 1]) {
        const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, spec.wheelBaseHalf * 1.55), darkTrimMat);
        skirt.position.set(sx * (hw + 0.01), spec.groundY + 0.08, 0);
        group.add(skirt);
      }
    }

    // 2e. Open Cargo Bed for Hilux / Ravi Pickups
    if (spec.pickupBed) {
      const bedLen = halfL - spec.pickupBed.bedStartZ - 0.10;
      const bedCenterZ = spec.pickupBed.bedStartZ + bedLen * 0.5;
      const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(spec.width - 0.24, 0.12, bedLen), darkTrimMat);
      bedFloor.position.set(0, spec.pickupBed.bedRailY - 0.02, bedCenterZ);
      group.add(bedFloor);

      for (const sx of [-1, 1]) {
        const lip = new THREE.Mesh(
          new THREE.BoxGeometry(0.09, 0.07, bedLen + 0.06),
          spec.blackBumpers ? darkTrimMat : bodyMat
        );
        lip.position.set(sx * (hw - 0.06), spec.pickupBed.bedRailY + 0.05, bedCenterZ);
        group.add(lip);
      }

      if (spec.pickupBed.rollBar) {
        for (const sx of [-0.68, 0.68]) {
          const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.72, 8), chromeMat);
          bar.position.set(sx, spec.pickupBed.bedRailY + 0.30, spec.pickupBed.bedStartZ + 0.35);
          bar.rotation.x = 0.28;
          group.add(bar);
        }
        const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 1.4, 8), chromeMat);
        cross.rotation.z = Math.PI / 2;
        cross.position.set(0, spec.pickupBed.bedRailY + 0.62, spec.pickupBed.bedStartZ + 0.22);
        group.add(cross);
      } else {
        const rackBack = new THREE.Mesh(new THREE.BoxGeometry(spec.width - 0.28, 0.44, 0.05), darkTrimMat);
        rackBack.position.set(0, spec.pickupBed.bedRailY + 0.24, spec.pickupBed.bedStartZ + 0.06);
        group.add(rackBack);
      }
    }

    // 2f. SUV / Wagon R Roof Rails & Bolan Chrome Roof Rack
    if (spec.roofRails) {
      const rLen = Math.max(1.2, spec.rearRoofZ - spec.windTopZ - 0.25);
      const rCenter = (spec.rearRoofZ + spec.windTopZ) * 0.5;
      for (const sx of [-cabWidth * 0.39, cabWidth * 0.39]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.055, rLen), chromeMat);
        rail.position.set(sx, spec.roofY + 0.045, rCenter);
        group.add(rail);
      }
    }
    if (spec.roofRack) {
      const rack = new THREE.Mesh(new THREE.BoxGeometry(cabWidth - 0.22, 0.11, spec.length * 0.62), chromeMat);
      rack.position.set(0, spec.roofY + 0.08, 0.15);
      group.add(rack);
    }

    // 2g. Sport Spoiler
    if (spec.spoiler) {
      const spZ = spec.pickupBed ? halfL : spec.rearRoofZ > 1.1 ? spec.rearRoofZ + 0.02 : halfL - 0.14;
      const spY = spec.rearRoofZ > 1.1 ? spec.roofY + 0.03 : spec.rearBaseY + 0.05;
      const sp = new THREE.Mesh(new THREE.BoxGeometry(spec.width - 0.26, 0.05, 0.19), darkTrimMat);
      sp.position.set(0, spY, spZ);
      group.add(sp);
    }

    // 2h. Rear-Mounted Spare Wheel (Prado signature)
    if (spec.spareWheel) {
      const spWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 16), bodyMat);
      spWrap.rotation.x = Math.PI / 2;
      spWrap.position.set(0.16, spec.groundY + 0.68, halfL + 0.12);
      group.add(spWrap);
      const spCap = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.26, 14), chromeMat);
      spCap.rotation.x = Math.PI / 2;
      spCap.position.set(0.16, spec.groundY + 0.68, halfL + 0.12);
      group.add(spCap);
    }

    // 2i. Side Mirrors WITH bright glowing indicator strip & outer glow dot!
    for (const sx of [-1, 1] as const) {
      const mir = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.11, 0.12), bodyMat);
      mir.position.set(sx * (hw + 0.06), spec.beltY + 0.08, spec.windBaseZ + 0.18);
      group.add(mir);
      const mirBlink = new THREE.Mesh(
        new THREE.BoxGeometry(0.20, 0.055, 0.14),
        sx === -1 ? leftBlink : rightBlink
      );
      mirBlink.position.set(sx * (hw + 0.075), spec.beltY + 0.08, spec.windBaseZ + 0.18);
      group.add(mirBlink);
      const mirHalo = new THREE.Mesh(
        new THREE.PlaneGeometry(0.46, 0.36),
        sx === -1 ? leftBlinkGlow : rightBlinkGlow
      );
      mirHalo.position.set(sx * (hw + 0.12), spec.beltY + 0.08, spec.windBaseZ + 0.25);
      group.add(mirHalo);
    }

    // 2j. Front Grille + Headlights + Taillights + Brake Light + High-Vis Blinkers (Front & Rear!)
    const frontLightY = spec.hoodTipY - 0.09;
    const rearLightY = spec.rearBaseY - 0.14;
    const grille = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width * 0.50, spec.wheelR > 0.37 ? 0.22 : 0.14, 0.06),
      spec.chromeGrille ? chromeMat : darkTrimMat
    );
    grille.position.set(0, frontLightY, -halfL - 0.015);
    group.add(grille);

    // Center High-Mount Brake Light Strip (lights up bright red when traffic brakes!)
    const chmsl = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.06), brakeMat);
    chmsl.position.set(0, spec.roofY - 0.12, cabPts[2][0] + 0.05);
    group.add(chmsl);

    const lightW = kind === 'civic' || kind === 'sportage' || kind === 'tucson' ? 0.42 : 0.32;
    for (const side of [-1, 1] as const) {
      // Rear tail/brake housing
      const tl = new THREE.Mesh(new THREE.BoxGeometry(lightW, 0.14, 0.07), brakeMat);
      tl.position.set(side * (spec.width * 0.30), rearLightY, halfL + 0.02);
      group.add(tl);

      // Front headlight
      const hl = new THREE.Mesh(new THREE.BoxGeometry(lightW, 0.14, 0.07), headMat);
      hl.position.set(side * (spec.width * 0.32), frontLightY, -halfL - 0.02);
      group.add(hl);

      // Large bright Amber Rear & Front Turn Signals with Halo Flare!
      addBlinkerWithGlow(side * (hw - 0.10), rearLightY, halfL + 0.032, side, 0.28, 0.18);
      addBlinkerWithGlow(side * (hw - 0.10), frontLightY, -halfL - 0.032, side, 0.26, 0.16);
    }
    if (spec.ledLightBar) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.62, 0.05, 0.06), tailMat);
      bar.position.set(0, rearLightY + 0.02, halfL + 0.02);
      group.add(bar);
    }

    addPlate(group, 0.42, 0.17, spec.groundY + 0.22, halfL + 0.04);
    addPlate(group, 0.40, 0.15, spec.groundY + 0.18, -halfL - 0.04);

    // 2k. Dark Wheel Arch Wells + Wheels
    const wx = hw - 0.07;
    const wz = spec.wheelBaseHalf;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const well = new THREE.Mesh(
          new THREE.CylinderGeometry(spec.wheelR + 0.04, spec.wheelR + 0.04, 0.28, 12),
          wheelWellMat
        );
        well.rotation.z = Math.PI / 2;
        well.position.set(sx * (wx - 0.05), spec.wheelR + 0.01, sz * wz);
        group.add(well);

        addWheel(sx * wx, spec.wheelR, sz * wz, spec.wheelR, spec.wheelW, Boolean(spec.sportyRim));
      }
    }

    return {
      mesh: group,
      halfW: hw,
      halfL,
      height: spec.roofY + (spec.roofRails ? 0.08 : 0.02),
      wheels,
      leftBlink,
      rightBlink,
      leftBlinkGlow,
      rightBlinkGlow,
      brakeMat,
    };
  }

  // === 3. DECORATED PAKISTANI COACH BUS (BEDFORD TRUCK ART) ===
  if (kind === 'pak_bus') {
    const width = 2.50;
    const length = 8.8;
    const bodyH = 2.15;
    const wheelR = 0.50;
    const bodyColor = pick(BUS_COLORS);
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: bodyColor,
      metalness: 0.66,
      roughness: 0.2,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.4,
    });
    const bodyY = wheelR + bodyH * 0.5;
    addContactShadow(group, width, length, textures);
    addHeadlightPool(group, width, -length * 0.5, isNight, textures);

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(width, bodyH, length), bodyMat);
    chassis.position.set(0, bodyY, 0);
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    group.add(chassis);

    const goldMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.3, metalness: 0.6 });
    const redMat = new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.35, metalness: 0.4 });
    if (textures?.truckArt) {
      const artMat = new THREE.MeshPhysicalMaterial({
        map: textures.truckArt,
        roughness: 0.28,
        metalness: 0.18,
        clearcoat: 0.85,
        clearcoatRoughness: 0.12,
      });
      for (const side of [-1, 1]) {
        const panel = new THREE.Mesh(new THREE.PlaneGeometry(length - 0.18, 0.92), artMat);
        panel.position.set(side * (width * 0.5 + 0.015), bodyY - 0.32, 0);
        panel.rotation.y = side === 1 ? Math.PI / 2 : -Math.PI / 2;
        group.add(panel);
      }
      const rearArt = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.14, 0.92), artMat);
      rearArt.position.set(0, bodyY - 0.32, length * 0.5 + 0.018);
      group.add(rearArt);
    }

    const band1 = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, 0.20, length + 0.02), goldMat);
    band1.position.set(0, bodyY - 0.02, 0);
    group.add(band1);
    const band2 = new THREE.Mesh(new THREE.BoxGeometry(width + 0.05, 0.10, length + 0.02), redMat);
    band2.position.set(0, bodyY - 0.82, 0);
    group.add(band2);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, 0.78, length - 0.55), glassMat);
    strip.position.set(0, bodyY + 0.46, 0);
    group.add(strip);
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.06, 0.22, length - 0.1),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 })
    );
    roof.position.set(0, bodyY + bodyH * 0.5 + 0.11, 0);
    group.add(roof);
    const taj = new THREE.Mesh(new THREE.BoxGeometry(width - 0.22, 0.42, 0.55), goldMat);
    taj.position.set(0, bodyY + bodyH * 0.5 + 0.36, -length * 0.42);
    group.add(taj);
    const rack = new THREE.Mesh(new THREE.BoxGeometry(width - 0.45, 0.22, length * 0.62), chromeMat);
    rack.position.set(0, bodyY + bodyH * 0.5 + 0.28, 0.85);
    group.add(rack);

    for (const sx of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.10), darkTrimMat);
      m.position.set(sx * (width * 0.5 + 0.14), bodyY + 0.42, -length * 0.44);
      group.add(m);
    }
    for (const dir of [-1, 1]) {
      const bmp = new THREE.Mesh(new THREE.BoxGeometry(width + 0.06, 0.32, 0.26), darkTrimMat);
      bmp.position.set(0, wheelR + 0.14, dir * (length * 0.5 - 0.04));
      group.add(bmp);
    }

    const grille = new THREE.Mesh(new THREE.BoxGeometry(width * 0.52, 0.42, 0.06), chromeMat);
    grille.position.set(0, wheelR + 0.75, -length * 0.5 - 0.02);
    group.add(grille);
    for (const side of [-1, 1] as const) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.07), brakeMat);
      tl.position.set(side * (width * 0.33), bodyY - 0.52, length * 0.5 + 0.02);
      group.add(tl);
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.07), headMat);
      hl.position.set(side * (width * 0.33), bodyY - 0.52, -length * 0.5 - 0.02);
      group.add(hl);
      addBlinkerWithGlow(side * (width * 0.48 - 0.06), bodyY - 0.52, length * 0.5 + 0.04, side, 0.28, 0.20);
      addBlinkerWithGlow(side * (width * 0.48 - 0.06), bodyY - 0.52, -length * 0.5 - 0.04, side, 0.28, 0.20);
    }
    addPlate(group, 0.62, 0.24, wheelR + 0.28, length * 0.5 + 0.09, '#facc15', '#15803d');

    const wx = width * 0.5 - 0.08;
    const wz = length * 0.32;
    addWheel(-wx, wheelR, -wz, wheelR, 0.32, false);
    addWheel(wx, wheelR, -wz, wheelR, 0.32, false);
    addWheel(-wx, wheelR, wz, wheelR, 0.32, false);
    addWheel(wx, wheelR, wz, wheelR, 0.32, false);

    return {
      mesh: group,
      halfW: width * 0.5,
      halfL: length * 0.5,
      height: wheelR + bodyH + 0.45,
      wheels,
      leftBlink,
      rightBlink,
      leftBlinkGlow,
      rightBlinkGlow,
      brakeMat,
    };
  }

  // === 4. NPC MOTORCYCLE / BICYCLE WITH ARTICULATED HUMAN RIDER ===
  const isCycle = kind === 'npc_cycle';
  const bikeColor = pick(isCycle ? ['#0f766e', '#1d4ed8', '#334155', '#b91c1c'] : BIKE_COLORS);
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: bikeColor,
    metalness: 0.8,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.45,
  });
  const wR = isCycle ? 0.35 : 0.31;
  const wW = isCycle ? 0.05 : 0.09;

  addContactShadow(group, isCycle ? 0.68 : 0.85, isCycle ? 1.55 : 1.75, textures);
  if (!isCycle) addHeadlightPool(group, 0.9, -0.75, isNight, textures);

  addWheel(0, wR, -0.58, wR, wW);
  addWheel(0, wR, 0.58, wR, wW);

  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(isCycle ? 0.06 : 0.22, isCycle ? 0.34 : 0.40, isCycle ? 0.76 : 0.94),
    paintMat
  );
  frame.position.set(0, wR + 0.29, 0);
  group.add(frame);

  const hb = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.64, 8), rimMat);
  hb.rotation.z = Math.PI / 2;
  hb.position.set(0, 0.94, -0.40);
  group.add(hb);

  const tl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.05), brakeMat);
  tl.position.set(0, 0.72, 0.68);
  group.add(tl);
  if (!isCycle) {
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), headMat);
    hl.position.set(0, 0.84, -0.58);
    group.add(hl);
    addBlinkerWithGlow(-0.22, 0.72, 0.68, -1, 0.08, 0.06);
    addBlinkerWithGlow(0.22, 0.72, 0.68, 1, 0.08, 0.06);
  }

  const shirtMat = new THREE.MeshStandardMaterial({ color: pick(KURTA_COLORS), roughness: 0.82 });
  const pantMat = new THREE.MeshStandardMaterial({ color: isCycle ? '#334155' : '#1e3a5f', roughness: 0.9 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#c68d65', roughness: 0.7 });

  const pelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.14, 4, 8), pantMat);
  pelvis.rotation.z = Math.PI / 2;
  pelvis.position.set(0, 0.84, 0.24);
  group.add(pelvis);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.135, 0.48, 12), shirtMat);
  torso.scale.set(1.15, 1.0, 0.76);
  torso.position.set(0, 1.12, 0.16);
  torso.rotation.x = -0.26;
  torso.castShadow = true;
  group.add(torso);

  const headY = 1.48;
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(isCycle ? 0.12 : 0.14, 14, 14),
    isCycle
      ? skinMat
      : new THREE.MeshPhysicalMaterial({
          color: pick(['#111827', '#dc2626', '#f8fafc', '#1e3a8a']),
          roughness: 0.18,
          clearcoat: 0.9,
        })
  );
  head.position.set(0, headY, 0.06);
  head.castShadow = true;
  group.add(head);

  if (isCycle) {
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.125, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      darkTrimMat
    );
    hair.position.set(0, headY + 0.01, 0.06);
    group.add(hair);
  }

  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.036, 0.52, 8), shirtMat);
    arm.position.set(sx * 0.24, 1.12, -0.14);
    arm.rotation.x = 1.15;
    arm.rotation.z = sx * -0.18;
    group.add(arm);
  }

  if (isCycle) {
    pedalGroup = new THREE.Group();
    pedalGroup.position.set(0, 0.30, 0.02);
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.044, 0.54, 8), pantMat);
      leg.position.set(side * 0.15, side * 0.14, 0.08);
      leg.rotation.x = -0.35;
      pedalGroup.add(leg);
    }
    group.add(pedalGroup);
  } else {
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.048, 0.54, 8), pantMat);
      leg.position.set(side * 0.18, 0.56, 0.06);
      leg.rotation.x = 0.25;
      group.add(leg);
    }
  }

  return {
    mesh: group,
    halfW: isCycle ? 0.36 : 0.44,
    halfL: isCycle ? 0.80 : 0.88,
    height: 1.66,
    wheels,
    pedalGroup,
    leftBlink,
    rightBlink,
    leftBlinkGlow,
    rightBlinkGlow,
    brakeMat,
  };
}
