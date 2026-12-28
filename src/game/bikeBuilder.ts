import * as THREE from 'three';
import { MOD_MAP } from './catalog';
import { ProceduralTextures } from './textures';
import { BikeLoadout, BikeSpec, ModItem, RiderCustomization } from './types';

function normalizeExtrudeUVs(geo: THREE.BufferGeometry) {
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  if (!bb) return;
  const pos = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  if (!pos || !uv) return;
  const sz = Math.max(0.001, bb.max.z - bb.min.z);
  const sy = Math.max(0.001, bb.max.y - bb.min.y);
  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getZ(i) - bb.min.z) / sz;
    const v = (pos.getY(i) - bb.min.y) / sy;
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
}

export const DEFAULT_RIDER: RiderCustomization = {
  skinTone: '#c68d65',
  hairColor: '#171717',
  jacketColor: '#1e2430',
  jacketAccent: '#f59e0b',
  helmetStyle: 'fullface',
  helmetColor: '#f8fafc',
};

export interface ExhaustFlameRig {
  core: THREE.Mesh;
  mid: THREE.Mesh;
  outer: THREE.Mesh;
  rings: THREE.Mesh[];
  glowLight?: THREE.PointLight;
  outletWorldLocal: THREE.Vector3;
  axisDir: THREE.Vector3;
}

export interface BuiltBike {
  root: THREE.Group;
  frontWheel: THREE.Group;
  rearWheel: THREE.Group;
  pedalCrank?: THREE.Group;
  steerGroup: THREE.Group;
  speedNeedle?: THREE.Mesh;
  underglowStrips: THREE.Mesh[];
  underglowPlane?: THREE.Mesh;
  exhaustFlame?: THREE.Mesh;
  exhaustFlames: ExhaustFlameRig[];
  headlightGlowMats: THREE.MeshStandardMaterial[];
  riderGroup?: THREE.Group;
  riderTorso?: THREE.Group;
  riderHead?: THREE.Group;
  riderPedalLeft?: THREE.Group;
  riderPedalRight?: THREE.Group;
  rgbMode: boolean;
  headlightColor: string;
  dispose: () => void;
}

function createPaintMaterial(bike: BikeSpec, paintMod: ModItem | undefined, textures: ProceduralTextures): THREE.MeshPhysicalMaterial {
  const style = paintMod?.styleTag || 'stock';
  if (style === 'stock') {
    return new THREE.MeshPhysicalMaterial({
      color: bike.stockColor,
      metalness: 0.64,
      roughness: 0.2,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.38,
    });
  }
  if (style === 'matte') {
    return new THREE.MeshPhysicalMaterial({
      color: paintMod!.swatch,
      metalness: 0.25,
      roughness: 0.72,
      clearcoat: 0.05,
    });
  }
  if (style === 'pearl') {
    return new THREE.MeshPhysicalMaterial({
      color: paintMod!.swatch,
      metalness: 0.34,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      iridescence: 0.48,
      iridescenceIOR: 1.35,
      envMapIntensity: 1.45,
    });
  }
  if (style === 'carbon') {
    return new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      map: textures.carbon,
      metalness: 0.42,
      roughness: 0.25,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.3,
    });
  }
  if (style === 'chameleon') {
    return new THREE.MeshPhysicalMaterial({
      color: '#5b21b6',
      metalness: 0.92,
      roughness: 0.13,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      iridescence: 1.0,
      iridescenceIOR: 1.48,
      iridescenceThicknessRange: [150, 480],
      envMapIntensity: 1.65,
    });
  }
  if (style === 'gold_chrome') {
    return new THREE.MeshPhysicalMaterial({
      color: '#f5b82e',
      metalness: 0.98,
      roughness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.75,
    });
  }
  if (style === 'chrome') {
    return new THREE.MeshPhysicalMaterial({
      color: paintMod!.swatch,
      metalness: 0.95,
      roughness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.65,
    });
  }
  if (style === 'skin_fire') {
    return new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      map: textures.skinFire,
      emissive: '#ea580c',
      emissiveMap: textures.skinFire,
      emissiveIntensity: 0.28,
      metalness: 0.35,
      roughness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    });
  }
  if (style === 'skin_joker') {
    return new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      map: textures.skinJoker,
      metalness: 0.32,
      roughness: 0.2,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    });
  }
  if (style === 'skin_cyber') {
    return new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      map: textures.skinCyber,
      emissive: '#06b6d4',
      emissiveMap: textures.skinCyber,
      emissiveIntensity: 0.42,
      metalness: 0.45,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });
  }
  if (style === 'skin_camo') {
    return new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      map: textures.skinCamo,
      metalness: 0.12,
      roughness: 0.72,
      clearcoat: 0.08,
    });
  }
  if (style === 'skin_tiger') {
    return new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      map: textures.skinTiger,
      metalness: 0.28,
      roughness: 0.24,
      clearcoat: 0.92,
      clearcoatRoughness: 0.08,
    });
  }
  if (style === 'skin_galaxy') {
    return new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      map: textures.skinGalaxy,
      emissive: '#7e22ce',
      emissiveMap: textures.skinGalaxy,
      emissiveIntensity: 0.35,
      metalness: 0.55,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      iridescence: 0.65,
    });
  }
  if (style === 'skin_truck_art') {
    return new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      map: textures.truckArt,
      metalness: 0.35,
      roughness: 0.22,
      clearcoat: 0.95,
      clearcoatRoughness: 0.06,
    });
  }
  if (style === 'skin_dragon') {
    return new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      map: textures.skinDragon,
      emissive: '#991b1b',
      emissiveMap: textures.skinDragon,
      emissiveIntensity: 0.32,
      metalness: 0.55,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });
  }
  if (style === 'skin_thunder') {
    return new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      map: textures.skinThunder,
      emissive: '#38bdf8',
      emissiveMap: textures.skinThunder,
      emissiveIntensity: 0.45,
      metalness: 0.48,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    });
  }
  if (style === 'skin_venom') {
    return new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      map: textures.skinVenom,
      emissive: '#65a30d',
      emissiveMap: textures.skinVenom,
      emissiveIntensity: 0.36,
      metalness: 0.35,
      roughness: 0.22,
      clearcoat: 0.92,
      clearcoatRoughness: 0.08,
    });
  }
  if (style === 'metallic') {
    return new THREE.MeshPhysicalMaterial({
      color: paintMod!.swatch,
      metalness: 0.88,
      roughness: 0.17,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      reflectivity: 1.0,
      envMapIntensity: 1.6,
    });
  }
  return new THREE.MeshPhysicalMaterial({
    color: paintMod!.swatch,
    metalness: 0.78,
    roughness: 0.17,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.45,
  });
}

function buildWheel(
  radius: number,
  width: number,
  rimMod: ModItem | undefined,
  tireMod: ModItem | undefined,
  isFront: boolean,
  isCycle: boolean,
  tireTreadBump?: THREE.CanvasTexture,
  archetype?: string
): THREE.Group {
  const wheel = new THREE.Group();
  const isModernSport =
    archetype === 'r15v4' ||
    archetype === 'gsxr150' ||
    archetype === 'yamaha_e01' ||
    archetype === 'ninja400' ||
    archetype === 'duke390' ||
    archetype === 's1000rr' ||
    archetype === 'panigale_v4' ||
    archetype === 'r3' ||
    archetype === 'cb150f' ||
    archetype === 'tnt150';

  const isStockRim = !rimMod || rimMod.id === 'rim_stock';
  const rimStyle = isStockRim && isModernSport ? 'y_spoke' : rimMod?.styleTag || 'spoke';
  const tireStyle = tireMod?.styleTag || 'stock';

  const tireWidthMult =
    tireStyle === 'wide' ? 1.25 :
    tireStyle === 'redwall' ? 1.28 :
    tireStyle === 'gold_rotor' ? 1.38 :
    tireStyle === 'dual_disc' ? 1.48 : 1.0;

  const actualWidth = width * (isCycle ? 1.0 : tireWidthMult);
  const tubeR = actualWidth * 0.62;
  const tireR = radius - tubeR * 0.55;

  // Rubber Tire with procedural 3D tread bump map
  const tireMat = new THREE.MeshStandardMaterial({
    color: tireStyle === 'dual_disc' ? '#0d0e11' : '#17191e',
    bumpMap: tireTreadBump,
    bumpScale: tireTreadBump ? 0.035 : 0,
    roughness: tireStyle === 'gold_rotor' || tireStyle === 'dual_disc' ? 0.62 : 0.88,
    metalness: 0.04,
  });
  const tireGeo = new THREE.TorusGeometry(tireR, tubeR, 16, 38);
  tireGeo.rotateY(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  tire.receiveShadow = true;
  wheel.add(tire);

  // Red sidewall stripe for custom tires
  if (tireStyle === 'redwall' || tireStyle === 'dual_disc') {
    const stripeColor = tireStyle === 'redwall' ? '#dc2626' : '#06b6d4';
    const sMat = new THREE.MeshStandardMaterial({ color: stripeColor, roughness: 0.35, metalness: 0.25 });
    for (const side of [-1, 1]) {
      const sGeo = new THREE.TorusGeometry(tireR - tubeR * 0.2, 0.011, 8, 34);
      sGeo.rotateY(Math.PI / 2);
      const sMesh = new THREE.Mesh(sGeo, sMat);
      sMesh.position.x = side * (tubeR * 0.88);
      wheel.add(sMesh);
    }
  }

  // Rim Outer Barrel & signature stock sport colors
  const innerRimR = tireR - tubeR * 0.88;
  const isPrism = rimStyle === 'prism';
  const sigRimColor =
    isStockRim && archetype === 'duke390' ? '#ff5500' :
    isStockRim && isModernSport ? '#14171d' :
    rimMod?.swatch || '#9ca3af';
  const sigLipColor =
    isStockRim && archetype === 'ninja400' ? '#22c55e' :
    isStockRim && archetype === 'cb150f' ? '#ef4444' :
    isStockRim && archetype === 'yamaha_e01' ? '#0ea5e9' :
    isStockRim && archetype === 'duke390' ? '#ff7722' :
    isStockRim && archetype === 'panigale_v4' ? '#dc2626' :
    isStockRim && archetype === 's1000rr' ? '#38bdf8' :
    rimMod?.swatch2 || rimMod?.swatch || '#e2e8f0';

  const rimPrimary = new THREE.MeshPhysicalMaterial({
    color: sigRimColor,
    metalness: isPrism ? 0.92 : rimStyle === 'aero_disc' ? 0.45 : isStockRim && archetype === 'duke390' ? 0.55 : 0.82,
    roughness: rimStyle === 'five_star' ? 0.38 : 0.18,
    clearcoat: 0.85,
    iridescence: isPrism ? 1.0 : 0,
    iridescenceThicknessRange: [120, 520],
  });
  const rimAccent = new THREE.MeshStandardMaterial({
    color: sigLipColor,
    metalness: 0.85,
    roughness: 0.18,
    emissive: isStockRim && archetype === 'yamaha_e01' ? '#0ea5e9' : '#000000',
    emissiveIntensity: isStockRim && archetype === 'yamaha_e01' ? 1.8 : 0,
  });

  const barrelGeo = new THREE.TorusGeometry(innerRimR, 0.022, 10, 34);
  barrelGeo.rotateY(Math.PI / 2);
  const barrel = new THREE.Mesh(barrelGeo, rimStyle === 'red_lip' ? rimAccent : rimPrimary);
  wheel.add(barrel);

  // Colored rim tape / pin-stripe lip accent on custom & modern sport rims
  if ((rimMod && rimStyle !== 'spoke' && rimStyle !== 'five_star') || (isStockRim && isModernSport && archetype !== 'r15v4')) {
    for (const side of [-1, 1]) {
      const lipGeo = new THREE.TorusGeometry(innerRimR + 0.014, 0.008, 6, 34);
      lipGeo.rotateY(Math.PI / 2);
      const lip = new THREE.Mesh(lipGeo, rimAccent);
      lip.position.x = side * (actualWidth * 0.25 + 0.008);
      wheel.add(lip);
    }
  }

  // Yamaha E01 futuristic glowing electric-blue inner hub ring!
  if (archetype === 'yamaha_e01') {
    const evRingMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
    for (const side of [-1, 1]) {
      const evRing = new THREE.Mesh(new THREE.TorusGeometry(innerRimR * 0.48, 0.013, 8, 28), evRingMat);
      evRing.rotation.y = Math.PI / 2;
      evRing.position.x = side * (actualWidth * 0.36);
      wheel.add(evRing);
    }
  }

  // Center Hub
  const hubGeo = new THREE.CylinderGeometry(0.055, 0.055, actualWidth * 0.95, 16);
  hubGeo.rotateZ(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, rimPrimary);
  wheel.add(hub);

  // Spokes / Pattern
  if (rimStyle === 'spoke') {
    const spokeCount = isCycle ? 18 : 16;
    const spokeGeo = new THREE.CylinderGeometry(0.0045, 0.0045, innerRimR * 1.98, 6);
    for (let i = 0; i < spokeCount; i++) {
      const s = new THREE.Mesh(spokeGeo, rimPrimary);
      s.rotation.x = (i / spokeCount) * Math.PI;
      wheel.add(s);
    }
  } else if (rimStyle === 'five_star' || rimStyle === 'red_lip') {
    const count = rimStyle === 'five_star' ? 5 : 6;
    const spokeGeo = new THREE.BoxGeometry(0.026, innerRimR * 0.98, 0.036);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const g = new THREE.Group();
      g.rotation.x = angle;
      const s = new THREE.Mesh(spokeGeo, rimPrimary);
      s.position.y = innerRimR * 0.49;
      g.add(s);
      wheel.add(g);
    }
  } else if (rimStyle === 'y_spoke' || rimStyle === 'prism') {
    const count = 5;
    const armGeo = new THREE.BoxGeometry(0.022, innerRimR * 0.96, 0.022);
    for (let i = 0; i < count; i++) {
      const baseAngle = (i / count) * Math.PI * 2;
      for (const spread of [-0.14, 0.14]) {
        const g = new THREE.Group();
        g.rotation.x = baseAngle;
        const s = new THREE.Mesh(armGeo, i % 2 === 0 || !isPrism ? rimPrimary : rimAccent);
        s.position.y = innerRimR * 0.48;
        s.rotation.x = spread;
        g.add(s);
        wheel.add(g);
      }
    }
  } else if (rimStyle === 'blade' || rimStyle === 'turbo') {
    const count = rimStyle === 'turbo' ? 8 : 6;
    const bladeGeo = new THREE.BoxGeometry(0.024, innerRimR * 0.95, 0.052);
    for (let i = 0; i < count; i++) {
      const g = new THREE.Group();
      g.rotation.x = (i / count) * Math.PI * 2;
      const s = new THREE.Mesh(bladeGeo, rimPrimary);
      s.position.y = innerRimR * 0.46;
      s.rotation.y = 0.42;
      s.rotation.x = 0.2;
      g.add(s);
      wheel.add(g);
    }
  } else if (rimStyle === 'mesh') {
    const count = 12;
    const meshGeo = new THREE.CylinderGeometry(0.009, 0.009, innerRimR * 1.94, 6);
    for (let i = 0; i < count; i++) {
      const s = new THREE.Mesh(meshGeo, i % 2 === 0 ? rimPrimary : rimAccent);
      s.rotation.x = (i / count) * Math.PI + 0.15;
      wheel.add(s);
    }
  } else if (rimStyle === 'aero_disc') {
    const discGeo = new THREE.CylinderGeometry(innerRimR - 0.01, innerRimR - 0.01, 0.024, 28);
    discGeo.rotateZ(Math.PI / 2);
    const disc = new THREE.Mesh(discGeo, rimPrimary);
    wheel.add(disc);
    const ringGeo = new THREE.TorusGeometry(innerRimR * 0.62, 0.012, 8, 28);
    ringGeo.rotateY(Math.PI / 2);
    for (const side of [-1, 1]) {
      const r = new THREE.Mesh(ringGeo, rimAccent);
      r.position.x = side * 0.014;
      wheel.add(r);
    }
  }

  // Brake Rotors
  if (!isCycle && (isFront || tireStyle === 'dual_disc')) {
    const hasCustomDisc = tireStyle !== 'stock';
    const discR = hasCustomDisc ? innerRimR * 0.68 : innerRimR * 0.52;
    const discColor = tireStyle === 'gold_rotor' ? '#f59e0b' : tireStyle === 'dual_disc' ? '#38bdf8' : '#cbd5e1';
    const dMat = new THREE.MeshStandardMaterial({ color: discColor, metalness: 0.9, roughness: 0.2 });
    const sides = tireStyle === 'dual_disc' ? [-1, 1] : [1];
    for (const s of sides) {
      const rGeo = new THREE.CylinderGeometry(discR, discR, 0.008, 24);
      rGeo.rotateZ(Math.PI / 2);
      const rotor = new THREE.Mesh(rGeo, dMat);
      rotor.position.x = s * (actualWidth * 0.48);
      wheel.add(rotor);

      // Caliper accent
      if (hasCustomDisc) {
        const calMat = new THREE.MeshStandardMaterial({
          color: tireStyle === 'gold_rotor' ? '#dc2626' : '#f59e0b',
          roughness: 0.3,
          metalness: 0.6,
        });
        const cal = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.068, 0.045), calMat);
        cal.position.set(s * (actualWidth * 0.5), 0.05, discR * 0.85);
        wheel.add(cal);
      }
    }
  }

  return wheel;
}

