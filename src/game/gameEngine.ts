import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { soundEngine } from './audio';
import { buildBike, buildStandingRider, BuiltBike, DEFAULT_RIDER } from './bikeBuilder';
import {
  CAREER_CHALLENGES,
  computeBikeStats,
  ComputedBikeStats,
  ENVIRONMENTS,
  GAME_MODES,
} from './catalog';
import { createProceduralTextures, ProceduralTextures } from './textures';
import { buildTrafficMesh, PAKISTANI_CAR_KINDS, TrafficEntity, TrafficKind } from './trafficBuilder';
import {
  BikeLoadout,
  BikeSpec,
  CameraMode,
  CareerChallenge,
  EnvironmentId,
  EnvironmentSpec,
  GameModeId,
  GameModeSpec,
  GarageFocusZone,
  GraphicsQuality,
  HudSnapshot,
  LevelSpec,
  MapBiomeId,
  RiderCustomization,
  RunResult,
  WeatherMode,
} from './types';

type ResolvedBiomeId = Exclude<MapBiomeId, 'random'>;
const PLAYABLE_BIOMES: ResolvedBiomeId[] = ['plains', 'city', 'industrial', 'desert', 'mountain', 'winter', 'tunnel'];

export type EngineSceneMode = 'menu' | 'garage' | 'playing';

export interface ActiveControls {
  throttle: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  wheelie: boolean;
  nitro: boolean;
  analogSteer?: number; // -1..+1 smooth tilt or swipe steering
  autoGas?: boolean; // automatic throttle when not braking
}

const LANE_WIDTH = 3.55;
const ROAD_WIDTH = LANE_WIDTH * 4 + 1.4; // 15.6m wide highway
const LANE_CENTERS = [-5.325, -1.775, 1.775, 5.325];
const SEGMENT_LENGTH = 60;
const SEGMENT_COUNT = 6;
const _tmpVec = new THREE.Vector3();
const _tmpColor = new THREE.Color();

const GARAGE_CAM_PRESETS: Record<GarageFocusZone, { yaw: number; pitch: number; dist: number; targetY: number; targetZ: number }> = {
  hero: { yaw: 0.72, pitch: 0.24, dist: 3.1, targetY: 0.68, targetZ: 0.0 },
  wheels: { yaw: 1.48, pitch: 0.14, dist: 2.35, targetY: 0.36, targetZ: -0.45 },
  tank: { yaw: 0.96, pitch: 0.30, dist: 2.15, targetY: 0.76, targetZ: -0.14 },
  exhaust: { yaw: 2.02, pitch: 0.18, dist: 2.25, targetY: 0.42, targetZ: 0.34 },
  front: { yaw: 0.32, pitch: 0.20, dist: 2.15, targetY: 0.74, targetZ: -0.52 },
  cockpit: { yaw: 2.86, pitch: 0.46, dist: 1.55, targetY: 0.98, targetZ: -0.28 },
  seat: { yaw: 1.58, pitch: 0.34, dist: 2.05, targetY: 0.78, targetZ: 0.24 },
  engine: { yaw: 1.52, pitch: 0.12, dist: 1.95, targetY: 0.46, targetZ: 0.02 },
  under: { yaw: 1.12, pitch: 0.06, dist: 2.55, targetY: 0.32, targetZ: 0.0 },
  rear: { yaw: 2.52, pitch: 0.28, dist: 2.35, targetY: 0.72, targetZ: 0.48 },
  rider: { yaw: 0.44, pitch: 0.14, dist: 3.45, targetY: 0.92, targetZ: 0.08 },
};

export interface GameEngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onRunFinish: (result: RunResult) => void;
}

export class GameEngine {
  private container: HTMLElement;
  private callbacks: GameEngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextures;
  private isSoftwareGl: boolean;
  private graphicsQuality: GraphicsQuality = 'high';
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsed = 0;

  // Scene groups
  private garageGroup: THREE.Group;
  private highwayGroup: THREE.Group;
  private playerRoot: THREE.Group;
  private builtBike: BuiltBike | null = null;
  private bikeShadowPlane: THREE.Mesh;

  // Lighting
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private bikeSpot: THREE.PointLight;
  private headlightBeam: THREE.SpotLight;
  private headlightTarget: THREE.Object3D;

  // Garage showroom objects
  private turntableRing: THREE.Mesh;
  private garageFan?: THREE.Group;
  private standingRiderGroup: THREE.Group;
  private standingRiderBuilt: { root: THREE.Group; torso: THREE.Group; dispose: () => void } | null = null;
  private garageRiderVisible = false;
  private garageOrbitYaw = 0.72;
  private garageOrbitPitch = 0.24;
  private garageOrbitDist = 3.1;
  private garageTargetYaw = 0.72;
  private garageTargetPitch = 0.24;
  private garageTargetDist = 3.1;
  private garageTargetY = 0.68;
  private garageTargetZ = 0.0;
  private garageCurTargetY = 0.68;
  private garageCurTargetZ = 0.0;
  private isDragging = false;
  private dragLastX = 0;
  private dragLastY = 0;
  private garageAutoSpin = true;

  // Highway segments & props
  private roadSegments: THREE.Group[] = [];
  private swayProps: THREE.Object3D[] = [];
  private pedestrians: {
    group: THREE.Group;
    armL: THREE.Object3D;
    armR: THREE.Object3D;
    legL: THREE.Object3D;
    legR: THREE.Object3D;
    speedMs: number;
    dir: 1 | -1;
    z: number;
    phase: number;
  }[] = [];
  private smokePuffs: {
    mesh: THREE.Mesh;
    baseY: number;
    baseX: number;
    phase: number;
    speed: number;
    maxRise: number;
  }[] = [];
  private animals: {
    group: THREE.Group;
    head: THREE.Object3D;
    baseZ: number;
    baseX: number;
    phase: number;
    wanderAmp: number;
  }[] = [];
  private birds: {
    group: THREE.Group;
    wingL: THREE.Object3D;
    wingR: THREE.Object3D;
    baseX: number;
    baseY: number;
    baseZ: number;
    phase: number;
    speed: number;
  }[] = [];
  private traffic: TrafficEntity[] = [];
  private trafficGroup: THREE.Group;
  private customCarTemplates: {
    name: string;
    group: THREE.Group;
    halfW: number;
    halfL: number;
    height: number;
  }[] = [];
  private replaceBuiltInCars = true;
  private skyMesh: THREE.Mesh;
  private skyMat: THREE.ShaderMaterial;
  private sunMesh: THREE.Mesh;
  private windLines!: THREE.LineSegments;
  private windMat!: THREE.LineBasicMaterial;
  private windPositions!: Float32Array;
  private windSpeeds!: Float32Array;
  private rainLines!: THREE.LineSegments;
  private rainMat!: THREE.LineBasicMaterial;
  private rainPositions!: Float32Array;
  private rainSpeeds!: Float32Array;
  private snowPoints!: THREE.Points;
  private snowMat!: THREE.PointsMaterial;
  private snowPositions!: Float32Array;
  private snowSpeeds!: Float32Array;
  private snowDrift!: Float32Array;
  private lightningTimer = 8;
  private lightningFlash = 0;
  private baseFogColor = new THREE.Color('#bfd8e8');
  private baseHemiIntensity = 1.0;
  private baseKeyIntensity = 1.0;
  private nitroIntensity = 0;
  private nitroTrailLines!: THREE.LineSegments;
  private nitroTrailMat!: THREE.LineBasicMaterial;
  private nitroTrailPositions!: Float32Array;
  private nitroTrailVelocities!: Float32Array;
  private nitroTrailLife!: Float32Array;
  private nitroGroundGlow!: THREE.Mesh;
  private postTarget!: THREE.WebGLRenderTarget;
  private postScene!: THREE.Scene;
  private postCamera!: THREE.OrthographicCamera;
  private postMat!: THREE.ShaderMaterial;

  // Current config
  private modeState: EngineSceneMode = 'menu';
  private currentBike!: BikeSpec;
  private currentLoadout!: BikeLoadout;
  private currentStats!: ComputedBikeStats;
  private riderCustomization: RiderCustomization = { ...DEFAULT_RIDER };
  private cameraMode: CameraMode = 'cockpit';
  private gameMode: GameModeSpec = GAME_MODES[0];
  private envSpec: EnvironmentSpec = ENVIRONMENTS[0];
  private currentMapBiome: ResolvedBiomeId = 'plains';
  private weatherMode: WeatherMode = 'clear';
  private activeChallenge: CareerChallenge | null = null;
  private activeLevel: LevelSpec | null = null;

  // Pro AI Rival Duel state (same bike, equal power, rank-matched skill)
  private rivalRoot!: THREE.Group;
  private builtRival: BuiltBike | null = null;
  private rivalMarker!: THREE.Mesh;
  private finishGantry!: THREE.Group;
  private rivalActive = false;
  private rivalWithTraffic = true;
  private rivalFinishDistM = 2500;
  private rivalDistM = 0;
  private rivalX = -1.775;
  private rivalVelX = 0;
  private rivalLean = 0;
  private rivalSpeedMs = 8;
  private rivalTargetLane = 1;
  private rivalLaneCooldown = 0;
  private rivalNitroPct = 100;
  private rivalNitroTimer = 0;
  private rivalRankSkill = 1.0;
  private playerRankMult = 1.0;

  // Active gameplay state
  private controls: ActiveControls = {
    throttle: false,
    brake: false,
    left: false,
    right: false,
    wheelie: false,
    nitro: false,
  };
  private paused = false;
  private speedMs = 0; // m/s
  private playerX = 1.775;
  private playerVelX = 0;
  private leanAngle = 0;
  private wheelieAngle = 0;
  private distanceM = 0;
  private nextCheckpointM = 500;
  private spawnTimer = 0;
  private topSpeedKmh = 0;
  private overtakes = 0;
  private nearMisses = 0;
  private combo = 0;
  private bestCombo = 0;
  private comboTimer = 0;
  private wheelieTimeS = 0;
  private wrongWayTimeS = 0;
  private highSpeedTimeS = 0;
  private timeLeftS = 100;
  private bombHeatPct = 0;
  private nitroPct = 100;
  private score = 0;
  private runCash = 0;
  private hudTimer = 0;
  private calloutText = '';
  private calloutSub = '';
  private calloutId = 0;
  private calloutTimer = 0;
  private crashShake = 0;
  private crashed = false;
  private runFinished = false;
  private revivePromptActive = false;
  private revivesUsedThisRun = 0;
  private invulnTimer = 0;
  private reviveTimerId = 0;
  private bestRecordForMode = 0;
  private garageFocus: GarageFocusZone = 'hero';

  constructor(container: HTMLElement, callbacks: GameEngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.24;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);

