import { useState } from 'react';
import {
  ArrowLeftRight,
  ArrowUp,
  Building2,
  CheckCircle2,
  Clock,
  CloudFog,
  CloudRain,
  Compass,
  Factory,
  Flame,
  ListOrdered,
  Moon,
  Mountain,
  Play,
  Shuffle,
  Snowflake,
  Sun,
  Sunset,
  Swords,
  Trees,
  Trophy,
  Waypoints,
  X,
} from 'lucide-react';
import {
  CAREER_CHALLENGES,
  ENVIRONMENTS,
  formatRs,
  GAME_MODES,
  MAPS,
} from '../game/catalog';
import {
  CareerChallenge,
  EnvironmentId,
  GameModeId,
  MapBiomeId,
  SaveData,
  WeatherMode,
} from '../game/types';

interface PlayModeModalProps {
  save: SaveData;
  onStart: (
    mode: GameModeId,
    env: EnvironmentId,
    challenge: CareerChallenge | null,
    mapId: MapBiomeId,
    weatherMode: WeatherMode,
    rivalWithTraffic?: boolean
  ) => void;
  onWeatherChange?: (mode: WeatherMode) => void;
  onClose: () => void;
  onOpenLevels?: () => void;
}

const MODE_ICONS: Record<GameModeId, typeof ArrowUp> = {
  oneway: ArrowUp,
  twoway: ArrowLeftRight,
  rival: Swords,
  timetrial: Clock,
  career: Trophy,
  speedbomb: Flame,
  freeride: Compass,
};

const ENV_ICONS: Record<EnvironmentId, typeof Sun> = {
  day: Sun,
  sunset: Sunset,
  night: Moon,
};

const MAP_ICONS: Record<MapBiomeId, typeof Shuffle> = {
  random: Shuffle,
  winter: Snowflake,
  industrial: Factory,
  city: Building2,
  desert: Sun,
  mountain: Mountain,
  tunnel: Waypoints,
  plains: Trees,
};

const WEATHER_OPTIONS: { id: WeatherMode; label: string; subtitle: string; icon: typeof Sun; accent: string }[] = [
  { id: 'clear', label: 'Clear', subtitle: 'Crisp visibility', icon: Sun, accent: '#f59e0b' },
  { id: 'rain', label: 'Monsoon Rain', subtitle: 'Wet road & lightning', icon: CloudRain, accent: '#38bdf8' },
  { id: 'fog', label: 'Dense Fog', subtitle: 'Heavy highway mist', icon: CloudFog, accent: '#cbd5e1' },
  { id: 'snow', label: 'Snowfall', subtitle: 'Drifting winter snow', icon: Snowflake, accent: '#7dd3fc' },
];