export function buildBike(
  bike: BikeSpec,
  loadout: BikeLoadout,
  textures: ProceduralTextures,
  isCockpitView = false,
  showFullRider = false,
  riderCustom: RiderCustomization = DEFAULT_RIDER
): BuiltBike {
  const root = new THREE.Group();
  const isCycle = bike.archetype === 'cycle';
  const dim = bike.dimensions;

  const rimMod = MOD_MAP[loadout.rims];
  const paintMod = MOD_MAP[loadout.paint];
  const decalMod = MOD_MAP[loadout.decals];
  const exMod = MOD_MAP[loadout.exhaust];
  const hlMod = MOD_MAP[loadout.headlight];
  const hbMod = MOD_MAP[loadout.handlebar];
  const seatMod = MOD_MAP[loadout.seat];
  const engMod = MOD_MAP[loadout.engine];
  const fnMod = MOD_MAP[loadout.fender];
  const tireMod = MOD_MAP[loadout.tires];
  const ugMod = MOD_MAP[loadout.underglow];
  const rrMod = MOD_MAP[loadout.rear];

  const paintMat = createPaintMaterial(bike, paintMod, textures);
  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: '#e5e7eb',
    metalness: 0.96,
    roughness: 0.12,
    clearcoat: 0.6,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: '#1b1f27',
    metalness: 0.72,
    roughness: 0.42,
  });
  const engineMat = new THREE.MeshStandardMaterial({
    color: engMod?.styleTag === 'bigbore' ? '#d97706' : engMod?.styleTag === 'stage2' ? '#991b1b' : '#4b5563',
    metalness: 0.82,
    roughness: 0.32,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: '#15171b',
    metalness: 0.05,
    roughness: 0.9,
  });
  const windMat = new THREE.MeshPhysicalMaterial({
    color: '#0b101b',
    metalness: 0.12,
    roughness: 0.05,
    transparent: true,
    opacity: 0.62,
    clearcoat: 1.0,
  });

  // Wheels positioned along Z: Front at -wheelbase/2, Rear at +wheelbase/2 (facing -Z forward!)
  const fZ = -dim.wheelbase * 0.5;
  const rZ = dim.wheelbase * 0.5;

  const frontWheel = buildWheel(dim.wheelRadius, dim.wheelWidth, rimMod, tireMod, true, isCycle, textures.tireTreadBump, bike.archetype);
  frontWheel.position.set(0, dim.wheelRadius, fZ);
  root.add(frontWheel);

  const rearWheel = buildWheel(dim.wheelRadius, dim.wheelWidth * (isCycle ? 1 : 1.15), rimMod, tireMod, false, isCycle, textures.tireTreadBump, bike.archetype);
  rearWheel.position.set(0, dim.wheelRadius, rZ);
  root.add(rearWheel);

  // Frame Core & Swingarm
  const swingGeo = new THREE.BoxGeometry(0.036, 0.044, dim.wheelbase * 0.52);
  for (const side of [-1, 1]) {
    const sw = new THREE.Mesh(swingGeo, isCycle ? paintMat : darkMetalMat);
    sw.position.set(side * (dim.wheelWidth * 0.85 + 0.03), dim.wheelRadius + 0.03, rZ * 0.48);
    sw.rotation.x = 0.08;
    root.add(sw);
  }

  let pedalCrank: THREE.Group | undefined;

  if (isCycle) {
    // Classic Pakistani Sohrab Eagle tubular diamond frame
    const tubeR = 0.017;
    const makeTube = (a: THREE.Vector3, b: THREE.Vector3, r = tubeR, mat: THREE.Material = paintMat) => {
      const dist = a.distanceTo(b);
      const geo = new THREE.CylinderGeometry(r, r, dist, 10);
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      m.castShadow = true;
      return m;
    };
    const bb = new THREE.Vector3(0, 0.31, 0.05);
    const seatPostTop = new THREE.Vector3(0, dim.seatHeight - 0.14, 0.24);
    const headTop = new THREE.Vector3(0, dim.seatHeight - 0.04, fZ + 0.16);
    const headBot = new THREE.Vector3(0, dim.seatHeight - 0.22, fZ + 0.12);
    const rearAxle = new THREE.Vector3(0, dim.wheelRadius, rZ);

    root.add(makeTube(bb, seatPostTop));
    root.add(makeTube(seatPostTop, headTop));
    root.add(makeTube(bb, headBot));
    root.add(makeTube(headTop, headBot, 0.022));
    root.add(makeTube(seatPostTop, rearAxle, 0.012));
    root.add(makeTube(new THREE.Vector3(0, dim.seatHeight - 0.14, 0.24), new THREE.Vector3(0, dim.seatHeight, 0.26), 0.013, chromeMat));

    // Chainring + Pedals
    pedalCrank = new THREE.Group();
    pedalCrank.position.copy(bb);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.01, 20), chromeMat);
    ring.rotation.z = Math.PI / 2;
    ring.position.x = 0.06;
    pedalCrank.add(ring);
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.17, 0.022), chromeMat);
      arm.position.set(side * 0.085, side * 0.075, 0);
      pedalCrank.add(arm);
      const ped = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 0.055), rubberMat);
      ped.position.set(side * 0.125, side * 0.15, 0);
      pedalCrank.add(ped);
    }
    root.add(pedalCrank);
  } else {
    // Determine Modern Archetype Families
    const isEV = bike.archetype === 'yamaha_e01';
    const isDuke = bike.archetype === 'duke390';
    const isPanigale = bike.archetype === 'panigale_v4';
    const isS1000 = bike.archetype === 's1000rr';
    const isNinja = bike.archetype === 'ninja400';
    const isR15 = bike.archetype === 'r15v4';
    const isGSXR = bike.archetype === 'gsxr150';
    const isCB150 = bike.archetype === 'cb150f';
    const isModernNaked = isDuke || isCB150 || bike.archetype === 'tnt150' || bike.archetype === 'cb125f';
    const isSupersport = dim.hasFairing && !isEV;

    // Motorcycle Chassis Spine & Rear Monoshock / Twin Shocks
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, dim.wheelbase * 0.62), darkMetalMat);
    spine.position.set(0, 0.57, 0.0);
    root.add(spine);

    // KTM Duke 390 / Benelli TNT Signature Exposed Tubular Trellis Frame!
    if (isDuke || bike.archetype === 'tnt150') {
      const trellisColor = isDuke ? '#ff5500' : '#dc2626';
      const trellisMat = new THREE.MeshPhysicalMaterial({ color: trellisColor, metalness: 0.45, roughness: 0.28, clearcoat: 0.7 });
      const strut = (a: THREE.Vector3, b: THREE.Vector3, r = 0.014) => {
        const len = a.distanceTo(b);
        const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), trellisMat);
        m.position.copy(a).add(b).multiplyScalar(0.5);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
        root.add(m);
      };
      for (const side of [-1, 1]) {
        const sx = side * 0.145;
        strut(new THREE.Vector3(sx, 0.78, -0.44), new THREE.Vector3(sx, 0.50, 0.08));
        strut(new THREE.Vector3(sx, 0.68, -0.42), new THREE.Vector3(sx, 0.42, -0.02));
        strut(new THREE.Vector3(sx, 0.76, -0.36), new THREE.Vector3(sx, 0.46, -0.22));
        strut(new THREE.Vector3(sx, 0.62, -0.24), new THREE.Vector3(sx, 0.50, 0.08));
        // Rear orange subframe brace
        strut(new THREE.Vector3(sx * 0.9, 0.68, 0.18), new THREE.Vector3(sx * 0.72, 0.86, 0.62), 0.012);
      }
    }

    // Engine Block (Replaced by sleek Enclosed Cyber Battery Core on Yamaha E01!)
    if (isEV) {
      const batShape = new THREE.Shape();
      batShape.moveTo(-0.34, -0.14);
      batShape.lineTo(0.32, -0.12);
      batShape.lineTo(0.42, 0.08);
      batShape.lineTo(0.18, 0.24);
      batShape.lineTo(-0.30, 0.22);
      batShape.lineTo(-0.46, 0.02);
      batShape.closePath();
      const batGeo = new THREE.ExtrudeGeometry(batShape, { depth: 0.29, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.02, bevelSegments: 4 });
      batGeo.center();
      batGeo.rotateY(Math.PI / 2);
      const batteryCore = new THREE.Mesh(batGeo, new THREE.MeshPhysicalMaterial({ color: '#161f33', metalness: 0.7, roughness: 0.28, clearcoat: 0.85 }));
      batteryCore.position.set(0, 0.48, -0.05);
      batteryCore.castShadow = true;
      root.add(batteryCore);
    } else {
      const block = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.30), engineMat);
      block.position.set(0, 0.39, -0.02);
      block.castShadow = true;
      root.add(block);

      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.092, 0.22, 16), engineMat);
      cyl.position.set(0, 0.52, -0.10);
      cyl.rotation.x = 0.28;
      root.add(cyl);

      for (let i = 0; i < 5; i++) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.009, 0.17), chromeMat);
        fin.position.set(0, 0.45 + i * 0.032, -0.10);
        fin.rotation.x = 0.28;
        root.add(fin);
      }

      // Signature bronze clutch cover on Ducati Panigale V4 & modern supersports
      const coverMat = isPanigale
        ? new THREE.MeshStandardMaterial({ color: '#9c7d52', metalness: 0.88, roughness: 0.26 })
        : chromeMat;
      const coverGeo = new THREE.CylinderGeometry(0.102, 0.102, 0.28, 18);
      coverGeo.rotateZ(Math.PI / 2);
      const cover = new THREE.Mesh(coverGeo, coverMat);
      cover.position.set(0, 0.36, 0.02);
      root.add(cover);
    }

    // Engine Performance Mod Visuals (physically bolted to engine block / frame rails — zero floating!)
    const boltTube = (a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material) => {
      const len = a.distanceTo(b);
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(r, r, Math.max(0.02, len), 8), mat);
      seg.position.copy(a).add(b).multiplyScalar(0.5);
      seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      root.add(seg);
      return seg;
    };

    if (!isEV && !isSupersport && (engMod?.styleTag === 'polish' || engMod?.styleTag === 'bigbore' || engMod?.styleTag === 'stage2')) {
      const podColor = engMod.styleTag === 'stage2' ? '#ef4444' : engMod.styleTag === 'bigbore' ? '#f59e0b' : '#cbd5e1';
      // Intake boot connecting cylinder carb port straight to cone pod filter
      boltTube(new THREE.Vector3(0.05, 0.48, 0.02), new THREE.Vector3(0.115, 0.48, 0.11), 0.024, darkMetalMat);
      const pod = new THREE.Mesh(
        new THREE.ConeGeometry(0.044, 0.085, 12),
        new THREE.MeshStandardMaterial({ color: podColor, metalness: 0.72, roughness: 0.25 })
      );
      pod.rotation.x = -Math.PI / 2;
      pod.position.set(0.115, 0.48, 0.125);
      root.add(pod);
    }
    if (!isEV && !isSupersport && engMod?.styleTag === 'turbo') {
      // Turbo snail bolted tightly via manifold stub to the front engine casing
      const snailPos = new THREE.Vector3(0.128, 0.37, -0.14);
      boltTube(new THREE.Vector3(0.06, 0.39, -0.09), snailPos, 0.026, darkMetalMat);
      const snail = new THREE.Mesh(
        new THREE.TorusGeometry(0.048, 0.022, 10, 18),
        new THREE.MeshStandardMaterial({ color: '#06b6d4', metalness: 0.9, roughness: 0.18 })
      );
      snail.rotation.y = Math.PI / 2;
      snail.position.copy(snailPos);
      root.add(snail);
      // Front intercooler anchored directly to frame downtube with side brackets
      const ic = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.10, 0.042), chromeMat);
      ic.position.set(0, 0.42, -0.21);
      root.add(ic);
      boltTube(new THREE.Vector3(0, 0.44, -0.18), new THREE.Vector3(0, 0.56, -0.18), 0.012, darkMetalMat);
      boltTube(new THREE.Vector3(0.09, 0.40, -0.20), snailPos, 0.014, chromeMat);
    }
    if (engMod?.styleTag === 'nitro') {
      // Frame-clamped NOS bottle tucked solidly along the right subframe rail
      const nosMat = new THREE.MeshPhysicalMaterial({ color: '#2563eb', metalness: 0.85, roughness: 0.12, clearcoat: 1.0 });
      const railX = isSupersport || isEV ? dim.tankWidth * 0.38 : dim.tankWidth * 0.48;
      const nosPos = new THREE.Vector3(railX + 0.02, Math.min(dim.seatHeight - 0.14, 0.62), 0.24);
      const nosGroup = new THREE.Group();
      nosGroup.position.copy(nosPos);
      nosGroup.rotation.x = Math.PI / 2 - 0.18;
      const nos = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.15, 6, 12), nosMat);
      nosGroup.add(nos);
      const valve = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 0.042, 8),
        new THREE.MeshStandardMaterial({ color: '#f59e0b', metalness: 0.9, roughness: 0.2 })
      );
      valve.position.set(0, 0.105, 0);
      nosGroup.add(valve);
      // Dual steel clamp straps wrapping bottle into spine
      for (const cz of [-0.045, 0.045]) {
        const strap = new THREE.Mesh(new THREE.TorusGeometry(0.039, 0.006, 6, 14), darkMetalMat);
        strap.rotation.x = Math.PI / 2;
        strap.position.set(0, cz, 0);
        nosGroup.add(strap);
      }
      root.add(nosGroup);
      boltTube(new THREE.Vector3(0.04, nosPos.y, nosPos.z), nosPos, 0.011, darkMetalMat);
    }

    // Rear Suspension: Single central monoshock on modern bikes, twin chrome shocks on classics
    if (isSupersport || isEV || isModernNaked) {
      const mono = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.036, 0.32, 12),
        new THREE.MeshStandardMaterial({ color: isDuke ? '#ff5500' : isPanigale ? '#facc15' : '#dc2626', roughness: 0.35, metalness: 0.55 })
      );
      mono.position.set(0, 0.48, 0.26);
      mono.rotation.x = -0.62;
      root.add(mono);
    } else {
      for (const side of [-1, 1]) {
        const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.34, 10), chromeMat);
        shock.position.set(side * 0.135, 0.50, rZ - 0.14);
        shock.rotation.x = -0.32;
        root.add(shock);
        const spring = new THREE.Mesh(
          new THREE.CylinderGeometry(0.032, 0.032, 0.19, 10),
          new THREE.MeshStandardMaterial({ color: engMod?.styleTag === 'nitro' ? '#3b82f6' : '#dc2626', roughness: 0.35, metalness: 0.5 })
        );
        spring.position.set(side * 0.135, 0.52, rZ - 0.13);
        spring.rotation.x = -0.32;
        root.add(spring);
      }
    }

    // Side Kickstand detail tucked neatly on left
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.007, 0.28, 6), darkMetalMat);
    stand.position.set(-0.16, 0.19, 0.12);
    stand.rotation.x = 1.25;
    stand.rotation.z = 0.25;
    root.add(stand);

    // Side Battery Panels (classic bikes only; modern bikes use sculpted tail fairings)
    if (!isSupersport && !isEV && !isModernNaked) {
      const panelGeo = new THREE.BoxGeometry(dim.tankWidth * 0.98, 0.18, 0.30);
      const panel = new THREE.Mesh(panelGeo, paintMat);
      panel.position.set(0, 0.59, 0.16);
      panel.castShadow = true;
      root.add(panel);
    }

    // Sculpted Fuel Tank / Upper Canopy (Smooth Multi-Segment Beveled ExtrudeGeometry!)
    const tankShape = new THREE.Shape();
    tankShape.moveTo(-dim.tankLength * 0.52, 0);
    tankShape.lineTo(dim.tankLength * 0.52, 0.02);
    tankShape.quadraticCurveTo(dim.tankLength * 0.56, dim.tankHeight * 0.88, dim.tankLength * 0.18, dim.tankHeight);
    tankShape.quadraticCurveTo(-dim.tankLength * 0.08, dim.tankHeight * 1.04, -dim.tankLength * 0.30, dim.tankHeight * 0.78);
    tankShape.quadraticCurveTo(-dim.tankLength * 0.58, dim.tankHeight * 0.48, -dim.tankLength * 0.52, 0);
    const tankGeo = new THREE.ExtrudeGeometry(tankShape, {
      depth: dim.tankWidth,
      bevelEnabled: true,
      bevelThickness: 0.042,
      bevelSize: 0.032,
      bevelSegments: 5,
    });
    tankGeo.center();
    tankGeo.rotateY(Math.PI / 2);
    normalizeExtrudeUVs(tankGeo);
    const tankBB = tankGeo.boundingBox!;
    const tankFlankX = tankBB.max.x;
    const tankMat =
      isEV && (paintMod?.styleTag === 'stock' || !paintMod)
        ? new THREE.MeshPhysicalMaterial({ color: '#7a8899', metalness: 0.62, roughness: 0.22, clearcoat: 0.95 })
        : paintMat;
    const tank = new THREE.Mesh(tankGeo, tankMat);
    tank.position.set(0, isSupersport || isEV ? 0.78 : 0.77, -0.15);
    tank.castShadow = true;
    root.add(tank);

    // Custom Tank Decals / Racing Stickers (seated DEAD FLUSH on computed tank flank!)
    const decStyle = decalMod?.styleTag || 'none';
    if (decStyle !== 'none') {
      const dColor1 = decalMod?.swatch || '#ffffff';
      const dColor2 = decalMod?.swatch2 || '#f59e0b';
      const emissiveStyle = decStyle === 'laser' || decStyle === 'lightning' || decStyle === 'joker_sticker';
      const dMat1 = new THREE.MeshStandardMaterial({
        color: dColor1,
        roughness: 0.22,
        metalness: 0.42,
        emissive: emissiveStyle ? dColor1 : '#000000',
        emissiveIntensity: decStyle === 'laser' ? 1.15 : decStyle === 'lightning' ? 0.95 : decStyle === 'joker_sticker' ? 0.55 : 0,
      });
      const dMat2 = new THREE.MeshStandardMaterial({
        color: dColor2,
        roughness: 0.22,
        metalness: 0.5,
        emissive: decStyle === 'laser' ? dColor2 : '#000000',
        emissiveIntensity: decStyle === 'laser' ? 0.9 : 0,
      });
      const baseTankY = isSupersport || isEV ? 0.78 : 0.77;
      const baseTankZ = -0.15;
      const maxLen = Math.max(0.24, (tankBB.max.z - tankBB.min.z) * 0.62);

      for (const side of [-1, 1]) {
        const sx = side * (tankFlankX + 0.002);
        const stripT = 0.006;

        if (decStyle === 'joker_sticker') {
          const slash = new THREE.Mesh(new THREE.BoxGeometry(stripT, 0.026, maxLen * 0.85), dMat2);
          slash.position.set(sx, baseTankY + 0.015, baseTankZ);
          slash.rotation.x = -0.18;
          root.add(slash);
          const smile = new THREE.Mesh(
            new THREE.TorusGeometry(0.036, 0.007, 6, 18, Math.PI),
            new THREE.MeshBasicMaterial({ color: '#dc2626' })
          );
          smile.rotation.y = Math.PI / 2;
          smile.rotation.x = Math.PI;
          smile.position.set(sx + side * 0.003, baseTankY + 0.002, baseTankZ);
          root.add(smile);
          const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), dMat1);
          diamond.scale.set(0.3, 1.0, 0.7);
          diamond.position.set(sx + side * 0.003, baseTankY + 0.032, baseTankZ + 0.09);
          root.add(diamond);
        } else if (decStyle === 'viper') {
          for (let v = 0; v < 2; v++) {
            const fang = new THREE.Mesh(new THREE.BoxGeometry(stripT, 0.022, maxLen * 0.56), v === 0 ? dMat1 : dMat2);
            fang.position.set(sx, baseTankY + 0.018 - v * 0.03, baseTankZ + 0.03);
            fang.rotation.x = -0.34;
            root.add(fang);
          }
        } else if (decStyle === 'gold_wing') {
          for (let w = 0; w < 3; w++) {
            const feather = new THREE.Mesh(
              new THREE.BoxGeometry(stripT, 0.015, maxLen * (0.72 - w * 0.16)),
              w === 1 ? dMat2 : dMat1
            );
            feather.position.set(sx, baseTankY + 0.03 - w * 0.024, baseTankZ - 0.02 + w * 0.02);
            feather.rotation.x = 0.14 - w * 0.05;
            root.add(feather);
          }
        } else if (decStyle === 'lightning') {
          const b1 = new THREE.Mesh(new THREE.BoxGeometry(stripT, 0.022, maxLen * 0.45), dMat1);
          b1.position.set(sx, baseTankY + 0.02, baseTankZ - 0.06);
          b1.rotation.x = 0.35;
          root.add(b1);
          const b2 = new THREE.Mesh(new THREE.BoxGeometry(stripT, 0.018, maxLen * 0.45), dMat2);
          b2.position.set(sx, baseTankY - 0.008, baseTankZ + 0.05);
          b2.rotation.x = -0.32;
          root.add(b2);
        } else if (decStyle === 'motogp') {
          const plate = new THREE.Mesh(new THREE.BoxGeometry(stripT, 0.068, maxLen * 0.48), dMat1);
          plate.position.set(sx, baseTankY + 0.006, baseTankZ);
          root.add(plate);
          const bar = new THREE.Mesh(new THREE.BoxGeometry(stripT + 0.002, 0.018, maxLen * 0.85), dMat2);
          bar.position.set(sx, baseTankY - 0.028, baseTankZ);
          root.add(bar);
        } else if (decStyle === 'tribal') {
          const blade1 = new THREE.Mesh(new THREE.BoxGeometry(stripT, 0.024, maxLen * 0.78), dMat1);
          blade1.position.set(sx, baseTankY + 0.016, baseTankZ);
          blade1.rotation.x = 0.22;
          root.add(blade1);
          const blade2 = new THREE.Mesh(new THREE.BoxGeometry(stripT, 0.016, maxLen * 0.52), dMat2);
          blade2.position.set(sx, baseTankY - 0.016, baseTankZ - 0.03);
          blade2.rotation.x = -0.18;
          root.add(blade2);
        } else if (decStyle === 'skull_flame') {
          const skull = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.024, stripT, 10), dMat2);
          skull.rotation.z = Math.PI / 2;
          skull.position.set(sx, baseTankY + 0.014, baseTankZ - 0.02);
          root.add(skull);
          for (let f = 0; f < 3; f++) {
            const tongue = new THREE.Mesh(new THREE.BoxGeometry(stripT, 0.015, maxLen * (0.48 - f * 0.08)), dMat1);
            tongue.position.set(sx, baseTankY + 0.028 - f * 0.024, baseTankZ + 0.08);
            tongue.rotation.x = 0.14 - f * 0.08;
            root.add(tongue);
          }
        } else if (decStyle === 'samurai') {
          const slash1 = new THREE.Mesh(new THREE.BoxGeometry(stripT, 0.022, maxLen * 0.84), dMat1);
          slash1.position.set(sx, baseTankY + 0.012, baseTankZ);
          slash1.rotation.x = -0.26;
          root.add(slash1);
          const slash2 = new THREE.Mesh(new THREE.BoxGeometry(stripT + 0.002, 0.012, maxLen * 0.72), dMat2);
          slash2.position.set(sx, baseTankY - 0.018, baseTankZ + 0.01);
          slash2.rotation.x = 0.24;
          root.add(slash2);
          const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), dMat1);
          crest.scale.set(0.28, 1.0, 0.85);
          crest.position.set(sx + side * 0.002, baseTankY + 0.018, baseTankZ - 0.04);
          root.add(crest);
        } else if (decStyle === 'eagle_wings') {
          for (let w = 0; w < 4; w++) {
            const wing = new THREE.Mesh(new THREE.BoxGeometry(stripT, 0.013, maxLen * (0.82 - w * 0.14)), w % 2 === 0 ? dMat1 : dMat2);
            wing.position.set(sx, baseTankY + 0.036 - w * 0.02, baseTankZ + w * 0.018);
            wing.rotation.x = 0.20 - w * 0.04;
            root.add(wing);
          }
        } else if (decStyle === 'pak_flag') {
          const greenBand = new THREE.Mesh(new THREE.BoxGeometry(stripT, 0.072, maxLen * 0.62), dMat1);
          greenBand.position.set(sx, baseTankY + 0.006, baseTankZ + 0.03);
          root.add(greenBand);
          const whiteBand = new THREE.Mesh(new THREE.BoxGeometry(stripT, 0.072, maxLen * 0.22), dMat2);
          whiteBand.position.set(sx, baseTankY + 0.006, baseTankZ - maxLen * 0.34);
          root.add(whiteBand);
          const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.005, 6, 16, Math.PI * 1.45), dMat2);
          crescent.rotation.y = Math.PI / 2;
          crescent.position.set(sx + side * 0.003, baseTankY + 0.008, baseTankZ + 0.03);
          root.add(crescent);
        } else if (decStyle === 'turbo_claw') {
          for (let c = -1; c <= 1; c++) {
            const rip = new THREE.Mesh(new THREE.BoxGeometry(stripT, 0.018, maxLen * 0.56), dMat1);
            rip.position.set(sx, baseTankY + c * 0.028, baseTankZ);
            rip.rotation.x = -0.34;
            root.add(rip);
            const shadow = new THREE.Mesh(new THREE.BoxGeometry(stripT, 0.008, maxLen * 0.50), dMat2);
            shadow.position.set(sx, baseTankY + c * 0.028 - 0.01, baseTankZ + 0.01);
            shadow.rotation.x = -0.34;
            root.add(shadow);
          }
        } else if (decStyle === 'wolf_pack') {
          const shield = new THREE.Mesh(new THREE.OctahedronGeometry(0.044, 0), dMat2);
          shield.scale.set(0.22, 1.0, 1.15);
          shield.position.set(sx, baseTankY + 0.012, baseTankZ - 0.02);
          root.add(shield);
          const inner = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), dMat1);
          inner.scale.set(0.28, 1.0, 0.95);
          inner.position.set(sx + side * 0.002, baseTankY + 0.016, baseTankZ - 0.02);
          root.add(inner);
          const trail = new THREE.Mesh(new THREE.BoxGeometry(stripT, 0.016, maxLen * 0.72), dMat2);
          trail.position.set(sx, baseTankY - 0.022, baseTankZ + 0.04);
          root.add(trail);
        } else if (decStyle === 'check_flag') {
          const cols = 6;
          const sqL = (maxLen * 0.76) / cols;
          for (let r = 0; r < 2; r++) {
            for (let c = 0; c < cols; c++) {
              const sq = new THREE.Mesh(
                new THREE.BoxGeometry(stripT, 0.032, sqL * 0.94),
                (r + c) % 2 === 0 ? dMat1 : dMat2
              );
              sq.position.set(
                sx,
                baseTankY + 0.02 - r * 0.034,
                baseTankZ - maxLen * 0.32 + c * sqL
              );
              root.add(sq);
            }
          }
        } else if (decStyle === 'crown_king') {
          const baseBar = new THREE.Mesh(new THREE.BoxGeometry(stripT, 0.018, 0.14), dMat1);
          baseBar.position.set(sx, baseTankY - 0.012, baseTankZ);
          root.add(baseBar);
          for (const px of [-0.048, 0, 0.048]) {
            const spike = new THREE.Mesh(new THREE.ConeGeometry(0.018, px === 0 ? 0.056 : 0.042, 4), dMat1);
            spike.position.set(sx, baseTankY + (px === 0 ? 0.02 : 0.014), baseTankZ + px);
            root.add(spike);
          }
          const ruby = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), dMat2);
          ruby.scale.set(0.45, 1.0, 1.0);
          ruby.position.set(sx + side * 0.003, baseTankY - 0.012, baseTankZ);
          root.add(ruby);
        } else {
          const strip1 = new THREE.Mesh(new THREE.BoxGeometry(stripT, 0.03, maxLen * 0.88), dMat1);
          strip1.position.set(sx, baseTankY + 0.012, baseTankZ);
          strip1.rotation.x = decStyle === 'racing' ? -0.16 : decStyle === 'flame' ? 0.1 : 0;
          root.add(strip1);
          const strip2 = new THREE.Mesh(new THREE.BoxGeometry(stripT, 0.016, maxLen * 0.74), dMat2);
          strip2.position.set(sx, baseTankY - 0.022, baseTankZ + 0.01);
          strip2.rotation.x = decStyle === 'racing' ? -0.16 : -0.04;
          root.add(strip2);

          if (decStyle === 'pakistan') {
            const crescent = new THREE.Mesh(
              new THREE.TorusGeometry(0.03, 0.007, 8, 20, Math.PI * 1.45),
              dMat2
            );
            crescent.rotation.y = Math.PI / 2;
            crescent.position.set(sx + side * 0.003, baseTankY + 0.008, baseTankZ);
            root.add(crescent);
          }
        }
      }
    }

    // Flush race fuel cap
    if (!isEV) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.042, 0.02, 16), chromeMat);
      cap.position.set(0, 0.78 + dim.tankHeight * 0.54, -0.18);
      root.add(cap);
    }

    // === SCULPTED CURVED AERODYNAMIC BODYWORK (NO CUBES!) ===

    if (isSupersport || isEV) {
      // Swept Side Fairing Profile (Smooth Bezier Extrude!)
      const fShape = new THREE.Shape();
      fShape.moveTo(-0.46, 0.28);
      fShape.lineTo(0.28, 0.20); // Lower bellypan
      fShape.quadraticCurveTo(0.42, 0.34, 0.20, 0.58); // Rear cut edge
      fShape.quadraticCurveTo(0.04, 0.76, -0.34, 0.84); // Top curve up to nose
      fShape.quadraticCurveTo(-0.66, 0.78, -0.58, 0.52); // Sharp nose beak
      fShape.quadraticCurveTo(-0.54, 0.38, -0.46, 0.28);
      const sideFairGeo = new THREE.ExtrudeGeometry(fShape, {
        depth: 0.05,
        bevelEnabled: true,
        bevelThickness: 0.026,
        bevelSize: 0.018,
        bevelSegments: 4,
      });
      sideFairGeo.rotateY(Math.PI / 2);
      normalizeExtrudeUVs(sideFairGeo);

      const fairingMat =
        isEV && (paintMod?.styleTag === 'stock' || !paintMod)
          ? new THREE.MeshPhysicalMaterial({ color: '#1b273c', metalness: 0.62, roughness: 0.24, clearcoat: 0.9 })
          : paintMat;

      for (const side of [-1, 1]) {
        const panel = new THREE.Mesh(sideFairGeo, fairingMat);
        panel.position.set(side * (dim.tankWidth * 0.50) - (side === 1 ? 0.01 : 0.04), 0.02, -0.14);
        panel.castShadow = true;
        root.add(panel);

        // Signature Model Graphics / Vents / Winglets (flush to fairing bevel!)
        const fx = side * (dim.tankWidth * 0.50 + 0.034);
        if (isNinja) {
          // Black lower bellypan + sharp black slash
          const belly = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.22, 0.62), darkMetalMat);
          belly.position.set(fx - side * 0.004, 0.35, -0.12);
          belly.rotation.x = 0.08;
          root.add(belly);
          const slash = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.056, 0.46), new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.25 }));
          slash.position.set(fx + side * 0.004, 0.58, -0.20);
          slash.rotation.x = -0.44;
          root.add(slash);
        } else if (isS1000) {
          // BMW M-Livery Blue & Red Diagonal Stripes on White Fairing!
          const mBlue = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.2, metalness: 0.35 });
          const mRed = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.2, metalness: 0.35 });
          const mCyan = new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.2, metalness: 0.35 });
          const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.08, 0.50), mBlue);
          s1.position.set(fx + side * 0.003, 0.56, -0.22);
          s1.rotation.x = -0.46;
          root.add(s1);
          const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.05, 0.44), mRed);
          s2.position.set(fx + side * 0.004, 0.48, -0.18);
          s2.rotation.x = -0.46;
          root.add(s2);
          const s3 = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.036, 0.38), mCyan);
          s3.position.set(fx + side * 0.004, 0.63, -0.25);
          s3.rotation.x = -0.46;
          root.add(s3);
        } else if (isGSXR) {
          // Suzuki White & Red racing flash
          const wFlash = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.085, 0.48), new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.22 }));
          wFlash.position.set(fx + side * 0.003, 0.55, -0.22);
          wFlash.rotation.x = -0.44;
          root.add(wFlash);
          const rDot = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.034, 0.26), new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.22 }));
          rDot.position.set(fx + side * 0.004, 0.64, -0.26);
          rDot.rotation.x = -0.44;
          root.add(rDot);
        } else if (isPanigale) {
          // Ducati recessed shark-gill vents
          for (let g = 0; g < 3; g++) {
            const gill = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.024, 0.14), darkMetalMat);
            gill.position.set(fx + side * 0.002, 0.52 + g * 0.055, -0.26 + g * 0.03);
            gill.rotation.x = -0.4;
            root.add(gill);
          }
        } else if (isR15) {
          // Stealth silver/gold R-line pinstripe
          const line = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.024, 0.46), chromeMat);
          line.position.set(fx + side * 0.003, 0.58, -0.20);
          line.rotation.x = -0.44;
          root.add(line);
        } else if (isEV) {
          // Signature Yamaha E01 Glowing Electric-Blue Neon LED Chevron Ribbons (mounted inside fairing flank!)
          const neonMat = new THREE.MeshStandardMaterial({
            color: '#38bdf8',
            emissive: '#0ea5e9',
            emissiveIntensity: 3.4,
            roughness: 0.1,
          });
          const upperStrip = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.026, 0.50), neonMat);
          upperStrip.position.set(fx + side * 0.004, 0.66, -0.20);
          upperStrip.rotation.x = -0.50;
          root.add(upperStrip);
          const lowerStrip = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.026, 0.38), neonMat);
          lowerStrip.position.set(fx + side * 0.004, 0.42, -0.16);
          lowerStrip.rotation.x = 0.60;
          root.add(lowerStrip);
          // Rear glowing tail cyber stripe anchored tightly to tail cowl sides
          const tailNeon = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.42), neonMat);
          tailNeon.position.set(side * (dim.tankWidth * 0.36 + 0.015), dim.seatHeight + 0.06, 0.48);
          tailNeon.rotation.x = -0.24;
          root.add(tailNeon);
        }

        // Aerodynamic MotoGP Winglets (firmly embedded into the nose fairing flank!)
        if (isS1000 || isPanigale || isNinja || isR15) {
          const wingMat = isPanigale || isNinja ? paintMat : darkMetalMat;
          const wing = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.02, 0.16), wingMat);
          wing.position.set(side * (dim.tankWidth * 0.50 + 0.036), 0.62, -0.40);
          wing.rotation.z = side * -0.18;
          wing.rotation.x = 0.14;
          root.add(wing);
        }
      }

      // Sculpted Aero Nose Cone & Curved Double-Bubble Smoked Windscreen
      const noseGeo = new THREE.ConeGeometry(0.24, 0.48, 12);
      noseGeo.rotateX(-Math.PI / 2 - 0.16);
      noseGeo.scale(1.08, 0.64, 1.0);
      const nose = new THREE.Mesh(noseGeo, isEV ? tankMat : paintMat);
      nose.position.set(0, 0.82, -0.58);
      nose.castShadow = true;
      root.add(nose);

      // Curved Bubble Windscreen
      const windGeo = new THREE.SphereGeometry(0.22, 16, 12, 0, Math.PI, 0, Math.PI * 0.52);
      windGeo.scale(0.88, 0.85, 1.38);
      const wind = new THREE.Mesh(windGeo, windMat);
      wind.position.set(0, 0.90, -0.50);
      wind.rotation.x = 0.58;
      root.add(wind);

      // Sport Fairing Mirrors angled sharply forward
      for (const side of [-1, 1]) {
        const mStalk = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.018, 0.032), darkMetalMat);
        mStalk.position.set(side * 0.24, 0.96, -0.56);
        mStalk.rotation.z = side * 0.45;
        root.add(mStalk);
        const mPod = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.048, 0.025), darkMetalMat);
        mPod.position.set(side * 0.30, 1.00, -0.56);
        root.add(mPod);
      }
    } else if (dim.hasAdventureCowl || isModernNaked) {
      // Sculpted Angular Tank Shrouds (Beveled ExtrudeGeometry for CB 150F, Duke 390, TNT 150!)
      const shShape = new THREE.Shape();
      shShape.moveTo(0, 0);
      shShape.lineTo(0.26, 0.08);
      shShape.lineTo(0.32, 0.28);
      shShape.lineTo(0.08, 0.22);
      shShape.closePath();
      const shGeo = new THREE.ExtrudeGeometry(shShape, {
        depth: 0.038,
        bevelEnabled: true,
        bevelThickness: 0.018,
        bevelSize: 0.014,
        bevelSegments: 3,
      });
      shGeo.rotateY(Math.PI / 2);

      const shroudMat = isDuke
        ? new THREE.MeshPhysicalMaterial({ color: '#ff5500', metalness: 0.35, roughness: 0.22, clearcoat: 0.9 })
        : paintMat;

      for (const side of [-1, 1]) {
        const shroud = new THREE.Mesh(shGeo, shroudMat);
        shroud.position.set(side * (dim.tankWidth * 0.54) - (side === 1 ? 0.01 : 0.03), 0.56, -0.14);
        shroud.rotation.y = side * -0.16;
        root.add(shroud);
      }

      // Sleek under-engine belly spoiler on CB 150F / Duke 390
      if (isCB150 || isDuke) {
        const chin = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.12, 0.38),
          isDuke ? new THREE.MeshStandardMaterial({ color: '#ff5500', roughness: 0.35 }) : darkMetalMat
        );
        chin.position.set(0, 0.26, -0.12);
        chin.rotation.x = 0.2;
        root.add(chin);
      }
    }

    // === SPLIT SPORT SEAT & SHARP SWEPT TAIL (No Boxy Cubes!) ===
    const seatStyle = seatMod?.styleTag || 'stock';
    const seatMat = new THREE.MeshStandardMaterial({
      color:
        seatStyle === 'tan' ? '#92400e' :
        seatStyle === 'quilt_red' ? '#ffffff' :
        seatStyle === 'alcantara' ? '#ffffff' :
        seatStyle === 'dual_tone' ? '#f5f5f4' :
        '#14161b',
      map: seatStyle === 'quilt_red' ? textures.quiltRed : seatStyle === 'alcantara' ? textures.quiltBlack : null,
      roughness: seatStyle === 'alcantara' ? 0.92 : 0.72,
      metalness: 0.04,
    });

    if (isSupersport || isEV || isModernNaked) {
      // Sculpted sharp upswept tail cowl
      const tailShape = new THREE.Shape();
      tailShape.moveTo(0, 0);
      tailShape.lineTo(0.46, 0.18);
      tailShape.lineTo(0.56, 0.24);
      tailShape.lineTo(0.32, 0.21);
      tailShape.lineTo(-0.08, 0.06);
      tailShape.closePath();
      const tailGeo = new THREE.ExtrudeGeometry(tailShape, {
        depth: dim.tankWidth * 0.76,
        bevelEnabled: true,
        bevelThickness: 0.024,
        bevelSize: 0.018,
        bevelSegments: 4,
      });
      tailGeo.center();
      tailGeo.rotateY(Math.PI / 2);
      const tailCowl = new THREE.Mesh(tailGeo, isEV ? tankMat : isDuke ? darkMetalMat : paintMat);
      tailCowl.position.set(0, dim.seatHeight + 0.04, 0.50);
      tailCowl.castShadow = true;
      root.add(tailCowl);

      // Rider lower sculpted seat cushion
      const riderPad = new THREE.Mesh(new THREE.BoxGeometry(dim.tankWidth * 0.74, 0.07, 0.34), seatMat);
      riderPad.position.set(0, dim.seatHeight - 0.03, 0.24);
      riderPad.rotation.x = -0.06;
      root.add(riderPad);

      // Raised pillion pad (or sculpted solo cowl hump!)
      if (seatStyle === 'solo_hump' || isPanigale || isS1000) {
        const hump = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), isEV ? tankMat : paintMat);
        hump.scale.set(1.0, 0.78, 1.38);
        hump.position.set(0, dim.seatHeight + 0.09, 0.56);
        root.add(hump);
      } else {
        const pillion = new THREE.Mesh(new THREE.BoxGeometry(dim.tankWidth * 0.58, 0.06, 0.24), seatMat);
        pillion.position.set(0, dim.seatHeight + 0.09, 0.54);
        pillion.rotation.x = -0.22;
        root.add(pillion);
      }
    } else {
      const seatLen = seatStyle === 'solo_hump' ? 0.42 : 0.62;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(dim.tankWidth * 0.92, 0.095, seatLen), seatMat);
      seat.position.set(0, dim.seatHeight - 0.04, seatStyle === 'solo_hump' ? 0.28 : 0.36);
      seat.castShadow = true;
      root.add(seat);

      if (seatStyle === 'dual_tone') {
        const capRear = new THREE.Mesh(new THREE.BoxGeometry(dim.tankWidth * 0.90, 0.098, 0.24), new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.7 }));
        capRear.position.set(0, dim.seatHeight - 0.036, 0.56);
        root.add(capRear);
      }
      if (seatStyle === 'solo_hump') {
        const hump = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), paintMat);
        hump.scale.set(1.0, 0.95, 1.35);
        hump.position.set(0, dim.seatHeight - 0.04, 0.55);
        root.add(hump);
      }
    }
  }

  // Classic bicycle saddle (outside else branch)
  if (isCycle) {
    const saddleMat = new THREE.MeshStandardMaterial({ color: '#181a1f', roughness: 0.7 });
    const saddle = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 12), saddleMat);
    saddle.rotation.x = -Math.PI / 2;
    saddle.scale.set(1.1, 1.0, 0.48);
    saddle.position.set(0, dim.seatHeight + 0.02, 0.26);
    root.add(saddle);
  }

  // EXHAUST / SILENCER (Mathematically connected header -> canister inlet -> tip -> multi-layer blue nitro flame!)
  let exhaustFlame: THREE.Mesh | undefined;
  const exhaustFlames: ExhaustFlameRig[] = [];
  const isElectricBike = bike.archetype === 'yamaha_e01';

  const createFlameRig = (outletPos: THREE.Vector3, axisDir: THREE.Vector3, addLight: boolean): ExhaustFlameRig => {
    const dir = axisDir.clone().normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);

    const flameGroup = new THREE.Group();
    flameGroup.position.copy(outletPos);
    flameGroup.quaternion.copy(quat);
    root.add(flameGroup);

    // Tip anchored at z = 0, pointing back along +Z (cone apex at tail)
    const coreGeo = new THREE.ConeGeometry(0.036, 0.42, 12, 1, true);
    coreGeo.rotateX(Math.PI / 2);
    coreGeo.translate(0, 0, 0.21);
    const coreMat = new THREE.MeshBasicMaterial({
      color: '#e0f7ff',
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    flameGroup.add(core);

    const midGeo = new THREE.ConeGeometry(0.064, 0.82, 12, 1, true);
    midGeo.rotateX(Math.PI / 2);
    midGeo.translate(0, 0, 0.40);
    const midMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mid = new THREE.Mesh(midGeo, midMat);
    flameGroup.add(mid);

    const outerGeo = new THREE.ConeGeometry(0.095, 1.38, 12, 1, true);
    outerGeo.rotateX(Math.PI / 2);
    outerGeo.translate(0, 0, 0.68);
    const outerMat = new THREE.MeshBasicMaterial({
      color: '#1d4ed8',
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const outer = new THREE.Mesh(outerGeo, outerMat);
    flameGroup.add(outer);

    // 3 Mach-diamond shock rings pulsing down the blue exhaust jet
    const rings: THREE.Mesh[] = [];
    for (let r = 0; r < 3; r++) {
      const ringGeo = new THREE.TorusGeometry(0.044 - r * 0.008, 0.007, 6, 14);
      const ringMat = new THREE.MeshBasicMaterial({
        color: r === 0 ? '#bae6fd' : '#38bdf8',
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set(0, 0, 0.14 + r * 0.22);
      flameGroup.add(ring);
      rings.push(ring);
    }

    let glowLight: THREE.PointLight | undefined;
    if (addLight) {
      glowLight = new THREE.PointLight('#38bdf8', 0, 4.8, 1.8);
      glowLight.position.set(0, 0.04, 0.34);
      flameGroup.add(glowLight);
    }

    return {
      core,
      mid,
      outer,
      rings,
      glowLight,
      outletWorldLocal: outletPos.clone(),
      axisDir: dir,
    };
  };
  const connectPipe = (
    parent: THREE.Object3D,
    a: THREE.Vector3,
    b: THREE.Vector3,
    rA: number,
    rB: number,
    mat: THREE.Material
  ) => {
    const len = a.distanceTo(b);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rB, rA, Math.max(0.02, len), 10), mat);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    m.castShadow = true;
    parent.add(m);
    return m;
  };

  if (!isCycle && !isElectricBike) {
    const exStyle = exMod?.styleTag || 'stock';
    const isModernBike =
      bike.archetype === 'r15v4' || bike.archetype === 'gsxr150' || bike.archetype === 'ninja400' ||
      bike.archetype === 'duke390' || bike.archetype === 's1000rr' || bike.archetype === 'panigale_v4' ||
      bike.archetype === 'cb150f' || bike.archetype === 'r3' || bike.archetype === 'tnt150';

    const exMat =
      exStyle === 'shorty' || (exStyle === 'stock' && isModernBike) ? darkMetalMat :
      exStyle === 'carbon_hex' ? new THREE.MeshStandardMaterial({ map: textures.carbon, roughness: 0.28, metalness: 0.5 }) :
      exStyle === 'titanium' ? new THREE.MeshPhysicalMaterial({ color: '#60a5fa', metalness: 0.92, roughness: 0.14, iridescence: 1.0, iridescenceThicknessRange: [200, 520] }) :
      exStyle === 'gold_gp' ? new THREE.MeshPhysicalMaterial({ color: '#f5b82e', metalness: 0.96, roughness: 0.1, clearcoat: 0.8 }) :
      chromeMat;

    const dualSides = exStyle === 'dual' || bike.dimensions.dualExhaust ? [1, -1] : [1];
    for (const side of dualSides) {
      const xPos = side * (dim.wheelWidth * 0.92 + 0.095);
      const isUnderbelly = bike.archetype === 'panigale_v4' && exStyle === 'stock';
      const canLen = isUnderbelly ? 0.30 : exStyle === 'shorty' ? 0.32 : exStyle === 'mega' ? 0.66 : isModernBike ? 0.44 : 0.54;
      const rTip = exStyle === 'mega' ? 0.058 : exStyle === 'gold_gp' ? 0.052 : 0.045;
      const rIn = exStyle === 'shorty' ? 0.034 : 0.038;

      const canCenter = new THREE.Vector3(
        isUnderbelly ? xPos * 0.72 : xPos,
        isUnderbelly ? 0.24 : isModernBike ? 0.36 : 0.31,
        isUnderbelly ? 0.18 : rZ - 0.16
      );
      const rotX = isUnderbelly
        ? Math.PI / 2
        : exStyle === 'gold_gp' || exStyle === 'carbon_hex' || isModernBike
        ? Math.PI / 2 - 0.26
        : Math.PI / 2 - 0.05;

      // Exact canister axis endpoints in world space
      const axisDir = new THREE.Vector3(0, Math.cos(rotX), Math.sin(rotX));
      const inletPos = canCenter.clone().addScaledVector(axisDir, -canLen * 0.48);
      const outletPos = canCenter.clone().addScaledVector(axisDir, canLen * 0.49);

      // Continuous connected exhaust header pipe: engine port -> belly elbow -> canister inlet
      const portPos = new THREE.Vector3(side * 0.09, 0.36, -0.14);
      const elbowPos = new THREE.Vector3(canCenter.x, 0.24, -0.02);
      connectPipe(root, portPos, elbowPos, 0.022, 0.023, exMat);
      connectPipe(root, elbowPos, inletPos, 0.023, rIn * 0.68, exMat);

      // Mounting hanger bracket from rear subframe directly down to canister body
      const mountY = dim.seatHeight - 0.14;
      const mountPos = new THREE.Vector3(canCenter.x * 0.86, mountY, canCenter.z - 0.04);
      connectPipe(root, mountPos, canCenter, 0.008, 0.008, darkMetalMat);

      const can = new THREE.Mesh(
        new THREE.CylinderGeometry(rTip, rIn, canLen, exStyle === 'carbon_hex' || isModernBike ? 6 : 16),
        exMat
      );
      can.position.copy(canCenter);
      can.rotation.x = rotX;
      can.castShadow = true;
      root.add(can);

      // Brushed steel/carbon tip cap flush on the exact angled outlet
      if (isModernBike || exStyle === 'carbon_hex' || exStyle === 'titanium' || exStyle === 'gold_gp') {
        const tipColor = exStyle === 'carbon_hex' ? '#ef4444' : exStyle === 'titanium' ? '#a855f7' : exStyle === 'gold_gp' ? '#fef08a' : '#cbd5e1';
        const tip = new THREE.Mesh(
          new THREE.TorusGeometry(rTip * 0.86, 0.008, 8, 16),
          new THREE.MeshStandardMaterial({
            color: tipColor,
            emissive: exStyle === 'stock' ? '#000000' : tipColor,
            emissiveIntensity: 0.45,
            metalness: 0.85,
            roughness: 0.2,
          })
        );
        tip.position.copy(outletPos);
        tip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), axisDir);
        root.add(tip);
      }

      const rig = createFlameRig(outletPos, axisDir, side === 1);
      exhaustFlames.push(rig);
      if (side === 1) {
        exhaustFlame = rig.core;
      }
    }
  } else if (isElectricBike) {
    // Sleek twin cyber-blue diffuser boost jets on electric bike
    for (const side of [1, -1]) {
      const outletPos = new THREE.Vector3(side * 0.11, 0.38, rZ + 0.02);
      const rig = createFlameRig(outletPos, new THREE.Vector3(0, 0.08, 1), side === 1);
      exhaustFlames.push(rig);
      if (side === 1) exhaustFlame = rig.core;
    }
  }

  // STEERING GROUP (Forks, Fender, Headlight, Handlebar, Mirrors, Gauges)
  const steerGroup = new THREE.Group();
  const steerPivotY = 0.84;
  const steerPivotZ = fZ + 0.18;
  steerGroup.position.set(0, steerPivotY, steerPivotZ);
  root.add(steerGroup);

  // Exact front axle coordinates inside steerGroup local space!
  const axleLocalY = dim.wheelRadius - steerPivotY;
  const axleLocalZ = -0.18;

  // Triple-tree top & lower clamps binding fork tubes to frame neck
  const forkHalfSpan = dim.wheelWidth * 0.85 + 0.055;
  const tripleTop = new THREE.Mesh(new THREE.BoxGeometry(forkHalfSpan * 2.15, 0.032, 0.085), darkMetalMat);
  tripleTop.position.set(0, 0.02, -0.02);
  steerGroup.add(tripleTop);
  const tripleBot = new THREE.Mesh(new THREE.BoxGeometry(forkHalfSpan * 2.15, 0.036, 0.085), darkMetalMat);
  tripleBot.position.set(0, -0.15, -0.065);
  steerGroup.add(tripleBot);

  const hasGoldUsd =
    bike.archetype === 'r15v4' || bike.archetype === 'gsxr150' || bike.archetype === 'ninja400' ||
    bike.archetype === 's1000rr' || bike.archetype === 'duke390' || bike.archetype === 'r3' ||
    bike.archetype === 'tnt150' || bike.archetype === 'panigale_v4';
  const forkColor = hbMod?.styleTag === 'fighter' || hasGoldUsd ? '#e5a92b' : '#cbd5e1';
  const forkMat = new THREE.MeshPhysicalMaterial({ color: forkColor, metalness: 0.94, roughness: 0.14, clearcoat: 0.6 });
  for (const side of [-1, 1]) {
    const sx = side * forkHalfSpan;
    const topClampPt = new THREE.Vector3(sx, 0.02, -0.02);
    const axlePt = new THREE.Vector3(sx, axleLocalY, axleLocalZ);
    if (hasGoldUsd) {
      const midPt = topClampPt.clone().lerp(axlePt, 0.58);
      connectPipe(steerGroup, topClampPt, midPt, 0.028, 0.026, forkMat);
      connectPipe(steerGroup, midPt, axlePt, 0.021, 0.019, chromeMat);
    } else {
      connectPipe(steerGroup, topClampPt, axlePt, isCycle ? 0.013 : 0.022, isCycle ? 0.011 : 0.02, forkMat);
    }
  }

  // Front Mudguard / Fender (centered strictly on actual front wheel axle & wheelRadius!)
  const fnStyle = fnMod?.styleTag || 'chrome_long';
  const fnMat =
    fnStyle === 'chrome_long' ? (hasGoldUsd || bike.archetype === 'cb150f' || bike.archetype === 'yamaha_e01' ? paintMat : chromeMat) :
    fnStyle === 'matched' ? paintMat :
    fnStyle === 'bobber' ? darkMetalMat :
    fnStyle === 'high_moto' ? new THREE.MeshPhysicalMaterial({ color: '#f59e0b', roughness: 0.25, metalness: 0.3, clearcoat: 0.8 }) :
    new THREE.MeshPhysicalMaterial({ map: textures.carbon, roughness: 0.25, metalness: 0.4, clearcoat: 0.9 });

  if (fnStyle === 'high_moto') {
    // High rally motard beak bolted directly to the lower triple clamp!
    const beak = new THREE.Mesh(new THREE.BoxGeometry(dim.wheelWidth * 1.45, 0.036, 0.36), fnMat);
    beak.position.set(0, -0.17, -0.22);
    beak.rotation.x = 0.22;
    steerGroup.add(beak);
    const rearFlap = new THREE.Mesh(new THREE.BoxGeometry(dim.wheelWidth * 1.25, 0.03, 0.16), fnMat);
    rearFlap.position.set(0, -0.19, -0.02);
    rearFlap.rotation.x = -0.35;
    steerGroup.add(rearFlap);
  } else {
    // Arced fender centered over the front tire top with real mounting stays to fork legs
    const fnArc = fnStyle === 'bobber' ? Math.PI * 0.38 : Math.PI * 0.64;
    const fnGeo = new THREE.TorusGeometry(dim.wheelRadius + 0.038, dim.wheelWidth * 0.56, 8, 22, fnArc);
    fnGeo.rotateY(Math.PI / 2);
    fnGeo.rotateX(-Math.PI * 0.5 - fnArc * 0.5);
    const fender = new THREE.Mesh(fnGeo, fnMat);
    fender.position.set(0, axleLocalY, axleLocalZ);
    steerGroup.add(fender);

    for (const side of [-1, 1]) {
      const stayTop = new THREE.Vector3(side * (dim.wheelWidth * 0.65), axleLocalY + dim.wheelRadius + 0.01, axleLocalZ);
      const stayFork = new THREE.Vector3(side * forkHalfSpan, axleLocalY + dim.wheelRadius * 0.55, axleLocalZ + 0.05);
      connectPipe(steerGroup, stayFork, stayTop, 0.008, 0.008, darkMetalMat);
    }
  }

  // HEADLIGHT & SIGNATURE MODEL DRLs
  const hlStyle = hlMod?.styleTag || 'halogen';
  const isModelModernHL =
    bike.archetype === 'r15v4' || bike.archetype === 'gsxr150' || bike.archetype === 'ninja400' ||
    bike.archetype === 's1000rr' || bike.archetype === 'panigale_v4' || bike.archetype === 'duke390' ||
    bike.archetype === 'yamaha_e01' || bike.archetype === 'cb150f' || bike.archetype === 'r3';
  const hlColor = hlMod && hlMod.id !== 'hl_stock' ? hlMod.swatch : isModelModernHL ? '#f0f9ff' : '#fde68a';
  const hlColor2 = hlMod?.swatch2 || (bike.archetype === 'yamaha_e01' ? '#0ea5e9' : hlColor);
  const headlightGlowMats: THREE.MeshStandardMaterial[] = [];

  if (!isCycle || hlStyle !== 'halogen') {
    const lensMat = new THREE.MeshStandardMaterial({
      color: hlColor,
      emissive: hlColor2,
      emissiveIntensity: isModelModernHL ? 2.8 : 1.8,
      roughness: 0.08,
    });
    headlightGlowMats.push(lensMat);

    if (bike.archetype === 'duke390' && (!hlMod || hlMod.id === 'hl_stock')) {
      // Aggressive KTM Duke split vertical stacked LED mask
      const mask = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.26, 0.09), darkMetalMat);
      mask.position.set(0, -0.02, -0.19);
      mask.rotation.x = 0.22;
      steerGroup.add(mask);
      for (const sx of [-0.048, 0.048]) {
        const drl = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.20, 0.028), lensMat);
        drl.position.set(sx, -0.02, -0.23);
        drl.rotation.x = 0.22;
        drl.rotation.z = sx > 0 ? -0.12 : 0.12;
        steerGroup.add(drl);
      }
    } else if (bike.archetype === 'yamaha_e01' && (!hlMod || hlMod.id === 'hl_stock')) {
      // Futuristic thin electric-blue cyber LED brow blade
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.045, 0.08), darkMetalMat);
      visor.position.set(0, 0.01, -0.32);
      steerGroup.add(visor);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.024, 0.032), lensMat);
      blade.position.set(0, 0.01, -0.36);
      steerGroup.add(blade);
    } else if (isModelModernHL && dim.hasFairing && (!hlMod || hlMod.id === 'hl_stock')) {
      // Twin sharp angry slanted DRL eyes (R15 V4 / Ninja / S1000RR / Panigale V4 / GSX-R150!)
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.034, 0.03), lensMat);
        eye.position.set(side * 0.088, -0.03, -0.34);
        eye.rotation.z = side * 0.24;
        eye.rotation.y = side * -0.26;
        steerGroup.add(eye);
      }
    } else if (bike.archetype === 'cb150f' && (!hlMod || hlMod.id === 'hl_stock')) {
      // Sharp Honda CB 150F streetfighter LED cowl + smoked mini-visor
      const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.21, 0.14), paintMat);
      cowl.position.set(0, 0.0, -0.18);
      cowl.rotation.x = 0.24;
      steerGroup.add(cowl);
      const ledFace = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.11, 0.035), lensMat);
      ledFace.position.set(0, -0.01, -0.245);
      ledFace.rotation.x = 0.24;
      steerGroup.add(ledFace);
      const miniVisor = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.02), windMat);
      miniVisor.position.set(0, 0.14, -0.14);
      miniVisor.rotation.x = -0.58;
      steerGroup.add(miniVisor);
    } else {
      const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.075, 0.12, 16), darkMetalMat);
      housing.rotation.x = Math.PI / 2;
      housing.position.set(0, -0.02, -0.16);
      steerGroup.add(housing);

      if (hlStyle === 'dual_proj') {
        for (const side of [-0.06, 0.06]) {
          const proj = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 12), lensMat);
          proj.position.set(side, -0.02, -0.22);
          steerGroup.add(proj);
        }
      } else if (hlStyle === 'matrix') {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.04), lensMat);
        bar.position.set(0, -0.02, -0.22);
        steerGroup.add(bar);
        const accentBar = new THREE.Mesh(
          new THREE.BoxGeometry(0.26, 0.018, 0.042),
          new THREE.MeshStandardMaterial({ color: hlColor2, emissive: hlColor2, emissiveIntensity: 2.0 })
        );
        accentBar.position.set(0, 0.025, -0.22);
        steerGroup.add(accentBar);
      } else {
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.085, 20), lensMat);
        lens.rotation.y = Math.PI;
        lens.position.set(0, -0.02, -0.222);
        steerGroup.add(lens);
        if (hlStyle === 'angel' || hlStyle === 'demon') {
          const haloMat = new THREE.MeshStandardMaterial({
            color: hlStyle === 'demon' ? '#ef4444' : '#38bdf8',
            emissive: hlStyle === 'demon' ? '#ef4444' : '#38bdf8',
            emissiveIntensity: 2.6,
          });
          headlightGlowMats.push(haloMat);
          const halo = new THREE.Mesh(new THREE.TorusGeometry(0.086, 0.01, 8, 24), haloMat);
          halo.position.set(0, -0.02, -0.224);
          steerGroup.add(halo);
        }
      }
    }
  }

  // HANDLEBAR, RISER CLAMPS & MIRRORS (all solidly bolted to triple-tree crown!)
  const hbStyle = hbMod?.styleTag || 'stock';
  const hbY = hbStyle === 'cruiser' ? 0.20 : hbStyle === 'clipon' ? 0.05 : hbStyle === 'flat' ? 0.10 : 0.14;
  const hbMat = hbStyle === 'fighter' ? new THREE.MeshStandardMaterial({ color: '#f59e0b', metalness: 0.9, roughness: 0.2 }) :
    hbStyle === 'flat' || hbStyle === 'carbon_barend' || hbStyle === 'clipon' ? darkMetalMat : chromeMat;

  // Solid handlebar riser clamps connecting triple-tree top (y=0.02) up to handlebar (y=hbY)
  for (const sx of [-0.055, 0.055]) {
    connectPipe(steerGroup, new THREE.Vector3(sx, 0.02, -0.02), new THREE.Vector3(sx, hbY, -0.02), 0.015, 0.017, darkMetalMat);
  }

  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, dim.handleWidth, 12), hbMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, hbY, -0.02);
  steerGroup.add(bar);

  // Grips, Brake Levers & Connected Mirror Stems
  const gripColor = hbStyle === 'clipon' ? '#dc2626' : hbStyle === 'carbon_barend' ? '#06b6d4' : '#17191e';
  const gripMat = new THREE.MeshStandardMaterial({ color: gripColor, roughness: 0.85, metalness: 0.1 });
  for (const side of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.14, 10), gripMat);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(side * (dim.handleWidth * 0.44), hbY, -0.02);
    steerGroup.add(grip);

    // Brake/Clutch lever anchored to grip perch
    const perch = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.032, 0.036), darkMetalMat);
    perch.position.set(side * (dim.handleWidth * 0.34), hbY, -0.025);
    steerGroup.add(perch);
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.01, 0.018), hbMat);
    lever.position.set(side * (dim.handleWidth * 0.38), hbY - 0.006, -0.068);
    lever.rotation.y = side * -0.18;
    steerGroup.add(lever);

    // Mirrors bolted directly from handlebar perch/end up to mirror pod!
    if (!isCycle) {
      const mBaseX = side * (hbStyle === 'carbon_barend' ? dim.handleWidth * 0.50 : dim.handleWidth * 0.33);
      const mTipX = mBaseX + side * 0.09;
      const mTipY = hbStyle === 'carbon_barend' ? hbY + 0.10 : hbY + 0.15;
      connectPipe(
        steerGroup,
        new THREE.Vector3(mBaseX, hbY, -0.02),
        new THREE.Vector3(mTipX, mTipY, -0.02),
        0.0065,
        0.0065,
        hbMat
      );

      const mirrorHead = new THREE.Mesh(
        new THREE.BoxGeometry(0.105, 0.062, 0.022),
        darkMetalMat
      );
      mirrorHead.position.set(mTipX, mTipY, -0.02);
      steerGroup.add(mirrorHead);

      const glass = new THREE.Mesh(
        new THREE.PlaneGeometry(0.092, 0.05),
        new THREE.MeshStandardMaterial({ color: '#8cb3d9', metalness: 0.96, roughness: 0.06 })
      );
      glass.position.set(mTipX, mTipY, -0.008);
      steerGroup.add(glass);
    }
  }

  // SPEEDOMETER GAUGE(S) anchored with steel bracket to triple-tree!
  let speedNeedle: THREE.Mesh | undefined;
  if (!isCycle) {
    const gaugeGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.05, 18);
    const dialMat = new THREE.MeshBasicMaterial({ map: textures.speedometerDial });
    const gPositions = dim.dualGauges ? [-0.062, 0.062] : [0];
    gPositions.forEach((gx, idx) => {
      connectPipe(
        steerGroup,
        new THREE.Vector3(gx * 0.65, 0.02, -0.02),
        new THREE.Vector3(gx, hbY - 0.01, -0.10),
        0.008,
        0.008,
        darkMetalMat
      );

      const pod = new THREE.Mesh(gaugeGeo, chromeMat);
      pod.position.set(gx, hbY - 0.01, -0.10);
      pod.rotation.x = 0.72;
      steerGroup.add(pod);

      const dial = new THREE.Mesh(new THREE.CircleGeometry(0.051, 20), dialMat);
      dial.position.set(gx, hbY + 0.01, -0.08);
      dial.rotation.x = -0.84;
      steerGroup.add(dial);

      if (idx === 0) {
        const needleGeo = new THREE.BoxGeometry(0.006, 0.042, 0.006);
        needleGeo.translate(0, 0.016, 0);
        speedNeedle = new THREE.Mesh(needleGeo, new THREE.MeshBasicMaterial({ color: '#ef4444' }));
        speedNeedle.position.set(gx, hbY + 0.012, -0.076);
        speedNeedle.rotation.x = -0.84;
        steerGroup.add(speedNeedle);
      }
    });
  }

  // REAR CARRIER / SPOILER / TAIL LAMP / PLATE (all anchored cleanly to seat tail & rear axle!)
  const rrStyle = rrMod?.styleTag || 'stock';
  const tailIsSport = !isCycle && (dim.hasFairing || bike.archetype === 'yamaha_e01' || bike.archetype === 'duke390' || bike.archetype === 'cb150f' || bike.archetype === 'tnt150' || bike.archetype === 'cb125f');
  const tailAnchorZ = isCycle ? 0.36 : tailIsSport ? 0.66 : 0.64;
  const tailAnchorY = isCycle ? dim.seatHeight - 0.06 : tailIsSport ? dim.seatHeight + 0.05 : dim.seatHeight - 0.04;
  const swingSpanX = dim.wheelWidth * 0.85 + 0.03;

  // Tail fender / tidy bracket linking rear subframe to tail lamp & plate
  const tailStay = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.032, isCycle ? 0.24 : 0.16), darkMetalMat);
  tailStay.position.set(0, tailAnchorY - 0.03, tailAnchorZ - 0.04);
  tailStay.rotation.x = tailIsSport ? 0.22 : 0.05;
  root.add(tailStay);

  const tailMat = new THREE.MeshStandardMaterial({ color: '#dc2626', emissive: '#ef4444', emissiveIntensity: 1.5 });
  const tailLamp = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.05, 0.04), tailMat);
  tailLamp.position.set(0, tailAnchorY - 0.01, tailAnchorZ + (isCycle ? 0.08 : 0.04));
  root.add(tailLamp);

  // Rear license plate mounted firmly under tail lamp via angled plate bracket
  if (!isCycle) {
    const platePos = new THREE.Vector3(0, tailAnchorY - 0.11, tailAnchorZ + 0.055);
    connectPipe(root, new THREE.Vector3(0, tailAnchorY - 0.03, tailAnchorZ + 0.02), platePos, 0.01, 0.01, darkMetalMat);
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.09, 0.012),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 })
    );
    plate.position.copy(platePos);
    plate.rotation.x = -0.32;
    root.add(plate);
  }

  if (rrStyle === 'rack') {
    const rackZ = isCycle ? rZ - 0.06 : rZ + 0.06;
    const rackY = isCycle ? dim.seatHeight - 0.12 : dim.seatHeight - 0.02;
    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.016, 0.28), chromeMat);
    rack.position.set(0, rackY, rackZ);
    root.add(rack);
    // Real twin stays connecting carrier directly down to rear wheel axle!
    for (const side of [-1, 1]) {
      connectPipe(
        root,
        new THREE.Vector3(side * swingSpanX, dim.wheelRadius, rZ),
        new THREE.Vector3(side * 0.11, rackY, rackZ + 0.06),
        0.009,
        0.009,
        chromeMat
      );
      connectPipe(
        root,
        new THREE.Vector3(side * 0.10, tailAnchorY - 0.02, tailAnchorZ - 0.18),
        new THREE.Vector3(side * 0.11, rackY, rackZ - 0.12),
        0.009,
        0.009,
        chromeMat
      );
    }
  } else if (rrStyle === 'grab') {
    for (const side of [-1, 1]) {
      const rx = side * (isCycle ? 0.09 : dim.tankWidth * 0.36);
      const railY = tailAnchorY + 0.03;
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.024, 0.024, 0.24),
        new THREE.MeshStandardMaterial({ color: rrMod?.swatch2 || '#f59e0b', metalness: 0.8, roughness: 0.25 })
      );
      rail.position.set(rx, railY, tailAnchorZ - 0.08);
      rail.rotation.x = tailIsSport ? -0.18 : 0;
      root.add(rail);
      // Solid mounting legs connecting grab rail straight into seat tail!
      for (const lz of [-0.16, 0.0]) {
        connectPipe(
          root,
          new THREE.Vector3(rx, railY - 0.08, tailAnchorZ + lz),
          new THREE.Vector3(rx, railY, tailAnchorZ + lz),
          0.009,
          0.009,
          darkMetalMat
        );
      }
    }
  } else if (!isCycle && (rrStyle === 'wing' || rrStyle === 'carbon_tidy')) {
    const wMat = rrStyle === 'carbon_tidy'
      ? new THREE.MeshPhysicalMaterial({ map: textures.carbon, roughness: 0.22, metalness: 0.4, clearcoat: 0.9 })
      : paintMat;
    const wingZ = tailAnchorZ - 0.02;
    const wingY = tailAnchorY + 0.11;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.022, 0.13), wMat);
    wing.position.set(0, wingY, wingZ);
    wing.rotation.x = -0.18;
    root.add(wing);
    for (const side of [-1, 1]) {
      connectPipe(
        root,
        new THREE.Vector3(side * 0.09, tailAnchorY - 0.02, tailAnchorZ - 0.06),
        new THREE.Vector3(side * 0.10, wingY, wingZ),
        0.012,
        0.012,
        darkMetalMat
      );
    }
  }

  // UNDERGLOW & CHASSIS LEDs (tucked flush against lower frame rails!)
  const underglowStrips: THREE.Mesh[] = [];
  let underglowPlane: THREE.Mesh | undefined;
  const rgbMode = ugMod?.styleTag === 'rgb';
  if (ugMod && ugMod.styleTag !== 'none') {
    const gColor = ugMod.glowColor || '#38bdf8';
    const gMat = new THREE.MeshBasicMaterial({ color: gColor });
    const stripX = isCycle ? 0.048 : 0.105;
    const stripY = isCycle ? 0.30 : 0.265;
    const stripLen = dim.wheelbase * 0.42;
    for (const side of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.014, stripLen), gMat.clone());
      strip.position.set(side * stripX, stripY, 0.0);
      root.add(strip);
      underglowStrips.push(strip);
    }
    const pMat = new THREE.MeshBasicMaterial({
      color: gColor,
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    underglowPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.3), pMat);
    underglowPlane.rotation.x = -Math.PI / 2;
    underglowPlane.position.set(0, 0.03, 0);
    root.add(underglowPlane);
  }

  // Helper for connecting two 3D joints with an anatomical tapered limb segment
  const addLimb = (
    parent: THREE.Object3D,
    a: THREE.Vector3,
    b: THREE.Vector3,
    rTop: number,
    rBot: number,
    mat: THREE.Material
  ) => {
    const dist = a.distanceTo(b);
    const geo = new THREE.CylinderGeometry(rTop, rBot, Math.max(0.05, dist), 12);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      b.clone().sub(a).normalize()
    );
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // Upgraded Rider Hands & Forearms (1st-person Cockpit mode — synced to player customization!)
  if (isCockpitView) {
    const gloveMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.72, metalness: 0.1 });
    const knuckleMat = new THREE.MeshStandardMaterial({ color: riderCustom.jacketAccent, roughness: 0.35, metalness: 0.6 });
    const jacketMat = new THREE.MeshStandardMaterial({ color: riderCustom.jacketColor, roughness: 0.74 });
    const cuffMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.6 });
    const skinWristMat = new THREE.MeshStandardMaterial({ color: riderCustom.skinTone, roughness: 0.66 });
    for (const side of [-1, 1]) {
      const gx = side * (dim.handleWidth * 0.44);
      const gy = hbY + 0.01;
      const gz = -0.02;

      // Palm + curled fingers around grip
      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.044, 0.072), gloveMat);
      palm.position.set(gx, gy, gz);
      steerGroup.add(palm);

      const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.018, 0.022), knuckleMat);
      knuckle.position.set(gx, gy + 0.022, gz - 0.012);
      steerGroup.add(knuckle);

      // Thumb wrapping inner edge
      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.032, 4, 8), gloveMat);
      thumb.position.set(gx - side * 0.046, gy - 0.004, gz - 0.015);
      thumb.rotation.z = side * 1.1;
      steerGroup.add(thumb);

      // Wrist cuff / armor
      const wrist = new THREE.Vector3(gx, gy - 0.006, gz + 0.055);
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.044, 0.06, 12), cuffMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.copy(wrist);
      steerGroup.add(cuff);

      // Subtle visible skin strip between cuff & jacket sleeve
      const wristSkin = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.035, 10), skinWristMat);
      wristSkin.rotation.x = Math.PI / 2;
      wristSkin.position.set(gx, gy - 0.008, gz + 0.088);
      steerGroup.add(wristSkin);

      // Forearm leather sleeve
      const elbow = new THREE.Vector3(side * (dim.handleWidth * 0.31), hbY - 0.14, 0.34);
      addLimb(steerGroup, elbow, wrist, 0.056, 0.041, jacketMat);
    }
  }

  // FULL ARTICULATED REALISTIC HUMAN RIDER (for 3rd-person Chase mode!)
  let riderGroup: THREE.Group | undefined;
  let riderTorso: THREE.Group | undefined;
  let riderHead: THREE.Group | undefined;
  let riderPedalLeft: THREE.Group | undefined;
  let riderPedalRight: THREE.Group | undefined;

  if (showFullRider) {
    riderGroup = new THREE.Group();
    const isSportTuck = dim.hasFairing || bike.archetype === 'tnt150';
    const skinMat = new THREE.MeshStandardMaterial({ color: riderCustom.skinTone, roughness: 0.66, metalness: 0.02 });
    const hairMat = new THREE.MeshStandardMaterial({ color: riderCustom.hairColor, roughness: 0.88, metalness: 0.04 });
    const jacketMat = new THREE.MeshStandardMaterial({
      color: riderCustom.jacketColor,
      roughness: 0.7,
      metalness: 0.1,
    });
    const jacketAccentMat = new THREE.MeshStandardMaterial({
      color: riderCustom.jacketAccent,
      roughness: 0.35,
      metalness: 0.38,
    });
    const jeansMat = new THREE.MeshStandardMaterial({ color: '#1e3a5f', roughness: 0.9, metalness: 0.02 });
    const bootMat = new THREE.MeshStandardMaterial({ color: '#171717', roughness: 0.55, metalness: 0.15 });
    const gloveMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.72 });
    const helmetMat = new THREE.MeshPhysicalMaterial({
      color: riderCustom.helmetColor,
      metalness: 0.45,
      roughness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });
    const visorMat = new THREE.MeshPhysicalMaterial({
      color: '#090d16',
      metalness: 0.85,
      roughness: 0.06,
      clearcoat: 1.0,
    });

    const hipY = dim.seatHeight + (isCycle ? 0.05 : 0.04);
    const hipZ = isCycle ? 0.25 : 0.28;
    const leanFwd = isSportTuck ? 0.46 : isCycle ? 0.22 : 0.28;

    // Pelvis / Hips seated naturally on the saddle
    const pelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.16, 6, 12), jeansMat);
    pelvis.rotation.z = Math.PI / 2;
    pelvis.position.set(0, hipY, hipZ);
    pelvis.scale.set(0.88, 1.0, 0.85);
    pelvis.castShadow = true;
    riderGroup.add(pelvis);

    // Torso pivot tilting forward from hips
    const torsoPivot = new THREE.Group();
    torsoPivot.position.set(0, hipY + 0.04, hipZ);
    torsoPivot.rotation.x = -leanFwd;
    torsoPivot.userData.baseLeanX = -leanFwd;
    riderTorso = torsoPivot;
    riderGroup.add(torsoPivot);

    // Lower torso & sculpted chest (realistic riding jacket)
    const abdomen = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.135, 0.28, 14), jacketMat);
    abdomen.scale.set(1.12, 1.0, 0.78);
    abdomen.position.set(0, 0.16, 0);
    abdomen.castShadow = true;
    torsoPivot.add(abdomen);

    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.155, 0.28, 14), jacketMat);
    chest.scale.set(1.18, 1.0, 0.78);
    chest.position.set(0, 0.36, 0);
    chest.castShadow = true;
    torsoPivot.add(chest);

    // Reflective racing shoulder/back stripe + aero hump
    const backStripe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.36, 0.03), jacketAccentMat);
    backStripe.position.set(0, 0.31, 0.135);
    torsoPivot.add(backStripe);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.105, 0.08, 12), jacketAccentMat);
    collar.position.set(0, 0.51, 0.01);
    torsoPivot.add(collar);

    // Neck & Head + Helmet / Cap
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.072, 0.12, 12), skinMat);
    neck.position.set(0, 0.56, 0);
    neck.rotation.x = leanFwd * 0.65;
    torsoPivot.add(neck);

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.67, -0.02);
    headPivot.rotation.x = leanFwd * 0.85;
    riderHead = headPivot;
    torsoPivot.add(headPivot);

    if (riderCustom.helmetStyle === 'none' || isCycle) {
      // Natural human head + custom hair color + sporty sunglasses
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.122, 16, 16), skinMat);
      head.scale.set(0.95, 1.08, 1.05);
      head.castShadow = true;
      headPivot.add(head);

      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(0.132, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
        hairMat
      );
      hair.position.set(0, 0.018, 0.008);
      hair.rotation.x = -0.18;
      headPivot.add(hair);

      // Styled hair tuft / back volume
      const tuft = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.05, 0.14), hairMat);
      tuft.position.set(0, 0.115, -0.02);
      tuft.rotation.x = 0.22;
      headPivot.add(tuft);

      const shades = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.036, 0.04), visorMat);
      shades.position.set(0, 0.02, -0.118);
      headPivot.add(shades);
    } else if (riderCustom.helmetStyle === 'openface') {
      // Open-face retro helmet revealing custom skin tone + back hair!
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.122, 16, 16), skinMat);
      head.scale.set(0.95, 1.06, 1.04);
      headPivot.add(head);

      const backHair = new THREE.Mesh(
        new THREE.SphereGeometry(0.126, 14, 10, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.34),
        hairMat
      );
      backHair.position.set(0, 0.0, 0.018);
      headPivot.add(backHair);

      const openShell = new THREE.Mesh(
        new THREE.SphereGeometry(0.148, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
        helmetMat
      );
      openShell.scale.set(0.98, 1.04, 1.12);
      openShell.position.y = 0.015;
      headPivot.add(openShell);

      const hStripe = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.028, 0.23), jacketAccentMat);
      hStripe.position.set(0, 0.15, 0.01);
      headPivot.add(hStripe);
    } else {
      // Full-face glossy racing helmet with dark visor & rear aero fin
      const shell = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 18), helmetMat);
      shell.scale.set(0.96, 1.05, 1.15);
      shell.castShadow = true;
      headPivot.add(shell);

      // Subtle custom hair peeking beneath rear helmet collar
      const napeHair = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.09, 0.05, 12), hairMat);
      napeHair.position.set(0, -0.095, 0.04);
      headPivot.add(napeHair);

      const visor = new THREE.Mesh(
        new THREE.SphereGeometry(0.154, 16, 10, -Math.PI * 0.36, Math.PI * 0.72, Math.PI * 0.34, Math.PI * 0.24),
        visorMat
      );
      visor.rotation.y = Math.PI;
      visor.scale.set(0.96, 1.05, 1.14);
      headPivot.add(visor);

      // Helmet accent stripe & rear spoiler fin
      const hStripe = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.032, 0.26), jacketAccentMat);
      hStripe.position.set(0, 0.142, 0.01);
      headPivot.add(hStripe);

      const spoiler = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.024, 0.09), helmetMat);
      spoiler.position.set(0, 0.06, 0.165);
      spoiler.rotation.x = -0.35;
      headPivot.add(spoiler);
    }

    // Shoulders -> Elbows -> Gloved Hands gripping actual handlebar positions!
    const handleWorldZ = fZ + 0.18 - 0.02;
    const handleWorldY = 0.84 + hbY;
    torsoPivot.updateMatrixWorld(true);

    for (const side of [-1, 1]) {
      // Shoulder pad in torso local space -> transform to riderGroup space
      const shLocal = new THREE.Vector3(side * 0.22, 0.44, -0.01);
      const shoulderPad = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), jacketAccentMat);
      shoulderPad.position.copy(shLocal);
      torsoPivot.add(shoulderPad);

      const shWorld = shLocal.clone().applyEuler(torsoPivot.rotation).add(torsoPivot.position);
      const gripWorld = new THREE.Vector3(side * (dim.handleWidth * 0.44), handleWorldY, handleWorldZ);
      const elbowWorld = shWorld
        .clone()
        .lerp(gripWorld, 0.5)
        .add(new THREE.Vector3(side * 0.10, -0.09, 0.08));

      addLimb(riderGroup, shWorld, elbowWorld, 0.062, 0.052, jacketMat);
      const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 10), jacketMat);
      elbowJoint.position.copy(elbowWorld);
      riderGroup.add(elbowJoint);
      addLimb(riderGroup, elbowWorld, gripWorld, 0.050, 0.039, jacketMat);

      const glove = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 10), gloveMat);
      glove.position.copy(gripWorld);
      glove.scale.set(1.0, 0.85, 1.25);
      riderGroup.add(glove);
    }

    // Articulated Legs -> Knees -> Boots
    for (const side of [-1, 1]) {
      const legHolder = new THREE.Group();
      const hipPos = new THREE.Vector3(side * 0.13, hipY - 0.02, hipZ - 0.02);
      const kneePos = new THREE.Vector3(
        side * (dim.tankWidth * 0.56 + 0.11),
        dim.seatHeight - 0.17,
        isCycle ? -0.10 : -0.14
      );
      const footPos = new THREE.Vector3(
        side * (dim.wheelWidth * 0.95 + 0.14),
        isCycle ? 0.30 : 0.32,
        isCycle ? 0.04 : 0.16
      );

      addLimb(legHolder, hipPos, kneePos, 0.084, 0.068, jeansMat);
      const kneePad = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), isSportTuck ? jacketMat : jeansMat);
      kneePad.position.copy(kneePos);
      legHolder.add(kneePad);
      addLimb(legHolder, kneePos, footPos, 0.066, 0.052, jeansMat);

      // Riding Boot / Shoe
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.082, 0.22), bootMat);
      boot.position.set(footPos.x, footPos.y - 0.02, footPos.z - 0.04);
      boot.castShadow = true;
      legHolder.add(boot);

      riderGroup.add(legHolder);
      if (side === -1) riderPedalLeft = legHolder;
      else riderPedalRight = legHolder;
    }

    root.add(riderGroup);
  }

  const dispose = () => {
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
        else mesh.material?.dispose();
      }
    });
  };

  return {
    root,
    frontWheel,
    rearWheel,
    pedalCrank,
    steerGroup,
    speedNeedle,
    underglowStrips,
    underglowPlane,
    exhaustFlame,
    exhaustFlames,
    headlightGlowMats,
    riderGroup,
    riderTorso,
    riderHead,
    riderPedalLeft,
    riderPedalRight,
    rgbMode,
    headlightColor: hlColor,
    dispose,
  };
}

