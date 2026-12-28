import { Gem, HeartPulse, Shield, XCircle } from 'lucide-react';
import { formatRs } from '../game/catalog';

interface ReviveModalProps {
  costGems: number;
  currentGems: number;
  isAdmin?: boolean;
  distanceM: number;
  score: number;
  runCash: number;
  onRevive: () => void;
  onSkip: () => void;
}

export function ReviveModal({
  costGems,
  currentGems,
  isAdmin,
  distanceM,
  score,
  runCash,
  onRevive,
  onSkip,
}: ReviveModalProps) {
  const canAfford = Boolean(isAdmin) || currentGems >= costGems;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-4">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-rose-500/40 bg-[#05070c] shadow-[0_24px_80px_rgba(0,0,0,0.9)]">
        {/* Top Accent Strip */}
        <div className="h-1.5 w-full bg-gradient-to-r from-rose-600 via-amber-500 to-cyan-400" />

        <div className="p-6 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-500/45 bg-rose-500/12 text-rose-400">
            <HeartPulse className="h-8 w-8" />
          </div>

          <h2 className="mt-3 font-display text-3xl font-black uppercase tracking-wide text-white">
            You Crashed!
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Use rare <span className="font-bold text-cyan-300">Revive Gems</span> to respawn right here and keep your run alive.
          </p>

          {/* Current Run Progress */}
          <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-[#0a0e16] p-3 font-mono-num">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-500">Distance</div>
              <div className="text-sm font-extrabold text-white">{(distanceM / 1000).toFixed(2)} km</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-500">Score</div>
              <div className="text-sm font-extrabold text-amber-400">{score.toLocaleString()}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-500">Earned</div>
              <div className="text-sm font-extrabold text-emerald-400">+{formatRs(runCash)}</div>
            </div>
          </div>

          {/* Gems Balance & Cost Box */}
          <div className="mt-4 flex items-center justify-between rounded-xl border border-cyan-400/35 bg-cyan-500/8 px-4 py-3">
            <div className="flex items-center gap-2 text-left">
              <Gem className="h-5 w-5 text-cyan-300" />
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-200/80">
                  Your Gems
                </div>
                <div className="font-mono-num text-lg font-extrabold text-cyan-200">
                  {isAdmin ? '∞' : currentGems}
                </div>
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Respawn Cost
              </div>
              <div className="font-mono-num text-lg font-extrabold text-white">
                {costGems} {costGems === 1 ? 'Gem' : 'Gems'}
              </div>
            </div>
          </div>

          {!canAfford && (
            <p className="mt-2.5 text-[11px] font-medium text-rose-300">
              Not enough Revive Gems! Earn Gems by winning Pro AI Duels, clearing Boss Levels (10, 20…), riding 5+ km, Legend Trophies, or the Daily Wheel.
            </p>
          )}

          <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-emerald-300/90">
            <Shield className="h-3.5 w-3.5" />
            <span>Clears nearby traffic + 3s invulnerability shield</span>
          </div>

          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              disabled={!canAfford}
              onClick={onRevive}
              className={`flex w-full items-center justify-center gap-2 rounded-xl py-3.5 font-display text-sm font-black uppercase tracking-wider transition ${
                canAfford
                  ? 'bg-gradient-to-r from-cyan-400 to-sky-500 text-black shadow-[0_0_24px_rgba(34,211,238,0.35)] hover:from-cyan-300 hover:to-sky-400'
                  : 'cursor-not-allowed border border-white/10 bg-white/5 text-slate-500'
              }`}
            >
              <Gem className="h-4 w-4" />
              {canAfford
                ? `Respawn Here (${costGems} ${costGems === 1 ? 'Gem' : 'Gems'})`
                : 'Insufficient Gems'}
            </button>

            <button
              type="button"
              onClick={onSkip}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-[#0b1018] py-3 text-xs font-bold text-slate-300 transition hover:border-white/30 hover:text-white"
            >
              <XCircle className="h-4 w-4" />
              End Run &amp; See Results
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
