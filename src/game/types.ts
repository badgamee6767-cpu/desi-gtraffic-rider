export type BikeArchetype =
  | 'cycle'
  | 'cd70'
  | 'rp70'
  | 'cd70dream'
  | 'pridor'
  | 'us125'
  | 'cg125'
  | 'gd110s'
  | 'cg125se'
  | 'cb125f'
  | 'yb125z'
  | 'ybr125g'
  | 'gs150'
  | 'gr150'
  | 'cb150f'
  | 'tnt150'
  | 'r3'
  | 'r15v4'
  | 'gsxr150'
  | 'yamaha_e01'
  | 'ninja400'
  | 'duke390'
  | 's1000rr'
  | 'panigale_v4';

export type ModCategoryId =
  | 'rims'
  | 'paint'
  | 'decals'
  | 'exhaust'
  | 'headlight'
  | 'handlebar'
  | 'seat'
  | 'engine'
  | 'fender'
  | 'tires'
  | 'underglow'
  | 'rear';

export type GarageFocusZone =
  | 'hero'
  | 'wheels'
  | 'tank'
  | 'exhaust'
  | 'front'
  | 'cockpit'
  | 'seat'
  | 'engine'
  | 'under'
  | 'rear'
  | 'rider';

export interface StatBonus {
  speed: number; // km/h bonus
  accel: number; // 0..30 bonus
  handling: number; // 0..25 bonus
  braking: number; // 0..25 bonus
  beauty: number; // 0..50 beauty rating bonus
}

export interface ModItem {
  id: string;
  category: ModCategoryId;
  name: string;
  subtitle: string;
  price: number;
  rarity: 'Stock' | 'Street' | 'Custom' | 'Pro' | 'Luxury' | 'Legend';
  bonus: StatBonus;
  // Visual parameters consumed directly by bikeBuilder.ts
  swatch: string;
  swatch2?: string;
  styleTag: string;
  exhaustPitch?: number; // multiplier for Web Audio sound
  hasNitro?: boolean;
  glowColor?: string;
}

export interface ModCategoryMeta {
  id: ModCategoryId;
  label: string;
  shortLabel: string;
  focus: GarageFocusZone;
}

export interface BikeSpec {
  id: string;
  archetype: BikeArchetype;
  name: string;
  brand: string;
  ccLabel: string;
  tagline: string;
  price: number;
  defaultPaintId: string;
  defaultRimId: string;
  baseStats: {
    topSpeed: number; // km/h
    accel: number; // 1..100
    handling: number; // 1..100
    braking: number; // 1..100
    beauty: number; // 1..100
  };
  dimensions: {
    wheelRadius: number;
    wheelWidth: number;
    wheelbase: number;
    seatHeight: number;
    tankLength: number;
    tankWidth: number;
    tankHeight: number;
    handleWidth: number;
    hasFairing: boolean;
    hasAdventureCowl: boolean;
    dualExhaust: boolean;
    dualGauges: boolean;
  };
  soundProfile: 'cycle' | 'cd70' | 'cg125' | 'ybr' | 'gs150' | 'sport' | 'electric';
  stockColor: string;
  stockAccent: string;
}

export type BikeLoadout = Record<ModCategoryId, string>;

export type GameModeId =
  | 'oneway'
  | 'twoway'
  | 'rival'
  | 'timetrial'
  | 'career'
  | 'freeride'
  | 'speedbomb';

export type EnvironmentId = 'day' | 'sunset' | 'night';

export type MapBiomeId =
  | 'random'
  | 'plains'
  | 'city'
  | 'industrial'
  | 'desert'
  | 'mountain'
  | 'winter'
  | 'tunnel';

export interface MapBiomeSpec {
  id: MapBiomeId;
  name: string;
  subtitle: string;
  accent: string;
  skyTop?: string;
  skyBottom?: string;
  fogColor?: string;
}

export type CameraMode = 'cockpit' | 'chase';

export type WeatherMode = 'clear' | 'rain' | 'fog' | 'snow';

export type GraphicsQuality = 'low' | 'high' | 'ultra';

export type SteeringMode = 'buttons' | 'tilt' | 'swipe' | 'combo';

export type RiderHelmetStyle = 'fullface' | 'openface' | 'none';

export interface RiderCustomization {
  skinTone: string;
  hairColor: string;
  jacketColor: string;
  jacketAccent: string;
  helmetStyle: RiderHelmetStyle;
  helmetColor: string;
}

export interface GameModeSpec {
  id: GameModeId;
  name: string;
  subtitle: string;
  rewardMult: number;
  twoWay: boolean;
  hasTimer: boolean;
  hasBomb: boolean;
  noCrash: boolean;
  accent: string;
}