export function buildStandingRider(rider: RiderCustomization = DEFAULT_RIDER): {
  root: THREE.Group;
  torso: THREE.Group;
  dispose: () => void;
} {
  const root = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: rider.skinTone, roughness: 0.62, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ color: rider.hairColor, roughness: 0.85, metalness: 0.04 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: rider.jacketColor, roughness: 0.56, metalness: 0.14 });
  const accentMat = new THREE.MeshStandardMaterial({ color: rider.jacketAccent, roughness: 0.36, metalness: 0.25 });
  const jeansMat = new THREE.MeshStandardMaterial({ color: '#1b2638', roughness: 0.86, metalness: 0.04 });
  const bootMat = new THREE.MeshStandardMaterial({ color: '#111418', roughness: 0.45, metalness: 0.22 });
  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: rider.helmetColor,
    roughness: 0.14,
    metalness: 0.32,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: '#080c12',
    roughness: 0.05,
    metalness: 0.92,
    clearcoat: 1.0,
  });

  // Boots & Standing Legs
  for (const side of [-1, 1]) {
    const legX = side * 0.115;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.095, 0.25), bootMat);
    boot.position.set(legX, 0.048, 0.045);
    boot.castShadow = true;
    root.add(boot);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.42, 12), jeansMat);
    shin.position.set(legX, 0.28, 0);
    shin.castShadow = true;
    root.add(shin);

    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), jacketMat);
    knee.position.set(legX, 0.49, 0.02);
    root.add(knee);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.072, 0.40, 12), jeansMat);
    thigh.position.set(legX, 0.69, 0);
    thigh.castShadow = true;
    root.add(thigh);
  }

  // Pelvis / Belt
  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.21), jeansMat);
  hips.position.set(0, 0.90, 0);
  hips.castShadow = true;
  root.add(hips);
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.045, 0.22), bootMat);
  belt.position.set(0, 0.96, 0);
  root.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.025), accentMat);
  buckle.position.set(0, 0.96, 0.115);
  root.add(buckle);

  // Upper Torso Pivot (for subtle idle breathing)
  const torso = new THREE.Group();
  torso.position.set(0, 0.98, 0);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.48, 0.23), jacketMat);
  chest.position.set(0, 0.25, 0);
  chest.castShadow = true;
  torso.add(chest);

  // Racing jacket front & shoulder accent stripes
  const zipStripe = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.47, 0.025), accentMat);
  zipStripe.position.set(0, 0.25, 0.118);
  torso.add(zipStripe);
  const chestBar = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.052, 0.242), accentMat);
  chestBar.position.set(0, 0.36, 0);
  torso.add(chestBar);

  // Relaxed arms showing skin forearms/hands
  for (const side of [-1, 1]) {
    const shPad = new THREE.Mesh(new THREE.SphereGeometry(0.078, 12, 10), accentMat);
    shPad.position.set(side * 0.23, 0.43, 0);
    torso.add(shPad);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.055, 0.30, 10), jacketMat);
    upperArm.position.set(side * 0.26, 0.28, 0.01);
    upperArm.rotation.z = side * 0.12;
    upperArm.castShadow = true;
    torso.add(upperArm);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.26, 10), jacketMat);
    forearm.position.set(side * 0.285, 0.06, 0.04);
    forearm.rotation.x = -0.18;
    forearm.rotation.z = side * 0.06;
    torso.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 10), skinMat);
    hand.position.set(side * 0.29, -0.07, 0.07);
    hand.scale.set(0.9, 1.15, 0.8);
    torso.add(hand);
  }

  // Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.068, 0.12, 12), skinMat);
  neck.position.set(0, 0.52, 0);
  torso.add(neck);

  // Head / Hair / Helmet matching RiderCustomization!
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.67, 0.01);

  if (rider.helmetStyle === 'none') {
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.122, 18, 16), skinMat);
    face.scale.set(0.92, 1.08, 1.02);
    face.castShadow = true;
    headPivot.add(face);

    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.129, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hairMat
    );
    hair.scale.set(0.96, 1.06, 1.06);
    hair.position.set(0, 0.018, -0.01);
    headPivot.add(hair);

    const hairTuft = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.048, 0.11), hairMat);
    hairTuft.position.set(0, 0.105, 0.06);
    hairTuft.rotation.x = 0.28;
    headPivot.add(hairTuft);

    // Subtle dark eyes + sunglasses
    const shades = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.038, 0.04), visorMat);
    shades.position.set(0, 0.018, 0.112);
    headPivot.add(shades);
  } else if (rider.helmetStyle === 'openface') {
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 14), skinMat);
    face.scale.set(0.92, 1.08, 1.02);
    headPivot.add(face);

    const backHair = new THREE.Mesh(
      new THREE.SphereGeometry(0.126, 14, 10, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.34),
      hairMat
    );
    backHair.position.set(0, 0, -0.018);
    headPivot.add(backHair);

    const openShell = new THREE.Mesh(
      new THREE.SphereGeometry(0.148, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
      helmetMat
    );
    openShell.scale.set(0.98, 1.04, 1.12);
    openShell.position.y = 0.015;
    openShell.castShadow = true;
    headPivot.add(openShell);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.23), accentMat);
    stripe.position.set(0, 0.15, -0.01);
    headPivot.add(stripe);

    const shades = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.036, 0.04), visorMat);
    shades.position.set(0, 0.018, 0.112);
    headPivot.add(shades);
  } else {
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.152, 20, 18), helmetMat);
    shell.scale.set(0.96, 1.05, 1.14);
    shell.castShadow = true;
    headPivot.add(shell);

    const napeHair = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.09, 0.05, 12), hairMat);
    napeHair.position.set(0, -0.095, -0.04);
    headPivot.add(napeHair);

    const visor = new THREE.Mesh(
      new THREE.SphereGeometry(0.156, 16, 10, -Math.PI * 0.36, Math.PI * 0.72, Math.PI * 0.34, Math.PI * 0.24),
      visorMat
    );
    visor.scale.set(0.96, 1.05, 1.14);
    headPivot.add(visor);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.032, 0.26), accentMat);
    stripe.position.set(0, 0.142, -0.01);
    headPivot.add(stripe);
  }

  torso.add(headPivot);
  root.add(torso);

  const dispose = () => {
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
        else mesh.material?.dispose();
      }
    });
  };

  return { root, torso, dispose };
}
