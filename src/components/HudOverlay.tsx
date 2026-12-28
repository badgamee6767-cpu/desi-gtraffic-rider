import {
  AlertTriangle,
  Bell,
  Camera,
  ChevronLeft,
  ChevronRight,
  CloudFog,
  CloudRain,
  Compass,
  Flame,
  MoveHorizontal,
  Pause,
  Play,
  Snowflake,
  Sun,
  Swords,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { formatRs } from '../game/catalog';
import { ActiveControls } from '../game/gameEngine';
import { HudSnapshot, SteeringMode } from '../game/types';

interface SwipeHandlers {
  onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerUp: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerCancel: (e: React.PointerEvent<HTMLDivElement>) => void;
}

interface HudOverlayProps {
  hud: HudSnapshot;
  hasNitro: boolean;
  isCycle: boolean;
  modeName: string;
  hasTimer: boolean;
  hasBomb: boolean;
  steeringMode: SteeringMode;
  autoGas: boolean;
  tiltAngleDeg: number;
  swipeHandlers?: SwipeHandlers;
  onCalibrateTilt?: () => void;
  onToggleCamera: () => void;
  onCycleWeather: () => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onHonk: () => void;
  onOpenSettings?: () => void;
  onControlChange: (patch: Partial<ActiveControls>) => void;
  onExitRun: () => void;
  onRestartRun: () => void;
}

const RPM_SEGMENTS = 14;

export function HudOverlay({
  hud,
  hasNitro,
  isCycle,
  modeName,
  hasTimer,
  hasBomb,
  steeringMode,
  autoGas,
  tiltAngleDeg,
  swipeHandlers,
  onCalibrateTilt,
  onToggleCamera,
  onCycleWeather,
  onToggleMute,
  onTogglePause,
  onHonk,
  onOpenSettings,
  onControlChange,
  onExitRun,
  onRestartRun,
}: HudOverlayProps) {
  const bindHold = (key: keyof ActiveControls) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      onControlChange({ [key]: true });
    },
    onPointerUp: () => onControlChange({ [key]: false }),
    onPointerLeave: () => onControlChange({ [key]: false }),
    onPointerCancel: () => onControlChange({ [key]: false }),
  });

  const challengePct =
    hud.challengeTarget > 0
      ? Math.min(100, (hud.challengeProgress / hud.challengeTarget) * 100)
      : 0;
  const activeRpmCount = Math.round(Math.min(1, hud.rpmPct) * RPM_SEGMENTS);
  const showSteerButtons = steeringMode === 'buttons' || steeringMode === 'combo';
  const showTiltBadge = steeringMode === 'tilt' || steeringMode === 'combo';
  const tiltPct = Math.max(-1, Math.min(1, tiltAngleDeg / 22));

  return (
    <div className="safe-area-hud pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      {/* Full-canvas swipe steering touch layer (sits behind HUD buttons) */}
      {steeringMode === 'swipe' && swipeHandlers && (
        <div
          {...swipeHandlers}
          aria-label="Swipe Steering Area"
          className="pointer-events-auto fixed inset-0 z-0 touch-none"
        />
      )}

      {/* Top Row: Telemetry Left, Timer/Goal Center, Quick Actions Right */}
      <div className="relative z-10 flex items-start justify-between gap-2 sm:gap-3">
        {/* Left: Crisp Motorsport Score Strip */}
        <div className="flex flex-col gap-0.5 rounded-2xl border border-sky-400/20 border-l-4 border-l-amber-400 bg-[#070b12]/92 px-3 py-2 sm:px-4 sm:py-2.5 shadow-xl">
          <div className="flex items-baseline gap-2">
            <span className="font-mono-num text-xl sm:text-3xl font-extrabold leading-none text-white">
              {hud.score.toLocaleString()}
            </span>
            <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono-num text-[10px] sm:text-[11px] font-bold text-amber-300">
              +{hud.runCash > 0 ? formatRs(hud.runCash) : 'Rs. 0'}
            </span>
          </div>
          <div className="flex items-center gap-2 text-[10px] sm:text-[11px] text-slate-300 font-mono-num">
            <span>{(hud.distanceM / 1000).toFixed(2)} km</span>
            <span className="text-slate-600">·</span>
            <span>{hud.overtakes} pass</span>
            {hud.nearMisses > 0 && (
              <>
                <span className="text-slate-600">·</span>
                <span className="text-sky-300">{hud.nearMisses} close</span>
              </>
            )}
            {hud.combo > 1 && (
              <span className="rounded bg-amber-500 px-1.5 py-0.2 text-[9px] font-extrabold text-black">
                ×{hud.combo}
              </span>
            )}
          </div>
        </div>

        {/* Center: Timer / Speed Bomb / Career Goal / Mode */}
        <div className="flex flex-col items-center gap-1.5">
          {hasTimer && (
            <div
              className={`rounded-2xl border px-4 py-1 sm:px-5 sm:py-1.5 font-mono-num text-xl sm:text-3xl font-extrabold shadow-xl ${
                hud.timeLeftS <= 15
                  ? 'border-rose-500 bg-rose-500/30 text-rose-100'
                  : 'border-sky-400/35 bg-[#05070c]/90 text-sky-300'
              }`}
            >
              {hud.timeLeftS}s
            </div>
          )}

          {hasBomb && (
            <div className="w-40 sm:w-48 rounded-2xl border border-orange-500/50 bg-[#05070c]/92 px-3 py-1.5 sm:px-3.5 sm:py-2 shadow-xl">
              <div className="mb-1 flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-orange-300">
                <span className="flex items-center gap-1">
                  <Flame className="h-3.5 w-3.5" /> Bomb Heat
                </span>
                <span className="font-mono-num">{hud.bombHeatPct}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full transition-all duration-100"
                  style={{
                    width: `${hud.bombHeatPct}%`,
                    backgroundColor: hud.bombHeatPct > 65 ? '#ef4444' : '#f97316',
                  }}
                />
              </div>
            </div>
          )}

          {hud.challengeTarget > 0 && (
            <div className="w-44 sm:w-56 rounded-2xl border border-emerald-400/45 bg-[#05070c]/92 px-3 py-1.5 sm:px-3.5 sm:py-2 shadow-xl">
              <div className="mb-1 flex items-center justify-between text-[10px] sm:text-[11px] font-bold text-emerald-300">
                <span>{hud.levelId ? `LVL ${hud.levelId}` : 'Goal'}</span>
                <span className="font-mono-num">{hud.challengeLabel}</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-emerald-400 transition-all duration-150"
                  style={{ width: `${challengePct}%` }}
                />
              </div>
            </div>
          )}

          {hud.rivalActive && (
            <div className="w-48 sm:w-60 rounded-2xl border border-sky-400/55 bg-[#071120]/94 px-3 py-1.5 sm:px-4 sm:py-2 shadow-xl">
              <div className="flex items-center justify-between text-[11px] sm:text-xs font-extrabold">
                <span className="flex items-center gap-1.5 text-sky-300">
                  <Swords className="h-3.5 w-3.5" />
                  {hud.rivalPosition === 1 ? '1ST PLACE' : '2ND PLACE'}
                </span>
                <span
                  className={`font-mono-num ${
                    (hud.rivalGapM || 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {(hud.rivalGapM || 0) >= 0 ? `+${hud.rivalGapM}m` : `${hud.rivalGapM}m`}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 sm:h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-400 to-amber-400 transition-all duration-100"
                  style={{
                    width: `${Math.min(100, (hud.distanceM / Math.max(1, hud.rivalFinishDistM || 2500)) * 100)}%`,
                  }}
                />
              </div>
              <div className="mt-1 flex items-center justify-between text-[9px] sm:text-[10px] font-mono-num text-slate-300">
                <span>{hud.rivalWithTraffic ? 'Traffic Duel' : 'Clean Duel'}</span>
                <span>
                  {(hud.distanceM / 1000).toFixed(2)} / {((hud.rivalFinishDistM || 2500) / 1000).toFixed(1)} km
                </span>
              </div>
            </div>
          )}

          {!hasTimer && !hasBomb && hud.challengeTarget === 0 && !hud.rivalActive && (
            <div className="hidden sm:flex items-center gap-2 rounded-xl border border-white/12 bg-[#05070c]/85 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              {modeName}
            </div>
          )}
        </div>

        {/* Right: Quick Action Icons */}
        <div className="pointer-events-auto flex touch-none items-center gap-1 sm:gap-1.5">
          <button
            onClick={onHonk}
            title={isCycle ? 'Ring Bell (H)' : 'Horn (H)'}
            className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-white/15 bg-[#05070c]/90 text-slate-200 transition hover:border-amber-400 hover:text-amber-300"
          >
            <Bell className="h-4 w-4" />
          </button>
          <button
            onClick={onCycleWeather}
            title="Cycle Weather (E)"
            className={`flex h-9 sm:h-10 items-center gap-1.5 rounded-xl border px-2.5 sm:px-3 text-xs font-bold transition ${
              hud.weatherMode === 'rain'
                ? 'border-sky-400/70 bg-sky-500/20 text-sky-200 hover:border-sky-300'
                : hud.weatherMode === 'snow'
                ? 'border-cyan-300/70 bg-cyan-400/20 text-cyan-100 hover:border-white'
                : hud.weatherMode === 'fog'
                ? 'border-slate-300/60 bg-slate-500/25 text-slate-100 hover:border-white'
                : 'border-white/15 bg-[#05070c]/90 text-slate-200 hover:border-amber-400 hover:text-amber-300'
            }`}
          >
            {hud.weatherMode === 'rain' ? (
              <CloudRain className="h-4 w-4 text-sky-300" />
            ) : hud.weatherMode === 'snow' ? (
              <Snowflake className="h-4 w-4 text-cyan-200" />
            ) : hud.weatherMode === 'fog' ? (
              <CloudFog className="h-4 w-4 text-slate-200" />
            ) : (
              <Sun className="h-4 w-4 text-amber-300" />
            )}
            <span className="hidden md:inline">
              {hud.weatherMode === 'rain'
                ? 'Rain'
                : hud.weatherMode === 'snow'
                ? 'Snow'
                : hud.weatherMode === 'fog'
                ? 'Fog'
                : 'Clear'}
            </span>
          </button>
          <button
            onClick={onToggleCamera}
            title="Switch Camera View (C)"
            className="flex h-9 sm:h-10 items-center gap-1.5 rounded-xl border border-white/15 bg-[#05070c]/90 px-2.5 sm:px-3 text-xs font-bold text-slate-200 transition hover:border-amber-400 hover:text-amber-300"
          >
            <Camera className="h-4 w-4" />
            <span className="hidden md:inline">
              {hud.cameraMode === 'cockpit' ? '1st' : '3rd'}
            </span>
          </button>
          <button
            onClick={onToggleMute}
            title="Mute / Unmute"
            className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-white/15 bg-[#05070c]/90 text-slate-200 transition hover:border-amber-400"
          >
            {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            onClick={onTogglePause}
            title="Pause (Esc)"
            className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-white/15 bg-[#05070c]/90 text-white transition hover:border-amber-400 hover:text-amber-300"
          >
            {hud.isPaused ? <Play className="h-4 w-4 fill-current" /> : <Pause className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Floating Bonus Callout & Live Status Badges */}
      <div className="pointer-events-none relative z-10 mb-auto mt-3 sm:mt-5 flex flex-col items-center gap-1.5">
        {hud.calloutText && (
          <div
            key={hud.calloutId}
            className="rounded-2xl border border-amber-400/70 bg-[#05070c]/95 px-5 py-1.5 sm:px-6 sm:py-2 text-center shadow-2xl"
          >
            <div className="font-display text-lg sm:text-2xl font-extrabold tracking-wide text-amber-400">
              {hud.calloutText}
            </div>
            {hud.calloutSub && (
              <div className="font-mono-num text-[11px] sm:text-xs font-bold text-emerald-300">
                {hud.calloutSub}
              </div>
            )}
          </div>
        )}
        <div className="flex items-center gap-2">
          {hud.wrongWayActive && (
            <div className="flex items-center gap-1.5 rounded-xl border border-rose-400/60 bg-rose-500/30 px-3 py-1 text-[11px] sm:text-xs font-extrabold tracking-wide text-rose-100">
              <AlertTriangle className="h-3.5 w-3.5" />
              WRONG WAY BONUS
            </div>
          )}
          {hud.wheelieActive && (
            <div className="rounded-xl border border-sky-400/60 bg-sky-500/30 px-3 py-1 text-[11px] sm:text-xs font-extrabold tracking-wide text-sky-100">
              WHEELIE ×2 CASH
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Controls Left, Digital Tachometer & Speedo Center, Brake/Gas/NOS Right */}
      <div className="relative z-10 flex items-end justify-between gap-2 sm:gap-3">
        {/* Left: Touch Steering / Tilt Gauge / Swipe Hint + Wheelie */}
        <div className="pointer-events-auto flex touch-none flex-col items-start gap-1.5">
          {showTiltBadge && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCalibrateTilt?.();
              }}
              title="Tap to re-center tilt"
              className="flex items-center gap-2 rounded-xl border border-emerald-400/45 bg-[#050b0c]/90 px-2.5 py-1 text-[10px] font-bold text-emerald-200 shadow-lg"
            >
              <Compass className="h-3.5 w-3.5 text-emerald-400" />
              <div className="relative h-1.5 w-14 overflow-hidden rounded-full bg-white/15">
                <span
                  className="absolute top-0 h-full w-2 -translate-x-1/2 rounded-full bg-emerald-400 transition-all duration-75"
                  style={{ left: `${50 + tiltPct * 42}%` }}
                />
              </div>
              <span className="font-mono-num text-[9px] text-emerald-300">ZERO</span>
            </button>
          )}

          {steeringMode === 'swipe' && (
            <div className="pointer-events-none flex items-center gap-1.5 rounded-xl border border-purple-400/40 bg-[#080512]/88 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-purple-200 shadow-lg">
              <MoveHorizontal className="h-3.5 w-3.5 text-purple-300" />
              Drag screen to steer
            </div>
          )}

          <div className="flex items-center gap-2">
            {showSteerButtons && (
              <>
                <button
                  {...bindHold('left')}
                  aria-label="Steer Left"
                  className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl border border-white/18 bg-[#05070c]/88 text-white shadow-lg active:scale-95 active:border-amber-400 active:bg-amber-500/25"
                >
                  <ChevronLeft className="h-8 w-8" />
                </button>
                <button
                  {...bindHold('right')}
                  aria-label="Steer Right"
                  className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl border border-white/18 bg-[#05070c]/88 text-white shadow-lg active:scale-95 active:border-amber-400 active:bg-amber-500/25"
                >
                  <ChevronRight className="h-8 w-8" />
                </button>
              </>
            )}
            {!isCycle && (
              <button
                {...bindHold('wheelie')}
                className="flex h-12 sm:h-14 items-center justify-center rounded-2xl border border-sky-400/45 bg-[#05070c]/88 px-3 sm:px-4 text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-sky-300 shadow-lg active:scale-95 active:bg-sky-500/25"
              >
                Wheelie
              </button>
            )}
          </div>
        </div>

        {/* Center: Upgraded Motorsport Speedometer + Segmented LED Tachometer */}
        <div
          className={`flex flex-col items-center rounded-2xl border border-t-2 px-3.5 py-2 sm:px-5 sm:py-2.5 shadow-2xl transition-colors duration-150 ${
            hud.nitroActive
              ? 'border-sky-400/80 border-t-sky-300 bg-[#061426]/94 shadow-[0_0_28px_rgba(56,189,248,0.45)]'
              : 'border-white/15 border-t-amber-400/80 bg-[#070b12]/92'
          }`}
        >
          {/* Segmented LED RPM Bar */}
          <div className="mb-1 sm:mb-1.5 flex items-center gap-0.5 sm:gap-1">
            {Array.from({ length: RPM_SEGMENTS }).map((_, idx) => {
              const lit = idx < activeRpmCount;
              const segColor =
                idx >= 11 ? '#ef4444' : idx >= 7 ? '#f59e0b' : '#38bdf8';
              return (
                <span
                  key={idx}
                  className="h-1.5 sm:h-2 w-1.5 sm:w-3 rounded-sm transition-colors duration-75"
                  style={{
                    backgroundColor: lit ? segColor : 'rgba(255,255,255,0.1)',
                  }}
                />
              );
            })}
          </div>

          <div className="flex items-baseline gap-1.5 sm:gap-2">
            <span
              className={`font-display text-2xl sm:text-5xl font-extrabold leading-none font-mono-num tracking-tight ${
                hud.highSpeedActive ? 'text-amber-400' : 'text-white'
              }`}
            >
              {hud.speedKmh}
            </span>
            <div className="flex flex-col leading-tight">
              <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-slate-400">
                km/h
              </span>
              {!isCycle && (
                <span className="font-mono-num text-[10px] sm:text-xs font-extrabold text-amber-300">
                  GEAR {hud.gear}
                </span>
              )}
            </div>
          </div>

          {hasNitro && (
            <div className="mt-1 sm:mt-1.5 flex w-28 sm:w-48 items-center gap-1.5">
              <Zap className="h-3 w-3 text-sky-400 shrink-0" />
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-sky-400 transition-all duration-75"
                  style={{ width: `${hud.nitroPct}%` }}
                />
              </div>
              <span className="font-mono-num text-[9px] sm:text-[10px] font-bold text-sky-300 w-7 text-right">
                {hud.nitroPct}%
              </span>
            </div>
          )}
        </div>

        {/* Right: Nitro / Brake / Throttle (or Auto-Gas badge) */}
        <div className="pointer-events-auto flex touch-none items-end gap-1.5 sm:gap-2">
          {hasNitro && (
            <button
              {...bindHold('nitro')}
              aria-label="Nitro Boost"
              className={`flex h-13 w-13 sm:h-16 sm:w-16 flex-col items-center justify-center rounded-2xl border shadow-lg transition active:scale-95 ${
                hud.nitroActive
                  ? 'border-sky-300 bg-sky-400/40 text-white shadow-[0_0_22px_rgba(56,189,248,0.65)]'
                  : 'border-sky-400/55 bg-sky-500/20 text-sky-200 active:bg-sky-500/45'
              }`}
            >
              <Zap className="h-5 w-5" />
              <span className="text-[10px] font-extrabold">NOS</span>
            </button>
          )}
          <button
            {...bindHold('brake')}
            className="flex h-14 w-14 sm:h-16 sm:w-16 flex-col items-center justify-center rounded-2xl border border-rose-400/50 bg-rose-500/22 text-xs font-extrabold text-rose-100 shadow-lg active:scale-95 active:bg-rose-500/45"
          >
            BRK
          </button>
          <button
            {...bindHold('throttle')}
            className={`flex h-16 w-16 sm:h-20 sm:w-20 flex-col items-center justify-center rounded-2xl border text-xs sm:text-sm font-extrabold shadow-lg active:scale-95 ${
              autoGas
                ? 'border-emerald-300 bg-emerald-500/38 text-emerald-50'
                : 'border-emerald-400/65 bg-emerald-500/28 text-emerald-100 active:bg-emerald-500/48'
            }`}
          >
            <span>GAS</span>
            {autoGas && (
              <span className="mt-0.5 text-[8px] font-extrabold uppercase tracking-wider text-emerald-200">
                AUTO
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Pause Modal Overlay */}
      {hud.isPaused && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/82 p-4">
          <div className="w-full max-w-xs rounded-2xl border border-white/12 bg-[#05070c] p-6 text-center shadow-2xl">
            <h3 className="font-display text-2xl font-extrabold text-white">Paused</h3>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                onClick={onTogglePause}
                className="w-full rounded-xl bg-amber-500 py-3 font-display text-sm font-extrabold text-black hover:bg-amber-400"
              >
                Resume Ride
              </button>
              <button
                onClick={onRestartRun}
                className="w-full rounded-xl border border-white/15 bg-white/5 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
              >
                Restart
              </button>
              {onOpenSettings && (
                <button
                  onClick={onOpenSettings}
                  className="w-full rounded-xl border border-amber-400/35 bg-amber-500/12 py-2.5 text-sm font-semibold text-amber-300 hover:bg-amber-500/20"
                >
                  Graphics &amp; Settings
                </button>
              )}
              <button
                onClick={onExitRun}
                className="w-full rounded-xl border border-white/15 bg-white/5 py-2.5 text-sm font-semibold text-slate-300 hover:text-white"
              >
                Exit to Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
