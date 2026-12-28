import { useMemo } from 'react';
import {
  Award,
  Bike,
  Flame,
  Gauge,
  Gem,
  Palette,
  Route,
  Star,
  Swords,
  Trophy,
  User,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { countClearedLevels, countFullyModifiedBikes, evaluateAchievements } from '../game/achievements';
import { DEFAULT_RIDER } from '../game/bikeBuilder';
import { getBikeClassAccent, getBikeClassLabel } from '../game/bikeMods';
import { BIKES, computeBikeStats, formatRs, getDefaultLoadout } from '../game/catalog';
import { SaveData } from '../game/types';

interface ProfileModalProps {
  save: SaveData;
  onEditRider: () => void;
  onClose: () => void;
}

export function computePlayerRank(save: SaveData): {
  title: string;
  tierColor: string;
  xp: number;
  level: number;
  nextXp: number;
  pct: number;
} {
  const distKm = Math.max(save.bestDistanceKm || 0, save.totalDistanceKm || 0);
  const cleared = countClearedLevels(save);
  const duelWins = save.duelWins || 0;
  const nearMisses = save.totalNearMisses || 0;
  const xp = Math.round(distKm * 25 + cleared * 120 + duelWins * 200 + nearMisses * 2 + save.ownedBikes.length * 80);
  const level = Math.max(1, Math.floor(xp / 600) + 1);
  const currentBase = (level - 1) * 600;
  const nextXp = level * 600;
  const pct = Math.min(100, ((xp - currentBase) / 600) * 100);

  let title = 'Street Rookie';
  let tierColor = '#94a3b8';
  if (level >= 25) {
    title = 'Karakoram Legend';
    tierColor = '#fbbf24';
  } else if (level >= 16) {
    title = 'GT Road Master';
    tierColor = '#c084fc';
  } else if (level >= 10) {
    title = 'Highway Pro';
    tierColor = '#38bdf8';
  } else if (level >= 5) {
    title = 'Asphalt Racer';
    tierColor = '#34d399';
  }

  return { title, tierColor, xp, level, nextXp, pct };
}

export function ProfileModal({ save, onEditRider, onClose }: ProfileModalProps) {
  const rank = useMemo(() => computePlayerRank(save), [save]);
  const rider = save.riderCustomization || DEFAULT_RIDER;

  const activeBike = useMemo(
    () => BIKES.find((b) => b.id === save.selectedBikeId) || BIKES[1],
    [save.selectedBikeId]
  );
  const activeLoadout = save.equippedMods[activeBike.id] || getDefaultLoadout(activeBike);
  const activeStats = computeBikeStats(activeBike, activeLoadout);

  const totalDistKm = Math.max(save.bestDistanceKm || 0, save.totalDistanceKm || 0);
  const clearedLevels = useMemo(() => countClearedLevels(save), [save]);
  const totalStars = useMemo(
    () => Object.values(save.levelStars || {}).reduce((s, v) => s + (v || 0), 0),
    [save.levelStars]
  );
  const moddedCount = useMemo(() => countFullyModifiedBikes(save), [save]);
  const trophyStatuses = useMemo(() => evaluateAchievements(save), [save]);
  const unlockedTrophies = trophyStatuses.filter((t) => t.unlocked).length;

  const specItems = [
    { label: 'Total Distance', value: `${totalDistKm.toFixed(1)} km`, icon: Route, color: '#38bdf8' },
    { label: 'Best Single Run', value: `${(save.bestDistanceKm || 0).toFixed(2)} km`, icon: Zap, color: '#22d3ee' },
    { label: 'Top Speed Record', value: `${Math.round(save.topSpeedRecordKmh || 0)} km/h`, icon: Gauge, color: '#f59e0b' },
    { label: 'Total Overtakes', value: (save.totalOvertakes || 0).toLocaleString(), icon: Bike, color: '#34d399' },
    { label: 'Near Misses', value: (save.totalNearMisses || 0).toLocaleString(), icon: Flame, color: '#fb7185' },
    { label: 'Wheelie Time', value: `${Math.floor(save.totalWheelieS || 0)}s`, icon: Star, color: '#a78bfa' },
    { label: 'Pro AI Duel W / L', value: `${save.duelWins || 0}W · ${save.duelLosses || 0}L`, icon: Swords, color: '#38bdf8' },
    { label: 'Bikes Owned', value: `${save.ownedBikes.length} / ${BIKES.length}`, icon: Wrench, color: '#fbbf24' },
    { label: 'Fully Modified', value: `${moddedCount} / ${BIKES.length}`, icon: Award, color: '#e879f9' },
    { label: 'Levels Cleared', value: `${clearedLevels} / 100`, icon: Trophy, color: '#34d399' },
    { label: 'Level Stars', value: `${totalStars} / 300`, icon: Star, color: '#facc15' },
    { label: 'Trophies Unlocked', value: `${unlockedTrophies} / ${trophyStatuses.length}`, icon: Trophy, color: '#f59e0b' },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/86 p-3 sm:p-4">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#05070c] shadow-[0_24px_80px_rgba(0,0,0,0.9)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-[#080b12] px-5 py-4">
          <div className="flex items-center gap-3">
            <div
              className="flex h-12 w-12 items-center justify-center rounded-xl border bg-[#0d121d]"
              style={{ borderColor: `${rank.tierColor}66`, color: rank.tierColor }}
            >
              <User className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-xl sm:text-2xl font-black text-white uppercase tracking-wide">
                  Rider Profile
                </h2>
                <span
                  className="rounded-md border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider"
                  style={{
                    borderColor: `${rank.tierColor}66`,
                    backgroundColor: `${rank.tierColor}1a`,
                    color: rank.tierColor,
                  }}
                >
                  LVL {rank.level} · {rank.title}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-2">
                <div className="h-1.5 w-36 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${rank.pct}%`, backgroundColor: rank.tierColor }}
                  />
                </div>
                <span className="font-mono-num text-[10px] text-slate-400">
                  {rank.xp.toLocaleString()} / {rank.nextXp.toLocaleString()} XP
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Profile"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 bg-white/5 text-slate-300 transition hover:border-white/30 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="mod-scroll flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Currencies Row */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-amber-400/30 bg-[#090d14] p-3.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Cash Balance</div>
              <div className="mt-0.5 font-mono-num text-xl font-black text-amber-400">
                {save.isAdmin ? 'Rs. ∞' : formatRs(save.cash)}
              </div>
            </div>
            <div className="rounded-xl border border-cyan-400/35 bg-[#07111a] p-3.5">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                <Gem className="h-3.5 w-3.5" />
                Revive Gems
              </div>
              <div className="mt-0.5 font-mono-num text-xl font-black text-cyan-200">
                {save.isAdmin ? '∞' : (save.gems ?? 0)}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#090d14] p-3.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Weather Riding</div>
              <div className="mt-0.5 font-mono-num text-xl font-black text-sky-300">
                {(save.totalWeatherDistanceKm || 0).toFixed(1)} km
              </div>
            </div>
          </div>

          {/* Rider Appearance & Active Bike Summary */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-[#090d14] p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-cyan-300">
                  <Palette className="h-4 w-4" />
                  Rider Loadout
                </div>
                <button
                  type="button"
                  onClick={onEditRider}
                  className="rounded-lg border border-cyan-400/45 bg-cyan-500/12 px-2.5 py-1 text-[10px] font-extrabold text-cyan-200 transition hover:bg-cyan-500/25"
                >
                  Customize
                </button>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
                <div className="flex items-center gap-2">
                  <span className="h-5 w-5 rounded-full border border-white/25" style={{ backgroundColor: rider.skinTone }} />
                  <span className="text-slate-300">Skin Tone</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-5 w-5 rounded-full border border-white/25" style={{ backgroundColor: rider.hairColor }} />
                  <span className="text-slate-300">Hair Color</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-5 w-5 rounded-full border border-white/25" style={{ backgroundColor: rider.helmetColor }} />
                  <span className="text-slate-300">
                    {rider.helmetStyle === 'none' ? 'No Helmet' : rider.helmetStyle === 'openface' ? 'Open Face' : 'Full Face'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-5 w-5 rounded-md border border-white/25" style={{ backgroundColor: rider.jacketColor }} />
                  <span className="text-slate-300">Jacket</span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#090d14] p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-extrabold uppercase tracking-wider text-amber-400">Active Bike</span>
                <span
                  className="rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase"
                  style={{
                    borderColor: `${getBikeClassAccent(activeBike)}66`,
                    color: getBikeClassAccent(activeBike),
                  }}
                >
                  {getBikeClassLabel(activeBike)}
                </span>
              </div>
              <div className="mt-1 font-display text-lg font-extrabold text-white">{activeBike.name}</div>
              <div className="mt-2 grid grid-cols-3 gap-2 font-mono-num text-[11px]">
                <div className="rounded-lg bg-white/5 px-2 py-1 text-center">
                  <div className="text-[9px] text-slate-400">TOP</div>
                  <div className="font-bold text-white">{activeStats.topSpeed}</div>
                </div>
                <div className="rounded-lg bg-white/5 px-2 py-1 text-center">
                  <div className="text-[9px] text-slate-400">ACCEL</div>
                  <div className="font-bold text-sky-300">{activeStats.accel}</div>
                </div>
                <div className="rounded-lg bg-white/5 px-2 py-1 text-center">
                  <div className="text-[9px] text-slate-400">STYLE</div>
                  <div className="font-bold text-amber-300">{activeStats.beauty}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Player Lifetime Specs Grid */}
          <div>
            <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Career Specifications &amp; Records
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {specItems.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    className="rounded-xl border border-white/8 bg-[#090d14] px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      <Icon className="h-3.5 w-3.5" style={{ color: item.color }} />
                      {item.label}
                    </div>
                    <div className="mt-1 font-mono-num text-base font-extrabold text-white">
                      {item.value}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-cyan-400/20 bg-[#071018] px-4 py-2.5 text-[11px] text-slate-300">
            <span className="font-bold text-cyan-300">How to earn rare Revive Gems:</span> Win Pro AI Duels (+1), clear Boss Levels every 10 stages (+1), ride 5+ km in one run (+1 per 5 km), unlock Gold/Legend Trophies, or spin the Daily Wheel.
          </div>
        </div>
      </div>
    </div>
  );
}