    // WebGL context loss guard
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault());

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0c0f15');

    // Studio RoomEnvironment PMREM reflections for gleaming chrome, gold rims, & clearcoat paint
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      52,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.08,
      480
    );

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    // 3-Point Warm/Cool Lighting Rig
    this.hemiLight = new THREE.HemisphereLight('#dceeff', '#262b36', 0.9);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#fff2d6', 2.4);
    this.keyLight.position.set(6, 11, 7);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 35;
    this.keyLight.shadow.camera.left = -8;
    this.keyLight.shadow.camera.right = 8;
    this.keyLight.shadow.camera.top = 8;
    this.keyLight.shadow.camera.bottom = -8;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight('#7dd3fc', 1.35);
    this.rimLight.position.set(-7, 5, -8);
    this.scene.add(this.rimLight);

    // Apply initial graphics quality profile (Low / High / Ultra)
    this.setGraphicsQuality(this.graphicsQuality);

    this.bikeSpot = new THREE.PointLight('#f59e0b', 0.0, 6);
    this.bikeSpot.position.set(0, 0.3, 0);
    this.scene.add(this.bikeSpot);

    this.headlightBeam = new THREE.SpotLight('#fff9db', 0, 55, Math.PI / 5.5, 0.6, 1.3);
    this.headlightTarget = new THREE.Object3D();
    this.scene.add(this.headlightTarget);
    this.headlightBeam.target = this.headlightTarget;
    this.scene.add(this.headlightBeam);

    // Dynamic Animated Cloudy Sky Dome Shader (drifting FBM clouds + sun glow + night stars)
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color('#2f6ea8') },
        bottomColor: { value: new THREE.Color('#c9e0ee') },
        uTime: { value: 0 },
        uSunDir: { value: new THREE.Vector3(0.16, 0.28, -0.94).normalize() },
        uIsNight: { value: 0.0 },
        uCloudTint: { value: new THREE.Color('#ffffff') },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform float uIsNight;
        uniform vec3 uCloudTint;
        varying vec3 vWorldPos;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p *= 2.05;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = dir.y;
          float t = clamp(pow(max(h, 0.0), 0.62), 0.0, 1.0);
          vec3 col = mix(bottomColor, topColor, t);

          // Sun halo scatter
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          col += mix(vec3(1.0, 0.92, 0.72), vec3(0.45, 0.55, 0.78), uIsNight) * pow(sunDot, 10.0) * (0.38 - 0.16 * uIsNight);
          col += mix(vec3(1.0, 0.97, 0.88), vec3(0.75, 0.84, 1.0), uIsNight) * pow(sunDot, 96.0) * 0.55;

          // Subtle twinkling night stars
          if (uIsNight > 0.5 && h > 0.08) {
            vec2 starUv = dir.xz / (h + 0.18) * 38.0;
            float s = hash(floor(starUv));
            if (s > 0.992) {
              float tw = 0.55 + 0.45 * sin(uTime * 2.5 + s * 100.0);
              col += vec3(0.9, 0.94, 1.0) * tw * smoothstep(0.08, 0.35, h) * 0.85;
            }
          }

          // Multi-layer drifting volumetric clouds
          if (h > 0.02) {
            vec2 cloudUv = dir.xz / (h + 0.24) * 1.45;
            vec2 drift1 = cloudUv + vec2(uTime * 0.018, uTime * 0.032);
            vec2 drift2 = cloudUv * 1.9 + vec2(-uTime * 0.012, uTime * 0.022);
            float n = fbm(drift1) * 0.68 + fbm(drift2) * 0.32;
            float cloudMask = smoothstep(0.46, 0.76, n);
            float horizonFade = smoothstep(0.02, 0.20, h);
            float cloudAlpha = cloudMask * horizonFade * mix(0.84, 0.38, uIsNight);
            vec3 cloudCol = mix(uCloudTint * 0.78, uCloudTint * 1.08, smoothstep(0.48, 0.78, n));
            cloudCol += vec3(1.0, 0.82, 0.58) * pow(sunDot, 4.0) * (1.0 - uIsNight) * 0.34;
            col = mix(col, cloudCol, cloudAlpha);
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(360, 28, 18), this.skyMat);
    this.skyMesh.visible = false;
    this.scene.add(this.skyMesh);

    this.sunMesh = new THREE.Mesh(
      new THREE.CircleGeometry(14, 24),
      new THREE.MeshBasicMaterial({ color: '#fff3c4', fog: false })
    );
    this.sunMesh.position.set(38, 65, -260);
    this.sunMesh.visible = false;
    this.scene.add(this.sunMesh);

    // Showroom / Garage Group
    this.garageGroup = new THREE.Group();
    this.standingRiderGroup = new THREE.Group();
    this.standingRiderGroup.position.set(-1.12, 0, 0.18);
    this.standingRiderGroup.rotation.y = 0.46;
    this.standingRiderGroup.visible = false;
    this.garageGroup.add(this.standingRiderGroup);
    this.turntableRing = this.buildGarageShowroom();
    this.scene.add(this.garageGroup);

    // Highway Group
    this.highwayGroup = new THREE.Group();
    this.highwayGroup.visible = false;
    this.trafficGroup = new THREE.Group();
    this.highwayGroup.add(this.trafficGroup);
    this.buildWindLines();
    this.buildRainSystem();
    this.buildSnowSystem();
    this.buildRivalAndFinishProps();
    this.buildNitroEffects();
    this.buildNitroPostProcess();
    this.rebuildHighwaySegments('plains');
    this.scene.add(this.highwayGroup);

    // Player Bike Pivot
    this.playerRoot = new THREE.Group();
    this.scene.add(this.playerRoot);

    // Grounded Contact Shadow Plane beneath player bike
    this.bikeShadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 2.5),
      new THREE.MeshBasicMaterial({
        map: this.textures.contactShadow,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    );
    this.bikeShadowPlane.rotation.x = -Math.PI / 2;
    this.bikeShadowPlane.position.y = 0.015;
    this.playerRoot.add(this.bikeShadowPlane);

    // Pointer listeners for garage orbit drag
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('resize', this.onResize);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTime = performance.now();
    this.tick();
  }

  private buildGarageShowroom(): THREE.Mesh {
    const floorMat = new THREE.MeshStandardMaterial({
      map: this.textures.garageFloor,
      roughness: 0.30,
      metalness: 0.32,
    });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(18, 48), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.garageGroup.add(floor);

    // === NEW LUXURY DARK OBSIDIAN OCTAGONAL BIKE PEDESTAL ===
    const platMat = new THREE.MeshStandardMaterial({
      color: '#0b0e14',
      roughness: 0.18,
      metalness: 0.84,
    });
    // Lower stepped plinth
    const lowerBase = new THREE.Mesh(
      new THREE.CylinderGeometry(2.15, 2.34, 0.06, 8),
      new THREE.MeshStandardMaterial({ color: '#11161f', roughness: 0.34, metalness: 0.72 })
    );
    lowerBase.position.y = -0.055;
    lowerBase.receiveShadow = true;
    this.garageGroup.add(lowerBase);

    // Upper octagonal turntable deck
    const plat = new THREE.Mesh(new THREE.CylinderGeometry(1.78, 1.92, 0.065, 8), platMat);
    plat.position.y = -0.015;
    plat.receiveShadow = true;
    this.garageGroup.add(plat);

    // Inner carbon-fiber display mat directly under the bike
    const carbonDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(1.36, 1.36, 0.012, 32),
      new THREE.MeshStandardMaterial({ map: this.textures.carbon, roughness: 0.24, metalness: 0.55 })
    );
    carbonDeck.position.y = 0.018;
    carbonDeck.receiveShadow = true;
    this.garageGroup.add(carbonDeck);

    // Glowing amber LED primary turntable rim ring
    const ringMat = new THREE.MeshBasicMaterial({ color: '#f59e0b' });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.78, 0.022, 8, 8), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.rotation.z = Math.PI / 8;
    ring.position.y = 0.022;
    this.garageGroup.add(ring);

    // Outer octagonal cyan LED base halo
    const outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.30, 0.014, 6, 8),
      new THREE.MeshBasicMaterial({ color: '#06b6d4' })
    );
    outerRing.rotation.x = Math.PI / 2;
    outerRing.rotation.z = Math.PI / 8;
    outerRing.position.y = -0.018;
    this.garageGroup.add(outerRing);

    // 8 subtle glowing corner puck bollards framing the bike bay
    const puckMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const puck = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.06), platMat);
      puck.position.set(Math.cos(a) * 2.18, 0.005, Math.sin(a) * 2.18);
      puck.lookAt(0, 0.005, 0);
      this.garageGroup.add(puck);
      const puckLed = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.014, 0.02), puckMat);
      puckLed.position.set(Math.cos(a) * 2.14, 0.02, Math.sin(a) * 2.14);
      puckLed.lookAt(0, 0.02, 0);
      this.garageGroup.add(puckLed);
    }

    // Subtle dark showroom floor accent lines
    const hazardMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.45, metalness: 0.35 });
    for (const [fx, fz, fw, fd] of [
      [0, -2.72, 4.4, 0.04],
      [-2.72, 0, 0.04, 3.8],
      [2.72, 0, 0.04, 3.8],
    ]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(fw, 0.008, fd), hazardMat);
      strip.position.set(fx, 0.005, fz);
      this.garageGroup.add(strip);
    }

    // Moody Dark Architectural Showroom Backdrop Wall
    const wallMat = new THREE.MeshStandardMaterial({
      color: '#070a10',
      roughness: 0.78,
      metalness: 0.25,
      side: THREE.BackSide,
    });
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(10.5, 10.5, 7.6, 48, 1, true), wallMat);
    wall.position.y = 3.8;
    this.garageGroup.add(wall);

    // Lower charcoal slate wainscoting band
    const wainscotMat = new THREE.MeshStandardMaterial({
      color: '#10151f',
      roughness: 0.56,
      metalness: 0.42,
      side: THREE.BackSide,
    });
    const wainscot = new THREE.Mesh(new THREE.CylinderGeometry(10.42, 10.42, 1.55, 48, 1, true), wainscotMat);
    wainscot.position.y = 0.78;
    this.garageGroup.add(wainscot);

    // Overhead studio linear LED light panels
    const panelMat = new THREE.MeshBasicMaterial({ color: '#e2e8f0' });
    const panelPositions = [
      [0, 4.35, -1.75, 4.6, 0.22],
      [0, 4.35, 1.75, 4.6, 0.22],
      [-2.95, 4.35, 0, 0.20, 3.5],
      [2.95, 4.35, 0, 0.20, 3.5],
    ];
    for (const [x, y, z, w, d] of panelPositions) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), panelMat);
      p.rotation.x = Math.PI / 2;
      p.position.set(x, y, z);
      this.garageGroup.add(p);
    }

    // === 4 FRAMED ART PAINTINGS ON GARAGE BACK & SIDE WALLS ===
    const frameMat = new THREE.MeshStandardMaterial({ color: '#0e1118', roughness: 0.28, metalness: 0.85 });
    const paintings: {
      tex: THREE.CanvasTexture;
      pos: [number, number, number];
      rotY: number;
      w: number;
      h: number;
      glow: string;
    }[] = [
      { tex: this.textures.paintingSuperbike, pos: [-3.65, 2.75, -5.65], rotY: 0.36, w: 1.95, h: 1.46, glow: '#ec4899' },
      { tex: this.textures.paintingKarakoram, pos: [2.85, 3.35, -5.35], rotY: -0.26, w: 1.92, h: 1.42, glow: '#f59e0b' },
      { tex: this.textures.paintingApex, pos: [-6.15, 2.55, -2.05], rotY: 1.12, w: 2.1, h: 1.56, glow: '#38bdf8' },
      { tex: this.textures.paintingTruckArt, pos: [6.05, 2.55, -1.95], rotY: -1.14, w: 2.05, h: 1.52, glow: '#22c55e' },
    ];
    for (const pt of paintings) {
      const pg = new THREE.Group();
      pg.position.set(pt.pos[0], pt.pos[1], pt.pos[2]);
      pg.rotation.y = pt.rotY;

      const backing = new THREE.Mesh(new THREE.BoxGeometry(pt.w + 0.14, pt.h + 0.14, 0.08), frameMat);
      pg.add(backing);

      const canvasMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(pt.w, pt.h),
        new THREE.MeshStandardMaterial({
          map: pt.tex,
          emissiveMap: pt.tex,
          emissive: new THREE.Color('#ffffff'),
          emissiveIntensity: 0.55,
          roughness: 0.32,
          metalness: 0.1,
        })
      );
      canvasMesh.position.z = 0.046;
      pg.add(canvasMesh);

      // Sleek gallery downlight bar mounted above each frame
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.035, 0.08), frameMat);
      bar.position.set(0, pt.h * 0.5 + 0.14, 0.12);
      pg.add(bar);
      const led = new THREE.Mesh(
        new THREE.BoxGeometry(0.82, 0.016, 0.02),
        new THREE.MeshBasicMaterial({ color: pt.glow })
      );
      led.position.set(0, pt.h * 0.5 + 0.125, 0.13);
      pg.add(led);

      this.garageGroup.add(pg);
    }

    // Shared workshop materials
    const darkSteel = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.45, metalness: 0.68 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.18, metalness: 0.92 });
    const toolRed = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.32, metalness: 0.45 });
    const woodTop = new THREE.MeshStandardMaterial({ color: '#8b5e34', roughness: 0.72, metalness: 0.05 });
    const rubberMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.88, metalness: 0.06 });
    const oilBlue = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.42, metalness: 0.45 });
    const oilAmber = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.42, metalness: 0.38 });

    // === REAR MECHANIC WORKBENCH ===
    const benchGroup = new THREE.Group();
    benchGroup.position.set(-1.3, 0, -4.65);
    // Steel legs & lower shelf
    for (const lx of [-1.4, 1.4]) {
      for (const lz of [-0.34, 0.34]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, 0.08), darkSteel);
        leg.position.set(lx, 0.46, lz);
        benchGroup.add(leg);
      }
    }
    const lowerShelf = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.05, 0.70), darkSteel);
    lowerShelf.position.set(0, 0.24, 0);
    benchGroup.add(lowerShelf);
    // Butcher-block wooden workbench top
    const topSlab = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.08, 0.86), woodTop);
    topSlab.position.set(0, 0.94, 0);
    topSlab.receiveShadow = true;
    topSlab.castShadow = true;
    benchGroup.add(topSlab);
    // Tabletop tools: vise, oil bottles, wrench set, diagnostic tablet
    const viseBase = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.20), toolRed);
    viseBase.position.set(-1.25, 1.06, 0.14);
    benchGroup.add(viseBase);
    const viseJaw = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.08), chromeMat);
    viseJaw.position.set(-1.25, 1.14, 0.22);
    benchGroup.add(viseJaw);
    for (let w = 0; w < 4; w++) {
      const wrench = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.015, 0.24 - w * 0.03), chromeMat);
      wrench.position.set(-0.55 + w * 0.11, 0.99, 0.05);
      wrench.rotation.y = 0.18 * (w - 1.5);
      benchGroup.add(wrench);
    }
    const bottle1 = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.22, 10), oilAmber);
    bottle1.position.set(0.55, 1.09, -0.14);
    benchGroup.add(bottle1);
    const bottle2 = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.048, 0.19, 10), oilBlue);
    bottle2.position.set(0.72, 1.075, -0.05);
    benchGroup.add(bottle2);
    const sprayCan = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.17, 10), toolRed);
    sprayCan.position.set(0.88, 1.065, -0.12);
    benchGroup.add(sprayCan);
    // Small diagnostic box on lower shelf
    const diagBox = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.28, 0.36), toolRed);
    diagBox.position.set(-0.6, 0.40, 0);
    benchGroup.add(diagBox);
    const oilJug = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.22), oilAmber);
    oilJug.position.set(0.75, 0.43, 0);
    benchGroup.add(oilJug);
    // Pegboard backsplash with hung tools
    const pegBoard = new THREE.Mesh(new THREE.BoxGeometry(3.05, 1.15, 0.05), darkSteel);
    pegBoard.position.set(0, 1.62, -0.40);
    benchGroup.add(pegBoard);
    const pegBorder = new THREE.Mesh(new THREE.BoxGeometry(3.12, 1.22, 0.03), toolRed);
    pegBorder.position.set(0, 1.62, -0.42);
    benchGroup.add(pegBorder);
    for (let t = 0; t < 9; t++) {
      const tx = -1.15 + t * 0.28;
      const toolH = t % 3 === 0 ? 0.36 : 0.24;
      const tool = new THREE.Mesh(new THREE.BoxGeometry(0.045, toolH, 0.02), t % 2 === 0 ? chromeMat : toolRed);
      tool.position.set(tx, 1.65 - (t % 2) * 0.12, -0.36);
      benchGroup.add(tool);
    }
    // Glowing LED strip under pegboard top
    const benchLed = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 0.04, 0.06),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    benchLed.position.set(0, 2.15, -0.34);
    benchGroup.add(benchLed);
    this.garageGroup.add(benchGroup);

    // === GLOWING NEON GARAGE SIGN ===
    const signPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, 0.92),
      new THREE.MeshStandardMaterial({
        map: this.textures.garageSign,
        emissiveMap: this.textures.garageSign,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 1.35,
        roughness: 0.25,
      })
    );
    signPanel.position.set(-1.3, 3.05, -4.95);
    this.garageGroup.add(signPanel);

    // === ROLLING RED TOOL CHEST ===
    const chest = new THREE.Group();
    chest.position.set(1.15, 0, -4.55);
    const chestBody = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.05, 0.56), toolRed);
    chestBody.position.y = 0.62;
    chestBody.castShadow = true;
    chest.add(chestBody);
    for (let d = 0; d < 5; d++) {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.032, 0.04), chromeMat);
      handle.position.set(0, 0.26 + d * 0.18, 0.295);
      chest.add(handle);
    }
    for (const wx of [-0.46, 0.46]) {
      for (const wz of [-0.20, 0.20]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 10), rubberMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, 0.06, wz);
        chest.add(wheel);
      }
    }
    this.garageGroup.add(chest);

    // === DIAGNOSTIC / DYNO MONITOR STAND ===
    const dyno = new THREE.Group();
    dyno.position.set(3.45, 0, -2.55);
    dyno.rotation.y = -0.62;
    const dynoBase = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.08, 0.55), darkSteel);
    dynoBase.position.y = 0.04;
    dyno.add(dynoBase);
    const dynoPole = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.55, 0.10), darkSteel);
    dynoPole.position.set(0, 0.80, -0.10);
    dyno.add(dynoPole);
    const screenFrame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.58, 0.06), darkSteel);
    screenFrame.position.set(0, 1.58, 0.0);
    dyno.add(screenFrame);
    const screenGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.82, 0.48),
      new THREE.MeshBasicMaterial({ color: '#0ea5e9' })
    );
    screenGlow.position.set(0, 1.58, 0.035);
    dyno.add(screenGlow);
    // Tiny telemetry bars inside monitor for crisp workshop vibe
    for (let b = 0; b < 5; b++) {
      const bh = 0.08 + ((b * 7) % 4) * 0.075;
      const bar = new THREE.Mesh(
        new THREE.PlaneGeometry(0.09, bh),
        new THREE.MeshBasicMaterial({ color: b > 3 ? '#f59e0b' : '#fef08a' })
      );
      bar.position.set(-0.26 + b * 0.13, 1.44 + bh * 0.5, 0.04);
      dyno.add(bar);
    }
    this.garageGroup.add(dyno);

    // === STACKED SPARE MOTORCYCLE TIRES ===
    const tireStackPos: [number, number, number][] = [
      [-3.95, 0, -2.95],
      [-4.65, 0, -2.45],
      [4.15, 0, -1.65],
    ];
    for (let s = 0; s < tireStackPos.length; s++) {
      const [tx, ty, tz] = tireStackPos[s];
      const count = s === 0 ? 3 : 2;
      for (let k = 0; k < count; k++) {
        const tire = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.11, 10, 22), rubberMat);
        tire.rotation.x = Math.PI / 2;
        tire.position.set(tx, ty + 0.11 + k * 0.21, tz);
        tire.castShadow = true;
        this.garageGroup.add(tire);
      }
    }

    // === INDUSTRIAL OIL DRUMS ===
    const drums: [number, number, THREE.Material][] = [
      [2.55, -4.35, oilBlue],
      [3.28, -4.15, oilAmber],
      [-3.75, -4.15, toolRed],
    ];
    for (const [dx, dz, dMat] of drums) {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.88, 16), dMat);
      drum.position.set(dx, 0.44, dz);
      drum.castShadow = true;
      this.garageGroup.add(drum);
      for (const ry of [0.22, 0.66]) {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.015, 6, 18), chromeMat);
        rib.rotation.x = Math.PI / 2;
        rib.position.set(dx, ry, dz);
        this.garageGroup.add(rib);
      }
    }

    // === ANIMATED CEILING WORKSHOP FAN ===
    const fanGroup = new THREE.Group();
    fanGroup.position.set(0, 4.95, 0);
    const fanHub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.16, 12), darkSteel);
    fanGroup.add(fanHub);
    for (let b = 0; b < 4; b++) {
      const bladePivot = new THREE.Group();
      bladePivot.rotation.y = (b / 4) * Math.PI * 2;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 1.35), darkSteel);
      blade.position.set(0, -0.02, 0.78);
      blade.rotation.z = 0.18;
      bladePivot.add(blade);
      fanGroup.add(bladePivot);
    }
    this.garageGroup.add(fanGroup);
    this.garageFan = fanGroup;

    // === EXTRA WORKSHOP PROPS ===
    // 1. Air Compressor Tank (amber/red horizontal cylinder with gauge & hose coil)
    const compGroup = new THREE.Group();
    compGroup.position.set(-2.95, 0, -4.55);
    compGroup.rotation.y = 0.28;
    const compTank = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.96, 16), toolRed);
    compTank.rotation.z = Math.PI / 2;
    compTank.position.y = 0.34;
    compTank.castShadow = true;
    compGroup.add(compTank);
    const compMotor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.26), darkSteel);
    compMotor.position.set(0.08, 0.64, 0);
    compGroup.add(compMotor);
    const compGauge = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 12), chromeMat);
    compGauge.rotation.x = Math.PI / 2;
    compGauge.position.set(-0.26, 0.62, 0.14);
    compGroup.add(compGauge);
    const hoseCoil = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 8, 18), oilAmber);
    hoseCoil.position.set(-0.46, 0.38, 0.12);
    compGroup.add(hoseCoil);
    this.garageGroup.add(compGroup);

    // 2. Hydraulic Low-Profile Floor Jack beside turntable
    const jack = new THREE.Group();
    jack.position.set(-2.25, 0, 1.35);
    jack.rotation.y = -0.58;
    const jackBody = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.62), toolRed);
    jackBody.position.y = 0.09;
    jack.add(jackBody);
    const jackArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.44), darkSteel);
    jackArm.position.set(0, 0.18, -0.10);
    jackArm.rotation.x = 0.22;
    jack.add(jackArm);
    const jackHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.05, 8), chromeMat);
    jackHandle.position.set(0, 0.46, 0.42);
    jackHandle.rotation.x = 0.56;
    jack.add(jackHandle);
    for (const wx of [-0.16, 0.16]) {
      for (const wz of [-0.22, 0.22]) {
        const jw = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 10), rubberMat);
        jw.rotation.z = Math.PI / 2;
        jw.position.set(wx, 0.045, wz);
        jack.add(jw);
      }
    }
    this.garageGroup.add(jack);

    // 3. Wall-Mounted Helmet Display Rack with 3 Racing Helmets
    const rack = new THREE.Group();
    rack.position.set(2.85, 2.05, -4.72);
    const shelfBoard = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.05, 0.36), woodTop);
    rack.add(shelfBoard);
    const rackBack = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.42, 0.04), darkSteel);
    rackBack.position.set(0, 0.16, -0.16);
    rack.add(rackBack);
    const helmetCols = ['#dc2626', '#0ea5e9', '#facc15'];
    for (let h = 0; h < 3; h++) {
      const hMat = new THREE.MeshPhysicalMaterial({ color: helmetCols[h], roughness: 0.14, metalness: 0.35, clearcoat: 1.0 });
      const helm = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 12), hMat);
      helm.scale.set(0.95, 1.02, 1.12);
      helm.position.set(-0.52 + h * 0.52, 0.18, 0.02);
      rack.add(helm);
      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.08, 0.10),
        new THREE.MeshPhysicalMaterial({ color: '#090d14', roughness: 0.05, metalness: 0.9, clearcoat: 1.0 })
      );
      visor.position.set(-0.52 + h * 0.52, 0.19, 0.15);
      rack.add(visor);
    }
    this.garageGroup.add(rack);

    // 4. Rolling Spare Parts Cart (with spare chrome exhaust pipe & drilled brake rotor)
    const cart = new THREE.Group();
    cart.position.set(3.25, 0, 1.15);
    cart.rotation.y = -0.82;
    for (const cy of [0.22, 0.86]) {
      const tray = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.04, 0.56), darkSteel);
      tray.position.y = cy;
      cart.add(tray);
    }
    for (const lx of [-0.42, 0.42]) {
      for (const lz of [-0.24, 0.24]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.86, 8), chromeMat);
        leg.position.set(lx, 0.45, lz);
        cart.add(leg);
        const cw = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.035, 10), rubberMat);
        cw.rotation.z = Math.PI / 2;
        cw.position.set(lx, 0.045, lz);
        cart.add(cw);
      }
    }
    const sparePipe = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.038, 0.62, 12), chromeMat);
    sparePipe.rotation.z = Math.PI / 2;
    sparePipe.rotation.y = 0.22;
    sparePipe.position.set(-0.08, 0.93, -0.06);
    cart.add(sparePipe);
    const spareRotor = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.018, 18), chromeMat);
    spareRotor.position.set(0.24, 0.895, 0.12);
    cart.add(spareRotor);
    this.garageGroup.add(cart);

    // 5. Tire Balancing Machine on left studio bay
    const bal = new THREE.Group();
    bal.position.set(-3.85, 0, -0.35);
    bal.rotation.y = 0.92;
    const balBody = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.96, 0.68), oilBlue);
    balBody.position.y = 0.48;
    balBody.castShadow = true;
    bal.add(balBody);
    const balScreen = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.05), darkSteel);
    balScreen.position.set(0.08, 1.18, -0.08);
    balScreen.rotation.x = -0.18;
    bal.add(balScreen);
    const balDisplay = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.26), new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
    balDisplay.position.set(0.08, 1.18, -0.045);
    balDisplay.rotation.x = -0.18;
    bal.add(balDisplay);
    const balShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.36, 10), chromeMat);
    balShaft.rotation.z = Math.PI / 2;
    balShaft.position.set(-0.52, 0.64, 0);
    bal.add(balShaft);
    const balTire = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.09, 10, 20), rubberMat);
    balTire.rotation.y = Math.PI / 2;
    balTire.position.set(-0.58, 0.64, 0);
    bal.add(balTire);
    this.garageGroup.add(bal);

    // 6. Gold Trophy Showcase Shelf above rolling tool chest
    const trophyShelf = new THREE.Group();
    trophyShelf.position.set(1.15, 2.05, -4.72);
    const tsBoard = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.05, 0.30), woodTop);
    trophyShelf.add(tsBoard);
    const goldCupMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.16, metalness: 0.94 });
    for (let t = 0; t < 3; t++) {
      const tx = -0.38 + t * 0.38;
      const cupH = t === 1 ? 0.28 : 0.20;
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.038, cupH, 12), goldCupMat);
      cup.position.set(tx, 0.04 + cupH * 0.5, 0);
      trophyShelf.add(cup);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.05, 0.11), darkSteel);
      base.position.set(tx, 0.04, 0);
      trophyShelf.add(base);
    }
    this.garageGroup.add(trophyShelf);

    // 7. Battery Charger Cart beside workbench
    const charger = new THREE.Group();
    charger.position.set(2.05, 0, -4.15);
    charger.rotation.y = -0.22;
    const chBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.58, 0.36), darkSteel);
    chBox.position.y = 0.34;
    charger.add(chBox);
    const chStripe = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.38), oilAmber);
    chStripe.position.y = 0.54;
    charger.add(chStripe);
    const chLed = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), new THREE.MeshBasicMaterial({ color: '#22c55e' }));
    chLed.position.set(0.12, 0.54, 0.19);
    charger.add(chLed);
    this.garageGroup.add(charger);

    // Warm workshop practical lights
    const warmLight = new THREE.PointLight('#fbbf24', 12, 12, 1.5);
    warmLight.position.set(-1.3, 2.75, -3.5);
    this.garageGroup.add(warmLight);
    const coolLight = new THREE.PointLight('#38bdf8', 9, 11, 1.5);
    coolLight.position.set(3.2, 2.2, -2.0);
    this.garageGroup.add(coolLight);

    // Architectural dark steel pillars with subtle vertical LED strips
    const pillarMat = new THREE.MeshStandardMaterial({ color: '#111621', roughness: 0.44, metalness: 0.58 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.44, 7.6, 0.44), pillarMat);
      col.position.set(Math.cos(a) * 10.0, 3.8, Math.sin(a) * 10.0);
      col.lookAt(0, 3.8, 0);
      this.garageGroup.add(col);
      const ledStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.035, 3.2, 0.035),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? '#06b6d4' : '#f59e0b' })
      );
      ledStrip.position.set(Math.cos(a) * 9.72, 2.5, Math.sin(a) * 9.72);
      ledStrip.lookAt(0, 2.5, 0);
      this.garageGroup.add(ledStrip);
    }

    return ring;
  }

  private buildWindLines() {
    const count = 48;
    this.windPositions = new Float32Array(count * 6);
    this.windSpeeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      this.resetWindStreak(i, -Math.random() * 85);
      this.windSpeeds[i] = 0.85 + Math.random() * 0.55;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.windPositions, 3));
    this.windMat = new THREE.LineBasicMaterial({
      color: '#e0f2fe',
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    this.windLines = new THREE.LineSegments(geo, this.windMat);
    this.windLines.frustumCulled = false;
    this.highwayGroup.add(this.windLines);
  }

  private buildNitroEffects() {
    // Streaming electric-blue plasma spark trail fired from the exhaust tips
    const count = 72;
    this.nitroTrailPositions = new Float32Array(count * 6);
    this.nitroTrailVelocities = new Float32Array(count * 3);
    this.nitroTrailLife = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      this.nitroTrailLife[i] = 0;
      const idx = i * 6;
      this.nitroTrailPositions[idx + 1] = -20;
      this.nitroTrailPositions[idx + 4] = -20;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.nitroTrailPositions, 3));
    this.nitroTrailMat = new THREE.LineBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.nitroTrailLines = new THREE.LineSegments(geo, this.nitroTrailMat);
    this.nitroTrailLines.frustumCulled = false;
    this.highwayGroup.add(this.nitroTrailLines);

    // Soft glowing blue exhaust pool reflected on the asphalt behind the bike
    this.nitroGroundGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 3.6),
      new THREE.MeshBasicMaterial({
        map: this.textures.contactShadow,
        color: '#2563eb',
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.nitroGroundGlow.rotation.x = -Math.PI / 2;
    this.nitroGroundGlow.position.set(0, 0.024, 1.5);
    this.highwayGroup.add(this.nitroGroundGlow);
  }

  private buildNitroPostProcess() {
    const size = new THREE.Vector2();
    this.renderer.getDrawingBufferSize(size);
    const w = Math.max(1, size.x);
    const h = Math.max(1, size.y);

    this.postTarget = new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false,
    });

    this.postScene = new THREE.Scene();
    this.postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const sampleCount = this.isSoftwareGl ? 6 : 9;
    this.postMat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: this.postTarget.texture },
        uIntensity: { value: 0.0 },
        uTime: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse;
        uniform float uIntensity;
        uniform float uTime;
        varying vec2 vUv;

        void main() {
          vec2 center = vec2(0.5, 0.48);
          vec2 toCenter = vUv - center;
          float dist = length(toCenter);
          vec2 dir = dist > 0.0001 ? toCenter / dist : vec2(0.0);

          // Strong chromatic aberration radiating outward from screen center during nitro
          float caAmount = uIntensity * (0.004 + dist * dist * 0.036);
          float pulse = 1.0 + sin(uTime * 34.0) * 0.09;
          vec2 caOffset = dir * caAmount * pulse;

          // Radial zoom motion blur along screen streaks
          vec3 col = vec3(0.0);
          float blurStrength = uIntensity * dist * 0.048;
          const int SAMPLES = ${sampleCount};
          float weightSum = 0.0;
          for (int i = 0; i < SAMPLES; i++) {
            float t = float(i) / float(SAMPLES - 1);
            float w = 1.0 - t * 0.52;
            vec2 sampleUv = clamp(vUv - toCenter * blurStrength * t, 0.0, 1.0);
            float r = texture2D(tDiffuse, clamp(sampleUv + caOffset, 0.0, 1.0)).r;
            float g = texture2D(tDiffuse, sampleUv).g;
            float b = texture2D(tDiffuse, clamp(sampleUv - caOffset, 0.0, 1.0)).b;
            col += vec3(r, g, b) * w;
            weightSum += w;
          }
          col /= weightSum;

          // Subtle electric-blue nitro edge energy vignette
          float edge = smoothstep(0.32, 0.92, dist);
          col += vec3(0.04, 0.24, 0.62) * edge * uIntensity * 0.48;
          col *= 1.0 - edge * uIntensity * 0.14;

          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      depthTest: false,
      depthWrite: false,
    });

    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.postMat);
    this.postScene.add(quad);
  }

  private buildRainSystem() {
    const count = 420;
    this.rainPositions = new Float32Array(count * 6);
    this.rainSpeeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      this.rainSpeeds[i] = 22 + Math.random() * 14;
      this.resetRainDrop(i, true);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: '#cbd5e1',
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(geo, this.rainMat);
    this.rainLines.frustumCulled = false;
    this.highwayGroup.add(this.rainLines);
  }

  private resetRainDrop(i: number, randomY = false) {
    const x = (Math.random() - 0.5) * 34;
    const y = randomY ? Math.random() * 16 : 13 + Math.random() * 5;
    const z = -58 + Math.random() * 64;
    const len = 0.85 + Math.random() * 0.75;
    const slantX = -0.18;
    const idx = i * 6;
    this.rainPositions[idx] = x;
    this.rainPositions[idx + 1] = y;
    this.rainPositions[idx + 2] = z;
    this.rainPositions[idx + 3] = x + slantX;
    this.rainPositions[idx + 4] = y - len;
    this.rainPositions[idx + 5] = z + 0.16;
  }

  private buildSnowSystem() {
    // Soft radial snowflake sprite texture
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 32;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
    g.addColorStop(0, 'rgba(255,255,255,1.0)');
    g.addColorStop(0.55, 'rgba(224,242,254,0.85)');
    g.addColorStop(1, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
    const flakeTex = new THREE.CanvasTexture(c);

    const count = 680;
    this.snowPositions = new Float32Array(count * 3);
    this.snowSpeeds = new Float32Array(count);
    this.snowDrift = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      this.snowSpeeds[i] = 2.6 + Math.random() * 2.8;
      this.snowDrift[i] = Math.random() * Math.PI * 2;
      this.resetSnowFlake(i, true);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.snowPositions, 3));
    this.snowMat = new THREE.PointsMaterial({
      map: flakeTex,
      color: '#f0f9ff',
      size: 0.34,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    this.snowPoints = new THREE.Points(geo, this.snowMat);
    this.snowPoints.frustumCulled = false;
    this.highwayGroup.add(this.snowPoints);
  }

  private resetSnowFlake(i: number, randomY = false) {
    const idx = i * 3;
    this.snowPositions[idx] = (Math.random() - 0.5) * 44;
    this.snowPositions[idx + 1] = randomY ? Math.random() * 18 : 15 + Math.random() * 5;
    this.snowPositions[idx + 2] = -72 + Math.random() * 78;
  }

  private buildRivalAndFinishProps() {
    this.rivalRoot = new THREE.Group();
    this.rivalRoot.visible = false;
    const markerGeo = new THREE.ConeGeometry(0.24, 0.42, 4);
    markerGeo.rotateX(Math.PI);
    const markerMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
    this.rivalMarker = new THREE.Mesh(markerGeo, markerMat);
    this.rivalMarker.position.set(0, 2.25, 0);
    this.rivalRoot.add(this.rivalMarker);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.035, 6, 20),
      new THREE.MeshBasicMaterial({ color: '#ef4444' })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 2.02, 0);
    this.rivalRoot.add(ring);
    this.highwayGroup.add(this.rivalRoot);

    // Checkered Finish Line Gantry for Pro AI Duel
    this.finishGantry = new THREE.Group();
    this.finishGantry.visible = false;
    const postMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.7 });
    for (const sx of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.55, 7.8, 0.55), postMat);
      col.position.set(sx * (ROAD_WIDTH * 0.5 + 0.9), 3.9, 0);
      this.finishGantry.add(col);
    }
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 96;
    const ctx = c.getContext('2d')!;
    const sq = 32;
    for (let y = 0; y < 3; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#ffffff' : '#0f172a';
        ctx.fillRect(x * sq, y * sq, sq, sq);
      }
    }
    ctx.fillStyle = 'rgba(15,23,42,0.82)';
    ctx.fillRect(156, 16, 200, 64);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FINISH', 256, 48);
    const finishTex = new THREE.CanvasTexture(c);
    finishTex.colorSpace = THREE.SRGBColorSpace;
    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(ROAD_WIDTH + 2.2, 2.2, 0.3),
      new THREE.MeshStandardMaterial({ map: finishTex, emissiveMap: finishTex, emissive: '#ffffff', emissiveIntensity: 0.45 })
    );
    banner.position.set(0, 6.8, 0);
    this.finishGantry.add(banner);
    // Ground finish stripe
    const groundStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(ROAD_WIDTH, 1.8),
      new THREE.MeshBasicMaterial({ map: finishTex })
    );
    groundStrip.rotation.x = -Math.PI / 2;
    groundStrip.position.set(0, 0.03, 0);
    this.finishGantry.add(groundStrip);
    this.highwayGroup.add(this.finishGantry);
  }

  private resetWindStreak(i: number, zStart: number) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const x = side * (1.2 + Math.random() * 6.8);
    const y = 0.65 + Math.random() * 3.8;
    const len = 3.2 + Math.random() * 3.8;
    const idx = i * 6;
    this.windPositions[idx] = x;
    this.windPositions[idx + 1] = y;
    this.windPositions[idx + 2] = zStart;
    this.windPositions[idx + 3] = x;
    this.windPositions[idx + 4] = y;
    this.windPositions[idx + 5] = zStart - len;
  }

  private rebuildHighwaySegments(biome: ResolvedBiomeId) {
    // Cleanly dispose old biome segment meshes & materials without touching shared textures
    for (const seg of this.roadSegments) {
      this.highwayGroup.remove(seg);
      seg.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
      });
    }
    this.roadSegments = [];
    this.swayProps = [];
    this.pedestrians = [];
    this.smokePuffs = [];
    this.animals = [];
    this.birds = [];
    this.currentMapBiome = biome;

    const roadMat = new THREE.MeshStandardMaterial({
      map: this.textures.asphalt,
      bumpMap: this.textures.asphaltBump,
      bumpScale: 0.04,
      roughness: biome === 'city' ? 0.72 : biome === 'tunnel' ? 0.66 : biome === 'industrial' ? 0.86 : 0.84,
      metalness: biome === 'city' ? 0.14 : biome === 'industrial' ? 0.12 : 0.08,
    });

    const groundTex =
      biome === 'desert' ? this.textures.desertSand :
      biome === 'mountain' ? this.textures.mountainRock :
      this.textures.shoulder;
    const groundBump =
      biome === 'desert' ? this.textures.desertBump :
      biome === 'mountain' ? this.textures.rockBump :
      undefined;

    const groundMat = new THREE.MeshStandardMaterial({
      map: groundTex,
      bumpMap: groundBump,
      bumpScale: groundBump ? 0.18 : 0,
      color: biome === 'city' ? '#3b4252' : biome === 'industrial' ? '#47433e' : '#ffffff',
      roughness: biome === 'city' || biome === 'industrial' ? 0.9 : 0.96,
      metalness: 0.02,
    });

    const railMat = new THREE.MeshStandardMaterial({
      color: biome === 'tunnel' ? '#94a3b8' : '#cbd5e1',
      metalness: 0.65,
      roughness: 0.35,
    });
    const postMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.5, roughness: 0.6 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c4033', roughness: 0.95 });
    const leafMat = new THREE.MeshStandardMaterial({
      color: biome === 'desert' ? '#2e6f38' : biome === 'mountain' ? '#1f4d32' : '#3b6b33',
      roughness: 0.9,
    });
    const hillMat = new THREE.MeshStandardMaterial({
      color: biome === 'desert' ? '#c2834c' : biome === 'mountain' ? '#5e6b78' : '#526149',
      map: biome === 'desert' ? this.textures.desertSand : biome === 'mountain' ? this.textures.mountainRock : undefined,
      bumpMap: biome === 'desert' ? this.textures.desertBump : biome === 'mountain' ? this.textures.rockBump : undefined,
      bumpScale: 0.14,
      roughness: 0.98,
    });
    const snowMat = new THREE.MeshStandardMaterial({ color: '#eef4fb', roughness: 0.72, metalness: 0.05 });
    const citySidewalkMat = new THREE.MeshStandardMaterial({
      color: biome === 'industrial' ? '#70747b' : biome === 'plains' ? '#948d82' : '#6f7c8c',
      roughness: 0.88,
    });
    const curbYellowMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.7 });
    const curbRedMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.72 });
    const curbDarkMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.82 });
    const curbWhiteMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.72 });
    const tunnelShellMat = new THREE.MeshStandardMaterial({
      map: this.textures.tunnelWall,
      roughness: 0.82,
      metalness: 0.12,
      side: THREE.DoubleSide,
    });
    const tunnelRibMat = new THREE.MeshStandardMaterial({ color: '#2b323d', roughness: 0.78, metalness: 0.25 });
    const dhabaBrickMat = new THREE.MeshStandardMaterial({
      map: this.textures.brickWall,
      roughness: 0.9,
      metalness: 0.04,
    });

    const skinPalette = ['#c68d65', '#b57b52', '#d4a373', '#9d6a46'];
    const outfitPalette = ['#f8fafc', '#0f766e', '#1d4ed8', '#991b1b', '#475569', '#a16207', '#065f46', '#6d28d9'];
    const workerVestPalette = ['#f97316', '#eab308', '#84cc16'];
    const helmetPalette = ['#facc15', '#f8fafc', '#f97316', '#38bdf8'];

    const addRaisedFootpath = (
      parent: THREE.Group,
      side: -1 | 1,
      style: 'hazard' | 'city' | 'classic',
      walkW = 2.8
    ) => {
      const walkCenterX = side * (ROAD_WIDTH * 0.5 + 0.9 + walkW * 0.5);
      // Raised concrete walkway slab
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(walkW, 0.24, SEGMENT_LENGTH),
        citySidewalkMat
      );
      slab.position.set(walkCenterX, 0.12, 0);
      slab.receiveShadow = true;
      parent.add(slab);

      // Alternating painted curb blocks facing the road for crisp visual depth
      const curbX = side * (ROAD_WIDTH * 0.5 + 0.82);
      const curbLen = 2.5;
      let idx = 0;
      for (let z = -SEGMENT_LENGTH / 2 + curbLen * 0.5; z < SEGMENT_LENGTH / 2; z += curbLen) {
        const alt = idx % 2 === 0;
        const cMat =
          style === 'hazard'
            ? (alt ? curbYellowMat : curbDarkMat)
            : style === 'city'
            ? (alt ? curbWhiteMat : curbDarkMat)
            : (alt ? curbRedMat : curbWhiteMat);
        const block = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, curbLen - 0.04), cMat);
        block.position.set(curbX, 0.13, z);
        parent.add(block);
        idx++;
      }

      // Safety bollards & benches along the footpath inner edge
      for (let z = -24; z <= 24; z += 16) {
        const bollard = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.075, 0.72, 8),
          style === 'hazard' ? curbYellowMat : curbDarkMat
        );
        bollard.position.set(side * (ROAD_WIDTH * 0.5 + 1.08), 0.58, z);
        parent.add(bollard);
        const band = new THREE.Mesh(
          new THREE.CylinderGeometry(0.065, 0.065, 0.12, 8),
          style === 'hazard' ? curbDarkMat : curbWhiteMat
        );
        band.position.set(side * (ROAD_WIDTH * 0.5 + 1.08), 0.78, z);
        parent.add(band);
      }

      return walkCenterX;
    };

    const addWalkingPedestrian = (
      parent: THREE.Group,
      x: number,
      z: number,
      dir: 1 | -1,
      isWorker = false
    ) => {
      const p = new THREE.Group();
      p.position.set(x, 0.24, z);
      p.rotation.y = dir === 1 ? 0 : Math.PI;

      const skinMat = new THREE.MeshStandardMaterial({
        color: skinPalette[Math.floor(Math.random() * skinPalette.length)],
        roughness: 0.72,
      });
      const shirtColor = isWorker
        ? workerVestPalette[Math.floor(Math.random() * workerVestPalette.length)]
        : outfitPalette[Math.floor(Math.random() * outfitPalette.length)];
      const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.78 });
      const pantMat = new THREE.MeshStandardMaterial({
        color: isWorker ? '#1e293b' : outfitPalette[Math.floor(Math.random() * outfitPalette.length)],
        roughness: 0.88,
      });
      const hairMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.9 });

      // Pivoting legs (hip height y = 0.78)
      const legL = new THREE.Group();
      legL.position.set(-0.09, 0.78, 0);
      const legLMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 0.15), pantMat);
      legLMesh.position.y = -0.36;
      legL.add(legLMesh);
      const shoeL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.08, 0.22), hairMat);
      shoeL.position.set(0, -0.74, 0.04);
      legL.add(shoeL);
      p.add(legL);

      const legR = new THREE.Group();
      legR.position.set(0.09, 0.78, 0);
      const legRMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 0.15), pantMat);
      legRMesh.position.y = -0.36;
      legR.add(legRMesh);
      const shoeR = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.08, 0.22), hairMat);
      shoeR.position.set(0, -0.74, 0.04);
      legR.add(shoeR);
      p.add(legR);

      // Torso (with high-vis safety stripe for industrial workers!)
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.56, 0.22), shirtMat);
      torso.position.y = 1.06;
      torso.castShadow = true;
      p.add(torso);
      if (isWorker) {
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(0.38, 0.08, 0.24),
          new THREE.MeshBasicMaterial({ color: '#e2e8f0' })
        );
        stripe.position.y = 1.0;
        p.add(stripe);
      }

      // Pivoting arms (shoulder height y = 1.30)
      const armL = new THREE.Group();
      armL.position.set(-0.24, 1.30, 0);
      const armLMesh = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.48, 0.12), shirtMat);
      armLMesh.position.y = -0.22;
      armL.add(armLMesh);
      p.add(armL);

      const armR = new THREE.Group();
      armR.position.set(0.24, 1.30, 0);
      const armRMesh = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.48, 0.12), shirtMat);
      armRMesh.position.y = -0.22;
      armR.add(armRMesh);
      p.add(armR);

      // Head + Hair OR Safety Hard Hat
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), skinMat);
      head.position.y = 1.50;
      p.add(head);

      if (isWorker) {
        const helmetMat = new THREE.MeshStandardMaterial({
          color: helmetPalette[Math.floor(Math.random() * helmetPalette.length)],
          roughness: 0.35,
        });
        const hat = new THREE.Mesh(
          new THREE.SphereGeometry(0.145, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
          helmetMat
        );
        hat.position.y = 1.52;
        p.add(hat);
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.025, 10), helmetMat);
        brim.position.y = 1.52;
        p.add(brim);
      } else {
        const hair = new THREE.Mesh(
          new THREE.SphereGeometry(0.136, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
          hairMat
        );
        hair.position.y = 1.52;
        p.add(hair);
      }

      parent.add(p);
      this.pedestrians.push({
        group: p,
        armL,
        armR,
        legL,
        legR,
        speedMs: 1.05 + Math.random() * 0.75,
        dir,
        z,
        phase: Math.random() * Math.PI * 2,
      });
    };

    const addSmokestackWithSmoke = (parent: THREE.Group, x: number, z: number, height: number, radius: number) => {
      const stackMat = new THREE.MeshStandardMaterial({ color: '#52525b', roughness: 0.85, metalness: 0.25 });
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.68, radius, height, 12), stackMat);
      stack.position.set(x, height * 0.5, z);
      parent.add(stack);

      // Red & white aviation warning bands near top
      const band1 = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.76, radius * 0.80, 1.4, 12), curbRedMat);
      band1.position.set(x, height - 1.5, z);
      parent.add(band1);
      const band2 = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.80, radius * 0.84, 1.4, 12), curbWhiteMat);
      band2.position.set(x, height - 2.9, z);
      parent.add(band2);
      const band3 = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.84, radius * 0.88, 1.4, 12), curbRedMat);
      band3.position.set(x, height - 4.3, z);
      parent.add(band3);

      // Animated rising translucent smoke puffs
      for (let p = 0; p < 4; p++) {
        const puffMat = new THREE.MeshBasicMaterial({
          color: '#cbd5e1',
          transparent: true,
          opacity: 0.36,
          depthWrite: false,
        });
        const puff = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.1, 8, 8), puffMat);
        puff.position.set(x, height + 0.8 + p * 2.2, z);
        parent.add(puff);
        this.smokePuffs.push({
          mesh: puff,
          baseY: height + 0.6,
          baseX: x,
          phase: p / 4 + Math.random() * 0.2,
          speed: 0.14 + Math.random() * 0.06,
          maxRise: 13 + Math.random() * 4,
        });
      }
    };

    const addPalmTree = (parent: THREE.Group, x: number, z: number, heightScale = 1.0) => {
      const palm = new THREE.Group();
      palm.position.set(x, 0, z);
      const tH = 6.2 * heightScale;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.28, tH, 7), trunkMat);
      trunk.position.y = tH * 0.5;
      palm.add(trunk);
      const crown = new THREE.Group();
      crown.position.y = tH;
      for (let f = 0; f < 6; f++) {
        const frond = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 2.7 * heightScale), leafMat);
        frond.rotation.y = (f / 6) * Math.PI * 2;
        frond.rotation.x = 0.36;
        frond.position.set(Math.sin((f / 6) * Math.PI * 2) * 1.15 * heightScale, 0.15, Math.cos((f / 6) * Math.PI * 2) * 1.15 * heightScale);
        crown.add(frond);
      }
      crown.userData.swayPhase = Math.random() * Math.PI * 2;
      this.swayProps.push(crown);
      palm.add(crown);
      parent.add(palm);
    };

    const rockMat = new THREE.MeshStandardMaterial({
      color: biome === 'desert' ? '#a67b5b' : biome === 'mountain' ? '#525b66' : '#64748b',
      map: this.textures.mountainRock,
      bumpMap: this.textures.rockBump,
      bumpScale: 0.14,
      roughness: 0.94,
    });
    const addBoulder = (parent: THREE.Group, x: number, z: number, scale = 1.0) => {
      const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75 * scale, 0), rockMat);
      boulder.scale.set(1.25 + (Math.abs(z) % 3) * 0.15, 0.62 + (Math.abs(x) % 2) * 0.16, 1.05);
      boulder.rotation.set(Math.random() * 0.6, Math.random() * Math.PI, Math.random() * 0.4);
      boulder.position.set(x, 0.34 * scale, z);
      parent.add(boulder);
    };

    const addBushCluster = (parent: THREE.Group, x: number, z: number, scale = 1.0) => {
      const g = new THREE.Group();
      g.position.set(x, 0.35 * scale, z);
      const b1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68 * scale, 0), leafMat);
      b1.scale.set(1.25, 0.78, 1.15);
      g.add(b1);
      const b2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48 * scale, 0), leafMat);
      b2.position.set(0.48 * scale, -0.06 * scale, 0.28 * scale);
      g.add(b2);
      parent.add(g);
    };

    const addGrazingAnimal = (parent: THREE.Group, x: number, z: number, kind: 'cow' | 'goat' | 'camel') => {
      const g = new THREE.Group();
      const bodyColor = kind === 'camel' ? '#c29258' : kind === 'goat' ? '#e5e7eb' : Math.random() > 0.45 ? '#f8fafc' : '#6b4226';
      const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.92 });
      const legMat = new THREE.MeshStandardMaterial({ color: kind === 'cow' ? '#3f2e21' : bodyColor, roughness: 0.92 });
      const sc = kind === 'camel' ? 1.25 : kind === 'goat' ? 0.56 : 0.95;

      const body = new THREE.Mesh(new THREE.BoxGeometry(0.75 * sc, 0.62 * sc, 1.38 * sc), bodyMat);
      body.position.y = 0.88 * sc;
      g.add(body);

      if (kind === 'camel') {
        const hump = new THREE.Mesh(new THREE.SphereGeometry(0.32 * sc, 8, 8), bodyMat);
        hump.scale.set(0.95, 1.1, 1.15);
        hump.position.set(0, 1.28 * sc, 0);
        g.add(hump);
      }

      for (const lx of [-0.26, 0.26]) {
        for (const lz of [-0.46, 0.46]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14 * sc, 0.68 * sc, 0.14 * sc), legMat);
          leg.position.set(lx * sc, 0.34 * sc, lz * sc);
          g.add(leg);
        }
      }

      const headPivot = new THREE.Group();
      headPivot.position.set(0, kind === 'camel' ? 1.12 * sc : 0.92 * sc, 0.68 * sc);
      if (kind === 'camel') {
        const neck = new THREE.Mesh(new THREE.BoxGeometry(0.22 * sc, 0.85 * sc, 0.26 * sc), bodyMat);
        neck.position.set(0, 0.32 * sc, 0.22 * sc);
        neck.rotation.x = 0.32;
        headPivot.add(neck);
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.26 * sc, 0.24 * sc, 0.46 * sc), bodyMat);
        head.position.set(0, 0.72 * sc, 0.44 * sc);
        headPivot.add(head);
      } else {
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.34 * sc, 0.34 * sc, 0.48 * sc), bodyMat);
        head.position.set(0, 0.04 * sc, 0.24 * sc);
        headPivot.add(head);
        for (const ex of [-0.14, 0.14]) {
          const horn = new THREE.Mesh(new THREE.ConeGeometry(0.04 * sc, 0.2 * sc, 6), curbWhiteMat);
          horn.position.set(ex * sc, 0.24 * sc, 0.16 * sc);
          headPivot.add(horn);
        }
      }
      g.add(headPivot);

      g.position.set(x, 0, z);
      g.rotation.y = (Math.random() - 0.5) * 2.2;
      parent.add(g);
      this.animals.push({
        group: g,
        head: headPivot,
        baseX: x,
        baseZ: z,
        phase: Math.random() * Math.PI * 2,
        wanderAmp: kind === 'camel' ? 1.2 : 0.65,
      });
    };

    const addBird = (parent: THREE.Group, x: number, y: number, z: number) => {
      const birdMat = new THREE.MeshBasicMaterial({ color: '#1e293b', side: THREE.DoubleSide });
      const b = new THREE.Group();
      b.position.set(x, y, z);
      const wingL = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.22), birdMat);
      wingL.rotation.x = -Math.PI / 2;
      wingL.position.x = -0.42;
      const wingR = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.22), birdMat);
      wingR.rotation.x = -Math.PI / 2;
      wingR.position.x = 0.42;
      b.add(wingL, wingR);
      parent.add(b);
      this.birds.push({
        group: b,
        wingL,
        wingR,
        baseX: x,
        baseY: y,
        baseZ: z,
        phase: Math.random() * Math.PI * 2,
        speed: 0.7 + Math.random() * 0.6,
      });
    };

    for (let i = 0; i < SEGMENT_COUNT; i++) {
      const seg = new THREE.Group();

      // Textured Asphalt Surface (with 3D bump map)
      const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, SEGMENT_LENGTH), roadMat);
      road.rotation.x = -Math.PI / 2;
      road.position.y = 0;
      road.receiveShadow = true;
      road.userData.isRoadSurface = true;
      road.userData.baseRoughness = roadMat.roughness;
      road.userData.baseMetalness = roadMat.metalness;
      seg.add(road);

      // Glowing Cat's-Eye road studs along the 3 lane dividers
      for (const lx of [-LANE_WIDTH, 0, LANE_WIDTH]) {
        const isCenter = lx === 0;
        for (let z = -SEGMENT_LENGTH / 2 + 6; z < SEGMENT_LENGTH / 2; z += 12) {
          const stud = new THREE.Mesh(
            new THREE.BoxGeometry(0.16, 0.045, 0.22),
            new THREE.MeshStandardMaterial({
              color: isCenter ? '#fde047' : '#e0f2fe',
              emissive: isCenter ? '#f59e0b' : '#38bdf8',
              emissiveIntensity: 0.35,
              roughness: 0.2,
              metalness: 0.5,
            })
          );
          stud.position.set(lx, 0.024, z);
          stud.userData.isCatEye = true;
          seg.add(stud);
        }
      }

      // Guardrails / Concrete Safety Curbs
      for (const side of [-1, 1]) {
        if (biome === 'tunnel') {
          const curb = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, SEGMENT_LENGTH), tunnelRibMat);
          curb.position.set(side * (ROAD_WIDTH * 0.5 + 0.45), 0.27, 0);
          seg.add(curb);
        } else {
          const plain = new THREE.Mesh(new THREE.PlaneGeometry(110, SEGMENT_LENGTH), groundMat);
          plain.rotation.x = -Math.PI / 2;
          plain.position.set(side * (ROAD_WIDTH * 0.5 + 55), -0.04, 0);
          plain.receiveShadow = true;
          seg.add(plain);

          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, SEGMENT_LENGTH), railMat);
          rail.position.set(side * (ROAD_WIDTH * 0.5 + 0.55), 0.62, 0);
          seg.add(rail);

          for (let z = -SEGMENT_LENGTH / 2 + 5; z < SEGMENT_LENGTH / 2; z += 10) {
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.8, 0.14), postMat);
            post.position.set(side * (ROAD_WIDTH * 0.5 + 0.55), 0.4, z);
            seg.add(post);
          }

          // Streetlamps (every 30m)
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 6.8, 8), postMat);
          pole.position.set(side * (ROAD_WIDTH * 0.5 + 1.4), 3.4, 0);
          seg.add(pole);
          const arm = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.12), postMat);
          arm.position.set(side * (ROAD_WIDTH * 0.5 + 0.4), 6.75, 0);
          seg.add(arm);
          const bulb = new THREE.Mesh(
            new THREE.BoxGeometry(0.65, 0.14, 0.34),
            new THREE.MeshStandardMaterial({
              color: biome === 'city' ? '#e0f2fe' : '#fff3c4',
              emissive: biome === 'city' ? '#38bdf8' : '#fbbf24',
              emissiveIntensity: 0.4,
            })
          );
          bulb.position.set(side * (ROAD_WIDTH * 0.5 - 0.5), 6.66, 0);
          bulb.userData.isLampBulb = true;
          seg.add(bulb);

          // Brighter night warm glow pool beneath streetlamp
          const pool = new THREE.Mesh(
            new THREE.PlaneGeometry(9.4, 9.4),
            new THREE.MeshBasicMaterial({
              color: biome === 'city' ? '#7dd3fc' : '#fbbf24',
              map: this.textures.contactShadow,
              transparent: true,
              opacity: 0.0,
              depthWrite: false,
              blending: THREE.AdditiveBlending,
            })
          );
          pool.rotation.x = -Math.PI / 2;
          pool.position.set(side * (ROAD_WIDTH * 0.5 - 1.3), 0.025, 0);
          pool.userData.isLampPool = true;
          seg.add(pool);
        }
      }

      // === BIOME 1: EXPRESS TUNNEL ===
      if (biome === 'tunnel') {
        const radius = ROAD_WIDTH * 0.5 + 1.15;
        const archGeo = new THREE.CylinderGeometry(radius, radius, SEGMENT_LENGTH, 20, 1, true, 0, Math.PI);
        archGeo.rotateZ(Math.PI / 2);
        archGeo.rotateY(Math.PI / 2);
        const arch = new THREE.Mesh(archGeo, tunnelShellMat);
        arch.position.y = 0.25;
        seg.add(arch);

        // Concrete structural ribs every 15m
        for (let z = -SEGMENT_LENGTH / 2 + 7.5; z < SEGMENT_LENGTH / 2; z += 15) {
          const rib = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.14, 0.28, 6, 20, Math.PI), tunnelRibMat);
          rib.position.set(0, 0.25, z);
          seg.add(rib);

          // Glowing overhead LED strip lights for clear visibility
          const stripMat = new THREE.MeshStandardMaterial({
            color: '#fef08a',
            emissive: '#f59e0b',
            emissiveIntensity: 3.2,
          });
          const strip = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 7.5), stripMat);
          strip.position.set(0, radius + 0.02, z);
          seg.add(strip);

          // Subtle light pool on asphalt
          const tPool = new THREE.Mesh(
            new THREE.PlaneGeometry(9.2, 11.5),
            new THREE.MeshBasicMaterial({
              color: '#fbbf24',
              map: this.textures.contactShadow,
              transparent: true,
              opacity: 0.22,
              depthWrite: false,
              blending: THREE.AdditiveBlending,
            })
          );
          tPool.rotation.x = -Math.PI / 2;
          tPool.position.set(0, 0.022, z);
          seg.add(tPool);
        }

        // Ventilation jet fan housings mounted near ceiling on odd segments
        if (i % 2 === 1) {
          for (const fx of [-2.8, 2.8]) {
            const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.8, 12), railMat);
            fan.rotation.x = Math.PI / 2;
            fan.position.set(fx, radius - 1.1, 0);
            seg.add(fan);
          }
        }
      }

      // === BIOME 2: CITY EXPRESSWAY ===
      else if (biome === 'city') {
        for (const side of [-1, 1] as const) {
          // Raised sidewalk with painted curb & bollards + animated walking city commuters!
          const walkX = addRaisedFootpath(seg, side, 'city', 3.2);
          addWalkingPedestrian(seg, walkX - 0.55, -18 + (i % 3) * 4, 1, false);
          addWalkingPedestrian(seg, walkX + 0.55, 6 - (i % 2) * 5, -1, false);
          if (i % 2 === 0) {
            addWalkingPedestrian(seg, walkX - 0.45, 20, -1, false);
          }

          // Street bench & glowing shop awning accent
          const bench = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.48, 2.1), new THREE.MeshStandardMaterial({ color: '#7c2d12', roughness: 0.78 }));
          bench.position.set(side * (ROAD_WIDTH * 0.5 + 3.6), 0.48, -6);
          seg.add(bench);

          // Palm tree median accent
          addPalmTree(seg, side * (ROAD_WIDTH * 0.5 + 3.8), -15, 0.85);
          addPalmTree(seg, side * (ROAD_WIDTH * 0.5 + 3.8), 15, 0.92);

          // Varied High-Rise Towers using procedural cityBuildings facades
          for (let z = -20; z <= 20; z += 20) {
            const seed = (i * 13 + (side === 1 ? 5 : 2) + Math.abs(z)) % 4;
            const bTex = this.textures.cityBuildings[seed];
            const bH = 18 + ((i * 7 + Math.abs(z) * 3 + (side > 0 ? 11 : 0)) % 26);
            const bW = 10 + ((i + Math.abs(z)) % 6);
            const bD = 12 + ((i * 3 + (side > 0 ? 4 : 1)) % 5);
            const bMat = new THREE.MeshStandardMaterial({
              map: bTex,
              emissiveMap: bTex,
              emissive: new THREE.Color('#a5c9ff'),
              emissiveIntensity: 0.15,
              roughness: 0.42,
              metalness: 0.35,
            });
            const bldg = new THREE.Mesh(new THREE.BoxGeometry(bW, bH, bD), bMat);
            bldg.position.set(side * (ROAD_WIDTH * 0.5 + 9.5 + bW * 0.5 + (seed % 2) * 3.5), bH * 0.5 - 0.1, z);
            bldg.userData.isCityWindow = true;
            seg.add(bldg);

            // Second deeper skyline tier for dense city parallax
            if (z === 0) {
              const tH = bH + 14;
              const backBldg = new THREE.Mesh(new THREE.BoxGeometry(16, tH, 16), bMat);
              backBldg.position.set(side * (ROAD_WIDTH * 0.5 + 32), tH * 0.5 - 0.1, 0);
              backBldg.userData.isCityWindow = true;
              seg.add(backBldg);
            }
          }
        }
        // Overhead City Expressway gantry / skybridge
        if (i % 2 === 0) {
          const signTex = this.textures.gantrySigns[(i / 2) % this.textures.gantrySigns.length];
          const bTruss = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 3.2, 0.72, 2.2), railMat);
          bTruss.position.set(0, 7.2, -10);
          seg.add(bTruss);
          for (const sx of [-1, 1]) {
            const col = new THREE.Mesh(new THREE.BoxGeometry(0.65, 7.5, 0.7), railMat);
            col.position.set(sx * (ROAD_WIDTH * 0.5 + 1.4), 3.75, -10);
            seg.add(col);
          }
          const board = new THREE.Mesh(
            new THREE.BoxGeometry(9.6, 2.25, 0.24),
            new THREE.MeshStandardMaterial({ map: signTex, emissive: '#064e3b', emissiveIntensity: 0.45, roughness: 0.35 })
          );
          board.position.set(0, 7.05, -8.8);
          board.userData.isGantryBoard = true;
          seg.add(board);
        }
      }

      // === BIOME 2B: INDUSTRIAL ZONE (Factories, Smokestacks, Containers, Cranes & Walking Workers!) ===
      else if (biome === 'industrial') {
        const steelMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.52, metalness: 0.65 });
        const sheetMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.58, metalness: 0.52 });
        const craneYellowMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.45, metalness: 0.38 });
        const siloMat = new THREE.MeshStandardMaterial({ color: '#9ca3af', roughness: 0.42, metalness: 0.62 });
        const containerColors = ['#dc2626', '#1d4ed8', '#047857', '#d97706', '#334155'];

        for (const side of [-1, 1] as const) {
          // Wide concrete factory footpath with yellow/black hazard curb + BUSY walking workers!
          const walkX = addRaisedFootpath(seg, side, 'hazard', 3.4);
          addWalkingPedestrian(seg, walkX - 0.85, -22 + i * 2, 1, true);
          addWalkingPedestrian(seg, walkX + 0.15, -4, -1, true);
          addWalkingPedestrian(seg, walkX + 0.90, 14 - (i % 3) * 3, 1, true);
          addWalkingPedestrian(seg, walkX - 0.25, 24, -1, false);

          // Factory compound concrete yard pad behind footpath
          const yard = new THREE.Mesh(new THREE.BoxGeometry(30, 0.12, SEGMENT_LENGTH), new THREE.MeshStandardMaterial({ color: '#3b3e42', roughness: 0.92 }));
          yard.position.set(side * (ROAD_WIDTH * 0.5 + 19.5), 0.04, 0);
          seg.add(yard);

          if ((i + (side === 1 ? 1 : 0)) % 2 === 0) {
            // Large corrugated factory warehouse with sawtooth roof & glowing bay door!
            const fW = 14;
            const fH = 9.5 + (i % 2) * 2.5;
            const fD = 26;
            const fx = side * (ROAD_WIDTH * 0.5 + 14.5);
            const hall = new THREE.Mesh(new THREE.BoxGeometry(fW, fH, fD), i % 3 === 0 ? dhabaBrickMat : sheetMat);
            hall.position.set(fx, fH * 0.5, 2);
            seg.add(hall);

            // Sawtooth industrial roof peaks
            for (const rz of [-8, 0, 8]) {
              const tooth = new THREE.Mesh(new THREE.BoxGeometry(fW + 0.4, 2.2, 6.2), steelMat);
              tooth.position.set(fx, fH + 0.9, rz + 2);
              tooth.rotation.x = 0.22;
              seg.add(tooth);
            }

            // Glowing amber bay doorway facing road
            const bay = new THREE.Mesh(
              new THREE.BoxGeometry(0.4, 4.4, 6.2),
              new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#f59e0b', emissiveIntensity: 0.55, roughness: 0.4 })
            );
            bay.position.set(fx - side * (fW * 0.5 + 0.12), 2.2, 2);
            bay.userData.isFactoryGlow = true;
            seg.add(bay);

            // Tall smokestack rising behind the factory with live animated smoke puffs!
            addSmokestackWithSmoke(seg, side * (ROAD_WIDTH * 0.5 + 24.5), -10, 26 + (i % 3) * 6, 1.35);
          } else {
            // Stacked Shipping Containers Yard!
            for (let c = 0; c < 3; c++) {
              const cz = -16 + c * 16;
              const col1 = new THREE.MeshStandardMaterial({ color: containerColors[(i + c) % containerColors.length], roughness: 0.65, metalness: 0.3 });
              const col2 = new THREE.MeshStandardMaterial({ color: containerColors[(i + c + 2) % containerColors.length], roughness: 0.65, metalness: 0.3 });
              const cx = side * (ROAD_WIDTH * 0.5 + 9.5);
              const box1 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.0, 11.5), col1);
              box1.position.set(cx, 1.5, cz);
              seg.add(box1);
              const box2 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.0, 11.5), col2);
              box2.position.set(cx, 4.5, cz);
              seg.add(box2);
            }

            // Twin Cylindrical Storage Silos behind containers
            for (const sz of [-7, 7]) {
              const sx = side * (ROAD_WIDTH * 0.5 + 18.5);
              const silo = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.8, 13, 14), siloMat);
              silo.position.set(sx, 6.5, sz);
              seg.add(silo);
              const dome = new THREE.Mesh(new THREE.ConeGeometry(4.0, 2.6, 14), steelMat);
              dome.position.set(sx, 14.3, sz);
              seg.add(dome);
            }
          }

          // Yellow Industrial Tower Crane on every 3rd segment for huge skyline presence!
          if (i % 3 === 1 && side === 1) {
            const crX = ROAD_WIDTH * 0.5 + 28;
            const mast = new THREE.Mesh(new THREE.BoxGeometry(1.6, 36, 1.6), craneYellowMat);
            mast.position.set(crX, 18, -6);
            seg.add(mast);
            const jib = new THREE.Mesh(new THREE.BoxGeometry(28, 1.3, 1.3), craneYellowMat);
            jib.position.set(crX - 8, 35.5, -6);
            seg.add(jib);
            const cab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.6, 2.4), new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4 }));
            cab.position.set(crX - 1.2, 33.8, -6);
            seg.add(cab);
          }

          // Industrial perimeter steel mesh fence along back of walkway
          const fence = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.9, SEGMENT_LENGTH), steelMat);
          fence.position.set(side * (ROAD_WIDTH * 0.5 + 4.45), 1.1, 0);
          seg.add(fence);
        }

        // Overhead Steel Pipe Bridge Gantry across highway!
        if (i % 2 === 0) {
          for (const sx of [-1, 1]) {
            const col = new THREE.Mesh(new THREE.BoxGeometry(0.85, 8.2, 0.85), craneYellowMat);
            col.position.set(sx * (ROAD_WIDTH * 0.5 + 1.45), 4.1, -8);
            seg.add(col);
          }
          const truss = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 3.4, 1.15, 2.0), steelMat);
          truss.position.set(0, 7.6, -8);
          seg.add(truss);
          for (const py of [7.15, 8.0]) {
            const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, ROAD_WIDTH + 3.2, 10), siloMat);
            pipe.rotation.z = Math.PI / 2;
            pipe.position.set(0, py, -7.2);
            seg.add(pipe);
          }
          // Warning amber beacon lights on overhead gantry
          for (const bx of [-4.5, 0, 4.5]) {
            const lamp = new THREE.Mesh(
              new THREE.BoxGeometry(0.55, 0.32, 0.25),
              new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#f97316', emissiveIntensity: 2.2 })
            );
            lamp.position.set(bx, 6.85, -6.95);
            seg.add(lamp);
          }
        }
      }

      // === BIOME 3: THAR DESERT ===
      else if (biome === 'desert') {
        for (const side of [-1, 1]) {
          // Rolling sand dune mounds placed strictly beyond the road & guardrail shoulder
          const duneR = 13 + (i % 3) * 3;
          const duneScaleX = 1.65;
          const duneHalfW = duneR * duneScaleX;
          const dune = new THREE.Mesh(new THREE.SphereGeometry(duneR, 14, 10), hillMat);
          dune.scale.set(duneScaleX, 0.36, 2.0);
          dune.position.set(
            side * (ROAD_WIDTH * 0.5 + 14 + duneHalfW + (i % 2) * 8),
            -1.1,
            (i % 2 === 0 ? -1 : 1) * 8
          );
          seg.add(dune);

          // Red/ochre rocky mesas safely far in the desert background
          if (i % 2 === 0) {
            const mesa = new THREE.Mesh(new THREE.CylinderGeometry(8, 16, 15 + (i % 3) * 4, 7), hillMat);
            mesa.position.set(side * 68, 6.2, 0);
            mesa.scale.set(1.3, 1.0, 1.7);
            seg.add(mesa);
          }

          // Date Palm Oasis clusters + desert boulders & roaming camels
          if (i === 1 || i === 3 || i === 5) {
            addPalmTree(seg, side * (ROAD_WIDTH * 0.5 + 6.5), -8, 1.05);
            addPalmTree(seg, side * (ROAD_WIDTH * 0.5 + 9.2), 10, 0.88);
            addGrazingAnimal(seg, side * (ROAD_WIDTH * 0.5 + 11.5), side === 1 ? -14 : 14, 'camel');
          }
          addBoulder(seg, side * (ROAD_WIDTH * 0.5 + 4.8 + (i % 3) * 1.4), -18 + (i % 2) * 8, 1.0 + (i % 2) * 0.45);
          addBoulder(seg, side * (ROAD_WIDTH * 0.5 + 7.2), 16, 0.85);
          if (i % 2 === 0 && side === 1) {
            addBird(seg, -8 + i * 3, 18 + (i % 3) * 2.5, -12);
          }
        }
        // Overhead highway sign
        if (i % 3 === 0) {
          const signTex = this.textures.gantrySigns[(i / 3) % this.textures.gantrySigns.length];
          for (const sx of [-1, 1]) {
            const col = new THREE.Mesh(new THREE.BoxGeometry(0.42, 7.6, 0.42), railMat);
            col.position.set(sx * (ROAD_WIDTH * 0.5 + 1.1), 3.8, -12);
            seg.add(col);
          }
          const board = new THREE.Mesh(
            new THREE.BoxGeometry(9.6, 2.3, 0.22),
            new THREE.MeshStandardMaterial({ map: signTex, emissive: '#064e3b', emissiveIntensity: 0.2, roughness: 0.4 })
          );
          board.position.set(0, 7.05, -11.8);
          board.userData.isGantryBoard = true;
          seg.add(board);
        }
      }

      // === BIOME 4: KARAKORAM MOUNTAIN PASS ===
      else if (biome === 'mountain') {
        for (const side of [-1, 1]) {
          // Towering rock cliff walls flanking the highway without overlapping the asphalt
          const peakH = 28 + ((i * 9 + (side > 0 ? 7 : 3)) % 18);
          const peakR = 19 + (i % 3) * 4;
          const peakScaleX = 1.2;
          const peakHalfW = peakR * peakScaleX;
          const peak = new THREE.Mesh(new THREE.ConeGeometry(peakR, peakH, 7), hillMat);
          peak.position.set(side * (ROAD_WIDTH * 0.5 + 12 + peakHalfW + (i % 2) * 8), peakH * 0.45 - 1.5, 0);
          peak.scale.set(peakScaleX, 1.0, 1.8);
          seg.add(peak);

          // Snow cap crown on upper peaks
          const cap = new THREE.Mesh(new THREE.ConeGeometry(peakR * 0.42, peakH * 0.38, 7), snowMat);
          cap.position.set(peak.position.x, peak.position.y + peakH * 0.32, 0);
          cap.scale.set(peakScaleX, 1.0, 1.8);
          seg.add(cap);

          // Alpine Pine / Conifer trees along road edge
          for (let z = -22; z <= 22; z += 14) {
            const tx = side * (ROAD_WIDTH * 0.5 + 4.8 + ((i * 5 + Math.abs(z)) % 4));
            const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 2.2, 6), trunkMat);
            trunk.position.set(tx, 1.1, z);
            seg.add(trunk);
            const pineGroup = new THREE.Group();
            pineGroup.position.set(tx, 2.0, z);
            const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.75, 3.8, 7), leafMat);
            c1.position.y = 1.6;
            pineGroup.add(c1);
            const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.25, 3.2, 7), leafMat);
            c2.position.y = 3.2;
            pineGroup.add(c2);
            pineGroup.userData.swayPhase = Math.random() * Math.PI * 2;
            this.swayProps.push(pineGroup);
            seg.add(pineGroup);
          }
          // Extra mountain boulders, bushes, goats & soaring eagles
          addBoulder(seg, side * (ROAD_WIDTH * 0.5 + 3.6 + (i % 2) * 1.6), -12, 1.15);
          addBoulder(seg, side * (ROAD_WIDTH * 0.5 + 5.2), 14, 1.45);
          addBushCluster(seg, side * (ROAD_WIDTH * 0.5 + 4.4), 2, 1.05);
          if (i % 2 === 1) {
            addGrazingAnimal(seg, side * (ROAD_WIDTH * 0.5 + 8.6), -6, 'goat');
          }
          if (i % 2 === 0 && side === -1) {
            addBird(seg, 6 - i * 2, 22 + (i % 3) * 3, -6);
            addBird(seg, -4 + i, 24, 8);
          }
        }
        if (i === 0 || i === 3) {
          const signTex = this.textures.gantrySigns[this.textures.gantrySigns.length - 1];
          for (const sx of [-1, 1]) {
            const col = new THREE.Mesh(new THREE.BoxGeometry(0.42, 7.6, 0.42), railMat);
            col.position.set(sx * (ROAD_WIDTH * 0.5 + 1.1), 3.8, -12);
            seg.add(col);
          }
          const board = new THREE.Mesh(
            new THREE.BoxGeometry(9.6, 2.3, 0.22),
            new THREE.MeshStandardMaterial({ map: signTex, emissive: '#064e3b', emissiveIntensity: 0.22, roughness: 0.4 })
          );
          board.position.set(0, 7.05, -11.8);
          board.userData.isGantryBoard = true;
          seg.add(board);
        }
      }

      // === BIOME 4B: WINTER SNOW PASS (Snowbanks, Frosted Pines, Iced Boulders & Winter Wildlife!) ===
      else if (biome === 'winter') {
        const snowGroundMat = new THREE.MeshStandardMaterial({ color: '#e2ecf5', roughness: 0.88, metalness: 0.06 });
        const iceRockMat = new THREE.MeshStandardMaterial({ color: '#94a8bd', roughness: 0.65, metalness: 0.12 });
        const winterPineMat = new THREE.MeshStandardMaterial({ color: '#1b4332', roughness: 0.9 });

        for (const side of [-1, 1] as const) {
          // Crisp white snow ground plane replacing shoulder tint
          const snowField = new THREE.Mesh(new THREE.PlaneGeometry(110, SEGMENT_LENGTH), snowGroundMat);
          snowField.rotation.x = -Math.PI / 2;
          snowField.position.set(side * (ROAD_WIDTH * 0.5 + 55), -0.025, 0);
          snowField.receiveShadow = true;
          seg.add(snowField);

          // Piled roadside snowbank ridge
          const bank = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.85, SEGMENT_LENGTH, 8), snowMat);
          bank.rotation.x = Math.PI / 2;
          bank.scale.set(1.35, 1.0, 0.52);
          bank.position.set(side * (ROAD_WIDTH * 0.5 + 2.35), 0.16, 0);
          seg.add(bank);

          // Snow-capped Alpine Peaks in background
          const peakH = 26 + ((i * 7 + (side > 0 ? 5 : 2)) % 18);
          const peakR = 18 + (i % 3) * 4;
          const peak = new THREE.Mesh(new THREE.ConeGeometry(peakR, peakH, 7), iceRockMat);
          peak.position.set(side * (ROAD_WIDTH * 0.5 + 18 + peakR * 1.15 + (i % 2) * 8), peakH * 0.44 - 1.5, 0);
          peak.scale.set(1.25, 1.0, 1.75);
          seg.add(peak);
          const cap = new THREE.Mesh(new THREE.ConeGeometry(peakR * 0.58, peakH * 0.52, 7), snowMat);
          cap.position.set(peak.position.x, peak.position.y + peakH * 0.25, 0);
          cap.scale.set(1.25, 1.0, 1.75);
          seg.add(cap);

          // Dense Snow-Covered Pine Trees along both sides
          for (let z = -24; z <= 24; z += 12) {
            const tx = side * (ROAD_WIDTH * 0.5 + 4.9 + ((i * 5 + Math.abs(z)) % 4));
            const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 2.2, 6), trunkMat);
            trunk.position.set(tx, 1.1, z);
            seg.add(trunk);
            const pineGroup = new THREE.Group();
            pineGroup.position.set(tx, 2.0, z);
            const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.85, 3.8, 7), winterPineMat);
            c1.position.y = 1.6;
            pineGroup.add(c1);
            const s1 = new THREE.Mesh(new THREE.ConeGeometry(1.55, 1.6, 7), snowMat);
            s1.position.y = 2.75;
            pineGroup.add(s1);
            const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.32, 3.0, 7), winterPineMat);
            c2.position.y = 3.25;
            pineGroup.add(c2);
            const s2 = new THREE.Mesh(new THREE.ConeGeometry(1.08, 1.45, 7), snowMat);
            s2.position.y = 4.18;
            pineGroup.add(s2);
            pineGroup.userData.swayPhase = Math.random() * Math.PI * 2;
            this.swayProps.push(pineGroup);
            seg.add(pineGroup);
          }

          // Frosted boulders & winter goats + overhead birds
          addBoulder(seg, side * (ROAD_WIDTH * 0.5 + 4.1 + (i % 2) * 1.4), -12, 1.1);
          const frostCap = new THREE.Mesh(new THREE.SphereGeometry(0.62, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), snowMat);
          frostCap.position.set(side * (ROAD_WIDTH * 0.5 + 4.1 + (i % 2) * 1.4), 0.58, -12);
          seg.add(frostCap);
          if (i % 2 === 0) {
            addGrazingAnimal(seg, side * (ROAD_WIDTH * 0.5 + 9.2), side === 1 ? -8 : 10, 'goat');
          }
          if (i % 2 === 1 && side === -1) {
            addBird(seg, 5 - i, 20, -10);
          }
        }
        if (i === 0 || i === 3) {
          const signTex = this.textures.gantrySigns[this.textures.gantrySigns.length - 1];
          for (const sx of [-1, 1]) {
            const col = new THREE.Mesh(new THREE.BoxGeometry(0.42, 7.6, 0.42), railMat);
            col.position.set(sx * (ROAD_WIDTH * 0.5 + 1.1), 3.8, -12);
            seg.add(col);
          }
          const board = new THREE.Mesh(
            new THREE.BoxGeometry(9.6, 2.3, 0.22),
            new THREE.MeshStandardMaterial({ map: signTex, emissive: '#0284c7', emissiveIntensity: 0.35, roughness: 0.35 })
          );
          board.position.set(0, 7.05, -11.8);
          board.userData.isGantryBoard = true;
          seg.add(board);
        }
      }

      // === BIOME 5: GT ROAD PLAINS (Classic Pakistani Highway) ===
      else {
        for (const side of [-1, 1] as const) {
          // Raised village footpath along highway with walking pedestrians!
          const walkX = addRaisedFootpath(seg, side, 'classic', 2.4);
          if (i % 2 === 0 || side === 1) {
            addWalkingPedestrian(seg, walkX - 0.35, -14 + i * 3, 1, false);
            addWalkingPedestrian(seg, walkX + 0.45, 16 - i * 2, -1, false);
          }

          // Denser Roadside Eucalyptus & Neem Multi-Layer Shade Trees + bushes & rocks
          for (let z = -24; z <= 24; z += 12) {
            const treeX = side * (ROAD_WIDTH * 0.5 + 5.6 + ((i * 7 + Math.abs(z)) % 4));
            const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 3.2, 7), trunkMat);
            trunk.position.set(treeX, 1.6, z);
            seg.add(trunk);
            const crownGroup = new THREE.Group();
            crownGroup.position.set(treeX, 3.8, z);
            const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.15, 0), leafMat);
            crown1.scale.set(1.05, 1.25, 1.05);
            crownGroup.add(crown1);
            const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.48, 0), new THREE.MeshStandardMaterial({ color: '#2f5a29', roughness: 0.92 }));
            crown2.position.set(side * 0.8, 0.9, -0.6);
            crownGroup.add(crown2);
            crownGroup.userData.swayPhase = Math.random() * Math.PI * 2;
            this.swayProps.push(crownGroup);
            seg.add(crownGroup);
            addBushCluster(seg, side * (ROAD_WIDTH * 0.5 + 4.3), z + 5, 0.92);
          }
          addBoulder(seg, side * (ROAD_WIDTH * 0.5 + 4.9), -18 + (i % 3) * 6, 0.85);
          if (i % 2 === 0) {
            addGrazingAnimal(seg, side * (ROAD_WIDTH * 0.5 + 9.8), side === 1 ? -10 : 12, i % 4 === 0 ? 'cow' : 'goat');
          }
          if (i % 2 === 1 && side === 1) {
            addBird(seg, -10 + i * 2, 16 + (i % 3) * 2.5, -8);
            addBird(seg, 4, 19, 10);
          }

          // Pakistani Milestone KM post along shoulder
          const kmPost = new THREE.Mesh(
            new THREE.BoxGeometry(0.28, 0.95, 0.16),
            new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.6 })
          );
          kmPost.position.set(side * (ROAD_WIDTH * 0.5 + 1.85), 0.48, -14);
          seg.add(kmPost);
          const kmCap = new THREE.Mesh(
            new THREE.BoxGeometry(0.29, 0.28, 0.17),
            new THREE.MeshStandardMaterial({ color: '#047857', roughness: 0.6 })
          );
          kmCap.position.set(side * (ROAD_WIDTH * 0.5 + 1.85), 0.84, -14);
          seg.add(kmCap);

          // Low distant hills for grounded horizon
          if (i % 2 === 0) {
            const hill = new THREE.Mesh(new THREE.ConeGeometry(18, 12, 7), hillMat);
            hill.position.set(side * 52, 5.2, 0);
            hill.scale.set(1.4, 1.0, 1.9);
            seg.add(hill);
          }
        }

        // Authentic Pakistani Roadside Landmarks
        if (i === 1 || i === 4) {
          const px = ROAD_WIDTH * 0.5 + 11.5;
          const canopyMat = new THREE.MeshStandardMaterial({ color: '#047857', roughness: 0.35, metalness: 0.25 });
          const fasciaMat = new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#f59e0b', emissiveIntensity: 0.35 });
          const basePad = new THREE.Mesh(new THREE.BoxGeometry(11, 0.2, 18), new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.85 }));
          basePad.position.set(px, 0.08, 0);
          seg.add(basePad);
          const roof = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.7, 15), canopyMat);
          roof.position.set(px, 5.2, 0);
          seg.add(roof);
          const trim = new THREE.Mesh(new THREE.BoxGeometry(9.7, 0.28, 15.2), fasciaMat);
          trim.position.set(px, 5.55, 0);
          seg.add(trim);
          for (const cz of [-5.2, 5.2]) {
            for (const cx of [-3.2, 3.2]) {
              const pCol = new THREE.Mesh(new THREE.BoxGeometry(0.42, 5.2, 0.42), new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.5 }));
              pCol.position.set(px + cx, 2.6, cz);
              seg.add(pCol);
            }
            const pump = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.5, 0.9), new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.4 }));
            pump.position.set(px, 0.85, cz * 0.6);
            seg.add(pump);
          }
        } else if (i === 2) {
          // Chai Dhaba with realistic procedural Brick Wall texture!
          const dx = -(ROAD_WIDTH * 0.5 + 10.5);
          const wall = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.6, 12), dhabaBrickMat);
          wall.position.set(dx, 1.8, 4);
          seg.add(wall);
          const awning = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.22, 13.5), new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.75 }));
          awning.position.set(dx + 1.1, 3.1, 4);
          awning.rotation.z = -0.14;
          seg.add(awning);
          const warmBulb = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.25, 8.5), new THREE.MeshStandardMaterial({ color: '#fef3c7', emissive: '#f59e0b', emissiveIntensity: 2.2 }));
          warmBulb.position.set(dx + 3.2, 2.75, 4);
          warmBulb.userData.isLampBulb = true;
          seg.add(warmBulb);
        } else if (i === 5) {
          const mx = -(ROAD_WIDTH * 0.5 + 26);
          const marbleMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.65 });
          const hall = new THREE.Mesh(new THREE.BoxGeometry(10, 5.2, 10), marbleMat);
          hall.position.set(mx, 2.6, 0);
          seg.add(hall);
          const dome = new THREE.Mesh(new THREE.SphereGeometry(3.8, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), marbleMat);
          dome.position.set(mx, 5.1, 0);
          seg.add(dome);
          for (const mz of [-4.6, 4.6]) {
            const min = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 13.5, 10), marbleMat);
            min.position.set(mx + 4.4, 6.75, mz);
            seg.add(min);
            const cap = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.5, 10), new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.7, roughness: 0.3 }));
            cap.position.set(mx + 4.4, 14.0, mz);
            seg.add(cap);
          }
        }

        if (i % 2 === 0) {
          const signTex = this.textures.gantrySigns[(i / 2) % this.textures.gantrySigns.length];
          const trussL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 7.6, 0.42), railMat);
          trussL.position.set(-ROAD_WIDTH * 0.5 - 1.1, 3.8, -12);
          seg.add(trussL);
          const trussR = new THREE.Mesh(new THREE.BoxGeometry(0.42, 7.6, 0.42), railMat);
          trussR.position.set(ROAD_WIDTH * 0.5 + 1.1, 3.8, -12);
          seg.add(trussR);
          const beam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 2.6, 0.4, 0.4), railMat);
          beam.position.set(0, 7.4, -12);
          seg.add(beam);
          const board = new THREE.Mesh(
            new THREE.BoxGeometry(9.6, 2.35, 0.22),
            new THREE.MeshStandardMaterial({
              map: signTex,
              roughness: 0.4,
              metalness: 0.15,
              emissive: '#064e3b',
              emissiveIntensity: 0.22,
            })
          );
          board.position.set(0, 7.05, -11.8);
          board.userData.isGantryBoard = true;
          seg.add(board);
        } else if (i === 3) {
          const bridgeColor = new THREE.MeshStandardMaterial({ color: '#065f46', roughness: 0.55, metalness: 0.4 });
          const bDeck = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 3.2, 0.75, 2.6), bridgeColor);
          bDeck.position.set(0, 6.4, 0);
          seg.add(bDeck);
          const bRoof = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 3.4, 0.18, 2.8), railMat);
          bRoof.position.set(0, 8.75, 0);
          seg.add(bRoof);
          for (const sx of [-1, 1]) {
            const bCol = new THREE.Mesh(new THREE.BoxGeometry(0.65, 6.8, 0.8), bridgeColor);
            bCol.position.set(sx * (ROAD_WIDTH * 0.5 + 1.4), 3.4, 0);
            seg.add(bCol);
          }
        }
      }

      seg.position.z = -i * SEGMENT_LENGTH + SEGMENT_LENGTH * 0.5;
      this.highwayGroup.add(seg);
      this.roadSegments.push(seg);
    }
  }

  public setBikeAndLoadout(bike: BikeSpec, loadout: BikeLoadout) {
    this.currentBike = bike;
    this.currentLoadout = loadout;
    this.currentStats = computeBikeStats(bike, loadout);
    this.rebuildPlayerBike();
  }

  public setRiderCustomization(custom: RiderCustomization) {
    this.riderCustomization = { ...custom };
    this.rebuildPlayerBike();
    this.rebuildStandingRider();
  }

  public setGarageRiderVisible(visible: boolean) {
    this.garageRiderVisible = visible;
    this.standingRiderGroup.visible = visible && this.modeState !== 'playing';
    if (visible && !this.standingRiderBuilt) {
      this.rebuildStandingRider();
    }
    if (visible && this.modeState === 'garage') {
      this.setGarageFocus('rider');
    }
  }

  private rebuildStandingRider() {
    if (this.standingRiderBuilt) {
      this.standingRiderGroup.remove(this.standingRiderBuilt.root);
      this.standingRiderBuilt.dispose();
      this.standingRiderBuilt = null;
    }
    const built = buildStandingRider(this.riderCustomization);
    this.standingRiderBuilt = built;
    this.standingRiderGroup.add(built.root);
    this.standingRiderGroup.visible = this.garageRiderVisible && this.modeState !== 'playing';
  }

  private rebuildPlayerBike() {
    if (this.builtBike) {
      this.playerRoot.remove(this.builtBike.root);
      this.builtBike.dispose();
      this.builtBike = null;
    }
    if (!this.currentBike || !this.currentLoadout) return;

    const showCockpit = this.modeState === 'playing' && this.cameraMode === 'cockpit';
    const showFullRider = this.modeState === 'playing' && this.cameraMode === 'chase';
    this.builtBike = buildBike(this.currentBike, this.currentLoadout, this.textures, showCockpit, showFullRider, this.riderCustomization);
    this.playerRoot.add(this.builtBike.root);

    // Update spotlight / headlight beam color
    this.headlightBeam.color.set(this.builtBike.headlightColor || '#fff9db');
  }

  public setSceneMode(mode: EngineSceneMode) {
    const prev = this.modeState;
    this.modeState = mode;

    const isHighway = mode === 'playing';
    this.garageGroup.visible = !isHighway;
    this.standingRiderGroup.visible = !isHighway && this.garageRiderVisible;
    this.highwayGroup.visible = isHighway;
    this.skyMesh.visible = isHighway && this.currentMapBiome !== 'tunnel';
    this.sunMesh.visible = isHighway && this.currentMapBiome !== 'tunnel' && !this.envSpec.isNight;

    if (!isHighway) {
      window.clearTimeout(this.reviveTimerId);
      this.revivePromptActive = false;
      this.invulnTimer = 0;
      soundEngine.stopEngine();
      soundEngine.stopRain();
      this.lightningFlash = 0;
      this.nitroIntensity = 0;
      if (this.nitroTrailMat) this.nitroTrailMat.opacity = 0;
      if (this.nitroGroundGlow) (this.nitroGroundGlow.material as THREE.MeshBasicMaterial).opacity = 0;
      if (this.rainMat) this.rainMat.opacity = 0;
      if (this.snowMat) this.snowMat.opacity = 0;
      if (this.rivalRoot) this.rivalRoot.visible = false;
      if (this.finishGantry) this.finishGantry.visible = false;
      this.scene.background = new THREE.Color('#06080d');
      this.scene.fog = new THREE.Fog('#06080d', 7.5, 18);
      this.hemiLight.color.set('#dceeff');
      this.hemiLight.groundColor.set('#131720');
      this.hemiLight.intensity = 0.82;
      this.keyLight.color.set('#fff2d6');
      this.keyLight.intensity = 2.65;
      this.keyLight.position.set(5.5, 11, 6.5);
      this.rimLight.intensity = 1.55;
      this.headlightBeam.intensity = 0;

      this.playerRoot.position.set(0, 0, 0);
      this.playerRoot.rotation.set(0, 0, 0);
      this.playerRoot.visible = true;
      this.bikeShadowPlane.position.y = 0.015;
      this.garageAutoSpin = mode === 'menu';
      if (mode === 'menu') {
        this.garageRiderVisible = false;
        this.standingRiderGroup.visible = false;
        this.setGarageFocus('hero');
        this.garageTargetDist = 3.25;
      }
      if (prev === 'playing') this.rebuildPlayerBike();
    } else {
      this.standingRiderGroup.visible = false;
      this.applyEnvironment(this.envSpec);
    }
  }

  public setGarageFocus(zone: GarageFocusZone) {
    this.garageFocus = zone;
    const p = GARAGE_CAM_PRESETS[zone] || GARAGE_CAM_PRESETS.hero;
    this.garageTargetYaw = p.yaw;
    this.garageTargetPitch = p.pitch;
    this.garageTargetDist = p.dist;
    this.garageTargetY = p.targetY;
    this.garageTargetZ = p.targetZ;
    this.garageAutoSpin = false;
  }

  public setGarageAutoSpin(spin: boolean) {
    this.garageAutoSpin = spin;
  }

  public setCameraMode(mode: CameraMode) {
    if (this.cameraMode === mode) return;
    this.cameraMode = mode;
    if (this.modeState === 'playing') {
      this.rebuildPlayerBike();
    }
  }

  public getCameraMode(): CameraMode {
    return this.cameraMode;
  }

  public setWeatherMode(mode: WeatherMode) {
    if (this.weatherMode === mode) return;
    this.weatherMode = mode;
    if (this.modeState === 'playing') {
      this.applyEnvironment(this.envSpec);
      if (!this.paused && !this.crashed && !this.runFinished) {
        if (mode === 'rain' && this.currentMapBiome !== 'tunnel') {
          soundEngine.startRain();
        } else {
          soundEngine.stopRain();
        }
      }
      this.emitHud();
    }
  }

  public getWeatherMode(): WeatherMode {
    return this.weatherMode;
  }

  public setControls(next: Partial<ActiveControls>) {
    Object.assign(this.controls, next);
  }

  public setPaused(p: boolean) {
    this.paused = p;
    if (p) {
      this.controls.analogSteer = 0;
      soundEngine.stopEngine();
      soundEngine.stopRain();
    } else if (this.modeState === 'playing' && !this.crashed && !this.runFinished) {
      soundEngine.startEngine(this.currentBike.soundProfile, this.currentStats.exhaustPitch);
      if (this.weatherMode === 'rain' && this.currentMapBiome !== 'tunnel') {
        soundEngine.startRain();
      }
    }
  }

  public honk() {
    soundEngine.playHorn(this.currentBike?.archetype === 'cycle');
  }

  public setReplaceBuiltInCars(replace: boolean) {
    this.replaceBuiltInCars = replace;
  }

  public getCustomCarNames(): string[] {
    return this.customCarTemplates.map((t) => t.name);
  }

  public clearCustomCarModels() {
    for (const tmpl of this.customCarTemplates) {
      tmpl.group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material?.dispose();
          }
        }
      });
    }
    this.customCarTemplates = [];
  }

  public async loadCustomCarModels(
    files: FileList | File[]
  ): Promise<{ name: string; ok: boolean; error?: string }[]> {
    const loader = new GLTFLoader();
    const list = Array.from(files);
    const results: { name: string; ok: boolean; error?: string }[] = [];

    for (const file of list) {
      const lower = file.name.toLowerCase();
      if (!lower.endsWith('.glb') && !lower.endsWith('.gltf')) {
        results.push({ name: file.name, ok: false, error: 'Use .glb or .gltf file' });
        continue;
      }
      try {
        const buffer = await file.arrayBuffer();
        const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
          loader.parse(
            buffer,
            '',
            (parsed) => resolve(parsed),
            (err) => reject(err)
          );
        });

        const raw = gltf.scene;
        raw.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(raw);
        const size = new THREE.Vector3();
        box.getSize(size);

        if (size.lengthSq() < 1e-6) {
          results.push({ name: file.name, ok: false, error: 'Empty 3D model' });
          continue;
        }

        const wrapper = new THREE.Group();
        wrapper.add(raw);

        // Ensure longest horizontal axis faces along Z (-Z forward convention)
        if (size.x > size.z * 1.15) {
          raw.rotation.y += Math.PI / 2;
        }
        wrapper.updateMatrixWorld(true);

        const orientedBox = new THREE.Box3().setFromObject(wrapper);
        const orientedSize = new THREE.Vector3();
        orientedBox.getSize(orientedSize);

        // Normalize uniformly to realistic Pakistani sedan/SUV highway dimensions
        const targetLen = 4.4;
        const maxAllowedW = 2.15;
        const maxAllowedH = 2.25;
        let scale = targetLen / Math.max(0.001, orientedSize.z);
        if (orientedSize.x * scale > maxAllowedW) {
          scale = maxAllowedW / Math.max(0.001, orientedSize.x);
        }
        if (orientedSize.y * scale > maxAllowedH) {
          scale = maxAllowedH / Math.max(0.001, orientedSize.y);
        }
        wrapper.scale.setScalar(scale);
        wrapper.updateMatrixWorld(true);

        // Center on X/Z and ground tires flush at Y = 0
        const finalBox = new THREE.Box3().setFromObject(wrapper);
        const center = new THREE.Vector3();
        finalBox.getCenter(center);
        wrapper.position.set(-center.x, -finalBox.min.y, -center.z);

        const normalizedGroup = new THREE.Group();
        normalizedGroup.add(wrapper);
        normalizedGroup.updateMatrixWorld(true);

        const boundSize = new THREE.Vector3();
        new THREE.Box3().setFromObject(normalizedGroup).getSize(boundSize);

        normalizedGroup.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh;
            m.castShadow = !this.isSoftwareGl;
            m.receiveShadow = true;
          }
        });

        const cleanName = file.name.replace(/\.(glb|gltf)$/i, '');
        this.customCarTemplates.push({
          name: cleanName,
          group: normalizedGroup,
          halfW: THREE.MathUtils.clamp(boundSize.x * 0.5, 0.72, 1.15),
          halfL: THREE.MathUtils.clamp(boundSize.z * 0.5, 1.4, 2.9),
          height: THREE.MathUtils.clamp(boundSize.y, 1.1, 2.4),
        });
        results.push({ name: cleanName, ok: true });
      } catch {
        results.push({ name: file.name, ok: false, error: 'Failed to parse GLB' });
      }
    }
    return results;
  }

  private buildCustomTrafficInstance(
    isNight: boolean
  ): {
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
  } {
    const tmpl = this.customCarTemplates[Math.floor(Math.random() * this.customCarTemplates.length)];
    const group = new THREE.Group();
    const cloned = tmpl.group.clone(true);
    group.add(cloned);

    // Grounded contact shadow beneath custom GLB car
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(tmpl.halfW * 2.35, tmpl.halfL * 2.25),
      new THREE.MeshBasicMaterial({
        map: this.textures.contactShadow,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
      })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.014;
    group.add(shadow);

    const headMat = new THREE.MeshStandardMaterial({
      color: '#fef9c3',
      emissive: '#fef08a',
      emissiveIntensity: isNight ? 3.8 : 0.8,
    });
    const brakeMat = new THREE.MeshStandardMaterial({
      color: '#dc2626',
      emissive: '#ff1e1e',
      emissiveIntensity: isNight ? 2.0 : 0.4,
    });
    const leftBlink = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#ffae00',
      emissiveIntensity: 0.08,
    });
    const rightBlink = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#ffae00',
      emissiveIntensity: 0.08,
    });
    const leftBlinkGlow = new THREE.MeshBasicMaterial({
      color: '#ffae00',
      map: this.textures.contactShadow,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const rightBlinkGlow = new THREE.MeshBasicMaterial({
      color: '#ffae00',
      map: this.textures.contactShadow,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    const lightY = Math.max(0.55, tmpl.height * 0.42);
    for (const side of [-1, 1] as const) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.12, 0.05), headMat);
      hl.position.set(side * (tmpl.halfW * 0.64), lightY, -tmpl.halfL - 0.02);
      group.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.12, 0.05), brakeMat);
      tl.position.set(side * (tmpl.halfW * 0.64), lightY, tmpl.halfL + 0.02);
      group.add(tl);

      const blinkMat = side === -1 ? leftBlink : rightBlink;
      const glowMat = side === -1 ? leftBlinkGlow : rightBlinkGlow;
      const blRear = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.09), blinkMat);
      blRear.position.set(side * (tmpl.halfW * 0.88), lightY, tmpl.halfL + 0.036);
      group.add(blRear);
      const haloRear = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.88), glowMat);
      haloRear.position.set(side * (tmpl.halfW * 0.88), lightY, tmpl.halfL + 0.10);
      group.add(haloRear);

      const blFront = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.09), blinkMat);
      blFront.position.set(side * (tmpl.halfW * 0.88), lightY, -tmpl.halfL - 0.036);
      group.add(blFront);
      const haloFront = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.84), glowMat);
      haloFront.position.set(side * (tmpl.halfW * 0.88), lightY, -tmpl.halfL - 0.10);
      group.add(haloFront);

      const sideDot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.20), blinkMat);
      sideDot.position.set(side * (tmpl.halfW + 0.02), lightY, tmpl.halfL - 0.12);
      group.add(sideDot);
    }

    return {
      mesh: group,
      halfW: tmpl.halfW,
      halfL: tmpl.halfL,
      height: tmpl.height,
      wheels: [],
      leftBlink,
      rightBlink,
      leftBlinkGlow,
      rightBlinkGlow,
      brakeMat,
    };
  }

  public startRun(
    modeId: GameModeId,
    envId: EnvironmentId,
    challenge: CareerChallenge | null,
    bestRecord: number,
    mapId: MapBiomeId = 'random',
    level: LevelSpec | null = null,
    rivalWithTraffic = true,
    playerRankMult = 1.0
  ) {
    this.gameMode = GAME_MODES.find((m) => m.id === modeId) || GAME_MODES[0];
    this.envSpec = ENVIRONMENTS.find((e) => e.id === envId) || ENVIRONMENTS[0];
    this.activeChallenge = level ? null : challenge;
    this.activeLevel = level;
    this.bestRecordForMode = bestRecord;
    this.rivalActive = modeId === 'rival' && !level && !challenge;
    this.rivalWithTraffic = rivalWithTraffic;
    this.rivalFinishDistM = 2500;
    this.playerRankMult = THREE.MathUtils.clamp(playerRankMult, 0.94, 1.08);
    this.rivalRankSkill = this.playerRankMult;

    if (level) {
      this.gameMode = GAME_MODES.find((m) => m.id === level.mode) || this.gameMode;
      this.envSpec = ENVIRONMENTS.find((e) => e.id === level.env) || this.envSpec;
      mapId = level.map;
    } else if (challenge) {
      this.gameMode = GAME_MODES.find((m) => m.id === challenge.mode) || this.gameMode;
      this.envSpec = ENVIRONMENTS.find((e) => e.id === challenge.env) || this.envSpec;
    }

    // Resolve Random Map to one of the 6 hand-crafted Pakistani biomes (incl. Industrial Zone!)
    const resolvedBiome: ResolvedBiomeId =
      mapId === 'random'
        ? PLAYABLE_BIOMES[Math.floor(Math.random() * PLAYABLE_BIOMES.length)]
        : mapId;
    if (resolvedBiome !== this.currentMapBiome || this.roadSegments.length === 0) {
      this.rebuildHighwaySegments(resolvedBiome);
    }

    window.clearTimeout(this.reviveTimerId);
    this.paused = false;
    this.crashed = false;
    this.runFinished = false;
    this.revivePromptActive = false;
    this.revivesUsedThisRun = 0;
    this.invulnTimer = 0;
    this.crashShake = 0;
    this.playerRoot.visible = true;

    // Reset physics & scoring
    this.speedMs = 8; // rolling start!
    this.playerX = LANE_CENTERS[2]; // right-inner lane (safe in both One-Way & Two-Way)
    this.playerVelX = 0;
    this.leanAngle = 0;
    this.wheelieAngle = 0;
    this.distanceM = 0;
    this.nextCheckpointM = 500;
    this.spawnTimer = 0.25;
    this.topSpeedKmh = 0;
    this.overtakes = 0;
    this.nearMisses = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.comboTimer = 0;
    this.wheelieTimeS = 0;
    this.wrongWayTimeS = 0;
    this.highSpeedTimeS = 0;
    this.timeLeftS = level
      ? level.timeLimitS
      : this.gameMode.hasTimer
      ? 100
      : challenge?.timeLimit || 0;
    this.bombHeatPct = 0;
    this.nitroPct = 100;
    this.nitroIntensity = 0;
    this.score = 0;
    this.runCash = 0;
    this.calloutText = '';
    this.calloutSub = '';
    this.calloutTimer = 0;

    // Reset controls
    this.controls = {
      throttle: false,
      brake: false,
      left: false,
      right: false,
      wheelie: false,
      nitro: false,
      analogSteer: 0,
      autoGas: Boolean(this.controls.autoGas),
    };

    // Clear traffic
    for (const t of this.traffic) {
      this.trafficGroup.remove(t.mesh);
    }
    this.traffic = [];

    // Reset road segment positions
    this.roadSegments.forEach((seg, i) => {
      seg.position.z = -i * SEGMENT_LENGTH + SEGMENT_LENGTH * 0.5;
    });

    this.setSceneMode('playing');
    this.rebuildPlayerBike();

    // Auto-enable snowfall when riding the Winter Snow Pass biome!
    if (resolvedBiome === 'winter' && this.weatherMode === 'clear') {
      this.weatherMode = 'snow';
    }
    this.applyEnvironment(this.envSpec);

    // Setup or hide Pro AI Rival bike (exact same power & bike chassis!)
    if (this.builtRival) {
      this.rivalRoot.remove(this.builtRival.root);
      this.builtRival.dispose();
      this.builtRival = null;
    }
    if (this.rivalActive) {
      this.rivalDistM = 0;
      this.rivalX = LANE_CENTERS[1];
      this.rivalVelX = 0;
      this.rivalLean = 0;
      this.rivalSpeedMs = 8.4;
      this.rivalTargetLane = 1;
      this.rivalLaneCooldown = 0.6;
      this.rivalNitroPct = 100;
      this.rivalNitroTimer = 0;

      const rivalLoadout: BikeLoadout = {
        ...this.currentLoadout,
        paint: this.currentLoadout.paint === 'paint_cyber_neon' ? 'paint_fire' : 'paint_cyber_neon',
      };
      const rivalRider: RiderCustomization = {
        skinTone: '#b87d50',
        hairColor: '#111318',
        jacketColor: '#0284c7',
        jacketAccent: '#ef4444',
        helmetStyle: 'fullface',
        helmetColor: '#0f172a',
      };
      this.builtRival = buildBike(this.currentBike, rivalLoadout, this.textures, false, true, rivalRider);
      this.rivalRoot.add(this.builtRival.root);
      this.rivalRoot.visible = true;
      this.rivalRoot.position.set(this.rivalX, 0, -2.5);
      this.finishGantry.visible = true;
      this.finishGantry.position.set(0, 0, -this.rivalFinishDistM);
      this.showCallout(
        this.rivalWithTraffic ? 'PRO AI DUEL · TRAFFIC' : 'PRO AI DUEL · CLEAN',
        `Same ${this.currentBike.name} · Race to ${(this.rivalFinishDistM / 1000).toFixed(1)} km!`
      );
    } else {
      this.rivalRoot.visible = false;
      this.finishGantry.visible = false;
    }

    // Pre-seed initial traffic ahead (skipped for Rival No-Traffic Duel!)
    if (!this.rivalActive || this.rivalWithTraffic) {
      for (let z = -40; z >= -200; z -= 34) {
        this.spawnTrafficVehicle(z);
      }
    }

    soundEngine.startEngine(this.currentBike.soundProfile, this.currentStats.exhaustPitch);
    if (this.weatherMode === 'rain' && this.currentMapBiome !== 'tunnel') {
      soundEngine.startRain();
    } else {
      soundEngine.stopRain();
    }
    this.emitHud();
  }

  private applyEnvironment(env: EnvironmentSpec) {
    const isTunnel = this.currentMapBiome === 'tunnel';
    const isDesert = this.currentMapBiome === 'desert';
    const isMountain = this.currentMapBiome === 'mountain';
    const isWinter = this.currentMapBiome === 'winter';
    const isCity = this.currentMapBiome === 'city';
    const isIndustrial = this.currentMapBiome === 'industrial';
    const isRain = this.weatherMode === 'rain' && !isTunnel;
    const isFog = this.weatherMode === 'fog' && !isTunnel;
    const isSnow = this.weatherMode === 'snow' && !isTunnel;

    let fogHex = isTunnel
      ? '#161b24'
      : isWinter && !env.isNight
      ? env.id === 'sunset' ? '#c8b4c4' : '#cfe2f0'
      : isWinter && env.isNight
      ? '#111c30'
      : isDesert && !env.isNight
      ? env.id === 'sunset' ? '#d48d55' : '#e2be8b'
      : isIndustrial && !env.isNight
      ? env.id === 'sunset' ? '#b87a56' : '#c6bcb0'
      : isMountain && !env.isNight
      ? env.id === 'sunset' ? '#c9937e' : '#b7cee0'
      : (isCity || isIndustrial) && env.isNight
      ? '#0d1528'
      : env.fogColor;

    if (isRain) {
      fogHex = env.isNight ? '#090f1d' : env.id === 'sunset' ? '#323143' : '#3a4a5e';
    } else if (isFog) {
      fogHex = env.isNight ? '#1a2333' : env.id === 'sunset' ? '#b99f91' : '#a8b4be';
    } else if (isSnow && !isWinter) {
      fogHex = env.isNight ? '#131d30' : env.id === 'sunset' ? '#b8a8b8' : '#c5d7e6';
    }

    const fogNear = isFog
      ? 9
      : isSnow
      ? 28
      : isRain
      ? 24
      : isTunnel
      ? 24
      : isIndustrial
      ? 58
      : env.fogNear;
    const fogFar = isFog
      ? 72
      : isSnow
      ? 152
      : isRain
      ? 136
      : isTunnel
      ? 195
      : isIndustrial
      ? 245
      : env.fogFar;

    this.baseFogColor.set(fogHex);
    this.scene.background = new THREE.Color(fogHex);
    this.scene.fog = new THREE.Fog(fogHex, fogNear, fogFar);

    this.skyMat.uniforms.topColor.value.set(
      isRain
        ? env.isNight ? '#050811' : env.id === 'sunset' ? '#1e2030' : '#1e2b3b'
        : isFog
        ? env.isNight ? '#141c2b' : env.id === 'sunset' ? '#8c7a72' : '#7f8f9c'
        : isSnow || isWinter
        ? env.isNight ? '#0b1428' : env.id === 'sunset' ? '#4f5d7a' : '#5f87b0'
        : isDesert && env.id === 'day'
        ? '#2563a8'
        : isIndustrial && env.id === 'day'
        ? '#4f5d6b'
        : isMountain && env.id === 'day'
        ? '#1e508c'
        : env.skyTop
    );
    this.skyMat.uniforms.bottomColor.value.set(fogHex);
    this.skyMat.uniforms.uIsNight.value = env.isNight ? 1.0 : 0.0;
    this.skyMat.uniforms.uCloudTint.value.set(
      isRain
        ? env.isNight ? '#1c2433' : '#4a5568'
        : isFog
        ? env.isNight ? '#2a3447' : '#cbd5e1'
        : isSnow || isWinter
        ? env.isNight ? '#334155' : '#e2effa'
        : env.isNight
        ? '#3d4f6e'
        : env.id === 'sunset'
        ? '#ffd0a6'
        : isIndustrial
        ? '#d4ccc2'
        : isDesert
        ? '#fff1db'
        : '#f8fbff'
    );
    const sunPos = env.id === 'sunset' ? new THREE.Vector3(12, 24, -260) : new THREE.Vector3(42, 78, -260);
    this.skyMat.uniforms.uSunDir.value.copy(sunPos).normalize();

    this.skyMesh.visible = this.modeState === 'playing' && !isTunnel;
    this.sunMesh.visible = this.modeState === 'playing' && !isTunnel && !env.isNight && !isRain && !isFog && !isSnow;
    (this.sunMesh.material as THREE.MeshBasicMaterial).color.set(env.id === 'sunset' ? '#ffb36b' : '#fff7d6');
    this.sunMesh.position.copy(sunPos);

    this.baseHemiIntensity = isRain
      ? (env.isNight ? 0.42 : 0.62)
      : isFog
      ? (env.isNight ? 0.56 : 0.85)
      : isSnow || isWinter
      ? (env.isNight ? 0.62 : 1.08)
      : isTunnel
      ? 1.15
      : env.ambientIntensity;
    this.baseKeyIntensity = isRain
      ? (env.isNight ? 0.35 : 0.58)
      : isFog
      ? (env.isNight ? 0.32 : 0.64)
      : isSnow || isWinter
      ? (env.isNight ? 0.52 : 1.38)
      : isTunnel
      ? 0.95
      : env.sunIntensity;

    this.hemiLight.color.set(
      isRain ? '#7a90a8' : isFog ? '#b8c4cf' : isSnow || isWinter ? '#dbeafe' : isTunnel ? '#f6d594' : env.ambientSky
    );
    this.hemiLight.groundColor.set(
      isRain ? '#1e2630' : isWinter ? '#94a3b8' : isTunnel ? '#2e2b27' : isDesert ? '#7a5a3a' : env.ambientGround
    );
    this.hemiLight.intensity = this.baseHemiIntensity;
    this.keyLight.color.set(
      isRain ? '#9db4cc' : isFog ? '#d2dce6' : isSnow || isWinter ? '#f0f9ff' : isTunnel ? '#ffe8b8' : env.sunColor
    );
    this.keyLight.intensity = this.baseKeyIntensity;
    this.keyLight.position.set(env.isNight ? -10 : 18, env.isNight ? 18 : 26, env.isNight ? -20 : 12);
    this.rimLight.intensity = isRain ? 0.85 : env.isNight || isTunnel ? 0.65 : isWinter ? 0.95 : 0.72;

    if (this.rainMat) {
      this.rainMat.color.set(env.isNight ? '#94a3b8' : env.id === 'sunset' ? '#cbd5e1' : '#dbeafe');
      this.rainMat.opacity = isRain && this.modeState === 'playing' ? 0.58 : 0.0;
    }
    if (this.snowMat) {
      this.snowMat.opacity = isSnow && this.modeState === 'playing' ? 0.88 : 0.0;
    }
    this.lightningFlash = 0;

    // Toggle streetlamp emissive intensity + ground pools + wet/frosty road sheen + city/factory window glow
    const lampsOn = env.isNight || isTunnel || isRain || isFog || isSnow;
    for (const seg of this.roadSegments) {
      seg.traverse((o) => {
        if (o.userData?.isRoadSurface) {
          const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
          if (isRain) {
            mat.roughness = 0.28;
            mat.metalness = 0.44;
            mat.color.set('#b4c2d4');
          } else if (isSnow || isWinter) {
            mat.roughness = 0.48;
            mat.metalness = 0.26;
            mat.color.set('#d2e2f0');
          } else if (isFog) {
            mat.roughness = 0.62;
            mat.metalness = 0.18;
            mat.color.set('#e2e8f0');
          } else {
            mat.roughness = o.userData.baseRoughness ?? 0.82;
            mat.metalness = o.userData.baseMetalness ?? 0.08;
            mat.color.set('#ffffff');
          }
        }
        if (o.userData?.isLampBulb) {
          const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
          mat.emissiveIntensity = lampsOn ? (isFog ? 5.2 : 4.5) : 0.3;
        }
        if (o.userData?.isLampPool) {
          const mat = (o as THREE.Mesh).material as THREE.MeshBasicMaterial;
          mat.opacity = lampsOn ? (isRain ? 0.56 : isFog ? 0.36 : 0.44) : 0.0;
        }
        if (o.userData?.isCatEye) {
          const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
          mat.emissiveIntensity = lampsOn ? (isFog ? 4.4 : 3.6) : 0.35;
        }
        if (o.userData?.isGantryBoard) {
          const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
          mat.emissiveIntensity = lampsOn ? 1.15 : 0.25;
        }
        if (o.userData?.isCityWindow) {
          const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
          mat.emissiveIntensity = env.isNight || isRain ? 1.25 : env.id === 'sunset' || isFog ? 0.55 : 0.08;
        }
        if (o.userData?.isFactoryGlow) {
          const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
          mat.emissiveIntensity = env.isNight || isRain ? 2.4 : env.id === 'sunset' || isFog ? 1.15 : 0.36;
        }
      });
    }

    this.headlightBeam.intensity = lampsOn ? (isFog ? 42 : 30) : 0;
  }

  private spawnTrafficVehicle(customZ?: number) {
    // Dynamic traffic count scaled by level density!
    const density = this.activeLevel?.trafficDensity ?? 1.0;
    const baseMax = this.gameMode.id === 'freeride' ? 14 : 22;
    const maxTraffic = Math.min(30, Math.max(12, Math.round(baseMax * density)));
    if (this.traffic.length >= maxTraffic) return;

    const twoWay = this.gameMode.twoWay;
    const laneIdx = Math.floor(Math.random() * 4);
    const straddleCenter = !twoWay && Math.random() < 0.14; // Bold center-line overtake traffic closes the center cheat gap!
    const laneX = straddleCenter ? (Math.random() - 0.5) * 0.65 : LANE_CENTERS[laneIdx];
    const isOncoming = twoWay && laneIdx < 2;
    const spawnZ = customZ !== undefined ? customZ : -215 - Math.random() * 40;

    // Prevent spawning overlapping an existing car in the same zone
    for (const existing of this.traffic) {
      if (Math.abs(existing.x - laneX) < 1.9 && Math.abs(existing.z - spawnZ) < 18) {
        return;
      }
    }

    // Full 15+ Pakistani Traffic Mix: Mehran, Alto, Cultus, Bolan, Ravi, Civic, City, Corolla, Yaris, Hilux, Swift, Sportage, Tucson, Prado, Wagon R, Fortuner, Bus, Rickshaw, Bikes & Cycles!
    const r = Math.random();
    let kind: TrafficKind;
    if (laneIdx === 3 && r < 0.10) {
      kind = 'npc_cycle';
    } else if (laneIdx === 3 && r < 0.22) {
      kind = 'rickshaw';
    } else if (r < 0.12) {
      kind = 'npc_bike';
    } else if (r < 0.17) {
      kind = 'rickshaw';
    } else if (r < 0.21) {
      kind = 'pak_bus';
    } else {
      kind = PAKISTANI_CAR_KINDS[Math.floor(Math.random() * PAKISTANI_CAR_KINDS.length)];
    }

    const isCarKind = PAKISTANI_CAR_KINDS.includes(kind);
    const useCustomGlb =
      isCarKind &&
      this.customCarTemplates.length > 0 &&
      (this.replaceBuiltInCars || Math.random() < 0.6);

    const direction: 1 | -1 = isOncoming ? 1 : -1;
    const isDark = this.envSpec.isNight || this.currentMapBiome === 'tunnel';
    const built = useCustomGlb
      ? this.buildCustomTrafficInstance(isDark)
      : buildTrafficMesh(kind, isDark, this.textures);
    if (direction === 1) {
      built.mesh.rotation.y = Math.PI;
    }

    const baseSpeedKmh =
      kind === 'npc_cycle' ? 16 + Math.random() * 8 :
      kind === 'rickshaw' ? 38 + Math.random() * 14 :
      kind === 'npc_bike' ? 48 + Math.random() * 26 :
      kind === 'pak_bus' ? 54 + Math.random() * 18 :
      kind === 'ravi' ? 50 + Math.random() * 18 :
      kind === 'mehran' ? 52 + Math.random() * 22 :
      kind === 'bolan' ? 56 + Math.random() * 18 :
      kind === 'wagonr' ? 60 + Math.random() * 20 :
      kind === 'alto' ? 62 + Math.random() * 22 :
      kind === 'cultus' ? 66 + Math.random() * 22 :
      kind === 'swift' ? 74 + Math.random() * 26 :
      kind === 'yaris' ? 68 + Math.random() * 22 :
      kind === 'city' ? 70 + Math.random() * 24 :
      kind === 'hilux' ? 70 + Math.random() * 24 :
      kind === 'sportage' ? 76 + Math.random() * 24 :
      kind === 'tucson' ? 76 + Math.random() * 24 :
      kind === 'prado' ? 78 + Math.random() * 26 :
      kind === 'fortuner' ? 78 + Math.random() * 26 :
      kind === 'civic' ? 82 + Math.random() * 28 :
      68 + Math.random() * 24;

    // Start traffic cleanly in their own lane — AI will dynamically evaluate & telegraph lane changes with blinkers!
    const cruiseSpeedMs = baseSpeedKmh / 3.6;

    built.mesh.position.set(laneX, 0, spawnZ);
    this.trafficGroup.add(built.mesh);

    this.traffic.push({
      kind,
      mesh: built.mesh,
      lane: laneIdx,
      targetLane: laneIdx,
      x: laneX,
      z: spawnZ,
      prevZ: spawnZ,
      speedMs: cruiseSpeedMs,
      cruiseSpeedMs,
      direction,
      halfW: built.halfW,
      halfL: built.halfL,
      height: built.height,
      overtaken: false,
      nearMissed: false,
      wheels: built.wheels,
      pedalGroup: built.pedalGroup,
      laneChangeTimer: 2.5 + Math.random() * 4.5,
      laneChangeDir: 0,
      laneChangeState: 'idle',
      isBraking: false,
      leftBlink: built.leftBlink,
      rightBlink: built.rightBlink,
      leftBlinkGlow: built.leftBlinkGlow,
      rightBlinkGlow: built.rightBlinkGlow,
      brakeMat: built.brakeMat,
      isCustomGlb: useCustomGlb,
    });
  }

  /** Helper: check if a candidate lane is safely clear of other traffic vehicles */
  private isLaneSafe(self: TrafficEntity, candidateLane: number): boolean {
    if (candidateLane < 0 || candidateLane > 3) return false;
    if (this.gameMode.twoWay && self.direction === -1 && candidateLane < 2) return false;
    if (this.gameMode.twoWay && self.direction === 1 && candidateLane >= 2) return false;
    const cx = LANE_CENTERS[candidateLane];
    for (const other of this.traffic) {
      if (other === self) continue;
      if (Math.abs(other.x - cx) < 1.95 || other.targetLane === candidateLane) {
        const dz = Math.abs(other.z - self.z);
        if (dz < other.halfL + self.halfL + 11.5) return false;
      }
    }
    return true;
  }

  private showCallout(text: string, sub = '') {
    this.calloutText = text;
    this.calloutSub = sub;
    this.calloutTimer = 1.45;
    this.calloutId++;
  }

  private triggerFinish(reason: RunResult['reason'], goalCompleted = false) {
    if (this.runFinished) return;
    this.runFinished = true;
    soundEngine.stopEngine();
    soundEngine.stopRain();

    // Tighter, more rewarding economy payouts so bikes & upgrades feel earned!
    const mult = this.gameMode.rewardMult;
    const distanceCash = Math.round((this.distanceM / 100) * 55 * mult);
    const nearMissCash = Math.round(this.nearMisses * 160 * mult + this.bestCombo * 95);
    const speedCash = Math.round(this.highSpeedTimeS * 55 * mult);
    const wrongWayCash = Math.round(this.wrongWayTimeS * 130);
    const wheelieCash = Math.round(this.wheelieTimeS * 110);
    const isRivalWin = reason === 'rival_win';
    const isRivalLose = reason === 'rival_lose';
    const goalCash = isRivalWin
      ? Math.round((this.rivalWithTraffic ? 42000 : 28000) * this.playerRankMult)
      : isRivalLose
      ? 6500
      : goalCompleted
      ? this.activeLevel
        ? this.activeLevel.rewardCash
        : this.activeChallenge
        ? this.activeChallenge.rewardCash
        : 0
      : 0;
    const beautyBonusCash = Math.round(this.currentStats.beauty * 5 * (this.distanceM > 200 ? 1 : 0.2));

    let levelStarsEarned: number | undefined;
    if (goalCompleted && this.activeLevel) {
      const limit = this.activeLevel.timeLimitS;
      const ratio = limit > 0 ? this.timeLeftS / limit : 1;
      levelStarsEarned = ratio >= 0.4 ? 3 : ratio >= 0.2 ? 2 : 1;
    }

    const totalCash =
      distanceCash + nearMissCash + speedCash + wrongWayCash + wheelieCash + goalCash + beautyBonusCash;

    // Rare, hard-to-earn Revive Gems awards
    let gemsEarned = 0;
    if (isRivalWin) gemsEarned += 1;
    if (goalCompleted && this.activeLevel && this.activeLevel.id % 10 === 0) gemsEarned += 1;
    if (this.distanceM >= 5000) gemsEarned += Math.min(2, Math.floor(this.distanceM / 5000));

    const finalScore = Math.round(this.score);
    const isNewRecord = finalScore > this.bestRecordForMode;

    this.callbacks.onRunFinish({
      mode: this.gameMode.id,
      env: this.envSpec.id,
      reason,
      rivalWithTraffic: this.rivalActive ? this.rivalWithTraffic : undefined,
      rivalWon: this.rivalActive ? isRivalWin : undefined,
      rivalGapM: this.rivalActive ? Math.round(this.distanceM - this.rivalDistM) : undefined,
      challengeId: this.activeChallenge?.id,
      challengeCompleted: Boolean(!this.activeLevel && goalCompleted),
      levelId: this.activeLevel?.id,
      levelCompleted: Boolean(this.activeLevel && goalCompleted),
      levelStarsEarned,
      nextLevelId:
        this.activeLevel && goalCompleted && this.activeLevel.id < 100
          ? this.activeLevel.id + 1
          : undefined,
      score: finalScore,
      distanceM: this.distanceM,
      topSpeedKmh: Math.round(this.topSpeedKmh),
      gemsEarned,
      overtakes: this.overtakes,
      nearMisses: this.nearMisses,
      bestCombo: this.bestCombo,
      wheelieTimeS: this.wheelieTimeS,
      wrongWayTimeS: this.wrongWayTimeS,
      distanceCash,
      nearMissCash,
      speedCash,
      wrongWayCash,
      wheelieCash,
      goalCash,
      beautyBonusCash,
      totalCash,
      isNewRecord,
    });
  }

  private updateGarage(dt: number) {
    if (this.garageAutoSpin && !this.isDragging) {
      this.garageTargetYaw += dt * 0.26;
    }

    this.garageOrbitYaw = THREE.MathUtils.damp(this.garageOrbitYaw, this.garageTargetYaw, 6, dt);
    this.garageOrbitPitch = THREE.MathUtils.damp(this.garageOrbitPitch, this.garageTargetPitch, 6, dt);
    this.garageOrbitDist = THREE.MathUtils.damp(this.garageOrbitDist, this.garageTargetDist, 6, dt);
    this.garageCurTargetY = THREE.MathUtils.damp(this.garageCurTargetY, this.garageTargetY, 6, dt);
    this.garageCurTargetZ = THREE.MathUtils.damp(this.garageCurTargetZ, this.garageTargetZ, 6, dt);

    const cx = Math.sin(this.garageOrbitYaw) * Math.cos(this.garageOrbitPitch) * this.garageOrbitDist;
    const cy = Math.sin(this.garageOrbitPitch) * this.garageOrbitDist + this.garageCurTargetY;
    const cz = Math.cos(this.garageOrbitYaw) * Math.cos(this.garageOrbitPitch) * this.garageOrbitDist + this.garageCurTargetZ;

    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 44, 6, dt);
    this.camera.updateProjectionMatrix();
    this.camera.position.set(cx, Math.max(0.28, cy), cz);
    this.camera.lookAt(0, this.garageCurTargetY, this.garageCurTargetZ);

    // Subtle RGB underglow & rim ring pulse
    this.animateBikeAccents(dt, 0, false);
    if (this.builtBike?.underglowPlane) {
      const m = this.builtBike.underglowPlane.material as THREE.MeshBasicMaterial;
      this.bikeSpot.color.copy(m.color);
      this.bikeSpot.intensity = 2.2;
    } else {
      this.bikeSpot.intensity = 0;
    }
    const ringMat = this.turntableRing.material as THREE.MeshBasicMaterial;
    _tmpColor.set(
      this.garageFocus === 'wheels'
        ? '#38bdf8'
        : this.garageFocus === 'rider'
        ? '#22d3ee'
        : '#f59e0b'
    );
    ringMat.color.lerp(_tmpColor, 0.08);
    if (this.garageFan) {
      this.garageFan.rotation.y += dt * 1.85;
    }
    if (this.standingRiderBuilt && this.standingRiderGroup.visible) {
      this.standingRiderBuilt.torso.position.y = 0.98 + Math.sin(this.elapsed * 2.2) * 0.012;
      this.standingRiderBuilt.root.rotation.y = Math.sin(this.elapsed * 0.7) * 0.08;
    }
  }

  private animateBikeAccents(dt: number, speedMs: number, isNitro: boolean) {
    if (!this.builtBike) return;

    // Spin wheels proportionally to speed
    const wheelR = this.currentBike.dimensions.wheelRadius || 0.32;
    const spinDelta = -(speedMs / wheelR) * dt;
    this.builtBike.frontWheel.rotation.x += spinDelta;
    this.builtBike.rearWheel.rotation.x += spinDelta;
    if (this.builtBike.pedalCrank) {
      this.builtBike.pedalCrank.rotation.x += spinDelta * 0.45;
    }

    // Animated RGB Underglow
    if (this.builtBike.rgbMode) {
      const hue = (this.elapsed * 0.35) % 1;
      _tmpColor.setHSL(hue, 0.95, 0.56);
      for (const s of this.builtBike.underglowStrips) {
        (s.material as THREE.MeshBasicMaterial).color.copy(_tmpColor);
      }
      if (this.builtBike.underglowPlane) {
        (this.builtBike.underglowPlane.material as THREE.MeshBasicMaterial).color.copy(_tmpColor);
      }
    }

    // Animate human rider pedaling legs on bicycle
    if (this.builtBike.riderPedalLeft && this.builtBike.riderPedalRight && this.currentBike.archetype === 'cycle') {
      const pedPhase = this.elapsed * (3.0 + speedMs * 0.55);
      this.builtBike.riderPedalLeft.position.y = Math.sin(pedPhase) * 0.085;
      this.builtBike.riderPedalRight.position.y = -Math.sin(pedPhase) * 0.085;
    }

    // Dynamic human rider hang-off / torso lean-in & helmet look-into-turn animations!
    if (this.builtBike.riderTorso) {
      const baseLeanX = (this.builtBike.riderTorso.userData.baseLeanX as number) ?? -0.28;
      const speedTuck = THREE.MathUtils.clamp((speedMs * 3.6 - 40) / 140, 0, 1) * -0.14 - (isNitro ? 0.08 : 0);
      this.builtBike.riderTorso.rotation.x = THREE.MathUtils.damp(
        this.builtBike.riderTorso.rotation.x,
        baseLeanX + speedTuck,
        7,
        dt
      );
      this.builtBike.riderTorso.rotation.z = THREE.MathUtils.damp(
        this.builtBike.riderTorso.rotation.z,
        this.leanAngle * 0.42,
        8,
        dt
      );
    }
    if (this.builtBike.riderHead) {
      this.builtBike.riderHead.rotation.y = THREE.MathUtils.damp(
        this.builtBike.riderHead.rotation.y,
        this.leanAngle * 0.65,
        8,
        dt
      );
    }

    // Smooth nitro boost intensity ramp for flame trail, sparks, ground glow & screen shader
    const targetNitro = this.modeState === 'playing' && isNitro ? 1.0 : 0.0;
    this.nitroIntensity = THREE.MathUtils.damp(this.nitroIntensity, targetNitro, isNitro ? 12 : 7, dt);

    // Exhaust Flame on Nitro (blazing multi-layer electric blue jet!) or Hard Throttle Pop
    const highRevPop = !isNitro && this.controls.throttle && speedMs * 3.6 > 95 && Math.random() < 0.09;
    const rigs = this.builtBike.exhaustFlames || [];
    for (const rig of rigs) {
      const coreMat = rig.core.material as THREE.MeshBasicMaterial;
      const midMat = rig.mid.material as THREE.MeshBasicMaterial;
      const outerMat = rig.outer.material as THREE.MeshBasicMaterial;

      if (this.nitroIntensity > 0.02) {
        const flicker = 0.88 + Math.random() * 0.28;
        const n = this.nitroIntensity;
        coreMat.color.set('#f0fbff');
        midMat.color.set('#38bdf8');
        outerMat.color.set('#1d4ed8');
        coreMat.opacity = Math.min(1, n * (0.85 + Math.random() * 0.15));
        midMat.opacity = Math.min(0.95, n * (0.72 + Math.random() * 0.18));
        outerMat.opacity = Math.min(0.8, n * (0.48 + Math.random() * 0.22));
        rig.core.scale.set(0.95 + n * 0.3, 0.95 + n * 0.3, (0.65 + n * 1.15) * flicker);
        rig.mid.scale.set(0.95 + n * 0.42, 0.95 + n * 0.42, (0.7 + n * 1.35) * flicker);
        rig.outer.scale.set(0.9 + n * 0.55, 0.9 + n * 0.55, (0.65 + n * 1.65) * flicker);

        rig.rings.forEach((ring, idx) => {
          const rMat = ring.material as THREE.MeshBasicMaterial;
          const phase = (this.elapsed * 9.5 + idx * 0.34) % 1;
          ring.position.z = 0.10 + phase * (0.65 + n * 0.85);
          const sc = 1.0 - phase * 0.45;
          ring.scale.setScalar(sc * (0.85 + n * 0.35));
          rMat.opacity = n * (1.0 - phase) * 0.88;
        });

        if (rig.glowLight) {
          rig.glowLight.color.set('#38bdf8');
          rig.glowLight.intensity = n * (11 + Math.random() * 4);
        }
      } else if (highRevPop) {
        coreMat.color.set('#fef08a');
        midMat.color.set('#f97316');
        coreMat.opacity = 0.72;
        midMat.opacity = 0.42;
        outerMat.opacity = 0;
        rig.core.scale.set(0.75, 0.75, 0.5 + Math.random() * 0.35);
        rig.mid.scale.set(0.7, 0.7, 0.4 + Math.random() * 0.25);
        rig.rings.forEach((ring) => ((ring.material as THREE.MeshBasicMaterial).opacity = 0));
        if (rig.glowLight) {
          rig.glowLight.color.set('#f97316');
          rig.glowLight.intensity = 2.5;
        }
      } else {
        coreMat.opacity = Math.max(0, coreMat.opacity - dt * 6);
        midMat.opacity = Math.max(0, midMat.opacity - dt * 6);
        outerMat.opacity = Math.max(0, outerMat.opacity - dt * 6);
        rig.rings.forEach((ring) => {
          const rMat = ring.material as THREE.MeshBasicMaterial;
          rMat.opacity = Math.max(0, rMat.opacity - dt * 7);
        });
        if (rig.glowLight) {
          rig.glowLight.intensity = Math.max(0, rig.glowLight.intensity - dt * 32);
        }
      }
    }

    // Update streaming blue exhaust spark streaks & ground glow pool
    if (this.nitroTrailLines && this.nitroTrailMat) {
      const showSparks = this.modeState === 'playing' && (isNitro || this.nitroIntensity > 0.04);
      this.nitroTrailMat.opacity = showSparks ? Math.min(0.92, this.nitroIntensity * 0.95) : 0.0;
      const posAttr = this.nitroTrailLines.geometry.getAttribute('position') as THREE.BufferAttribute;
      const count = this.nitroTrailLife.length;
      if (showSparks || this.nitroTrailMat.opacity > 0.01) {
        const spawnRigCount = Math.max(1, rigs.length);
        for (let i = 0; i < count; i++) {
          let life = this.nitroTrailLife[i];
          const idx = i * 6;
          const vIdx = i * 3;
          if (life <= 0) {
            if (isNitro && Math.random() < 0.42) {
              const rig = rigs[i % spawnRigCount];
              this.playerRoot.updateMatrixWorld();
              const origin = rig
                ? rig.outletWorldLocal.clone().applyMatrix4(this.playerRoot.matrixWorld)
                : new THREE.Vector3(this.playerX + 0.16, 0.34, 0.72);
              this.nitroTrailPositions[idx] = origin.x + (Math.random() - 0.5) * 0.06;
              this.nitroTrailPositions[idx + 1] = origin.y + (Math.random() - 0.5) * 0.06;
              this.nitroTrailPositions[idx + 2] = origin.z + Math.random() * 0.12;
              this.nitroTrailVelocities[vIdx] = (Math.random() - 0.5) * 1.1;
              this.nitroTrailVelocities[vIdx + 1] = 0.15 + Math.random() * 0.85;
              this.nitroTrailVelocities[vIdx + 2] = 10 + Math.random() * 14 + speedMs * 0.28;
              life = 0.18 + Math.random() * 0.24;
            } else {
              this.nitroTrailPositions[idx + 1] = -20;
              this.nitroTrailPositions[idx + 4] = -20;
              continue;
            }
          } else {
            life -= dt;
            this.nitroTrailPositions[idx] += this.nitroTrailVelocities[vIdx] * dt;
            this.nitroTrailPositions[idx + 1] += this.nitroTrailVelocities[vIdx + 1] * dt;
            this.nitroTrailPositions[idx + 2] += this.nitroTrailVelocities[vIdx + 2] * dt;
          }
          const streakLen = 0.22 + this.nitroIntensity * 0.42;
          this.nitroTrailPositions[idx + 3] = this.nitroTrailPositions[idx] - this.nitroTrailVelocities[vIdx] * 0.018;
          this.nitroTrailPositions[idx + 4] = this.nitroTrailPositions[idx + 1] - this.nitroTrailVelocities[vIdx + 1] * 0.018;
          this.nitroTrailPositions[idx + 5] = this.nitroTrailPositions[idx + 2] + streakLen;
          this.nitroTrailLife[i] = life;
        }
        posAttr.needsUpdate = true;
      }
    }

    if (this.nitroGroundGlow) {
      const gMat = this.nitroGroundGlow.material as THREE.MeshBasicMaterial;
      gMat.opacity = this.modeState === 'playing' ? this.nitroIntensity * 0.58 : 0.0;
      this.nitroGroundGlow.position.set(this.playerX, 0.025, 1.55 + this.nitroIntensity * 0.4);
      this.nitroGroundGlow.scale.set(
        0.85 + this.nitroIntensity * 0.55,
        0.9 + this.nitroIntensity * 0.95,
        1
      );
    }

    // Cockpit Speedometer Needle Sweep
    if (this.builtBike.speedNeedle) {
      const kmh = speedMs * 3.6;
      const ratio = THREE.MathUtils.clamp(kmh / 240, 0, 1);
      this.builtBike.speedNeedle.rotation.z = 2.1 - ratio * 4.2;
    }
  }

  private updateHighway(dt: number) {
    if (this.paused) return;

    const maxKmh = this.currentStats.topSpeed;
    const isCycle = this.currentBike.archetype === 'cycle';
    const nitroActive =
      this.controls.nitro &&
      this.currentStats.hasNitro &&
      this.nitroPct > 4 &&
      !this.crashed &&
      !this.runFinished;

    const maxSpeedMs = (maxKmh * (nitroActive ? 1.24 : 1.0)) / 3.6;

    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      this.playerRoot.visible = Math.floor(this.invulnTimer * 12) % 2 === 0 || this.invulnTimer <= 0;
    } else if (!this.playerRoot.visible) {
      this.playerRoot.visible = true;
    }

    if (!this.crashed && !this.runFinished) {
      // Acceleration / Braking physics
      const accelPower = (3.4 + (this.currentStats.accel / 100) * 10.5) * (nitroActive ? 1.8 : 1.0);
      const brakePower = 11.5 + (this.currentStats.braking / 100) * 18.0;

      const effectiveThrottle =
        this.controls.throttle ||
        (Boolean(this.controls.autoGas) && !this.controls.brake) ||
        nitroActive;

      if (effectiveThrottle) {
        const taper = 1 - Math.pow(Math.min(this.speedMs / maxSpeedMs, 1), 1.8) * 0.55;
        this.speedMs += accelPower * taper * dt;
      } else if (this.controls.brake) {
        this.speedMs -= brakePower * dt;
      } else {
        // gentle engine drag coast
        this.speedMs -= (2.4 + this.speedMs * 0.08) * dt;
      }

      if (nitroActive) {
        this.nitroPct = Math.max(0, this.nitroPct - dt * 28);
      } else if (this.currentStats.hasNitro) {
        this.nitroPct = Math.min(100, this.nitroPct + dt * 5.2);
      }

      const minCruise = this.controls.brake ? 0 : 4.5;
      this.speedMs = THREE.MathUtils.clamp(this.speedMs, minCruise, maxSpeedMs);

      const speedKmh = this.speedMs * 3.6;
      if (speedKmh > this.topSpeedKmh) this.topSpeedKmh = speedKmh;

      // Lateral Steering scaled by handling stat (blends digital keys/buttons + smooth analog tilt/swipe)
      const digitalSteer = (this.controls.right ? 1 : 0) - (this.controls.left ? 1 : 0);
      const analogSteer = THREE.MathUtils.clamp(this.controls.analogSteer || 0, -1, 1);
      const steerInput = digitalSteer !== 0 ? digitalSteer : analogSteer;
      const steerStrength = 4.6 + (this.currentStats.handling / 100) * 4.4;
      const speedFactor = THREE.MathUtils.clamp(this.speedMs / 10, 0.35, 1.0);
      const targetVelX = steerInput * steerStrength * speedFactor;
      this.playerVelX = THREE.MathUtils.damp(this.playerVelX, targetVelX, 11, dt);
      this.playerX += this.playerVelX * dt;

      const maxEdge = ROAD_WIDTH * 0.5 - 0.72;
      if (this.playerX < -maxEdge) {
        this.playerX = -maxEdge;
        this.playerVelX = 0;
      } else if (this.playerX > maxEdge) {
        this.playerX = maxEdge;
        this.playerVelX = 0;
      }

      // Dynamic Lean & Wheelie
      const targetLean = -steerInput * (this.cameraMode === 'cockpit' ? 0.24 : 0.34) * speedFactor;
      this.leanAngle = THREE.MathUtils.damp(this.leanAngle, targetLean, 9, dt);

      const canWheelie = this.controls.wheelie && speedKmh > 25 && !isCycle;
      const wheelieSway = canWheelie ? Math.sin(this.elapsed * 5.6) * 0.022 : 0;
      const targetWheelie = canWheelie ? 0.40 + wheelieSway : 0;
      this.wheelieAngle = THREE.MathUtils.damp(this.wheelieAngle, targetWheelie, 7.5, dt);

      if (canWheelie) {
        this.wheelieTimeS += dt;
        this.score += dt * 45;
        this.runCash += dt * 110;
      }

      // Distance & Score
      const distStep = this.speedMs * dt;
      this.distanceM += distStep;
      this.score += distStep * (1 + speedKmh / 140) * this.gameMode.rewardMult;
      this.runCash += distStep * 0.55 * this.gameMode.rewardMult;

      // High speed bonus (>100 km/h)
      if (speedKmh >= 100) {
        this.highSpeedTimeS += dt;
        this.score += dt * 28;
      }

      // Wrong-way bonus (left 2 lanes in Two-Way mode)
      const isWrongWay = this.gameMode.twoWay && this.playerX < 0 && speedKmh > 35;
      if (isWrongWay) {
        this.wrongWayTimeS += dt;
        this.score += dt * 60;
        this.runCash += dt * 130;
      }

      // Combo decay
      if (this.comboTimer > 0) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) this.combo = 0;
      }

      // Level OR Time Trial countdown & Checkpoints
      const hasCountdown = Boolean((this.activeLevel && this.activeLevel.timeLimitS > 0) || this.gameMode.hasTimer);
      if (hasCountdown) {
        this.timeLeftS -= dt;
        if (!this.activeLevel && this.gameMode.hasTimer && this.distanceM >= this.nextCheckpointM) {
          this.nextCheckpointM += 500;
          this.timeLeftS += 20;
          soundEngine.playCash();
          this.showCallout('CHECKPOINT +20s', `${Math.round(this.distanceM)}m reached`);
        }
        if (this.timeLeftS <= 0) {
          this.timeLeftS = 0;
          this.triggerFinish('timeup');
          return;
        }
      }

      // Speed Bomb mode (stay above 75 km/h!)
      if (this.gameMode.hasBomb) {
        const minSafe = Math.min(75, this.currentStats.topSpeed * 0.65);
        if (speedKmh < minSafe && this.distanceM > 60) {
          this.bombHeatPct += dt * 26;
          if (this.bombHeatPct >= 100) {
            this.bombHeatPct = 100;
            soundEngine.playCrash();
            this.triggerFinish('bomb');
            return;
          }
        } else {
          this.bombHeatPct = Math.max(0, this.bombHeatPct - dt * 20);
        }
      }

      // Engine Audio
      const rpmPct = Math.min(1, ((speedKmh % 42) / 42) * 0.6 + (speedKmh / Math.max(1, maxKmh)) * 0.45);
      soundEngine.updateEngine(speedKmh / Math.max(1, maxKmh), rpmPct, effectiveThrottle, nitroActive);

      // Move Highway segments smoothly toward player & recycle
      for (const seg of this.roadSegments) {
        seg.position.z += distStep;
        if (seg.position.z > SEGMENT_LENGTH) {
          seg.position.z -= SEGMENT_COUNT * SEGMENT_LENGTH;
        }
      }

      // Spawn Traffic (skipped during No-Traffic Pro AI Duel!)
      if (!this.rivalActive || this.rivalWithTraffic) {
        this.spawnTimer -= dt;
        const distBoost = Math.min(0.32, this.distanceM / 6000);
        const densityInterval = Math.max(0.28, 0.92 - (speedKmh / 240) * 0.42 - distBoost);
        if (this.spawnTimer <= 0) {
          this.spawnTimer = densityInterval * (0.65 + Math.random() * 0.55);
          this.spawnTrafficVehicle();
        }
      }

      // Update Traffic & Enhanced AI (car-following, braking lights, safe lane-clearance, long pre-turn indicator telegraph, slow smooth turning!)
      const playerHalfW = 0.44;
      const playerHalfL = 0.96;
      const isDark = this.envSpec.isNight || this.currentMapBiome === 'tunnel';
      const blinkOn = Math.floor(this.elapsed * 3.8) % 2 === 0; // Crisp realistic ~1.9Hz car indicator cadence!

      for (let i = this.traffic.length - 1; i >= 0; i--) {
        const t = this.traffic[i];
        t.prevZ = t.z;

        // 1. Real Car-Following & Braking AI (check vehicle directly ahead in same lane & direction)
        let desiredSpeed = t.cruiseSpeedMs;
        let blockedAhead = false;
        let closestGap = 999;
        for (let j = 0; j < this.traffic.length; j++) {
          if (i === j) continue;
          const other = this.traffic[j];
          if (other.direction !== t.direction) continue;
          if (Math.abs(other.x - t.x) > 1.75) continue;

          // Same direction moves toward -Z (ahead means other.z < t.z); oncoming moves toward +Z (ahead means other.z > t.z)
          const aheadDist = t.direction === -1
            ? (t.z - other.z) - (t.halfL + other.halfL)
            : (other.z - t.z) - (t.halfL + other.halfL);

          if (aheadDist > -1 && aheadDist < 26 && aheadDist < closestGap) {
            closestGap = aheadDist;
            if (aheadDist < 18) {
              blockedAhead = true;
              const safeFactor = THREE.MathUtils.clamp((aheadDist - 2.5) / 14, 0, 1);
              desiredSpeed = Math.min(desiredSpeed, other.speedMs * (0.68 + 0.32 * safeFactor));
            }
          }
        }

        const speedDiff = desiredSpeed - t.speedMs;
        const brakingNow = speedDiff < -0.9;
        t.isBraking = brakingNow;
        t.speedMs += THREE.MathUtils.clamp(speedDiff, -9.5 * dt, 4.2 * dt);
        t.speedMs = Math.max(t.kind === 'npc_cycle' ? 3.5 : 4.5, t.speedMs);

        // Update brake light glow clearly when slowing down!
        if (t.brakeMat) {
          t.brakeMat.emissiveIntensity = brakingNow
            ? 4.6
            : isDark
            ? 1.9
            : 0.42;
        }

        const relSpeed = t.direction === 1 ? this.speedMs + t.speedMs : this.speedMs - t.speedMs;
        t.z += relSpeed * dt;
        t.mesh.position.z = t.z;

        // 2. Smart Lane-Change AI with STRICT Pre-Turn Indicator Telegraph & Slow Smooth Turning
        const canInitiate =
          !this.gameMode.twoWay &&
          t.kind !== 'npc_cycle' &&
          t.kind !== 'pak_bus' &&
          t.z < -42 &&
          t.z > -185;

        if (t.laneChangeState === 'idle') {
          t.laneChangeTimer -= dt;
          const wantsOvertake = blockedAhead && t.speedMs < t.cruiseSpeedMs - 1.5;
          if (canInitiate && (wantsOvertake || t.laneChangeTimer <= 0)) {
            const candidates: number[] = [];
            if (t.lane > 0) candidates.push(t.lane - 1);
            if (t.lane < 3) candidates.push(t.lane + 1);
            // Shuffle preference
            if (candidates.length === 2 && Math.random() < 0.5) candidates.reverse();

            const chosen = candidates.find((c) => this.isLaneSafe(t, c));
            if (chosen !== undefined) {
              t.targetLane = chosen;
              t.laneChangeDir = chosen < t.lane ? -1 : 1;
              t.laneChangeState = 'blinking';
              // Blink unmistakably for 2.7–3.4s BEFORE turning a single inch!
              t.laneChangeTimer = 2.7 + Math.random() * 0.7;
            } else {
              t.laneChangeTimer = 3.2 + Math.random() * 3.5;
            }
          }
        } else if (t.laneChangeState === 'blinking') {
          t.laneChangeTimer -= dt;
          // Cancel safely if another vehicle or player enters too close before turn starts
          if (t.z > -32 || !this.isLaneSafe(t, t.targetLane)) {
            t.laneChangeState = 'idle';
            t.laneChangeDir = 0;
            t.targetLane = t.lane;
            t.laneChangeTimer = 3.8;
          } else if (t.laneChangeTimer <= 0) {
            t.laneChangeState = 'turning';
          }
        } else if (t.laneChangeState === 'turning') {
          const targetX = LANE_CENTERS[Math.max(0, Math.min(3, t.targetLane))];
          const deltaX = targetX - t.x;
          // Very slow, smooth, fair motorway lateral glide (max ~0.72 m/s!)
          const maxLatSpeed = 0.72;
          const easedSpeed = Math.min(maxLatSpeed, Math.abs(deltaX) * 1.1 + 0.14);
          const stepX = Math.sign(deltaX) * Math.min(Math.abs(deltaX), easedSpeed * dt);
          t.x += stepX;
          t.mesh.position.x = t.x;

          // Subtle realistic nose angle during turn (never sudden or jerky!)
          const yawTarget = (t.direction === 1 ? Math.PI : 0) + THREE.MathUtils.clamp(-deltaX * 0.032, -0.065, 0.065);
          t.mesh.rotation.y = THREE.MathUtils.damp(t.mesh.rotation.y, yawTarget, 4.5, dt);

          if (Math.abs(targetX - t.x) < 0.04) {
            t.x = targetX;
            t.mesh.position.x = targetX;
            t.mesh.rotation.y = t.direction === 1 ? Math.PI : 0;
            t.lane = t.targetLane;
            t.laneChangeState = 'idle';
            t.laneChangeDir = 0;
            t.laneChangeTimer = 5.5 + Math.random() * 5.5;
          }
        }

        // Drive Left / Right Indicator Bulbs & Bright Amber Halo Glows
        const showLeft = t.laneChangeState !== 'idle' && t.laneChangeDir === -1 && blinkOn;
        const showRight = t.laneChangeState !== 'idle' && t.laneChangeDir === 1 && blinkOn;
        if (t.leftBlink) t.leftBlink.emissiveIntensity = showLeft ? 7.5 : 0.08;
        if (t.rightBlink) t.rightBlink.emissiveIntensity = showRight ? 7.5 : 0.08;
        if (t.leftBlinkGlow) t.leftBlinkGlow.opacity = showLeft ? 0.98 : 0.0;
        if (t.rightBlinkGlow) t.rightBlinkGlow.opacity = showRight ? 0.98 : 0.0;

        // Wheel & pedal animation
        for (const w of t.wheels) {
          w.rotation.x -= t.speedMs * dt * 2.4;
        }
        if (t.pedalGroup) {
          t.pedalGroup.rotation.x += t.speedMs * dt * 1.4;
        }

        // Overtake & Near-Miss tracking
        if (!t.overtaken && t.z > 2.2) {
          t.overtaken = true;
          this.overtakes++;
          this.score += 100 * this.gameMode.rewardMult;
        }

        // Accurate collision & swept Z interval so fast oncoming cars NEVER tunnel past you
        const dx = Math.abs(this.playerX - t.x);
        const minZ = Math.min(t.prevZ, t.z);
        const maxZ = Math.max(t.prevZ, t.z);
        const hitX = playerHalfW + t.halfW * 0.97;
        const hitZ = playerHalfL + t.halfL * 0.96;
        const zOverlap = maxZ >= -hitZ && minZ <= hitZ;

        // Near-miss check when passing tightly
        if (!t.nearMissed && zOverlap && dx >= hitX && dx < hitX + 0.78 && speedKmh >= 42) {
          t.nearMissed = true;
          this.nearMisses++;
          this.combo++;
          this.bestCombo = Math.max(this.bestCombo, this.combo);
          this.comboTimer = 3.2;
          const bonusCash = Math.round(160 * Math.min(this.combo, 5) * this.gameMode.rewardMult);
          this.runCash += bonusCash;
          this.score += 180 * Math.min(this.combo, 5);
          soundEngine.playNearMiss(this.combo);
          const lbl =
            t.kind === 'npc_cycle' ? 'CYCLE DODGE' :
            t.kind === 'rickshaw' ? 'RICKSHAW PASS' :
            t.kind === 'npc_bike' ? 'BIKE PASS' :
            'NEAR MISS';
          this.showCallout(this.combo > 1 ? `${lbl} ×${this.combo}` : lbl, `+Rs. ${bonusCash}`);
        }

        // Solid collision check (with brief respawn invulnerability shield!)
        if (zOverlap && dx < hitX && this.invulnTimer <= 0) {
          if (this.gameMode.noCrash) {
            this.playerX += this.playerX >= t.x ? 1.45 : -1.45;
            this.playerX = THREE.MathUtils.clamp(this.playerX, -maxEdge, maxEdge);
            this.speedMs *= 0.6;
            this.crashShake = 0.28;
            this.showCallout('BUMP!', 'Free Ride safe');
          } else {
            this.crashed = true;
            this.crashShake = 0.62;
            soundEngine.stopEngine();
            soundEngine.playCrash();
            this.showCallout('CRASH!', 'Revive with Gems?');
            window.clearTimeout(this.reviveTimerId);
            this.reviveTimerId = window.setTimeout(() => {
              if (!this.disposed && this.crashed && !this.runFinished) {
                this.revivePromptActive = true;
                this.emitHud();
              }
            }, 680);
            return;
          }
        }

        // Recycle vehicles well behind player
        if (t.z > 32 || t.z < -300) {
          this.trafficGroup.remove(t.mesh);
          this.traffic.splice(i, 1);
        }
      }

      // Check Active Level OR Career Challenge Goal Completion
      if (this.activeLevel) {
        const prog = this.getChallengeProgress();
        if (prog >= this.activeLevel.targetValue) {
          soundEngine.playCash();
          this.showCallout(`LEVEL ${this.activeLevel.id} CLEAR!`, `+Rs. ${this.activeLevel.rewardCash.toLocaleString()}`);
          this.triggerFinish('goal_complete', true);
          return;
        }
      } else if (this.activeChallenge) {
        const prog = this.getChallengeProgress();
        if (prog >= this.activeChallenge.targetValue) {
          soundEngine.playCash();
          this.showCallout('GOAL COMPLETE!', `+Rs. ${this.activeChallenge.rewardCash.toLocaleString()}`);
          this.triggerFinish('goal_complete', true);
          return;
        }
      }
    }

    // Update animated clouds, swaying trees/palms, walking pedestrians & rising industrial smoke!
    this.skyMat.uniforms.uTime.value = this.elapsed;
    const speedKmh = this.speedMs * 3.6;
    for (let s = 0; s < this.swayProps.length; s++) {
      const prop = this.swayProps[s];
      const phase = (prop.userData.swayPhase as number) || 0;
      prop.rotation.z = Math.sin(this.elapsed * 1.45 + phase) * 0.045;
    }

    for (let i = 0; i < this.pedestrians.length; i++) {
      const ped = this.pedestrians[i];
      ped.z += ped.dir * ped.speedMs * dt;
      if (ped.z > 28) ped.z = -28;
      else if (ped.z < -28) ped.z = 28;
      ped.group.position.z = ped.z;
      const swing = Math.sin(this.elapsed * 6.5 + ped.phase) * 0.42;
      ped.legL.rotation.x = swing;
      ped.legR.rotation.x = -swing;
      ped.armL.rotation.x = -swing * 0.72;
      ped.armR.rotation.x = swing * 0.72;
      ped.group.position.y = 0.24 + Math.abs(Math.sin(this.elapsed * 6.5 + ped.phase)) * 0.035;
    }

    for (let i = 0; i < this.smokePuffs.length; i++) {
      const pf = this.smokePuffs[i];
      pf.phase = (pf.phase + dt * pf.speed) % 1;
      const t = pf.phase;
      pf.mesh.position.y = pf.baseY + t * pf.maxRise;
      pf.mesh.position.x = pf.baseX + Math.sin(this.elapsed * 0.6 + i) * 1.4 + t * 3.2;
      const sc = 0.8 + t * 2.1;
      pf.mesh.scale.setScalar(sc);
      const mat = pf.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - t) * 0.36;
    }

    for (let i = 0; i < this.animals.length; i++) {
      const a = this.animals[i];
      a.head.rotation.x = Math.sin(this.elapsed * 1.9 + a.phase) * 0.22 + 0.14;
      a.group.position.x = a.baseX + Math.sin(this.elapsed * 0.45 + a.phase) * a.wanderAmp;
      a.group.position.z = a.baseZ + Math.cos(this.elapsed * 0.35 + a.phase) * (a.wanderAmp * 0.5);
    }

    for (let i = 0; i < this.birds.length; i++) {
      const b = this.birds[i];
      const flap = Math.sin(this.elapsed * 9.5 + b.phase) * 0.55;
      b.wingL.rotation.z = flap;
      b.wingR.rotation.z = -flap;
      b.group.position.x = b.baseX + Math.sin(this.elapsed * b.speed * 0.7 + b.phase) * 9.5;
      b.group.position.y = b.baseY + Math.sin(this.elapsed * b.speed * 1.1 + b.phase) * 1.6;
    }

    const windAlpha = THREE.MathUtils.clamp((speedKmh - 75) / 110, 0, 1) * (nitroActive ? 0.55 : 0.34);
    this.windMat.opacity = windAlpha;
    if (windAlpha > 0.01) {
      const posAttr = this.windLines.geometry.getAttribute('position') as THREE.BufferAttribute;
      const moveZ = (this.speedMs * 1.65 + (nitroActive ? 22 : 0)) * dt;
      for (let i = 0; i < this.windSpeeds.length; i++) {
        const idx = i * 6;
        const step = moveZ * this.windSpeeds[i];
        this.windPositions[idx + 2] += step;
        this.windPositions[idx + 5] += step;
        if (this.windPositions[idx + 5] > 8) {
          this.resetWindStreak(i, -65 - Math.random() * 30);
        }
      }
      posAttr.needsUpdate = true;
    }

    // Dynamic monsoon rain streaks & subtle distant lightning
    const raining = this.weatherMode === 'rain' && this.currentMapBiome !== 'tunnel';
    if (this.rainLines && this.rainMat) {
      this.rainMat.opacity = raining ? 0.58 : 0.0;
      if (raining) {
        const rainPosAttr = this.rainLines.geometry.getAttribute('position') as THREE.BufferAttribute;
        const speedZ = this.speedMs * 1.15;
        for (let i = 0; i < this.rainSpeeds.length; i++) {
          const idx = i * 6;
          const fall = this.rainSpeeds[i] * dt;
          const windX = -fall * 0.16;
          const moveZ = speedZ * dt;
          this.rainPositions[idx] += windX;
          this.rainPositions[idx + 1] -= fall;
          this.rainPositions[idx + 2] += moveZ;
          this.rainPositions[idx + 3] += windX;
          this.rainPositions[idx + 4] -= fall;
          this.rainPositions[idx + 5] += moveZ;
          if (this.rainPositions[idx + 1] < 0 || this.rainPositions[idx + 2] > 10) {
            this.resetRainDrop(i, false);
          }
        }
        rainPosAttr.needsUpdate = true;

        this.lightningTimer -= dt;
        if (this.lightningTimer <= 0) {
          this.lightningFlash = 0.85 + Math.random() * 0.35;
          this.lightningTimer = 7 + Math.random() * 8;
        }
      } else {
        this.lightningFlash = 0;
      }

      if (this.lightningFlash > 0.01) {
        this.lightningFlash = Math.max(0, this.lightningFlash - dt * 2.8);
        this.hemiLight.intensity = this.baseHemiIntensity + this.lightningFlash * 1.45;
        this.keyLight.intensity = this.baseKeyIntensity + this.lightningFlash * 0.9;
        if (this.scene.background instanceof THREE.Color) {
          this.scene.background.copy(this.baseFogColor).lerp(new THREE.Color('#c7dcf5'), this.lightningFlash * 0.42);
        }
        if (this.scene.fog instanceof THREE.Fog) {
          this.scene.fog.color.copy(this.baseFogColor).lerp(new THREE.Color('#c7dcf5'), this.lightningFlash * 0.38);
        }
      } else if (raining) {
        this.hemiLight.intensity = this.baseHemiIntensity;
        this.keyLight.intensity = this.baseKeyIntensity;
        if (this.scene.background instanceof THREE.Color) {
          this.scene.background.copy(this.baseFogColor);
        }
        if (this.scene.fog instanceof THREE.Fog) {
          this.scene.fog.color.copy(this.baseFogColor);
        }
      }
    }

    // Drifting 3D Snowfall particle system
    const snowing = this.weatherMode === 'snow' && this.currentMapBiome !== 'tunnel';
    if (this.snowPoints && this.snowMat) {
      this.snowMat.opacity = snowing ? 0.88 : 0.0;
      if (snowing) {
        const snowPosAttr = this.snowPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
        const speedZ = this.speedMs * 0.82;
        for (let i = 0; i < this.snowSpeeds.length; i++) {
          const idx = i * 3;
          this.snowPositions[idx] += Math.sin(this.elapsed * 1.4 + this.snowDrift[i]) * 1.65 * dt;
          this.snowPositions[idx + 1] -= this.snowSpeeds[i] * dt;
          this.snowPositions[idx + 2] += speedZ * dt;
          if (this.snowPositions[idx + 1] < 0 || this.snowPositions[idx + 2] > 10) {
            this.resetSnowFlake(i, false);
          }
        }
        snowPosAttr.needsUpdate = true;
      }
    }

    // === PRO AI RIVAL UPDATE (Equal Power, Rank-Matched Skill, Traffic Dodge & Nitro!) ===
    if (this.rivalActive && this.builtRival && !this.runFinished) {
      const gap = this.distanceM - this.rivalDistM; // positive = player ahead
      const relZ = -(this.rivalDistM - this.distanceM); // negative = rival ahead of player on screen

      // Smart lane-selection AI (dodges cars cleanly in Traffic Race; holds racing line in Clean Duel)
      this.rivalLaneCooldown -= dt;
      if (this.rivalWithTraffic && this.rivalLaneCooldown <= 0) {
        const rivalCenterX = LANE_CENTERS[this.rivalTargetLane];
        let dangerDist = 999;
        for (const t of this.traffic) {
          const worldCarDist = this.distanceM - t.z; // car's distance along highway from start
          const ahead = worldCarDist - this.rivalDistM;
          if (ahead > -2 && ahead < 46 && Math.abs(t.x - rivalCenterX) < 1.9) {
            dangerDist = Math.min(dangerDist, ahead);
          }
        }
        if (dangerDist < 42) {
          // Score all 4 lanes and pick clearest high-speed gap
          let bestLane = this.rivalTargetLane;
          let bestClear = dangerDist;
          for (let l = 0; l < 4; l++) {
            const lx = LANE_CENTERS[l];
            let clear = 999;
            for (const t of this.traffic) {
              const worldCarDist = this.distanceM - t.z;
              const ahead = worldCarDist - this.rivalDistM;
              if (ahead > -6 && ahead < 70 && Math.abs(t.x - lx) < 2.0) {
                clear = Math.min(clear, ahead);
              }
            }
            if (clear > bestClear + 6) {
              bestClear = clear;
              bestLane = l;
            }
          }
          if (bestLane !== this.rivalTargetLane) {
            this.rivalTargetLane = bestLane;
            this.rivalLaneCooldown = 0.72;
          }
        }
      } else if (!this.rivalWithTraffic && this.rivalLaneCooldown <= 0) {
        // Occasional clean racing-line shift to keep battle dynamic
        this.rivalLaneCooldown = 3.2 + Math.random() * 2.5;
        this.rivalTargetLane = Math.abs(this.playerX - LANE_CENTERS[1]) < 1.4 ? 2 : 1;
      }

      const targetX = LANE_CENTERS[this.rivalTargetLane];
      const latSpeed = 5.2 + (this.currentStats.handling / 100) * 3.8;
      const desiredVelX = THREE.MathUtils.clamp((targetX - this.rivalX) * 4.5, -latSpeed, latSpeed);
      this.rivalVelX = THREE.MathUtils.damp(this.rivalVelX, desiredVelX, 9, dt);
      this.rivalX += this.rivalVelX * dt;
      this.rivalLean = THREE.MathUtils.damp(this.rivalLean, -this.rivalVelX * 0.048, 9, dt);

      // Equal-power acceleration tuned for fair, fun & beatable wheel-to-wheel duels
      const rivalMaxMs = (this.currentStats.topSpeed * (this.rivalNitroTimer > 0 ? 1.14 : 1.0)) / 3.6;
      const rubberBand = THREE.MathUtils.clamp(gap * 0.0038, -0.08, 0.09);
      const targetCruiseMs = rivalMaxMs * THREE.MathUtils.clamp(0.86 * this.rivalRankSkill + rubberBand, 0.72, 1.04);

      // Fire Nitro sparingly when clearly behind
      if (this.rivalNitroTimer > 0) {
        this.rivalNitroTimer -= dt;
        this.rivalNitroPct = Math.max(0, this.rivalNitroPct - dt * 32);
      } else {
        this.rivalNitroPct = Math.min(100, this.rivalNitroPct + dt * 3.0);
        if (this.currentStats.hasNitro && this.rivalNitroPct > 72 && gap > 28) {
          this.rivalNitroTimer = 1.1 + Math.random() * 0.5;
        }
      }

      const rivalAccel = (3.1 + (this.currentStats.accel / 100) * 8.6) * (this.rivalNitroTimer > 0 ? 1.25 : 1.0);
      if (this.rivalSpeedMs < targetCruiseMs) {
        this.rivalSpeedMs = Math.min(targetCruiseMs, this.rivalSpeedMs + rivalAccel * dt);
      } else {
        this.rivalSpeedMs = THREE.MathUtils.damp(this.rivalSpeedMs, targetCruiseMs, 2.4, dt);
      }
      this.rivalDistM += this.rivalSpeedMs * dt;

      // Update 3D rival bike mesh & bobbing marker
      this.rivalRoot.position.set(this.rivalX, 0, relZ);
      this.rivalRoot.rotation.set(0, 0, this.rivalLean);
      this.rivalRoot.visible = relZ > -220 && relZ < 45;
      if (this.rivalMarker) {
        this.rivalMarker.position.y = 2.28 + Math.sin(this.elapsed * 5.2) * 0.14;
        this.rivalMarker.rotation.y += dt * 2.5;
      }
      const rivalSpin = -(this.rivalSpeedMs / (this.currentBike.dimensions.wheelRadius || 0.32)) * dt;
      this.builtRival.frontWheel.rotation.x += rivalSpin;
      this.builtRival.rearWheel.rotation.x += rivalSpin;

      // Update Checkered Finish Gantry position
      const finishRelZ = -(this.rivalFinishDistM - this.distanceM);
      this.finishGantry.position.set(0, 0, finishRelZ);
      this.finishGantry.visible = finishRelZ > -260 && finishRelZ < 30;

      // Check Duel Finish!
      if (!this.crashed && (this.distanceM >= this.rivalFinishDistM || this.rivalDistM >= this.rivalFinishDistM)) {
        const won = this.distanceM >= this.rivalDistM;
        if (won) soundEngine.playCash();
        this.triggerFinish(won ? 'rival_win' : 'rival_lose', won);
        return;
      }
    }

    // Subtle suspension / road vibration at speed
    const vibAmp = THREE.MathUtils.clamp((speedKmh - 30) / 180, 0, 1) * (nitroActive ? 0.014 : 0.008);
    const vibY = this.crashed ? 0 : Math.sin(this.elapsed * 42) * vibAmp;

    // Apply player bike transform
    this.playerRoot.position.set(this.playerX, vibY, 0);
    this.playerRoot.rotation.set(this.wheelieAngle, 0, this.leanAngle);
    if (this.builtBike) {
      this.builtBike.steerGroup.rotation.y = -this.leanAngle * 0.45;
      this.animateBikeAccents(dt, this.speedMs, nitroActive);
    }

    // Position headlight beam
    this.headlightBeam.position.set(this.playerX, 0.9, -0.7);
    this.headlightTarget.position.set(this.playerX, 0.1, -24);

    // Camera choreography: 1st-person cockpit vs 3rd-person chase
    const targetFov = (this.cameraMode === 'cockpit' ? 66 : 58) + THREE.MathUtils.clamp((speedKmh - 40) / 14, 0, 18) + (nitroActive ? 8 : 0);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
    this.camera.updateProjectionMatrix();

    let shakeX = 0;
    let shakeY = 0;
    if (this.crashShake > 0) {
      this.crashShake = Math.max(0, this.crashShake - dt * 1.4);
      shakeX = (Math.random() - 0.5) * this.crashShake * 0.45;
      shakeY = (Math.random() - 0.5) * this.crashShake * 0.35;
    }

    if (this.cameraMode === 'cockpit') {
      // Traffic Rider authentic handlebar cockpit view with dramatic wheelie lift & sky look-up
      const wheelieNorm = THREE.MathUtils.clamp(this.wheelieAngle / 0.40, 0, 1);
      const wheelieWobble = wheelieNorm > 0.1 ? Math.sin(this.elapsed * 8.2) * 0.018 * wheelieNorm : 0;
      this.camera.position.set(
        this.playerX + shakeX + wheelieWobble * 1.1,
        1.27 + this.wheelieAngle * 0.62 + vibY * 0.65 + shakeY,
        0.10 + wheelieNorm * 0.16
      );
      _tmpVec.set(
        this.playerX - this.leanAngle * 1.5,
        1.06 + this.wheelieAngle * 3.85 + wheelieWobble * 2.2,
        -18
      );
      this.camera.lookAt(_tmpVec);
      this.camera.rotation.z += this.leanAngle * 0.42 + wheelieWobble * 0.6;
    } else {
      // Dynamic 3rd-person chase cam to show off custom rims, exhaust, paint & underglow
      const camX = THREE.MathUtils.damp(this.camera.position.x, this.playerX * 0.92, 9, dt);
      this.camera.position.set(camX + shakeX, 1.62 + vibY * 0.4 + shakeY, 3.25 + (nitroActive ? 0.35 : 0));
      _tmpVec.set(this.playerX, 0.86, -12);
      this.camera.lookAt(_tmpVec);
    }

    // Callout timer
    if (this.calloutTimer > 0) {
      this.calloutTimer -= dt;
      if (this.calloutTimer <= 0) {
        this.calloutText = '';
        this.calloutSub = '';
      }
    }

    // Throttled HUD updates (~15Hz) so React stays buttery fast
    this.hudTimer += dt;
    if (this.hudTimer >= 0.065) {
      this.hudTimer = 0;
      this.emitHud();
    }
  }

  private getChallengeProgress(): number {
    const goalType = this.activeLevel?.goalType || this.activeChallenge?.goalType;
    if (!goalType) return 0;
    switch (goalType) {
      case 'distance': return this.distanceM;
      case 'overtakes': return this.overtakes;
      case 'nearmiss': return this.nearMisses;
      case 'speed': return this.topSpeedKmh;
      case 'wheelie': return this.wheelieTimeS;
      case 'wrongway': return this.wrongWayTimeS;
      case 'combo': return this.bestCombo;
    }
  }

  private getChallengeLabel(): string {
    const goalType = this.activeLevel?.goalType || this.activeChallenge?.goalType;
    const target = this.activeLevel?.targetValue ?? this.activeChallenge?.targetValue;
    if (!goalType || target === undefined) return '';
    const p = Math.min(target, this.getChallengeProgress());
    switch (goalType) {
      case 'distance': return `${(p / 1000).toFixed(2)} / ${(target / 1000).toFixed(2)} km`;
      case 'overtakes': return `${Math.floor(p)} / ${target} overtakes`;
      case 'nearmiss': return `${Math.floor(p)} / ${target} near miss`;
      case 'speed': return `${Math.floor(p)} / ${target} km/h`;
      case 'wheelie': return `${p.toFixed(1)} / ${target}s wheelie`;
      case 'wrongway': return `${p.toFixed(1)} / ${target}s wrong-way`;
      case 'combo': return `×${Math.floor(p)} / ×${target} combo`;
    }
  }

  private emitHud() {
    const speedKmh = this.speedMs * 3.6;
    const maxKmh = this.currentStats?.topSpeed || 120;
    const isCycle = this.currentBike?.archetype === 'cycle';
    const gear = isCycle ? 1 : Math.min(6, Math.max(1, Math.ceil((speedKmh / Math.max(1, maxKmh)) * 6)));
    const rpmPct = Math.min(1, ((speedKmh % (maxKmh / 5.5)) / (maxKmh / 5.5)) * 0.72 + (speedKmh / Math.max(1, maxKmh)) * 0.28);
    const activeTarget = this.activeLevel?.targetValue ?? this.activeChallenge?.targetValue ?? 0;

    this.callbacks.onHudUpdate({
      speedKmh: Math.round(speedKmh),
      maxSpeedKmh: maxKmh,
      rpmPct: isNaN(rpmPct) ? 0 : rpmPct,
      gear,
      score: Math.round(this.score),
      runCash: Math.round(this.runCash),
      distanceM: Math.round(this.distanceM),
      timeLeftS: Math.ceil(this.timeLeftS),
      bombHeatPct: Math.round(this.bombHeatPct),
      nitroPct: Math.round(this.nitroPct),
      nitroActive: this.nitroIntensity > 0.15,
      overtakes: this.overtakes,
      nearMisses: this.nearMisses,
      combo: this.combo,
      wrongWayActive: this.gameMode.twoWay && this.playerX < 0 && speedKmh > 35,
      wheelieActive: this.wheelieAngle > 0.09,
      challengeProgress: activeTarget > 0 ? this.getChallengeProgress() : 0,
      challengeTarget: activeTarget,
      challengeLabel: this.getChallengeLabel(),
      levelId: this.activeLevel?.id,
      levelTitle: this.activeLevel?.title,
      calloutText: this.calloutText,
      calloutSub: this.calloutSub,
      calloutId: this.calloutId,
      isNight: this.envSpec.isNight,
      cameraMode: this.cameraMode,
      muted: soundEngine.isMuted(),
      isPaused: this.paused,
      highSpeedActive: speedKmh >= 100,
      weatherMode: this.weatherMode,
      rivalActive: this.rivalActive,
      rivalWithTraffic: this.rivalWithTraffic,
      rivalGapM: this.rivalActive ? Math.round(this.distanceM - this.rivalDistM) : 0,
      rivalPosition: this.rivalActive ? (this.distanceM >= this.rivalDistM ? 1 : 2) : undefined,
      rivalFinishDistM: this.rivalActive ? this.rivalFinishDistM : undefined,
      revivePromptActive: this.revivePromptActive,
      reviveCostGems: 1 + this.revivesUsedThisRun,
      revivesUsedThisRun: this.revivesUsedThisRun,
      crashed: this.crashed,
    });
  }

  public reviveRun() {
    if (!this.crashed || this.runFinished) return;
    window.clearTimeout(this.reviveTimerId);
    this.crashed = false;
    this.revivePromptActive = false;
    this.revivesUsedThisRun += 1;
    this.invulnTimer = 3.2;
    this.crashShake = 0;

    // Clear nearby traffic around the player so respawn is guaranteed safe
    for (let i = this.traffic.length - 1; i >= 0; i--) {
      const t = this.traffic[i];
      if (t.z > -48 && t.z < 20) {
        this.trafficGroup.remove(t.mesh);
        this.traffic.splice(i, 1);
      }
    }
    this.playerX = LANE_CENTERS[2];
    this.playerVelX = 0;
    this.leanAngle = 0;
    this.wheelieAngle = 0;
    this.controls.analogSteer = 0;
    this.speedMs = Math.max(18, (this.currentStats.topSpeed * 0.55) / 3.6);
    this.showCallout('RESPAWNED!', '3s Shield Active');
    soundEngine.startEngine(this.currentBike.soundProfile);
    if (this.weatherMode === 'rain' && this.currentMapBiome !== 'tunnel') {
      soundEngine.startRain();
    }
    this.emitHud();
  }

  public declineRevive() {
    if (this.runFinished) return;
    window.clearTimeout(this.reviveTimerId);
    this.revivePromptActive = false;
    this.triggerFinish('crash');
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    if (this.modeState === 'playing') {
      this.updateHighway(dt);
    } else {
      this.updateGarage(dt);
    }

    // Use single-pass chromatic aberration + radial motion blur shader during nitro boost (skipped on Low quality)
    if (
      this.modeState === 'playing' &&
      this.graphicsQuality !== 'low' &&
      this.nitroIntensity > 0.008 &&
      this.postTarget &&
      this.postMat
    ) {
      this.postMat.uniforms.uIntensity.value = this.nitroIntensity;
      this.postMat.uniforms.uTime.value = this.elapsed;
      this.renderer.setRenderTarget(this.postTarget);
      this.renderer.render(this.scene, this.camera);
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.postScene, this.postCamera);
    } else {
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.scene, this.camera);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private onPointerDown = (e: PointerEvent) => {
    if (this.modeState === 'playing') return;
    this.isDragging = true;
    this.garageAutoSpin = false;
    this.dragLastX = e.clientX;
    this.dragLastY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.isDragging || this.modeState === 'playing') return;
    const dx = e.clientX - this.dragLastX;
    const dy = e.clientY - this.dragLastY;
    this.dragLastX = e.clientX;
    this.dragLastY = e.clientY;
    this.garageTargetYaw -= dx * 0.009;
    this.garageTargetPitch = THREE.MathUtils.clamp(this.garageTargetPitch + dy * 0.006, 0.05, 0.92);
  };

  private onPointerUp = () => {
    this.isDragging = false;
  };

  public getGraphicsQuality(): GraphicsQuality {
    return this.graphicsQuality;
  }

  private getTargetPixelRatio(quality: GraphicsQuality): number {
    const dpr = window.devicePixelRatio || 1;
    if (quality === 'low') {
      // Noticeably lower render resolution for maximum FPS on mobile & low-end PCs
      return Math.max(0.55, Math.min(0.75, dpr * 0.55));
    }
    if (this.isSoftwareGl) return 1;
    if (quality === 'ultra') return Math.min(dpr, 2.0);
    return Math.min(dpr, 1.35);
  }

  public setGraphicsQuality(quality: GraphicsQuality) {
    this.graphicsQuality = quality;
    if (this.disposed) return;

    const targetRatio = this.getTargetPixelRatio(quality);
    this.renderer.setPixelRatio(targetRatio);

    if (quality === 'low') {
      this.renderer.shadowMap.enabled = false;
      this.keyLight.castShadow = false;
      this.renderer.toneMappingExposure = 1.15;
      this.scene.environmentIntensity = 0.72;
      this.camera.far = 280;
    } else if (quality === 'ultra') {
      const enableShadows = !this.isSoftwareGl;
      this.renderer.shadowMap.enabled = enableShadows;
      this.keyLight.castShadow = enableShadows;
      if (enableShadows && this.keyLight.shadow.mapSize.x !== 2048) {
        this.keyLight.shadow.mapSize.set(2048, 2048);
        this.keyLight.shadow.map?.dispose();
        this.keyLight.shadow.map = null;
      }
      this.renderer.toneMappingExposure = 1.34;
      this.scene.environmentIntensity = 1.32;
      this.camera.far = 560;
    } else {
      const enableShadows = !this.isSoftwareGl;
      this.renderer.shadowMap.enabled = enableShadows;
      this.keyLight.castShadow = enableShadows;
      if (enableShadows && this.keyLight.shadow.mapSize.x !== 1024) {
        this.keyLight.shadow.mapSize.set(1024, 1024);
        this.keyLight.shadow.map?.dispose();
        this.keyLight.shadow.map = null;
      }
      this.renderer.toneMappingExposure = 1.24;
      this.scene.environmentIntensity = 1.05;
      this.camera.far = 420;
    }

    this.camera.updateProjectionMatrix();
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h);
    if (this.postTarget) {
      const dSize = new THREE.Vector2();
      this.renderer.getDrawingBufferSize(dSize);
      this.postTarget.setSize(Math.max(1, dSize.x), Math.max(1, dSize.y));
    }
  }

  private onResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.getTargetPixelRatio(this.graphicsQuality));
    this.renderer.setSize(w, h);
    if (this.postTarget) {
      const dSize = new THREE.Vector2();
      this.renderer.getDrawingBufferSize(dSize);
      this.postTarget.setSize(Math.max(1, dSize.x), Math.max(1, dSize.y));
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.clearTimeout(this.reviveTimerId);
    soundEngine.stopEngine();
    soundEngine.stopRain();

    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('resize', this.onResize);

    if (this.builtBike) this.builtBike.dispose();
    if (this.standingRiderBuilt) this.standingRiderBuilt.dispose();
    if (this.postTarget) this.postTarget.dispose();
    if (this.postMat) this.postMat.dispose();
    this.clearCustomCarModels();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

export { CAREER_CHALLENGES };