export interface EnvironmentSpec {
  id: EnvironmentId;
  name: string;
  subtitle: string;
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  ambientSky: string;
  ambientGround: string;
  sunColor: string;
  sunIntensity: number;
  ambientIntensity: number;
  isNight: boolean;
}

export interface CareerChallenge {
  id: string;
  title: string;
  description: string;
  mode: GameModeId;
  env: EnvironmentId;
  goalType: 'distance' | 'overtakes' | 'nearmiss' | 'speed' | 'wheelie' | 'wrongway';
  targetValue: number;
  timeLimit?: number; // seconds (0/undefined = no strict timer)
  rewardCash: number;
  requireCycle?: boolean;
  difficulty: 'Easy' | 'Medium' | 'Hard' | 'Pro';
}

export type LevelGoalType =
  | 'distance'
  | 'overtakes'
  | 'nearmiss'
  | 'speed'
  | 'wheelie'
  | 'wrongway'
  | 'combo';

export interface LevelSpec {
  id: number;
  title: string;
  description: string;
  goalType: LevelGoalType;
  targetValue: number;
  timeLimitS: number; // 0 = no strict timer
  mode: GameModeId;
  env: EnvironmentId;
  map: Exclude<MapBiomeId, 'random'>;
  rewardCash: number;
  trafficDensity: number;
  isMilestone: boolean;
}

export interface SaveData {
  cash: number;
  gems?: number;
  ownedBikes: string[];
  selectedBikeId: string;
  // bikeId -> category -> list of owned mod item ids
  ownedMods: Record<string, string[]>;
  // bikeId -> equipped loadout
  equippedMods: Record<string, BikeLoadout>;
  completedChallenges: string[];
  highestUnlockedLevel?: number;
  levelStars?: Record<number, number>;
  highScores: Record<GameModeId, number>;
  bestDistanceKm: number;
  totalOvertakes: number;
  totalDistanceKm?: number;
  totalNearMisses?: number;
  totalWheelieS?: number;
  totalWeatherDistanceKm?: number;
  topSpeedRecordKmh?: number;
  totalDailySpins?: number;
  duelWins?: number;
  duelLosses?: number;
  totalRevivesUsed?: number;
  claimedTrophies?: string[];
  muted: boolean;
  cameraMode: CameraMode;
  isAdmin?: boolean;
  lastDailySpinAt?: number;
  weatherMode?: WeatherMode;
  graphicsQuality?: GraphicsQuality;
  steeringMode?: SteeringMode;
  tiltSensitivity?: number;
  autoGas?: boolean;
  riderCustomization?: RiderCustomization;
}

export interface RunResult {
  mode: GameModeId;
  env: EnvironmentId;
  reason: 'crash' | 'timeup' | 'bomb' | 'goal_complete' | 'rival_win' | 'rival_lose' | 'quit';
  rivalWithTraffic?: boolean;
  rivalWon?: boolean;
  rivalGapM?: number;
  challengeId?: string;
  challengeCompleted: boolean;
  levelId?: number;
  levelCompleted?: boolean;
  levelStarsEarned?: number;
  nextLevelId?: number;
  score: number;
  distanceM: number;
  topSpeedKmh: number;
  overtakes: number;
  nearMisses: number;
  bestCombo: number;
  wheelieTimeS: number;
  wrongWayTimeS: number;
  distanceCash: number;
  nearMissCash: number;
  speedCash: number;
  wrongWayCash: number;
  wheelieCash: number;
  goalCash: number;
  beautyBonusCash: number;
  totalCash: number;
  gemsEarned?: number;
  isNewRecord: boolean;
}

export interface HudSnapshot {
  speedKmh: number;
  maxSpeedKmh: number;
  rpmPct: number;
  gear: number;
  score: number;
  runCash: number;
  distanceM: number;
  timeLeftS: number;
  bombHeatPct: number; // 0..100
  nitroPct: number; // 0..100
  nitroActive?: boolean;
  overtakes: number;
  nearMisses: number;
  combo: number;
  wrongWayActive: boolean;
  wheelieActive: boolean;
  challengeProgress: number;
  challengeTarget: number;
  challengeLabel: string;
  levelId?: number;
  levelTitle?: string;
  calloutText: string;
  calloutSub: string;
  calloutId: number;
  isNight: boolean;
  cameraMode: CameraMode;
  muted: boolean;
  isPaused: boolean;
  highSpeedActive: boolean;
  weatherMode?: WeatherMode;
  rivalActive?: boolean;
  rivalWithTraffic?: boolean;
  rivalGapM?: number;
  rivalPosition?: 1 | 2;
  rivalFinishDistM?: number;
  revivePromptActive?: boolean;
  reviveCostGems?: number;
  revivesUsedThisRun?: number;
  crashed?: boolean;
}