export function PlayModeModal({ save, onStart, onWeatherChange, onClose, onOpenLevels }: PlayModeModalProps) {
  const [selectedMode, setSelectedMode] = useState<GameModeId>('oneway');
  const [selectedEnv, setSelectedEnv] = useState<EnvironmentId>('day');
  const [selectedMap, setSelectedMap] = useState<MapBiomeId>('random');
  const [selectedWeather, setSelectedWeather] = useState<WeatherMode>(save.weatherMode || 'clear');
  const [rivalWithTraffic, setRivalWithTraffic] = useState<boolean>(true);
  const [selectedChallengeId, setSelectedChallengeId] = useState<string>(
    CAREER_CHALLENGES.find((c) => !save.completedChallenges.includes(c.id))?.id ||
      CAREER_CHALLENGES[0].id
  );

  const activeChallenge =
    selectedMode === 'career'
      ? CAREER_CHALLENGES.find((c) => c.id === selectedChallengeId) || CAREER_CHALLENGES[0]
      : null;

  const handleWeatherPick = (mode: WeatherMode) => {
    setSelectedWeather(mode);
    onWeatherChange?.(mode);
  };

  const handleLaunch = () => {
    if (selectedMode === 'career' && activeChallenge) {
      onStart(activeChallenge.mode, activeChallenge.env, activeChallenge, selectedMap, selectedWeather, rivalWithTraffic);
    } else {
      onStart(selectedMode, selectedEnv, null, selectedMap, selectedWeather, rivalWithTraffic);
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/86 p-4">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#05070c] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-[#080b12] px-6 py-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">Select Game Mode</h2>
            <p className="text-xs text-slate-400">
              Choose highway style, weather time, or a career goal for cash rewards.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {onOpenLevels && (
              <button
                onClick={onOpenLevels}
                className="flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/15 px-3 py-2 text-xs font-extrabold text-amber-300 transition hover:bg-amber-500/25"
              >
                <ListOrdered className="h-4 w-4" />
                Levels (100)
              </button>
            )}
            <button
              onClick={onClose}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 transition hover:border-white/30 hover:text-white"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="mod-scroll flex-1 overflow-y-auto px-6 py-5">
          {/* 6 Game Modes */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {GAME_MODES.map((m) => {
              const Icon = MODE_ICONS[m.id];
              const active = selectedMode === m.id;
              const best = save.highScores[m.id] || 0;
              return (
                <button
                  key={m.id}
                  onClick={() => setSelectedMode(m.id)}
                  className={`flex flex-col rounded-xl border p-4 text-left transition ${
                    active
                      ? 'border-amber-400 bg-amber-500/12'
                      : 'border-white/10 bg-white/[0.03] hover:border-white/30'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div
                      className="flex h-9 w-9 items-center justify-center rounded-lg"
                      style={{ backgroundColor: `${m.accent}25`, color: m.accent }}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-mono-num text-[11px] font-semibold text-amber-300">
                      {m.rewardMult.toFixed(2)}× Cash
                    </span>
                  </div>
                  <div className="mt-3 font-display text-lg font-bold text-white">
                    {m.name}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">
                    {m.subtitle}
                  </p>
                  {best > 0 && (
                    <div className="mt-2 text-[11px] text-slate-400 font-mono-num">
                      Best: {best.toLocaleString()}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Pro AI Duel Sub-Option: Traffic Race vs No Traffic Race */}
          {selectedMode === 'rival' && (
            <div className="mt-5 rounded-xl border border-sky-400/40 bg-sky-500/10 p-4">
              <div className="mb-2.5 flex items-center justify-between text-xs">
                <span className="font-extrabold uppercase tracking-wider text-sky-300">
                  Pro AI Duel Type · Equal Bike &amp; Matched Skill
                </span>
                <span className="font-mono-num text-[11px] font-bold text-amber-300">
                  2.5 km Sprint
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setRivalWithTraffic(true)}
                  className={`rounded-xl border px-4 py-3 text-left transition ${
                    rivalWithTraffic
                      ? 'border-sky-400 bg-sky-500/25 text-white shadow-[0_0_16px_rgba(56,189,248,0.22)]'
                      : 'border-white/15 bg-black/25 text-slate-300 hover:border-white/30'
                  }`}
                >
                  <div className="text-sm font-extrabold">Traffic Race</div>
                  <div className="mt-0.5 text-[11px] text-slate-300">
                    Dodge traffic head-to-head. Win: +Rs. 42K &amp; +1 Gem
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setRivalWithTraffic(false)}
                  className={`rounded-xl border px-4 py-3 text-left transition ${
                    !rivalWithTraffic
                      ? 'border-emerald-400 bg-emerald-500/25 text-white shadow-[0_0_16px_rgba(16,185,129,0.22)]'
                      : 'border-white/15 bg-black/25 text-slate-300 hover:border-white/30'
                  }`}
                >
                  <div className="text-sm font-extrabold">No Traffic Race</div>
                  <div className="mt-0.5 text-[11px] text-slate-300">
                    Clean drag duel with zero cars. Win: +Rs. 28K &amp; +1 Gem
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* Environment Picker OR Career Goals Picker */}
          {selectedMode !== 'career' ? (
            <div className="mt-5">
              <div className="mb-2.5 text-xs font-semibold text-slate-300">
                Highway Time & Atmosphere
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {ENVIRONMENTS.map((env) => {
                  const Icon = ENV_ICONS[env.id];
                  const active = selectedEnv === env.id;
                  return (
                    <button
                      key={env.id}
                      onClick={() => setSelectedEnv(env.id)}
                      className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition ${
                        active
                          ? 'border-amber-400 bg-amber-500/12'
                          : 'border-white/10 bg-white/[0.03] hover:border-white/25'
                      }`}
                    >
                      <div
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white"
                        style={{
                          background: `linear-gradient(135deg, ${env.skyTop}, ${env.skyBottom})`,
                        }}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-white">{env.name}</div>
                        <div className="text-[11px] text-slate-400">{env.subtitle}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="mt-5">
              <div className="mb-2.5 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-300">Career Challenges</span>
                <span className="font-mono-num text-emerald-400">
                  {save.completedChallenges.length} / {CAREER_CHALLENGES.length} Completed
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {CAREER_CHALLENGES.map((ch) => {
                  const done = save.completedChallenges.includes(ch.id);
                  const active = selectedChallengeId === ch.id;
                  return (
                    <button
                      key={ch.id}
                      onClick={() => setSelectedChallengeId(ch.id)}
                      className={`flex items-start justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition ${
                        active
                          ? 'border-emerald-400 bg-emerald-500/12'
                          : 'border-white/10 bg-white/[0.03] hover:border-white/25'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                          {done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
                          <span>{ch.title}</span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          {ch.description}
                        </div>
                        <div className="mt-1 text-[10px] text-slate-400">
                          {ch.mode === 'twoway' ? 'Two-Way' : 'One-Way'} ·{' '}
                          {ch.env.toUpperCase()} · {ch.difficulty}
                        </div>
                      </div>
                      <div className="font-mono-num shrink-0 text-xs font-bold text-amber-400">
                        {formatRs(ch.rewardCash)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Highway Map / Biome Picker (Always available — including Random!) */}
          <div className="mt-5">
            <div className="mb-2.5 text-xs font-semibold text-slate-300">
              Map / Route Biome
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {MAPS.map((m) => {
                const Icon = MAP_ICONS[m.id];
                const active = selectedMap === m.id;
                return (
                  <button
                    key={m.id}
                    onClick={() => setSelectedMap(m.id)}
                    className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition ${
                      active
                        ? 'border-amber-400 bg-amber-500/12'
                        : 'border-white/10 bg-white/[0.03] hover:border-white/25'
                    }`}
                  >
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                      style={{ backgroundColor: `${m.accent}24`, color: m.accent }}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-white">{m.name}</div>
                      <div className="truncate text-[10px] text-slate-400">{m.subtitle}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
          {/* Dynamic Weather Condition Toggle */}
          <div className="mt-5">
            <div className="mb-2.5 text-xs font-semibold text-slate-300">
              Weather Condition
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {WEATHER_OPTIONS.map((w) => {
                const Icon = w.icon;
                const active = selectedWeather === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => handleWeatherPick(w.id)}
                    className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition ${
                      active
                        ? 'border-sky-400 bg-sky-500/14'
                        : 'border-white/10 bg-white/[0.03] hover:border-white/25'
                    }`}
                  >
                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                      style={{ backgroundColor: `${w.accent}24`, color: w.accent }}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">{w.label}</div>
                      <div className="truncate text-[11px] text-slate-400">{w.subtitle}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer Launch CTA */}
        <div className="flex items-center justify-between border-t border-white/10 px-6 py-4 bg-[#070a10]">
          <div className="text-xs text-slate-400">
            Keys: <span className="text-white font-mono">W/↑</span> Gas ·{' '}
            <span className="text-white font-mono">A/D</span> Steer ·{' '}
            <span className="text-white font-mono">E</span> Weather ·{' '}
            <span className="text-white font-mono">C</span> Cam
          </div>
          <button
            onClick={handleLaunch}
            className="flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-3 font-display text-base font-bold text-black transition hover:bg-amber-400 whitespace-nowrap shrink-0"
          >
            <Play className="h-4 w-4 fill-current" />
            Start Ride
          </button>
        </div>
      </div>
    </div>
  );
}
