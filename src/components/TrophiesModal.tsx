import { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Crown,
  Flame,
  Gauge,
  Gem,
  Gift,
  Lock,
  Medal,
  Route,
  Trophy,
  Wrench,
  X,
} from 'lucide-react';
import {
  countClearedLevels,
  countFullyModifiedBikes,
  evaluateAchievements,
  TIER_STYLES,
  TrophyCategory,
  TrophyTier,
} from '../game/achievements';
import { soundEngine } from '../game/audio';
import { BIKES, formatRs } from '../game/catalog';
import { SaveData } from '../game/types';

interface TrophiesModalProps {
  save: SaveData;
  onClaimTrophy: (id: string, rewardCash: number, rewardGems: number, title: string, isLegend: boolean) => void;
  onClaimAll: (items: { id: string; rewardCash: number; rewardGems: number; title: string }[]) => void;
  onClose: () => void;
}

const FILTER_TABS: { id: TrophyCategory; label: string; icon: typeof Trophy }[] = [
  { id: 'all', label: 'All', icon: Trophy },
  { id: 'distance', label: 'Distance', icon: Route },
  { id: 'stunts', label: 'Stunts', icon: Flame },
  { id: 'garage', label: 'Garage', icon: Wrench },
  { id: 'career', label: 'Career', icon: Award },
];

const TIER_ICONS: Record<TrophyTier, typeof Trophy> = {
  bronze: Medal,
  silver: Award,
  gold: Trophy,
  legend: Crown,
};

