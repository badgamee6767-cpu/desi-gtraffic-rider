import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Gem, Gift, KeyRound, ListOrdered, Play, Settings, ShieldCheck, Trophy, User, Volume2, VolumeX, Wrench, X } from 'lucide-react';
import { DailyWheelModal } from './components/DailyWheelModal';
import { GaragePanel, GarageStudioTab } from './components/GaragePanel';
import { HudOverlay } from './components/HudOverlay';
import { LevelsModal } from './components/LevelsModal';
import { PlayModeModal } from './components/PlayModeModal';
import { computePlayerRank, ProfileModal } from './components/ProfileModal';
import { ResultModal } from './components/ResultModal';
import { ReviveModal } from './components/ReviveModal';
import { RotatePrompt } from './components/RotatePrompt';
import { SettingsModal } from './components/SettingsModal';
import { TrophiesModal } from './components/TrophiesModal';
import { useMobileControls } from './hooks/useMobileControls';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { isMobileDevice, releaseWakeLock, requestWakeLock } from './game/mobileUtils';
import { countClaimableTrophies } from './game/achievements';
import { soundEngine } from './game/audio';
import { DEFAULT_RIDER } from './game/bikeBuilder';
import { getBikeClassAccent, getBikeClassLabel } from './game/bikeMods';
import {
  BIKES,
  CAREER_CHALLENGES,
  computeBikeStats,
  formatRs,
  GAME_MODES,
  getDefaultLoadout,
} from './game/catalog';
import { DailySpinOutcome, formatSpinCooldown, getSpinCooldownMs } from './game/dailyWheel';
import { ActiveControls, GameEngine } from './game/gameEngine';
import { LEVEL_MAP } from './game/levels';
import {
  BikeLoadout,
  BikeSpec,
  CameraMode,
  CareerChallenge,
  EnvironmentId,
  GameModeId,
  GarageFocusZone,
  GraphicsQuality,
  HudSnapshot,
  LevelSpec,
  MapBiomeId,
  ModCategoryId,
  ModItem,
  RiderCustomization,
  RunResult,
  SaveData,
  SteeringMode,
  WeatherMode,
} from './game/types';

const SAVE_KEY = 'desi_highway_rider_v1';
const ADMIN_CODE = 'allah aik hai';
const ADMIN_CASH = 999999999;

type ScreenState = 'menu' | 'garage' | 'playselect' | 'levels' | 'playing';

function createInitialSave(): SaveData {
  const cd70 = BIKES.find((b) => b.id === 'honda_cd70')!;
  const cycle = BIKES.find((b) => b.id === 'sohrab_cycle')!;
  return {
    cash: 8000,
    gems: 2,
    ownedBikes: [cd70.id, cycle.id],
    selectedBikeId: cd70.id,
    ownedMods: {
      [cd70.id]: Object.values(getDefaultLoadout(cd70)),
      [cycle.id]: Object.values(getDefaultLoadout(cycle)),
    },
    equippedMods: {
      [cd70.id]: getDefaultLoadout(cd70),
      [cycle.id]: getDefaultLoadout(cycle),
    },
    completedChallenges: [],
    highScores: {
      oneway: 0,
      twoway: 0,
      timetrial: 0,
      career: 0,
      speedbomb: 0,
      rival: 0,
      freeride: 0,
    },
    bestDistanceKm: 0,
    totalOvertakes: 0,
    totalDistanceKm: 0,
    totalNearMisses: 0,
    totalWheelieS: 0,
    totalWeatherDistanceKm: 0,
    topSpeedRecordKmh: 0,
    totalDailySpins: 0,
    claimedTrophies: [],
    muted: false,
    cameraMode: 'cockpit',
    weatherMode: 'clear',
    graphicsQuality: isMobileDevice() ? 'low' : 'high',
    steeringMode: isMobileDevice() ? 'combo' : 'buttons',
    tiltSensitivity: 1.15,
    autoGas: false,
    highestUnlockedLevel: 1,
    levelStars: {},
    duelWins: 0,
    duelLosses: 0,
    totalRevivesUsed: 0,
    riderCustomization: { ...DEFAULT_RIDER },
  };
}

function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return createInitialSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const base = createInitialSave();
    return {
      ...base,
      ...parsed,
      ownedBikes: Array.isArray(parsed.ownedBikes) && parsed.ownedBikes.length > 0 ? parsed.ownedBikes : base.ownedBikes,
      ownedMods: { ...base.ownedMods, ...(parsed.ownedMods || {}) },
      equippedMods: { ...base.equippedMods, ...(parsed.equippedMods || {}) },
      highScores: { ...base.highScores, ...(parsed.highScores || {}) },
      completedChallenges: Array.isArray(parsed.completedChallenges) ? parsed.completedChallenges : [],
      highestUnlockedLevel: Math.max(1, Math.min(100, parsed.highestUnlockedLevel || 1)),
      levelStars: parsed.levelStars && typeof parsed.levelStars === 'object' ? parsed.levelStars : {},
      claimedTrophies: Array.isArray(parsed.claimedTrophies) ? parsed.claimedTrophies : [],
      totalDistanceKm: typeof parsed.totalDistanceKm === 'number' ? parsed.totalDistanceKm : parsed.bestDistanceKm || 0,
      totalNearMisses: typeof parsed.totalNearMisses === 'number' ? parsed.totalNearMisses : 0,
      totalWheelieS: typeof parsed.totalWheelieS === 'number' ? parsed.totalWheelieS : 0,
      totalWeatherDistanceKm: typeof parsed.totalWeatherDistanceKm === 'number' ? parsed.totalWeatherDistanceKm : 0,
      topSpeedRecordKmh: typeof parsed.topSpeedRecordKmh === 'number' ? parsed.topSpeedRecordKmh : 0,
      totalDailySpins: typeof parsed.totalDailySpins === 'number' ? parsed.totalDailySpins : (parsed.lastDailySpinAt ? 1 : 0),
      gems: typeof parsed.gems === 'number' ? Math.max(0, parsed.gems) : base.gems,
      duelWins: typeof parsed.duelWins === 'number' ? parsed.duelWins : 0,
      duelLosses: typeof parsed.duelLosses === 'number' ? parsed.duelLosses : 0,
      totalRevivesUsed: typeof parsed.totalRevivesUsed === 'number' ? parsed.totalRevivesUsed : 0,
      weatherMode:
        parsed.weatherMode === 'rain' ||
        parsed.weatherMode === 'fog' ||
        parsed.weatherMode === 'snow' ||
        parsed.weatherMode === 'clear'
          ? parsed.weatherMode
          : 'clear',
      graphicsQuality:
        parsed.graphicsQuality === 'low' ||
        parsed.graphicsQuality === 'high' ||
        parsed.graphicsQuality === 'ultra'
          ? parsed.graphicsQuality
          : base.graphicsQuality,
      steeringMode:
        parsed.steeringMode === 'buttons' ||
        parsed.steeringMode === 'tilt' ||
        parsed.steeringMode === 'swipe' ||
        parsed.steeringMode === 'combo'
          ? parsed.steeringMode
          : base.steeringMode,
      tiltSensitivity:
        typeof parsed.tiltSensitivity === 'number' && !Number.isNaN(parsed.tiltSensitivity)
          ? Math.max(0.6, Math.min(2.0, parsed.tiltSensitivity))
          : base.tiltSensitivity,
      autoGas: typeof parsed.autoGas === 'boolean' ? parsed.autoGas : base.autoGas,
      riderCustomization: parsed.riderCustomization
        ? { ...DEFAULT_RIDER, ...parsed.riderCustomization }
        : { ...DEFAULT_RIDER },
    };
  } catch {
    return createInitialSave();
  }
}

