import { useState } from 'react';
import {
  Camera,
  Check,
  Compass,
  Copy,
  Download,
  Gauge,
  Hand,
  Maximize2,
  Monitor,
  MoveHorizontal,
  Settings,
  Smartphone,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { TiltPermissionState } from '../hooks/useMobileControls';
import { isFullscreenActive, toggleFullscreen } from '../game/mobileUtils';
import { CameraMode, GraphicsQuality, SteeringMode } from '../game/types';

interface SettingsModalProps {
  graphicsQuality: GraphicsQuality;
  steeringMode: SteeringMode;
  tiltSensitivity: number;
  autoGas: boolean;
  tiltAngleDeg: number;
  tiltSupported: boolean;
  tiltPermission: TiltPermissionState;
  muted: boolean;
  cameraMode: CameraMode;
  onChangeQuality: (q: GraphicsQuality) => void;
  onChangeSteeringMode: (mode: SteeringMode) => void;
  onChangeTiltSensitivity: (val: number) => void;
  onToggleAutoGas: () => void;
  onCalibrateTilt: () => void;
  onRequestTiltPermission: () => Promise<TiltPermissionState>;
  onToggleMute: () => void;
  onChangeCamera: (mode: CameraMode) => void;
  onClose: () => void;
}

const MOBILE_APP_URL =
  'https://ais-dev-hltuz5n67ui34jgsmja63o-1051212897343.asia-southeast1.run.app';

const QUALITY_OPTIONS: {
  id: GraphicsQuality;
  title: string;
  badge: string;
  resLabel: string;
  desc: string;
  accent: string;
  icon: typeof Zap;
}[] = [
  {
    id: 'low',
    title: 'Low',
    badge: 'Best FPS',
    resLabel: '55% Resolution · No Shadows',
    desc: 'Auto-picked on phones for smooth speed, lighter reflections & low battery drain.',
    accent: '#34d399',
    icon: Zap,
  },
  {
    id: 'high',
    title: 'High',
    badge: 'Balanced',
    resLabel: 'HD Resolution · 1K Shadows',
    desc: 'Sharp metallic clearcoat reflections, dynamic shadows, and full nitro effects.',
    accent: '#38bdf8',
    icon: Monitor,
  },
  {
    id: 'ultra',
    title: 'Ultra',
    badge: 'Max HDR',
    resLabel: 'Full 2× Resolution · 2K Shadows',
    desc: 'Crispest resolution, maximum metallic mirror reflections, HDR glow, and long draw distance.',
    accent: '#f59e0b',
    icon: Sparkles,
  },
];

const STEERING_OPTIONS: {
  id: SteeringMode;
  title: string;
  sub: string;
  icon: typeof Hand;
  accent: string;
}[] = [
  { id: 'buttons', title: 'Buttons', sub: 'Left / Right touch', icon: Hand, accent: '#38bdf8' },
  { id: 'tilt', title: 'Tilt', sub: 'Phone gyroscope', icon: Compass, accent: '#34d399' },
  { id: 'swipe', title: 'Swipe', sub: 'Drag anywhere', icon: MoveHorizontal, accent: '#c084fc' },
  { id: 'combo', title: 'Combo', sub: 'Buttons + Tilt', icon: Smartphone, accent: '#f59e0b' },
];

export function SettingsModal({
  graphicsQuality,
  steeringMode,
  tiltSensitivity,
  autoGas,
  tiltAngleDeg,
  tiltSupported,
  tiltPermission,
  muted,
  cameraMode,
  onChangeQuality,
  onChangeSteeringMode,
  onChangeTiltSensitivity,
  onToggleAutoGas,
  onCalibrateTilt,
  onRequestTiltPermission,
  onToggleMute,
  onChangeCamera,
  onClose,
}: SettingsModalProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [copied, setCopied] = useState(false);
  const [isFs, setIsFs] = useState(() => isFullscreenActive());
  const usesTilt = steeringMode === 'tilt' || steeringMode === 'combo';

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(MOBILE_APP_URL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored in restricted clipboard contexts
    }
  };

  const handleSteeringSelect = async (mode: SteeringMode) => {
    if ((mode === 'tilt' || mode === 'combo') && tiltPermission === 'prompt') {
      await onRequestTiltPermission();
    }
    onChangeSteeringMode(mode);
  };

  const handleToggleFullscreen = async () => {
    const active = await toggleFullscreen();
    setIsFs(active);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/86 p-2.5 sm:p-4">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#05070c] shadow-[0_24px_80px_rgba(0,0,0,0.92)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-[#080b12] px-4 py-3 sm:px-5 sm:py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-500/12 text-amber-400">
              <Settings className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg sm:text-xl font-black uppercase tracking-wide text-white">
                Settings
              </h2>
              <p className="text-[11px] text-slate-400">
                Graphics, mobile controls &amp; Android APK Builder
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#0b1019] text-slate-300 transition hover:border-white/30 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mod-scroll flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
          {/* Graphics Quality Selector */}
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
                Graphics Quality
              </span>
              <span className="font-mono-num text-[11px] font-bold uppercase text-amber-400">
                Active: {graphicsQuality}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {QUALITY_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = graphicsQuality === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeQuality(opt.id)}
                    className={`flex flex-col rounded-xl border p-3.5 text-left transition ${
                      active
                        ? 'bg-[#0b1220] shadow-lg'
                        : 'border-white/10 bg-[#080b12] hover:border-white/25'
                    }`}
                    style={
                      active
                        ? { borderColor: opt.accent, boxShadow: `0 0 18px ${opt.accent}24` }
                        : undefined
                    }
                  >
                    <div className="flex items-center justify-between">
                      <Icon className="h-4 w-4" style={{ color: opt.accent }} />
                      <span
                        className="rounded px-1.5 py-0.5 text-[9px] font-extrabold uppercase"
                        style={{
                          backgroundColor: `${opt.accent}20`,
                          color: opt.accent,
                        }}
                      >
                        {opt.badge}
                      </span>
                    </div>
                    <div className="mt-2 font-display text-base font-black text-white">
                      {opt.title}
                    </div>
                    <div
                      className="mt-0.5 font-mono-num text-[10px] font-bold"
                      style={{ color: opt.accent }}
                    >
                      {opt.resLabel}
                    </div>
                    <p className="mt-1.5 text-[10.5px] leading-snug text-slate-400">
                      {opt.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mobile Steering Controls */}
          <div className="rounded-2xl border border-white/10 bg-[#080b12] p-3.5 sm:p-4">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
                Mobile Steering Controls
              </span>
              <span className="font-mono-num text-[11px] font-bold uppercase text-cyan-300">
                {steeringMode}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {STEERING_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = steeringMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSteeringSelect(opt.id)}
                    className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition ${
                      active
                        ? 'bg-[#0b1220]'
                        : 'border-white/10 bg-[#05070c] hover:border-white/25'
                    }`}
                    style={
                      active
                        ? { borderColor: opt.accent, boxShadow: `0 0 14px ${opt.accent}24` }
                        : undefined
                    }
                  >
                    <Icon className="h-4 w-4" style={{ color: opt.accent }} />
                    <div className="mt-1.5 font-display text-xs font-black uppercase text-white">
                      {opt.title}
                    </div>
                    <div className="text-[10px] text-slate-400">{opt.sub}</div>
                  </button>
                );
              })}
            </div>

            {/* Tilt calibration & sensitivity panel */}
            {usesTilt && (
              <div className="mt-3 space-y-2.5 rounded-xl border border-emerald-400/25 bg-[#050b0c] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[11px] font-bold text-slate-200">
                    <Compass className="h-3.5 w-3.5 text-emerald-400" />
                    <span>
                      Tilt Angle:{' '}
                      <strong className="font-mono-num text-emerald-300">
                        {tiltAngleDeg >= 0 ? `+${tiltAngleDeg.toFixed(1)}°` : `${tiltAngleDeg.toFixed(1)}°`}
                      </strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {tiltPermission === 'prompt' && (
                      <button
                        type="button"
                        onClick={onRequestTiltPermission}
                        className="rounded-lg bg-emerald-500 px-2.5 py-1 text-[10px] font-extrabold uppercase text-black"
                      >
                        Enable Motion
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onCalibrateTilt}
                      className="rounded-lg border border-emerald-400/45 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-extrabold uppercase text-emerald-200 hover:bg-emerald-500/25"
                    >
                      Set Center
                    </button>
                  </div>
                </div>
                {!tiltSupported && (
                  <p className="text-[10.5px] text-amber-300">
                    No motion sensor detected on this device/browser — Buttons or Swipe will work best.
                  </p>
                )}
                {tiltPermission === 'denied' && (
                  <p className="text-[10.5px] text-rose-300">
                    Motion permission denied. Allow Motion &amp; Orientation access in browser settings or switch to Buttons/Swipe.
                  </p>
                )}
                <div className="flex items-center gap-3">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
                    Sensitivity
                  </span>
                  <input
                    type="range"
                    min={0.6}
                    max={2.0}
                    step={0.05}
                    value={tiltSensitivity}
                    onChange={(e) => onChangeTiltSensitivity(parseFloat(e.target.value))}
                    className="h-1.5 flex-1 cursor-pointer appearance-none rounded-lg bg-white/15 accent-emerald-400"
                  />
                  <span className="w-10 text-right font-mono-num text-[11px] font-bold text-emerald-300">
                    {tiltSensitivity.toFixed(2)}×
                  </span>
                </div>
              </div>
            )}

            {/* Swipe sensitivity slider */}
            {steeringMode === 'swipe' && (
              <div className="mt-3 flex items-center gap-3 rounded-xl border border-purple-400/25 bg-[#0a0712] p-3">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-300 shrink-0">
                  Swipe Speed
                </span>
                <input
                  type="range"
                  min={0.6}
                  max={2.0}
                  step={0.05}
                  value={tiltSensitivity}
                  onChange={(e) => onChangeTiltSensitivity(parseFloat(e.target.value))}
                  className="h-1.5 flex-1 cursor-pointer appearance-none rounded-lg bg-white/15 accent-purple-400"
                />
                <span className="w-10 text-right font-mono-num text-[11px] font-bold text-purple-300">
                  {tiltSensitivity.toFixed(2)}×
                </span>
              </div>
            )}
          </div>

          {/* Audio, Camera, Auto-Gas & Fullscreen */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <button
              type="button"
              onClick={onToggleAutoGas}
              className="flex flex-col items-start justify-between gap-1.5 rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 transition hover:border-emerald-400/50"
            >
              <div className="flex w-full items-center justify-between">
                <Gauge className={`h-4 w-4 ${autoGas ? 'text-emerald-400' : 'text-slate-400'}`} />
                <span
                  className={`rounded px-1.5 py-0.5 text-[9px] font-extrabold uppercase ${
                    autoGas ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/10 text-slate-400'
                  }`}
                >
                  {autoGas ? 'On' : 'Off'}
                </span>
              </div>
              <span className="text-[11px] font-bold text-white">Auto-Gas</span>
            </button>

            <button
              type="button"
              onClick={handleToggleFullscreen}
              className="flex flex-col items-start justify-between gap-1.5 rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 transition hover:border-amber-400/50"
            >
              <div className="flex w-full items-center justify-between">
                <Maximize2 className="h-4 w-4 text-amber-400" />
                <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-amber-300">
                  {isFs ? 'Exit' : 'Full'}
                </span>
              </div>
              <span className="text-[11px] font-bold text-white">Fullscreen</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              className="flex flex-col items-start justify-between gap-1.5 rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 transition hover:border-white/25"
            >
              <div className="flex w-full items-center justify-between">
                {muted ? (
                  <VolumeX className="h-4 w-4 text-rose-400" />
                ) : (
                  <Volume2 className="h-4 w-4 text-emerald-400" />
                )}
                <span
                  className={`rounded px-1.5 py-0.5 text-[9px] font-extrabold uppercase ${
                    muted ? 'bg-rose-500/20 text-rose-300' : 'bg-emerald-500/20 text-emerald-300'
                  }`}
                >
                  {muted ? 'Muted' : 'On'}
                </span>
              </div>
              <span className="text-[11px] font-bold text-white">Game Audio</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeCamera(cameraMode === 'cockpit' ? 'chase' : 'cockpit')}
              className="flex flex-col items-start justify-between gap-1.5 rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 transition hover:border-white/25"
            >
              <div className="flex w-full items-center justify-between">
                <Camera className="h-4 w-4 text-sky-400" />
                <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-sky-300">
                  {cameraMode === 'cockpit' ? '1st' : '3rd'}
                </span>
              </div>
              <span className="text-[11px] font-bold text-white">Camera View</span>
            </button>
          </div>

          {/* Mobile App Install (PWA) & Android APK Builder Downloads */}
          <div className="rounded-2xl border border-cyan-400/25 bg-[#070d16] p-4">
            <div className="flex items-center gap-2">
              <Smartphone className="h-5 w-5 text-cyan-300" />
              <div className="font-display text-sm font-black uppercase tracking-wide text-white">
                Android APK Builder &amp; Mobile Install
              </div>
            </div>

            {isInstalled ? (
              <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-300">
                <Check className="h-4 w-4" />
                App is already installed on this device!
              </div>
            ) : isInstallable ? (
              <button
                type="button"
                onClick={install}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 px-4 py-3 font-display text-xs font-black uppercase tracking-wider text-black transition hover:from-cyan-300 hover:to-sky-400"
              >
                <Download className="h-4 w-4" />
                Install App on This Device
              </button>
            ) : isIOS ? (
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                On iPhone/iPad Safari: tap <strong className="text-white">Share</strong> then{' '}
                <strong className="text-cyan-300">Add to Home Screen</strong> to install fullscreen.
              </p>
            ) : (
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                Download the <strong className="text-emerald-300">Android APK Builder ZIP</strong> below to compile a real landscape <strong className="text-white">.APK</strong> automatically via GitHub Actions, or open the link below in Chrome to install instantly as a fullscreen mobile app.
              </p>
            )}

            {/* Highlighted APK Builder CTA */}
            <a
              href="/downloads/Desi-Highway-Rider-Android-APK-Builder.zip"
              download="Desi-Highway-Rider-Android-APK-Builder.zip"
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/60 bg-gradient-to-r from-emerald-500/25 to-cyan-500/20 px-4 py-3 font-display text-xs font-black uppercase tracking-wider text-emerald-200 transition hover:from-emerald-500/35 hover:to-cyan-500/30"
            >
              <Download className="h-4 w-4 text-emerald-300" />
              Download Android APK Builder (Capacitor + GitHub CI)
            </a>

            {/* Secondary ZIP Download Links */}
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
              <a
                href="/downloads/Desi-Highway-Rider-FULL.zip"
                download="Desi-Highway-Rider-FULL.zip"
                className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/12 px-3 py-2 text-[11px] font-extrabold text-amber-300 transition hover:bg-amber-500/22"
              >
                <Download className="h-3.5 w-3.5" />
                Full ZIP
              </a>
              <a
                href="/downloads/Desi-Highway-Rider-PC.zip"
                download="Desi-Highway-Rider-PC.zip"
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#0a1019] px-3 py-2 text-[11px] font-bold text-slate-200 transition hover:border-amber-400"
              >
                <Download className="h-3.5 w-3.5 text-amber-400" />
                PC Build
              </a>
              <a
                href="/downloads/Desi-Highway-Rider-Source.zip"
                download="Desi-Highway-Rider-Source.zip"
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#0a1019] px-3 py-2 text-[11px] font-bold text-slate-200 transition hover:border-sky-400"
              >
                <Download className="h-3.5 w-3.5 text-sky-400" />
                Source Code
              </a>
            </div>

            {/* Direct Mobile Link Copy Bar */}
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-white/10 bg-[#05070c] p-2">
              <span className="min-w-0 flex-1 truncate px-1.5 font-mono-num text-[11px] text-sky-300">
                {MOBILE_APP_URL}
              </span>
              <button
                type="button"
                onClick={handleCopyLink}
                className="flex shrink-0 items-center gap-1 rounded-lg border border-white/15 bg-[#0e1522] px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:border-cyan-400"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5 text-cyan-300" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