export function TrophiesModal({
  save,
  onClaimTrophy,
  onClaimAll,
  onClose,
}: TrophiesModalProps) {
  const [filter, setFilter] = useState<TrophyCategory>('all');

  const statuses = useMemo(() => evaluateAchievements(save), [save]);
  const unlockedCount = statuses.filter((s) => s.unlocked).length;
  const claimedCount = statuses.filter((s) => s.claimed).length;
  const claimableList = statuses.filter((s) => s.claimable);
  const claimableTotal = claimableList.reduce((sum, s) => sum + s.def.rewardCash, 0);

  const visibleStatuses = useMemo(() => {
    const base = filter === 'all' ? statuses : statuses.filter((s) => s.def.category === filter);
    // Float claimable trophies to top so players spot rewards immediately
    return [...base].sort((a, b) => {
      if (a.claimable !== b.claimable) return a.claimable ? -1 : 1;
      if (a.claimed !== b.claimed) return a.claimed ? 1 : -1;
      return b.pct - a.pct;
    });
  }, [statuses, filter]);

  const totalDistKm = Math.max(save.bestDistanceKm || 0, save.totalDistanceKm || 0);
  const totalNearMisses = save.totalNearMisses || 0;
  const moddedCount = useMemo(() => countFullyModifiedBikes(save), [save]);
  const clearedLevels = useMemo(() => countClearedLevels(save), [save]);

  const handleClaim = (id: string, rewardCash: number, rewardGems: number, title: string, tier: TrophyTier) => {
    soundEngine.playWheelWin(tier === 'legend' || tier === 'gold');
    onClaimTrophy(id, rewardCash, rewardGems, title, tier === 'legend');
  };

  const handleClaimAllClick = () => {
    if (claimableList.length === 0) return;
    soundEngine.playWheelWin(true);
    onClaimAll(
      claimableList.map((s) => ({
        id: s.def.id,
        rewardCash: s.def.rewardCash,
        rewardGems: s.def.rewardGems || 0,
        title: s.def.title,
      }))
    );
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/88 p-3 sm:p-4">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#05070c] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#080b12] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-400/50 bg-amber-500/15 text-amber-300">
              <Trophy className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white">
                  Trophies Cabinet
                </h2>
                <span className="rounded-md bg-amber-500/20 px-2 py-0.5 font-mono-num text-[11px] font-bold text-amber-300">
                  {unlockedCount} / {statuses.length}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Complete highway &amp; garage milestones to unlock cash trophy rewards ({claimedCount} claimed).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {claimableList.length > 0 && (
              <button
                type="button"
                onClick={handleClaimAllClick}
                className="flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-extrabold text-black transition hover:bg-amber-400 whitespace-nowrap"
              >
                <Gift className="h-4 w-4" />
                Claim All ({formatRs(claimableTotal)})
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 transition hover:border-white/30 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Lifetime Stats Ribbon */}
        <div className="grid grid-cols-2 gap-2 border-b border-white/10 bg-[#090d13] px-5 py-3 sm:grid-cols-4">
          <div className="rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Total Distance
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 font-mono-num text-base font-extrabold text-white">
              <Route className="h-4 w-4 text-sky-400" />
              {totalDistKm.toFixed(1)} km
            </div>
          </div>
          <div className="rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Near Misses
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 font-mono-num text-base font-extrabold text-white">
              <Flame className="h-4 w-4 text-amber-400" />
              {totalNearMisses.toLocaleString()}
            </div>
          </div>
          <div className="rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Fully Modified
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 font-mono-num text-base font-extrabold text-white">
              <Wrench className="h-4 w-4 text-purple-400" />
              {moddedCount} / {BIKES.length}
            </div>
          </div>
          <div className="rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Levels Cleared
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 font-mono-num text-base font-extrabold text-white">
              <Gauge className="h-4 w-4 text-emerald-400" />
              {clearedLevels} / 100
            </div>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="flex items-center gap-2 overflow-x-auto border-b border-white/10 bg-[#0b0f14] px-5 py-2.5">
          {FILTER_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = filter === tab.id;
            const tabClaimable =
              tab.id === 'all'
                ? claimableList.length
                : claimableList.filter((s) => s.def.category === tab.id).length;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setFilter(tab.id);
                }}
                className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
                {tabClaimable > 0 && (
                  <span className="rounded bg-emerald-400 px-1.5 py-0.2 font-mono-num text-[10px] font-extrabold text-black">
                    {tabClaimable}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Trophy Shelf Grid */}
        <div className="mod-scroll flex-1 overflow-y-auto px-5 py-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {visibleStatuses.map(({ def, current, pct, unlocked, claimed, claimable }) => {
              const tier = TIER_STYLES[def.tier];
              const TierIcon = TIER_ICONS[def.tier];
              const valueText = def.formatValue
                ? def.formatValue(current, def.target)
                : `${Math.floor(current)} / ${def.target}`;

              return (
                <div
                  key={def.id}
                  className={`flex flex-col justify-between rounded-xl border p-4 transition ${
                    claimable
                      ? 'border-emerald-400/80 bg-emerald-500/10 shadow-[0_0_20px_rgba(16,185,129,0.18)]'
                      : claimed
                      ? `${tier.border} ${tier.bg} opacity-90`
                      : 'border-white/10 bg-white/[0.025]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {/* Trophy Plaque Icon */}
                    <div
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${
                        unlocked
                          ? tier.iconBg
                          : 'border-white/10 bg-white/[0.04] text-slate-500'
                      }`}
                    >
                      {unlocked ? (
                        <TierIcon className="h-6 w-6" />
                      ) : (
                        <Lock className="h-5 w-5" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-display text-sm font-extrabold text-white">
                          {def.title}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                            unlocked ? tier.text : 'text-slate-500'
                          } bg-black/35`}
                        >
                          {tier.label}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-slate-300">
                        {def.description}
                      </p>

                      {/* Progress Bar */}
                      <div className="mt-3">
                        <div className="mb-1 flex items-center justify-between font-mono-num text-[11px]">
                          <span className={unlocked ? 'font-bold text-emerald-300' : 'text-slate-400'}>
                            {valueText}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {(def.rewardGems || 0) > 0 && (
                              <span className="flex items-center gap-0.5 rounded bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-extrabold text-cyan-200">
                                <Gem className="h-3 w-3" />+{def.rewardGems}
                              </span>
                            )}
                            <span className="font-bold text-amber-300">
                              {formatRs(def.rewardCash)}
                            </span>
                          </div>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              unlocked ? 'bg-emerald-400' : 'bg-amber-400'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Action Footer */}
                  <div className="mt-3 flex items-center justify-end">
                    {claimable ? (
                      <button
                        type="button"
                        onClick={() => handleClaim(def.id, def.rewardCash, def.rewardGems || 0, def.title, def.tier)}
                        className="flex items-center gap-1.5 rounded-lg bg-emerald-400 px-3.5 py-1.5 text-xs font-extrabold text-black transition hover:bg-emerald-300"
                      >
                        <Gift className="h-3.5 w-3.5" />
                        Claim {formatRs(def.rewardCash)}{(def.rewardGems || 0) > 0 ? ` +${def.rewardGems} Gem` : ''}
                      </button>
                    ) : claimed ? (
                      <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Claimed
                      </span>
                    ) : (
                      <span className="text-[11px] font-semibold text-slate-500">
                        {Math.floor(pct)}% complete
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
