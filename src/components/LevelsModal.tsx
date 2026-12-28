import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  CloudFog,
  CloudRain,
  Crown,
  Factory,
  Lock,
  Play,
  Star,
  Target,
  X,
  Building2,
  Sun,
  Mountain,
  Snowflake,
  Waypoints,
  Trees,
} from 'lucide-react';
import { formatRs } from '../game/catalog';
import { LEVELS } from '../game/levels';
import { LevelSpec, MapBiomeId, SaveData, WeatherMode } from '../game/types';

interface LevelsModalProps {
  save: SaveData;
  onStartLevel: (level: LevelSpec, weatherMode: WeatherMode) => void;
  onWeatherChange?: (mode: WeatherMode) => void;
  onClose: () => void;
  onOpenModes?: () => void;
}

const BIOME_BADGE: Record<Exclude<MapBiomeId, 'random'>, { label: string; color: string; icon: typeof Sun }> = {
  plains: { label: 'GT Road', color: '#22c55e', icon: Trees },
  city: { label: 'City Exp.', color: '#38bdf8', icon: Building2 },
  industrial: { label: 'Industrial', color: '#f97316', icon: Factory },
  desert: { label: 'Thar Desert', color: '#ea580c', icon: Sun },
  mountain: { label: 'Karakoram', color: '#10b981', icon: Mountain },
  winter: { label: 'Winter', color: '#7dd3fc', icon: Snowflake },
  tunnel: { label: 'Tunnel', color: '#eab308', icon: Waypoints },
};

const GOAL_LABEL: Record<LevelSpec['goalType'], string> = {
  distance: 'Distance',
  nearmiss: 'Near Miss',
  overtakes: 'Overtakes',
  speed: 'Top Speed',
  wheelie: 'Wheelie',
  wrongway: 'Wrong-Way',
  combo: 'Combo',
};

// S-curve node positioning inside a fixed virtual SVG canvas (width = 480)
const PATH_W = 480;
const ROW_STEP = 86;
const TOP_PAD = 72;
const BOTTOM_PAD = 80;
const TOTAL_H = TOP_PAD + (LEVELS.length - 1) * ROW_STEP + BOTTOM_PAD;

function getNodePos(indexZeroBased: number): { x: number; y: number } {
  // Level 1 at bottom, Level 100 at top
  const y = TOTAL_H - BOTTOM_PAD - indexZeroBased * ROW_STEP;
  const wave = Math.sin(indexZeroBased * 0.72) * 145;
  const x = PATH_W * 0.5 + wave;
  return { x, y };
}

