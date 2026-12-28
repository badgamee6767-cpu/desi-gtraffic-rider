import { ArrowRight, Gem, RotateCcw, Star, Trophy, Wrench, Home } from 'lucide-react';
import { formatRs } from '../game/catalog';
import { RunResult } from '../game/types';

interface ResultModalProps {
  result: RunResult;
  onRetry: () => void;
  onOpenGarage: () => void;
  onBackMenu: () => void;
  onNextLevel?: (levelId: number) => void;
}

export function ResultModal({
  result,
  onRetry,
  onOpenGarage,
  onBackMenu,
  onNextLevel,
}: ResultModalProps) {
  const headline =
    result.reason === 'rival_win'
      ? 'Pro AI Defeated!'
      : result.reason === 'rival_lose'
      ? 'Rival Won!'
      : result.levelCompleted && result.levelId
      ? `Level ${result.levelId} Clear!`
      : result.reason === 'goal_complete'
      ? 'Challenge Complete!'
      : result.reason === 'timeup'
      ? 'Time Up!'
      : result.reason === 'bomb'
      ? 'Engine Overheated!'
      : 'Crash!';

  const rows = [
    { label: `Distance (${(result.distanceM / 1000).toFixed(2)} km)`, val: result.distanceCash },
    { label: `Near Misses (${result.nearMisses} · max ×${Math.max(1, result.bestCombo)})`, val: result.nearMissCash },
    { label: 'High Speed Bonus', val: result.speedCash },
    { label: `Wrong-Way (${result.wrongWayTimeS.toFixed(1)}s)`, val: result.wrongWayCash },
    { label: `Wheelie Style (${result.wheelieTimeS.toFixed(1)}s)`, val: result.wheelieCash },
    { label: 'Bike Beauty Bonus', val: result.beautyBonusCash },
    ...(result.goalCash > 0
      ? [
          {
            label:
              result.reason === 'rival_win'
                ? 'Pro AI Duel Victory Bonus'
                : result.reason === 'rival_lose'
                ? 'Duel Finish Bonus'
                : result.levelId
                ? `Level ${result.levelId} Reward`
                : 'Goal Reward',
            val: result.goalCash,
            highlight: result.reason !== 'rival_lose',
          },
        ]
      : []),
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/88 p-4">
      <div className="w-full max-w-md rounded-2xl border border-white/12 bg-[#05070c] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.92)]">
        <div className="text-center">
          <div className="text-xs font-semibold text-amber-400">
            {result.mode === 'rival' && typeof result.rivalGapM === 'number'
              ? `${result.rivalWithTraffic ? 'Traffic Duel' : 'Clean Duel'} · Gap ${result.rivalGapM >= 0 ? `+${result.rivalGapM}m` : `${result.rivalGapM}m`}`
              : result.levelId
              ? `Level ${result.levelId}${result.isNewRecord ? ' · New Best!' : ''}`
              : result.isNewRecord
              ? 'New High Score!'
              : `Top Speed ${result.topSpeedKmh} km/h`}
          </div>
          <h2
            className={`mt-1 font-display text-3xl font-extrabold ${
              result.reason === 'goal_complete' || result.reason === 'rival_win'
                ? 'text-emerald-400'
                : 'text-white'
            }`}
          >
            {headline}
          </h2>
          {result.levelCompleted && (
            <div className="mt-2 flex items-center justify-center gap-1.5">
              {[1, 2, 3].map((st) => (
                <Star
                  key={st}
                  className={`h-7 w-7 ${
                    st <= (result.levelStarsEarned || 1)
                      ? 'fill-amber-400 text-amber-400'
                      : 'fill-slate-800 text-slate-700'
                  }`}
                />
              ))}
            </div>
          )}
          <div className="mt-2 font-mono-num text-4xl font-bold text-amber-400">
            {result.score.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-400">Points</div>
        </div>

        <div className="mt-5 rounded-xl border border-white/10 bg-white/[0.03] p-4">
          <div className="flex flex-col gap-1.5">
            {rows
              .filter((r) => r.val > 0 || r.highlight)
              .map((r) => (
                <div key={r.label} className="flex items-center justify-between text-xs">
                  <span className={r.highlight ? 'font-bold text-emerald-300' : 'text-slate-300'}>
                    {r.label}
                  </span>
                  <span
                    className={`font-mono-num font-semibold ${
                      r.highlight ? 'text-emerald-300' : 'text-white'
                    }`}
                  >
                    +{formatRs(r.val)}
                  </span>
                </div>
              ))}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3">
            <span className="flex items-center gap-1.5 text-sm font-bold text-white">
              <Trophy className="h-4 w-4 text-amber-400" />
              Total Earned
            </span>
            <div className="flex items-center gap-2">
              {(result.gemsEarned || 0) > 0 && (
                <span className="flex items-center gap-1 rounded-lg border border-cyan-400/50 bg-cyan-500/15 px-2 py-0.5 font-mono-num text-xs font-extrabold text-cyan-200">
                  <Gem className="h-3.5 w-3.5" />+{result.gemsEarned}
                </span>
              )}
              <span className="font-mono-num text-xl font-bold text-amber-400">
                +{formatRs(result.totalCash)}
              </span>
            </div>
          </div>
        </div>

        {result.levelCompleted && result.nextLevelId && onNextLevel && (
          <button
            onClick={() => onNextLevel(result.nextLevelId!)}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 font-display text-sm font-extrabold text-black transition hover:bg-emerald-400"
          >
            Next Level {result.nextLevelId}
            <ArrowRight className="h-4 w-4" />
          </button>
        )}

        <div className="mt-3 grid grid-cols-3 gap-2">
          <button
            onClick={onBackMenu}
            className="flex flex-col items-center justify-center gap-1 rounded-xl border border-white/15 bg-white/5 py-3 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
          >
            <Home className="h-4 w-4" />
            Menu
          </button>
          <button
            onClick={onOpenGarage}
            className="flex flex-col items-center justify-center gap-1 rounded-xl border border-amber-400/40 bg-amber-500/15 py-3 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25"
          >
            <Wrench className="h-4 w-4" />
            Garage
          </button>
          <button
            onClick={onRetry}
            className="flex flex-col items-center justify-center gap-1 rounded-xl bg-amber-500 py-3 text-xs font-bold text-black transition hover:bg-amber-400"
          >
            <RotateCcw className="h-4 w-4" />
            Retry
          </button>
        </div>
      </div>
    </div>
  );
}