const EMPTY_HUD: HudSnapshot = {
  speedKmh: 0,
  maxSpeedKmh: 108,
  rpmPct: 0,
  gear: 1,
  score: 0,
  runCash: 0,
  distanceM: 0,
  timeLeftS: 100,
  bombHeatPct: 0,
  nitroPct: 100,
  overtakes: 0,
  nearMisses: 0,
  combo: 0,
  wrongWayActive: false,
  wheelieActive: false,
  challengeProgress: 0,
  challengeTarget: 0,
  challengeLabel: '',
  calloutText: '',
  calloutSub: '',
  calloutId: 0,
  isNight: false,
  cameraMode: 'cockpit',
  muted: false,
  isPaused: false,
  highSpeedActive: false,
  weatherMode: 'clear',
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [screen, setScreen] = useState<ScreenState>('menu');
  const [viewingBikeId, setViewingBikeId] = useState<string>(() => loadSave().selectedBikeId);
  const [previewLoadout, setPreviewLoadout] = useState<BikeLoadout>(() => {
    const s = loadSave();
    const b = BIKES.find((x) => x.id === s.selectedBikeId) || BIKES[1];
    return s.equippedMods[b.id] || getDefaultLoadout(b);
  });
  const [hud, setHud] = useState<HudSnapshot>(EMPTY_HUD);
  const [lastResult, setLastResult] = useState<RunResult | null>(null);
  const [activeRunMeta, setActiveRunMeta] = useState<{
    mode: GameModeId;
    env: EnvironmentId;
    challenge: CareerChallenge | null;
    map: MapBiomeId;
    level: LevelSpec | null;
    rivalWithTraffic?: boolean;
  }>({ mode: 'oneway', env: 'day', challenge: null, map: 'random', level: null, rivalWithTraffic: true });
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number>(0);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [adminInput, setAdminInput] = useState('');
  const [adminError, setAdminError] = useState('');
  const [wheelModalOpen, setWheelModalOpen] = useState(false);
  const [trophiesModalOpen, setTrophiesModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [garageInitialTab, setGarageInitialTab] = useState<GarageStudioTab>('showroom');
  const [menuNowMs, setMenuNowMs] = useState(() => Date.now());
  const isOnline = useOnlineStatus();

  const saveRef = useRef(save);
  saveRef.current = save;
  const screenRef = useRef(screen);
  screenRef.current = screen;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  // Persist save state
  useEffect(() => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } catch {
      // ignore storage quota errors
    }
  }, [save]);

  // Live 1-second tick for the menu Daily Spin cooldown badge
  useEffect(() => {
    if (screen !== 'menu') return;
    const id = window.setInterval(() => setMenuNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [screen]);

  const activeSteeringMode: SteeringMode = save.steeringMode || 'buttons';
  const activeTiltSensitivity = save.tiltSensitivity ?? 1.15;
  const activeAutoGas = Boolean(save.autoGas);
  const mobileSteerActive =
    screen === 'playing' && !hud.isPaused && !hud.revivePromptActive && !lastResult && !settingsModalOpen;

  const handleAnalogSteerChange = useCallback((analogSteer: number) => {
    engineRef.current?.setControls({ analogSteer });
  }, []);

  const mobileControls = useMobileControls({
    active: mobileSteerActive,
    steeringMode: activeSteeringMode,
    sensitivity: activeTiltSensitivity,
    onSteerChange: handleAnalogSteerChange,
  });

  // Keep screen awake during active highway runs on mobile
  useEffect(() => {
    if (screen === 'playing' && !hud.isPaused && !lastResult) {
      requestWakeLock();
      return () => {
        releaseWakeLock();
      };
    }
    releaseWakeLock();
  }, [screen, hud.isPaused, lastResult]);

  // Keep autoGas synced with GameEngine
  useEffect(() => {
    engineRef.current?.setControls({ autoGas: activeAutoGas });
  }, [activeAutoGas]);

  const dailySpinCooldownMs = getSpinCooldownMs(save.lastDailySpinAt, menuNowMs);
  const dailySpinReady = dailySpinCooldownMs <= 0;
  const claimableTrophyCount = useMemo(() => countClaimableTrophies(save), [save]);
  const playerRank = useMemo(() => computePlayerRank(save), [save]);

  const viewingBike = useMemo(
    () => BIKES.find((b) => b.id === viewingBikeId) || BIKES[1],
    [viewingBikeId]
  );
  const activeBike = useMemo(
    () => BIKES.find((b) => b.id === save.selectedBikeId) || BIKES[1],
    [save.selectedBikeId]
  );
  const activeLoadout = useMemo(
    () => save.equippedMods[activeBike.id] || getDefaultLoadout(activeBike),
    [save.equippedMods, activeBike]
  );
  const activeStats = useMemo(
    () => computeBikeStats(activeBike, activeLoadout),
    [activeBike, activeLoadout]
  );

  // Mount Three.js engine once
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    soundEngine.setMuted(saveRef.current.muted);

    const engine = new GameEngine(el, {
      onHudUpdate: (nextHud) => {
        setHud(nextHud);
      },
      onRunFinish: (res) => {
        const prevStars = res.levelId ? (saveRef.current.levelStars?.[res.levelId] || 0) : 0;
        const isReplayClear = Boolean(res.levelCompleted && res.levelId && prevStars > 0);
        const adjustedGoalCash = isReplayClear ? Math.round(res.goalCash * 0.3) : res.goalCash;
        const adjustedTotalCash = res.totalCash - res.goalCash + adjustedGoalCash;
        const finalResult: RunResult = isReplayClear
          ? { ...res, goalCash: adjustedGoalCash, totalCash: adjustedTotalCash }
          : res;

        setLastResult(finalResult);
        setSave((prev) => {
          const nextCompleted =
            res.challengeCompleted && res.challengeId && !prev.completedChallenges.includes(res.challengeId)
              ? [...prev.completedChallenges, res.challengeId]
              : prev.completedChallenges;
          const nextHighestLevel =
            res.levelCompleted && res.levelId
              ? Math.min(100, Math.max(prev.highestUnlockedLevel || 1, res.levelId + 1))
              : prev.highestUnlockedLevel || 1;
          const prevLvlStars = res.levelId ? (prev.levelStars?.[res.levelId] || 0) : 0;
          const nextLevelStars =
            res.levelCompleted && res.levelId
              ? {
                  ...(prev.levelStars || {}),
                  [res.levelId]: Math.max(prevLvlStars, res.levelStarsEarned || 1),
                }
              : prev.levelStars || {};
          const prevBest = prev.highScores[res.mode] || 0;
          const earnedGems = res.gemsEarned || 0;
          const isDuel = res.mode === 'rival';
          return {
            ...prev,
            cash: prev.isAdmin ? ADMIN_CASH : prev.cash + adjustedTotalCash,
            gems: prev.isAdmin ? Math.max(prev.gems || 0, 999) : (prev.gems || 0) + earnedGems,
            duelWins: (prev.duelWins || 0) + (isDuel && res.rivalWon ? 1 : 0),
            duelLosses: (prev.duelLosses || 0) + (isDuel && res.rivalWon === false ? 1 : 0),
            completedChallenges: nextCompleted,
            highestUnlockedLevel: nextHighestLevel,
            levelStars: nextLevelStars,
            highScores: {
              ...prev.highScores,
              [res.mode]: Math.max(prevBest, res.score),
            },
            bestDistanceKm: Math.max(prev.bestDistanceKm, res.distanceM / 1000),
            totalOvertakes: prev.totalOvertakes + res.overtakes,
            totalDistanceKm: (prev.totalDistanceKm ?? prev.bestDistanceKm ?? 0) + res.distanceM / 1000,
            totalNearMisses: (prev.totalNearMisses || 0) + res.nearMisses,
            totalWheelieS: (prev.totalWheelieS || 0) + res.wheelieTimeS,
            totalWeatherDistanceKm:
              (prev.totalWeatherDistanceKm || 0) +
              (engine.getWeatherMode() === 'rain' ||
              engine.getWeatherMode() === 'fog' ||
              engine.getWeatherMode() === 'snow'
                ? res.distanceM / 1000
                : 0),
            topSpeedRecordKmh: Math.max(prev.topSpeedRecordKmh || 0, res.topSpeedKmh),
          };
        });
      },
    });

    const initBike = BIKES.find((b) => b.id === saveRef.current.selectedBikeId) || BIKES[1];
    const initLoadout = saveRef.current.equippedMods[initBike.id] || getDefaultLoadout(initBike);
    engine.setCameraMode(saveRef.current.cameraMode);
    engine.setWeatherMode(saveRef.current.weatherMode || 'clear');
    engine.setGraphicsQuality(saveRef.current.graphicsQuality || (isMobileDevice() ? 'low' : 'high'));
    engine.setControls({ autoGas: Boolean(saveRef.current.autoGas), analogSteer: 0 });
    engine.setRiderCustomization(saveRef.current.riderCustomization || DEFAULT_RIDER);
    engine.setBikeAndLoadout(initBike, initLoadout);
    engine.setSceneMode('menu');
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Keyboard controls for gameplay
  useEffect(() => {
    const handleKey = (e: KeyboardEvent, down: boolean) => {
      const eng = engineRef.current;
      if (!eng) return;
      if (screenRef.current !== 'playing') return;

      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      const patch: Partial<ActiveControls> = {};
      if (code === 'ArrowUp' || code === 'KeyW') patch.throttle = down;
      if (code === 'ArrowDown' || code === 'KeyS') patch.brake = down;
      if (code === 'ArrowLeft' || code === 'KeyA') patch.left = down;
      if (code === 'ArrowRight' || code === 'KeyD') patch.right = down;
      if (code === 'ShiftLeft' || code === 'ShiftRight') patch.wheelie = down;
      if (code === 'Space') patch.nitro = down;

      if (Object.keys(patch).length > 0) {
        eng.setControls(patch);
      }

      if (down) {
        if (code === 'KeyC') {
          const next: CameraMode = eng.getCameraMode() === 'cockpit' ? 'chase' : 'cockpit';
          eng.setCameraMode(next);
          setSave((prev) => ({ ...prev, cameraMode: next }));
        } else if (code === 'KeyE') {
          const order: WeatherMode[] = ['clear', 'rain', 'fog', 'snow'];
          const cur = eng.getWeatherMode();
          const next = order[(order.indexOf(cur) + 1) % order.length];
          eng.setWeatherMode(next);
          setSave((prev) => ({ ...prev, weatherMode: next }));
          setHud((prev) => ({ ...prev, weatherMode: next }));
          soundEngine.playClick();
          showToast(
            next === 'rain'
              ? 'Monsoon Rain ON'
              : next === 'fog'
              ? 'Dense Fog ON'
              : next === 'snow'
              ? 'Snowfall ON'
              : 'Clear Weather'
          );
        } else if (code === 'KeyH') {
          eng.honk();
        } else if (code === 'Escape' || code === 'KeyP') {
          setHud((prev) => {
            const np = !prev.isPaused;
            eng.setPaused(np);
            return { ...prev, isPaused: np };
          });
        }
      }
    };

    const onDown = (e: KeyboardEvent) => handleKey(e, true);
    const onUp = (e: KeyboardEvent) => handleKey(e, false);
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [showToast]);

  const syncBikeToEngine = useCallback((bike: BikeSpec, loadout: BikeLoadout) => {
    engineRef.current?.setBikeAndLoadout(bike, loadout);
  }, []);

  const handleRiderChange = useCallback((next: RiderCustomization) => {
    soundEngine.playClick();
    setSave((prev) => ({ ...prev, riderCustomization: next }));
    engineRef.current?.setRiderCustomization(next);
  }, []);

  const handleRiderModeChange = useCallback((active: boolean) => {
    engineRef.current?.setGarageRiderVisible(active);
  }, []);

  const handleOpenGarage = (initialTab: GarageStudioTab = 'showroom') => {
    soundEngine.playClick();
    const b = activeBike;
    const eq = save.equippedMods[b.id] || getDefaultLoadout(b);
    setViewingBikeId(b.id);
    setPreviewLoadout(eq);
    setGarageInitialTab(initialTab);
    syncBikeToEngine(b, eq);
    engineRef.current?.setSceneMode('garage');
    engineRef.current?.setGarageFocus(initialTab === 'rider' ? 'rider' : 'wheels');
    engineRef.current?.setGarageRiderVisible(initialTab === 'rider');
    setScreen('garage');
  };

  const handleBackMenu = () => {
    soundEngine.playClick();
    setLastResult(null);
    engineRef.current?.setGarageRiderVisible(false);
    syncBikeToEngine(activeBike, activeLoadout);
    engineRef.current?.setSceneMode('menu');
    setScreen('menu');
  };

  const handleSelectBikeInGarage = (bikeId: string) => {
    soundEngine.playClick();
    const bike = BIKES.find((b) => b.id === bikeId)!;
    const eq = save.equippedMods[bike.id] || getDefaultLoadout(bike);
    setViewingBikeId(bike.id);
    setPreviewLoadout(eq);
    syncBikeToEngine(bike, eq);
    if (save.ownedBikes.includes(bike.id)) {
      setSave((prev) => ({ ...prev, selectedBikeId: bike.id }));
    }
  };

  const handleBuyBike = (bike: BikeSpec) => {
    if (save.ownedBikes.includes(bike.id)) return;
    if (!save.isAdmin && save.cash < bike.price) {
      showToast('Not enough cash!');
      return;
    }
    soundEngine.playCash();
    const defLoadout = getDefaultLoadout(bike);
    setSave((prev) => ({
      ...prev,
      cash: prev.isAdmin ? ADMIN_CASH : prev.cash - bike.price,
      ownedBikes: [...prev.ownedBikes, bike.id],
      selectedBikeId: bike.id,
      ownedMods: { ...prev.ownedMods, [bike.id]: Object.values(defLoadout) },
      equippedMods: { ...prev.equippedMods, [bike.id]: defLoadout },
    }));
    setPreviewLoadout(defLoadout);
    syncBikeToEngine(bike, defLoadout);
    showToast(`${bike.name} unlocked!`);
  };

  const handleCategoryChange = (_cat: ModCategoryId, focus: GarageFocusZone) => {
    soundEngine.playClick();
    engineRef.current?.setGarageFocus(focus);
  };

  const handlePreviewMod = (item: ModItem) => {
    soundEngine.playClick();
    const next = { ...previewLoadout, [item.category]: item.id };
    setPreviewLoadout(next);
    syncBikeToEngine(viewingBike, next);
  };

  const handlePurchaseOrEquipMod = (item: ModItem) => {
    const ownedList = save.ownedMods[viewingBike.id] || [];
    const isOwned = item.price === 0 || ownedList.includes(item.id);

    if (!isOwned) {
      if (!save.isAdmin && save.cash < item.price) {
        showToast(`Need ${formatRs(item.price - save.cash)} more`);
        return;
      }
      soundEngine.playCash();
      setSave((prev) => {
        const curEq = prev.equippedMods[viewingBike.id] || getDefaultLoadout(viewingBike);
        const curOwned = prev.ownedMods[viewingBike.id] || [];
        return {
          ...prev,
          cash: prev.isAdmin ? ADMIN_CASH : prev.cash - item.price,
          ownedMods: {
            ...prev.ownedMods,
            [viewingBike.id]: [...curOwned, item.id],
          },
          equippedMods: {
            ...prev.equippedMods,
            [viewingBike.id]: { ...curEq, [item.category]: item.id },
          },
        };
      });
      const updated = { ...previewLoadout, [item.category]: item.id };
      setPreviewLoadout(updated);
      syncBikeToEngine(viewingBike, updated);
      showToast(`Installed ${item.name}`);
    } else {
      soundEngine.playClick();
      setSave((prev) => {
        const curEq = prev.equippedMods[viewingBike.id] || getDefaultLoadout(viewingBike);
        return {
          ...prev,
          equippedMods: {
            ...prev.equippedMods,
            [viewingBike.id]: { ...curEq, [item.category]: item.id },
          },
        };
      });
      const updated = { ...previewLoadout, [item.category]: item.id };
      setPreviewLoadout(updated);
      syncBikeToEngine(viewingBike, updated);
      showToast(`Equipped ${item.name}`);
    }
  };

  const handleResetPreview = () => {
    const eq = save.equippedMods[activeBike.id] || getDefaultLoadout(activeBike);
    setPreviewLoadout(eq);
    syncBikeToEngine(activeBike, eq);
  };

  const handleOpenPlay = () => {
    soundEngine.playClick();
    // Ensure we always launch with the equipped loadout of the owned selected bike
    syncBikeToEngine(activeBike, activeLoadout);
    setScreen('playselect');
  };

  const handleOpenLevels = () => {
    soundEngine.playClick();
    syncBikeToEngine(activeBike, activeLoadout);
    setScreen('levels');
  };

  const handleSetWeather = useCallback(
    (mode: WeatherMode, showNotice = false) => {
      engineRef.current?.setWeatherMode(mode);
      setSave((prev) => ({ ...prev, weatherMode: mode }));
      setHud((prev) => ({ ...prev, weatherMode: mode }));
      if (showNotice) {
        showToast(
          mode === 'rain'
            ? 'Monsoon Rain ON'
            : mode === 'fog'
            ? 'Dense Fog ON'
            : mode === 'snow'
            ? 'Snowfall ON'
            : 'Clear Weather'
        );
      }
    },
    [showToast]
  );

  const handleCycleWeather = useCallback(() => {
    soundEngine.playClick();
    const order: WeatherMode[] = ['clear', 'rain', 'fog', 'snow'];
    const cur = engineRef.current?.getWeatherMode() || saveRef.current.weatherMode || 'clear';
    const next = order[(order.indexOf(cur) + 1) % order.length];
    handleSetWeather(next, true);
  }, [handleSetWeather]);

  const handleStartRun = (
    mode: GameModeId,
    env: EnvironmentId,
    challenge: CareerChallenge | null,
    map: MapBiomeId = 'random',
    level: LevelSpec | null = null,
    weatherMode?: WeatherMode,
    rivalWithTraffic = true
  ) => {
    soundEngine.playClick();
    setLastResult(null);
    const resolvedMode = level ? level.mode : challenge ? challenge.mode : mode;
    const resolvedEnv = level ? level.env : challenge ? challenge.env : env;
    const resolvedMap = level ? level.map : map;
    const resolvedWeather = weatherMode || save.weatherMode || 'clear';
    setActiveRunMeta({
      mode: resolvedMode,
      env: resolvedEnv,
      challenge,
      map: resolvedMap,
      level,
      rivalWithTraffic,
    });
    syncBikeToEngine(activeBike, activeLoadout);
    engineRef.current?.setWeatherMode(resolvedWeather);
    setSave((prev) => ({ ...prev, weatherMode: resolvedWeather }));
    const best = save.highScores[resolvedMode] || 0;
    const playerRankMult =
      0.96 +
      Math.min(
        0.12,
        ((save.highestUnlockedLevel || 1) - 1) * 0.001 + (save.totalDistanceKm || 0) * 0.0005
      );
    engineRef.current?.startRun(
      resolvedMode,
      resolvedEnv,
      challenge,
      best,
      resolvedMap,
      level,
      rivalWithTraffic,
      playerRankMult
    );
    setScreen('playing');
  };

  const handleStartLevel = (level: LevelSpec, weatherMode?: WeatherMode) => {
    handleStartRun(level.mode, level.env, null, level.map, level, weatherMode, true);
  };

  const handleToggleMute = () => {
    const next = !save.muted;
    soundEngine.setMuted(next);
    if (
      !next &&
      screenRef.current === 'playing' &&
      !hud.isPaused &&
      engineRef.current?.getWeatherMode() === 'rain' &&
      activeRunMeta.map !== 'tunnel'
    ) {
      soundEngine.startRain();
    }
    setSave((prev) => ({ ...prev, muted: next }));
    setHud((prev) => ({ ...prev, muted: next }));
  };

  const handleToggleCamera = () => {
    const eng = engineRef.current;
    if (!eng) return;
    const next: CameraMode = eng.getCameraMode() === 'cockpit' ? 'chase' : 'cockpit';
    eng.setCameraMode(next);
    setSave((prev) => ({ ...prev, cameraMode: next }));
    setHud((prev) => ({ ...prev, cameraMode: next }));
  };

  const handleChangeQuality = useCallback(
    (q: GraphicsQuality) => {
      soundEngine.playClick();
      engineRef.current?.setGraphicsQuality(q);
      setSave((prev) => ({ ...prev, graphicsQuality: q }));
      showToast(
        q === 'low'
          ? 'Graphics: Low (Fast Resolution)'
          : q === 'ultra'
          ? 'Graphics: Ultra (Max HDR)'
          : 'Graphics: High (Balanced)'
      );
    },
    [showToast]
  );

  const handleSetCameraMode = useCallback((mode: CameraMode) => {
    soundEngine.playClick();
    engineRef.current?.setCameraMode(mode);
    setSave((prev) => ({ ...prev, cameraMode: mode }));
    setHud((prev) => ({ ...prev, cameraMode: mode }));
  }, []);

  const handleChangeSteeringMode = useCallback(
    (mode: SteeringMode) => {
      soundEngine.playClick();
      engineRef.current?.setControls({ analogSteer: 0, left: false, right: false });
      setSave((prev) => ({ ...prev, steeringMode: mode }));
      showToast(
        mode === 'tilt'
          ? 'Steering: Phone Tilt'
          : mode === 'swipe'
          ? 'Steering: Drag / Swipe'
          : mode === 'combo'
          ? 'Steering: Buttons + Tilt'
          : 'Steering: Touch Buttons'
      );
    },
    [showToast]
  );

  const handleChangeTiltSensitivity = useCallback((val: number) => {
    const clamped = Math.max(0.6, Math.min(2.0, val));
    setSave((prev) => ({ ...prev, tiltSensitivity: clamped }));
  }, []);

  const handleToggleAutoGas = useCallback(() => {
    soundEngine.playClick();
    setSave((prev) => {
      const next = !prev.autoGas;
      engineRef.current?.setControls({ autoGas: next });
      showToast(next ? 'Auto-Gas ON' : 'Auto-Gas OFF');
      return { ...prev, autoGas: next };
    });
  }, [showToast]);

  const handleSubmitAdminCode = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = adminInput.trim().toLowerCase().replace(/\s+/g, ' ');
    if (normalized === ADMIN_CODE) {
      soundEngine.playCash();
      setSave((prev) => ({
        ...prev,
        isAdmin: true,
        cash: ADMIN_CASH,
      }));
      setAdminModalOpen(false);
      setAdminInput('');
      setAdminError('');
      showToast('Admin unlocked! Unlimited money active');
    } else {
      setAdminError('Wrong code! Try again.');
    }
  };

  const handleClaimDailySpin = (outcome: DailySpinOutcome, timestamp: number) => {
    setMenuNowMs(timestamp);
    const gemsAward = outcome.gemsAwarded || 0;
    setSave((prev) => {
      const nextCash = prev.isAdmin ? ADMIN_CASH : prev.cash + outcome.cashAwarded;
      const nextGems = prev.isAdmin ? Math.max(prev.gems || 0, 999) : (prev.gems || 0) + gemsAward;
      let nextOwnedMods = prev.ownedMods;
      if (outcome.wonPart) {
        const curList = prev.ownedMods[activeBike.id] || [];
        if (!curList.includes(outcome.wonPart.id)) {
          nextOwnedMods = {
            ...prev.ownedMods,
            [activeBike.id]: [...curList, outcome.wonPart.id],
          };
        }
      }
      return {
        ...prev,
        cash: nextCash,
        gems: nextGems,
        ownedMods: nextOwnedMods,
        lastDailySpinAt: timestamp,
        totalDailySpins: (prev.totalDailySpins || 0) + 1,
      };
    });
    if (gemsAward > 0) {
      showToast(`Won +${gemsAward} Revive ${gemsAward === 1 ? 'Gem' : 'Gems'}!`);
    } else if (outcome.wonPart) {
      showToast(`Won ${outcome.wonPart.name} (${outcome.wonPart.rarity})!`);
    } else {
      showToast(`Won ${formatRs(outcome.cashAwarded)}!`);
    }
  };

  const handleEquipWonPart = (part: ModItem) => {
    setSave((prev) => {
      const curEq = prev.equippedMods[activeBike.id] || getDefaultLoadout(activeBike);
      const curOwned = prev.ownedMods[activeBike.id] || [];
      return {
        ...prev,
        ownedMods: {
          ...prev.ownedMods,
          [activeBike.id]: curOwned.includes(part.id) ? curOwned : [...curOwned, part.id],
        },
        equippedMods: {
          ...prev.equippedMods,
          [activeBike.id]: { ...curEq, [part.category]: part.id },
        },
      };
    });
    const updated = { ...activeLoadout, [part.category]: part.id };
    setPreviewLoadout(updated);
    syncBikeToEngine(activeBike, updated);
    showToast(`Equipped ${part.name}!`);
  };

  const handleClaimTrophy = (
    id: string,
    rewardCash: number,
    rewardGems: number,
    title: string,
    _isLegend: boolean
  ) => {
    setSave((prev) => {
      const existing = prev.claimedTrophies || [];
      if (existing.includes(id)) return prev;
      return {
        ...prev,
        cash: prev.isAdmin ? ADMIN_CASH : prev.cash + rewardCash,
        gems: prev.isAdmin ? Math.max(prev.gems || 0, 999) : (prev.gems || 0) + (rewardGems || 0),
        claimedTrophies: [...existing, id],
      };
    });
    const gemNote = rewardGems > 0 ? ` + ${rewardGems} Gem${rewardGems === 1 ? '' : 's'}` : '';
    showToast(`Trophy claimed: ${title} (+${formatRs(rewardCash)}${gemNote})`);
  };

  const handleClaimAllTrophies = (
    items: { id: string; rewardCash: number; rewardGems: number; title: string }[]
  ) => {
    if (items.length === 0) return;
    setSave((prev) => {
      const existing = new Set(prev.claimedTrophies || []);
      let bonusCash = 0;
      let bonusGems = 0;
      for (const item of items) {
        if (!existing.has(item.id)) {
          existing.add(item.id);
          bonusCash += item.rewardCash;
          bonusGems += item.rewardGems || 0;
        }
      }
      if (bonusCash === 0 && bonusGems === 0) return prev;
      return {
        ...prev,
        cash: prev.isAdmin ? ADMIN_CASH : prev.cash + bonusCash,
        gems: prev.isAdmin ? Math.max(prev.gems || 0, 999) : (prev.gems || 0) + bonusGems,
        claimedTrophies: Array.from(existing),
      };
    });
    const totalCash = items.reduce((s, i) => s + i.rewardCash, 0);
    const totalGems = items.reduce((s, i) => s + (i.rewardGems || 0), 0);
    const gemNote = totalGems > 0 ? ` + ${totalGems} Gems` : '';
    showToast(`Claimed ${items.length} trophies (+${formatRs(totalCash)}${gemNote})!`);
  };

  const handleRevivePlayer = () => {
    const cost = hud.reviveCostGems || 1;
    if (!save.isAdmin && (save.gems || 0) < cost) {
      showToast('Not enough Revive Gems!');
      return;
    }
    soundEngine.playCash();
    setSave((prev) => ({
      ...prev,
      gems: prev.isAdmin ? Math.max(prev.gems || 0, 999) : Math.max(0, (prev.gems || 0) - cost),
      totalRevivesUsed: (prev.totalRevivesUsed || 0) + 1,
    }));
    engineRef.current?.reviveRun();
    showToast(`Respawned! 3s shield active`);
  };

  const handleDeclineRevive = () => {
    soundEngine.playClick();
    engineRef.current?.declineRevive();
  };

  const activeModeSpec =
    GAME_MODES.find((m) => m.id === (activeRunMeta.challenge?.mode || activeRunMeta.mode)) ||
    GAME_MODES[0];

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#05070c]">
      {/* Isolated Full-Viewport WebGL Canvas Container */}
      <div ref={mountRef} className="fixed inset-0 z-0" />

      {/* Transient Toast */}
      {toast && (
        <div className="pointer-events-none fixed left-1/2 top-4 z-50 -translate-x-1/2 rounded-lg border border-amber-400/50 bg-[#05070c]/95 px-4 py-2 text-xs font-semibold text-amber-300 shadow-2xl">
          {toast}
        </div>
      )}

      {/* MAIN MENU OVERLAY (Dark Obsidian Motorsport Layout) */}
      {screen === 'menu' && (
        <div className="safe-area-hud pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
          {/* Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {/* Brand + Profile Trigger */}
            <div className="pointer-events-auto flex items-center gap-2.5">
              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#05070c]/90 px-3 py-1.5 shadow-xl">
                <span className="h-6 w-1 rounded-full bg-gradient-to-b from-cyan-400 to-amber-400" />
                <div className="font-display text-base sm:text-lg font-black tracking-tight text-white uppercase whitespace-nowrap">
                  Desi Highway <span className="text-amber-400">Rider</span>
                </div>
              </div>
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setProfileModalOpen(true);
                }}
                aria-label="Player Profile"
                className="flex h-10 items-center gap-2 rounded-xl border border-white/12 bg-[#05070c]/92 px-3 text-xs font-bold text-slate-100 shadow-xl transition hover:border-cyan-400/60 hover:text-cyan-200 whitespace-nowrap shrink-0"
              >
                <User className="h-4 w-4 text-cyan-300" />
                <span className="hidden sm:inline">Profile</span>
                <span
                  className="rounded px-1.5 py-0.5 font-mono-num text-[10px] font-extrabold text-black"
                  style={{ backgroundColor: playerRank.tierColor }}
                >
                  L{playerRank.level}
                </span>
              </button>
            </div>

            {/* Right Corner Currencies & Actions */}
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setMenuNowMs(Date.now());
                  setWheelModalOpen(true);
                }}
                aria-label="Daily Reward Wheel"
                className={`relative flex h-9 sm:h-10 items-center gap-1.5 rounded-xl border px-2.5 sm:px-3 text-xs font-bold transition whitespace-nowrap shrink-0 ${
                  dailySpinReady
                    ? 'border-amber-400 bg-amber-500/18 text-amber-200 hover:bg-amber-500/28 shadow-[0_0_14px_rgba(245,158,11,0.28)]'
                    : 'border-white/12 bg-[#05070c]/92 text-slate-300 hover:border-amber-400/60 hover:text-amber-200'
                }`}
              >
                <Gift className={`h-4 w-4 ${dailySpinReady ? 'text-amber-300' : 'text-slate-400'}`} />
                <span className="hidden md:inline">
                  {dailySpinReady ? 'Spin' : formatSpinCooldown(dailySpinCooldownMs)}
                </span>
                {dailySpinReady && (
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                )}
              </button>
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setTrophiesModalOpen(true);
                }}
                aria-label="Achievement Trophies"
                className={`relative flex h-9 sm:h-10 items-center gap-1.5 rounded-xl border px-2.5 sm:px-3 text-xs font-bold transition whitespace-nowrap shrink-0 ${
                  claimableTrophyCount > 0
                    ? 'border-emerald-400 bg-emerald-500/18 text-emerald-200 hover:bg-emerald-500/28 shadow-[0_0_14px_rgba(16,185,129,0.25)]'
                    : 'border-white/12 bg-[#05070c]/92 text-slate-200 hover:border-amber-400 hover:text-amber-300'
                }`}
              >
                <Trophy className={`h-4 w-4 ${claimableTrophyCount > 0 ? 'text-emerald-300' : 'text-amber-400'}`} />
                <span className="hidden md:inline">Trophies</span>
                {claimableTrophyCount > 0 && (
                  <span className="rounded bg-emerald-400 px-1.5 py-0.2 font-mono-num text-[10px] font-extrabold text-black">
                    {claimableTrophyCount}
                  </span>
                )}
              </button>
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setAdminError('');
                  setAdminInput('');
                  setAdminModalOpen(true);
                }}
                aria-label="Admin Code"
                className={`flex h-9 sm:h-10 items-center gap-1.5 rounded-xl border px-2.5 sm:px-3 text-xs font-bold transition whitespace-nowrap shrink-0 ${
                  save.isAdmin
                    ? 'border-emerald-400/60 bg-emerald-500/18 text-emerald-300'
                    : 'border-white/12 bg-[#05070c]/92 text-slate-200 hover:border-amber-400 hover:text-amber-300'
                }`}
              >
                {save.isAdmin ? (
                  <>
                    <ShieldCheck className="h-4 w-4" />
                    <span className="hidden sm:inline">ADMIN</span>
                  </>
                ) : (
                  <>
                    <KeyRound className="h-4 w-4 text-amber-400" />
                    <span className="hidden md:inline">Code</span>
                  </>
                )}
              </button>

              {/* Rare Revive Gems Balance */}
              <div
                title="Revive Gems (Respawn on crash)"
                className="flex h-9 sm:h-10 items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-[#05070c]/94 px-2.5 sm:px-3 font-mono-num text-xs sm:text-sm font-extrabold text-cyan-300 shadow-xl"
              >
                <Gem className="h-4 w-4 text-cyan-300" />
                <span>{save.isAdmin ? '∞' : (save.gems || 0)}</span>
              </div>

              {/* Cash Balance */}
              <div className="flex h-9 sm:h-10 items-center rounded-xl border border-amber-400/35 bg-[#05070c]/94 px-3 font-mono-num text-xs sm:text-sm font-extrabold text-amber-400 shadow-xl">
                {save.isAdmin ? 'Rs. ∞' : formatRs(save.cash)}
              </div>

              <button
                onClick={() => {
                  soundEngine.playClick();
                  setSettingsModalOpen(true);
                }}
                aria-label="Settings & Mobile App"
                title="Graphics & Mobile App"
                className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-white/12 bg-[#05070c]/92 text-slate-200 transition hover:border-amber-400 hover:text-amber-300"
              >
                <Settings className="h-4 w-4" />
              </button>
              <button
                onClick={handleToggleMute}
                aria-label="Toggle Sound"
                className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-white/12 bg-[#05070c]/92 text-white transition hover:border-amber-400"
              >
                {save.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Bottom Anchor: Compact Dark Active Bike Card Left · Action Deck Right */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-sm rounded-2xl border border-white/10 border-l-4 border-l-amber-400 bg-[#05070c]/92 p-3.5 sm:p-4 shadow-2xl">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="font-bold uppercase tracking-wider text-amber-400">{activeBike.brand}</span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="text-sky-300 font-mono-num font-semibold">{activeBike.ccLabel}</span>
                <span
                  className="ml-1 rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                  style={{
                    borderColor: `${getBikeClassAccent(activeBike)}66`,
                    backgroundColor: `${getBikeClassAccent(activeBike)}1f`,
                    color: getBikeClassAccent(activeBike),
                  }}
                >
                  {getBikeClassLabel(activeBike)}
                </span>
              </div>
              <h1 className="mt-0.5 font-display text-2xl sm:text-4xl font-black leading-tight text-white">
                {activeBike.name}
              </h1>
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-200 font-mono-num">
                <span className="rounded-lg border border-white/10 bg-[#0b1019] px-2 py-0.5">
                  Top <strong className="text-white">{activeStats.topSpeed}</strong> km/h
                </span>
                <span className="rounded-lg border border-white/10 bg-[#0b1019] px-2 py-0.5">
                  Style <strong className="text-amber-300">{activeStats.beauty}</strong>
                </span>
                <span className="flex items-center gap-1 rounded-lg border border-emerald-400/25 bg-[#071510] px-2 py-0.5 text-emerald-300">
                  <Trophy className="h-3 w-3" />
                  {save.completedChallenges.length}/{CAREER_CHALLENGES.length}
                </span>
              </div>
            </div>

            <div className="pointer-events-auto flex items-center gap-2 sm:gap-2.5">
              <button
                onClick={handleOpenLevels}
                className="flex h-12 sm:h-14 items-center gap-2 rounded-xl border border-emerald-400/45 bg-[#050b09]/95 px-4 sm:px-5 font-display text-sm sm:text-base font-bold text-emerald-300 shadow-2xl transition hover:border-emerald-300 hover:bg-emerald-500/20 whitespace-nowrap shrink-0"
              >
                <ListOrdered className="h-4 w-4 sm:h-5 sm:w-5" />
                <span>Levels</span>
                <span className="hidden sm:inline rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono-num text-[11px] font-extrabold text-emerald-200">
                  {Math.min(100, save.highestUnlockedLevel || 1)}
                </span>
              </button>
              <button
                onClick={() => handleOpenGarage('showroom')}
                className="flex h-12 sm:h-14 items-center gap-2 rounded-xl border border-white/15 bg-[#080b12]/95 px-5 sm:px-6 font-display text-sm sm:text-base font-bold text-white shadow-2xl transition hover:border-amber-400 hover:bg-[#111827] whitespace-nowrap shrink-0"
              >
                <Wrench className="h-4 w-4 sm:h-5 sm:w-5 text-amber-400" />
                Garage
              </button>
              <button
                onClick={handleOpenPlay}
                className="flex h-12 sm:h-14 items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-6 sm:px-9 font-display text-base sm:text-lg font-black uppercase tracking-wide text-black shadow-[0_0_24px_rgba(245,158,11,0.38)] transition hover:from-amber-400 hover:to-orange-400 whitespace-nowrap shrink-0"
              >
                <Play className="h-5 w-5 fill-current" />
                Play
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GARAGE & MODIFICATION STUDIO */}
      {screen === 'garage' && (
        <GaragePanel
          save={save}
          viewingBike={viewingBike}
          previewLoadout={previewLoadout}
          riderCustom={save.riderCustomization || DEFAULT_RIDER}
          initialTab={garageInitialTab}
          onRiderChange={handleRiderChange}
          onRiderModeChange={handleRiderModeChange}
          onSelectBikeIndex={handleSelectBikeInGarage}
          onBuyBike={handleBuyBike}
          onCategoryChange={handleCategoryChange}
          onPreviewMod={handlePreviewMod}
          onPurchaseOrEquipMod={handlePurchaseOrEquipMod}
          onResetPreview={handleResetPreview}
          onBackMenu={handleBackMenu}
          onOpenPlay={handleOpenPlay}
          onAutoSpinToggle={() =>
            engineRef.current?.setGarageAutoSpin(true)
          }
        />
      )}

      {/* PLAY MODE SELECTOR */}
      {screen === 'playselect' && (
        <PlayModeModal
          save={save}
          onStart={(m, e, ch, mp, wm, rt) => handleStartRun(m, e, ch, mp, null, wm, rt)}
          onWeatherChange={(wm) => handleSetWeather(wm, false)}
          onClose={handleBackMenu}
          onOpenLevels={handleOpenLevels}
        />
      )}

      {/* 100-LEVEL BUBBLE SHOOTER MAP */}
      {screen === 'levels' && (
        <LevelsModal
          save={save}
          onStartLevel={handleStartLevel}
          onWeatherChange={(wm) => handleSetWeather(wm, false)}
          onClose={handleBackMenu}
          onOpenModes={handleOpenPlay}
        />
      )}

      {/* ACTIVE HIGHWAY HUD */}
      {screen === 'playing' && !lastResult && (
        <HudOverlay
          hud={hud}
          hasNitro={activeStats.hasNitro}
          isCycle={activeBike.archetype === 'cycle'}
          modeName={activeRunMeta.level ? `LVL ${activeRunMeta.level.id}` : activeModeSpec.name}
          hasTimer={Boolean(activeModeSpec.hasTimer || (activeRunMeta.level && activeRunMeta.level.timeLimitS > 0))}
          hasBomb={activeModeSpec.hasBomb}
          steeringMode={activeSteeringMode}
          autoGas={activeAutoGas}
          tiltAngleDeg={mobileControls.tiltAngleDeg}
          swipeHandlers={mobileControls.swipeHandlers}
          onCalibrateTilt={() => {
            mobileControls.calibrateTilt();
            showToast('Tilt center calibrated!');
          }}
          onToggleCamera={handleToggleCamera}
          onCycleWeather={handleCycleWeather}
          onToggleMute={handleToggleMute}
          onTogglePause={() => {
            const np = !hud.isPaused;
            engineRef.current?.setPaused(np);
            setHud((prev) => ({ ...prev, isPaused: np }));
          }}
          onHonk={() => engineRef.current?.honk()}
          onOpenSettings={() => {
            soundEngine.playClick();
            setSettingsModalOpen(true);
          }}
          onControlChange={(patch) => engineRef.current?.setControls(patch)}
          onExitRun={handleBackMenu}
          onRestartRun={() =>
            handleStartRun(
              activeRunMeta.mode,
              activeRunMeta.env,
              activeRunMeta.challenge,
              activeRunMeta.map,
              activeRunMeta.level,
              undefined,
              activeRunMeta.rivalWithTraffic ?? true
            )
          }
        />
      )}

      {/* CRASH RESPAWN / REVIVE GEM MODAL */}
      {screen === 'playing' && !lastResult && hud.revivePromptActive && (
        <ReviveModal
          costGems={hud.reviveCostGems || 1}
          currentGems={save.gems || 0}
          isAdmin={save.isAdmin}
          distanceM={hud.distanceM}
          score={hud.score}
          runCash={hud.runCash}
          onRevive={handleRevivePlayer}
          onSkip={handleDeclineRevive}
        />
      )}

      {/* POST-RUN RESULT MODAL */}
      {screen === 'playing' && lastResult && (
        <ResultModal
          result={lastResult}
          onRetry={() =>
            handleStartRun(
              activeRunMeta.mode,
              activeRunMeta.env,
              activeRunMeta.challenge,
              activeRunMeta.map,
              activeRunMeta.level,
              undefined,
              activeRunMeta.rivalWithTraffic ?? true
            )
          }
          onNextLevel={(nextId) => {
            const nextLvl = LEVEL_MAP[nextId];
            if (nextLvl) handleStartLevel(nextLvl);
          }}
          onOpenGarage={() => {
            setLastResult(null);
            handleOpenGarage();
          }}
          onBackMenu={handleBackMenu}
        />
      )}

      {/* ADMIN CODE MODAL */}
      {adminModalOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-4">
          <form
            onSubmit={handleSubmitAdminCode}
            className="w-full max-w-sm rounded-2xl border border-white/12 bg-[#05070c] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-amber-400" />
                <h3 className="font-display text-lg font-bold text-white">Admin Code</h3>
              </div>
              <button
                type="button"
                onClick={() => setAdminModalOpen(false)}
                aria-label="Close"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#0b1019] text-slate-300 transition hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {save.isAdmin ? (
              <div className="mt-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-center">
                <ShieldCheck className="mx-auto h-8 w-8 text-emerald-400" />
                <div className="mt-2 font-display text-base font-bold text-emerald-300">
                  Admin Mode Active
                </div>
                <p className="mt-1 text-xs text-slate-300">
                  Unlimited money (Rs. ∞) and Revive Gems (∞) are enabled for all bikes and modifications.
                </p>
              </div>
            ) : (
              <>
                <p className="mt-2 text-xs text-slate-400">
                  Enter the secret code to unlock Admin mode with unlimited money and gems.
                </p>
                <input
                  type="text"
                  autoFocus
                  value={adminInput}
                  onChange={(e) => {
                    setAdminInput(e.target.value);
                    if (adminError) setAdminError('');
                  }}
                  placeholder="Enter admin code..."
                  className="mt-4 w-full rounded-xl border border-white/12 bg-[#080b12] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-amber-400"
                />
                {adminError && (
                  <p className="mt-2 text-xs font-medium text-rose-400">{adminError}</p>
                )}
                <div className="mt-5 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setAdminModalOpen(false)}
                    className="rounded-xl border border-white/12 bg-[#0b1019] px-4 py-2 text-xs font-semibold text-slate-300 transition hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-amber-500 px-5 py-2 font-display text-xs font-bold text-black transition hover:bg-amber-400"
                  >
                    Activate
                  </button>
                </div>
              </>
            )}
          </form>
        </div>
      )}

      {/* PLAYER PROFILE & SPECS MODAL */}
      {profileModalOpen && (
        <ProfileModal
          save={save}
          onEditRider={() => {
            setProfileModalOpen(false);
            handleOpenGarage('rider');
          }}
          onClose={() => setProfileModalOpen(false)}
        />
      )}

      {/* DAILY REWARD WHEEL MODAL */}
      {wheelModalOpen && (
        <DailyWheelModal
          save={save}
          activeBike={activeBike}
          onClaimReward={handleClaimDailySpin}
          onEquipPart={handleEquipWonPart}
          onClose={() => setWheelModalOpen(false)}
        />
      )}

      {/* ACHIEVEMENT TROPHIES CABINET MODAL */}
      {trophiesModalOpen && (
        <TrophiesModal
          save={save}
          onClaimTrophy={handleClaimTrophy}
          onClaimAll={handleClaimAllTrophies}
          onClose={() => setTrophiesModalOpen(false)}
        />
      )}

      {/* SETTINGS & MOBILE APP INSTALL MODAL */}
      {settingsModalOpen && (
        <SettingsModal
          graphicsQuality={save.graphicsQuality || 'high'}
          steeringMode={activeSteeringMode}
          tiltSensitivity={activeTiltSensitivity}
          autoGas={activeAutoGas}
          tiltAngleDeg={mobileControls.tiltAngleDeg}
          tiltSupported={mobileControls.tiltSupported}
          tiltPermission={mobileControls.tiltPermission}
          muted={save.muted}
          cameraMode={save.cameraMode}
          onChangeQuality={handleChangeQuality}
          onChangeSteeringMode={handleChangeSteeringMode}
          onChangeTiltSensitivity={handleChangeTiltSensitivity}
          onToggleAutoGas={handleToggleAutoGas}
          onCalibrateTilt={() => {
            mobileControls.calibrateTilt();
            showToast('Tilt center calibrated!');
          }}
          onRequestTiltPermission={mobileControls.requestTiltPermission}
          onToggleMute={handleToggleMute}
          onChangeCamera={handleSetCameraMode}
          onClose={() => setSettingsModalOpen(false)}
        />
      )}

      {/* Landscape rotate prompt on portrait mobile screens */}
      <RotatePrompt isPlaying={screen === 'playing'} />

      {/* Subtle Offline Mode Indicator */}
      {!isOnline && (
        <div className="pointer-events-none fixed bottom-3 left-3 z-50 rounded-lg border border-amber-400/50 bg-[#05070c]/95 px-3 py-1.5 text-[11px] font-bold text-amber-300 shadow-lg">
          Offline Mode — Playing cached game
        </div>
      )}
    </div>
  );
}