export function LevelsModal({ save, onStartLevel, onWeatherChange, onClose, onOpenModes }: LevelsModalProps) {
  const highestUnlocked = Math.max(1, save.highestUnlockedLevel || 1);
  const starsMap = save.levelStars || {};
  const totalStars = useMemo(
    () => Object.values(starsMap).reduce((sum, v) => sum + (v || 0), 0),
    [starsMap]
  );

  const [selectedId, setSelectedId] = useState<number>(Math.min(100, highestUnlocked));
  const [selectedWeather, setSelectedWeather] = useState<WeatherMode>(save.weatherMode || 'clear');
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const selectedLevel = LEVELS[selectedId - 1] || LEVELS[0];
  const selectedStars = starsMap[selectedLevel.id] || 0;
  const selectedUnlocked = selectedLevel.id <= highestUnlocked;

  const nodes = useMemo(
    () => LEVELS.map((lvl, idx) => ({ lvl, ...getNodePos(idx) })),
    []
  );

  // Build smooth SVG path segments split into unlocked (glowing) & locked (muted)
  const { unlockedPathD, lockedPathD } = useMemo(() => {
    const buildSegment = (fromIdx: number, toIdx: number) => {
      if (toIdx <= fromIdx) return '';
      let d = `M ${nodes[fromIdx].x} ${nodes[fromIdx].y}`;
      for (let i = fromIdx; i < toIdx; i++) {
        const a = nodes[i];
        const b = nodes[i + 1];
        const midY = (a.y + b.y) * 0.5;
        d += ` C ${a.x} ${midY}, ${b.x} ${midY}, ${b.x} ${b.y}`;
      }
      return d;
    };
    const splitIdx = Math.min(LEVELS.length - 1, Math.max(0, highestUnlocked - 1));
    return {
      unlockedPathD: buildSegment(0, splitIdx),
      lockedPathD: buildSegment(splitIdx, LEVELS.length - 1),
    };
  }, [nodes, highestUnlocked]);

  // Auto-scroll right to the player's current unlocked level node
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const targetNode = nodes[Math.min(99, Math.max(0, highestUnlocked - 1))];
    const top = Math.max(0, targetNode.y - el.clientHeight * 0.55);
    el.scrollTo({ top, behavior: 'auto' });
  }, [nodes, highestUnlocked]);

  const bInfo = BIOME_BADGE[selectedLevel.map as Exclude<MapBiomeId, 'random'>] || BIOME_BADGE.plains;
  const BiomeIcon = bInfo.icon;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/86 p-3 sm:p-4">
      <div className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#05070c] shadow-2xl">
        {/* Top Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#080b12] px-5 py-3.5">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white">
                Levels Map
              </h2>
              <span className="rounded-md bg-amber-500/20 px-2 py-0.5 font-mono-num text-[11px] font-bold text-amber-300">
                {Math.min(100, highestUnlocked)} / 100
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-3 text-[11px] text-slate-400">
              <span className="flex items-center gap-1 font-mono-num text-amber-300">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                {totalStars} / 300 Stars
              </span>
              <span>Bubble-path career · Rewards grow every level</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onOpenModes && (
              <button
                onClick={onOpenModes}
                className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-slate-200 transition hover:border-amber-400 hover:text-amber-300"
              >
                Modes
              </button>
            )}
            <button
              onClick={onClose}
              aria-label="Close"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 transition hover:border-white/30 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Winding Bubble Shooter S-Path Scroll Area */}
        <div
          ref={scrollRef}
          className="mod-scroll relative flex-1 overflow-y-auto bg-[radial-gradient(circle_at_50%_0%,#111927_0%,#070a10_55%,#04060a_100%)]"
        >
          <div className="relative mx-auto" style={{ width: `${PATH_W}px`, height: `${TOTAL_H}px`, maxWidth: '100%' }}>
            {/* Winding Ribbon Path */}
            <svg
              viewBox={`0 0 ${PATH_W} ${TOTAL_H}`}
              className="pointer-events-none absolute inset-0 h-full w-full"
              preserveAspectRatio="none"
            >
              {lockedPathD && (
                <path
                  d={lockedPathD}
                  fill="none"
                  stroke="#273244"
                  strokeWidth={10}
                  strokeLinecap="round"
                  strokeDasharray="14 14"
                />
              )}
              {unlockedPathD && (
                <>
                  <path
                    d={unlockedPathD}
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth={12}
                    strokeLinecap="round"
                    opacity={0.22}
                  />
                  <path
                    d={unlockedPathD}
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth={5}
                    strokeLinecap="round"
                  />
                </>
              )}
            </svg>

            {/* 100 Circular Level Nodes */}
            {nodes.map(({ lvl, x, y }) => {
              const unlocked = lvl.id <= highestUnlocked;
              const isCurrent = lvl.id === highestUnlocked;
              const isSelected = lvl.id === selectedId;
              const stars = starsMap[lvl.id] || 0;
              const cleared = stars > 0;
              const nodeSize = lvl.isMilestone ? 64 : 54;

              return (
                <div
                  key={lvl.id}
                  className="absolute -translate-x-1/2 -translate-y-1/2"
                  style={{
                    left: `${(x / PATH_W) * 100}%`,
                    top: `${y}px`,
                  }}
                >
                  <button
                    onClick={() => setSelectedId(lvl.id)}
                    style={{ width: nodeSize, height: nodeSize }}
                    className={`relative flex flex-col items-center justify-center rounded-full border-2 font-mono-num transition-transform active:scale-95 ${
                      isSelected ? 'scale-110 z-10' : 'hover:scale-105'
                    } ${
                      !unlocked
                        ? 'border-slate-700 bg-[#141a24] text-slate-500'
                        : isCurrent
                        ? 'border-amber-300 bg-amber-500 text-black shadow-[0_0_24px_rgba(245,158,11,0.65)]'
                        : lvl.isMilestone
                        ? 'border-amber-400 bg-emerald-600 text-white shadow-[0_0_18px_rgba(16,185,129,0.45)]'
                        : cleared
                        ? 'border-emerald-400 bg-emerald-700/90 text-white'
                        : 'border-amber-400/70 bg-[#1a2232] text-amber-200'
                    }`}
                  >
                    {lvl.isMilestone && (
                      <Crown
                        className={`-top-4 absolute h-5 w-5 ${
                          unlocked ? 'text-amber-300 fill-amber-400' : 'text-slate-600'
                        }`}
                      />
                    )}
                    {!unlocked ? (
                      <Lock className="h-4 w-4 text-slate-500" />
                    ) : (
                      <span className={`${lvl.isMilestone ? 'text-lg' : 'text-base'} font-extrabold leading-none`}>
                        {lvl.id}
                      </span>
                    )}
                    {unlocked && (
                      <span className="mt-0.5 text-[9px] font-bold opacity-80 leading-none">
                        {lvl.id % 10 === 0 ? 'BOSS' : GOAL_LABEL[lvl.goalType].slice(0, 4).toUpperCase()}
                      </span>
                    )}
                  </button>

                  {/* 3 Stars under node */}
                  {unlocked && (
                    <div className="mt-1 flex items-center justify-center gap-0.5">
                      {[1, 2, 3].map((st) => (
                        <Star
                          key={st}
                          className={`h-3 w-3 ${
                            st <= stars
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-700 fill-slate-800/80'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Selected Level Preview & Launch Bar */}
        <div className="border-t border-white/10 bg-[#080b12] px-5 py-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono-num text-xs font-extrabold text-amber-400">
                  LVL {selectedLevel.id}
                </span>
                {selectedLevel.isMilestone && (
                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-300">
                    BOSS
                  </span>
                )}
                <span className="truncate font-display text-base font-extrabold text-white">
                  {selectedLevel.title}
                </span>
                <span
                  className="flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-bold"
                  style={{
                    borderColor: `${bInfo.color}66`,
                    backgroundColor: `${bInfo.color}1a`,
                    color: bInfo.color,
                  }}
                >
                  <BiomeIcon className="h-3 w-3" />
                  {bInfo.label}
                </span>
              </div>

              <p className="mt-1 text-xs text-slate-300">{selectedLevel.description}</p>

              <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] font-mono-num text-slate-400">
                <span className="flex items-center gap-1 text-sky-300">
                  <Target className="h-3.5 w-3.5" />
                  {GOAL_LABEL[selectedLevel.goalType]}
                </span>
                {selectedLevel.timeLimitS > 0 && (
                  <span className="flex items-center gap-1 text-rose-300">
                    <Clock className="h-3.5 w-3.5" />
                    {selectedLevel.timeLimitS}s Limit
                  </span>
                )}
                <span className="text-slate-300">
                  {selectedLevel.mode === 'twoway'
                    ? 'Two-Way'
                    : selectedLevel.mode === 'speedbomb'
                    ? 'Speed Bomb'
                    : 'One-Way'}
                </span>
                <span className="font-bold text-amber-400">
                  Reward: {formatRs(selectedStars > 0 ? Math.round(selectedLevel.rewardCash * 0.3) : selectedLevel.rewardCash)}
                  {selectedStars > 0 ? ' (Replay 30%)' : ''}
                </span>
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'clear', label: 'Clear', icon: Sun },
                    { id: 'rain', label: 'Rain', icon: CloudRain },
                    { id: 'fog', label: 'Fog', icon: CloudFog },
                    { id: 'snow', label: 'Snow', icon: Snowflake },
                  ] as const
                ).map((w) => {
                  const Icon = w.icon;
                  const active = selectedWeather === w.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => {
                        setSelectedWeather(w.id);
                        onWeatherChange?.(w.id);
                      }}
                      className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                        active
                          ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                          : 'border-white/10 bg-white/[0.03] text-slate-400 hover:border-white/25 hover:text-white'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {w.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              disabled={!selectedUnlocked}
              onClick={() => onStartLevel(selectedLevel, selectedWeather)}
              className={`flex shrink-0 items-center justify-center gap-2 rounded-xl px-6 py-3 font-display text-sm font-extrabold transition ${
                selectedUnlocked
                  ? 'bg-amber-500 text-black hover:bg-amber-400'
                  : 'cursor-not-allowed border border-white/10 bg-white/5 text-slate-500'
              }`}
            >
              {selectedUnlocked ? (
                <>
                  <Play className="h-4 w-4 fill-current" />
                  Start Level {selectedLevel.id}
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" />
                  Locked
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
