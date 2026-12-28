import { BIKES, getDefaultLoadout, MOD_CATEGORIES, MOD_MAP } from './catalog';
import { SaveData } from './types';

export type TrophyCategory = 'all' | 'distance' | 'stunts' | 'garage' | 'career';
export type TrophyTier = 'bronze' | 'silver' | 'gold' | 'legend';

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  category: Exclude<TrophyCategory, 'all'>;
  tier: TrophyTier;
  rewardCash: number;
  rewardGems?: number;
  target: number;
  getValue: (save: SaveData) => number;
  formatValue?: (val: number, target: number) => string;
}

export interface AchievementStatus {
  def: AchievementDef;
  current: number;
  pct: number;
  unlocked: boolean;
  claimed: boolean;
  claimable: boolean;
}

export const TIER_STYLES: Record<
  TrophyTier,
  { label: string; border: string; bg: string; text: string; iconBg: string }
> = {
  bronze: {
    label: 'Bronze',
    border: 'border-amber-700/60',
    bg: 'bg-amber-950/25',
    text: 'text-amber-500',
    iconBg: 'bg-amber-900/45 text-amber-400 border-amber-700/60',
  },
  silver: {
    label: 'Silver',
    border: 'border-slate-400/50',
    bg: 'bg-slate-800/35',
    text: 'text-slate-200',
    iconBg: 'bg-slate-700/50 text-slate-200 border-slate-400/50',
  },
  gold: {
    label: 'Gold',
    border: 'border-amber-400/70',
    bg: 'bg-amber-500/12',
    text: 'text-amber-300',
    iconBg: 'bg-amber-500/20 text-amber-300 border-amber-400/70',
  },
  legend: {
    label: 'Legend',
    border: 'border-purple-400/70',
    bg: 'bg-purple-500/12',
    text: 'text-purple-200',
    iconBg: 'bg-purple-500/25 text-purple-200 border-purple-400/70',
  },
};

/**
 * Counts how many bikes the player has fully modified.
 * A bike is fully modified when it is owned and has at least one non-default
 * upgrade owned in every one of the 12 modification categories.
 */
export function countFullyModifiedBikes(save: SaveData): number {
  let count = 0;
  for (const bike of BIKES) {
    if (!save.ownedBikes.includes(bike.id)) continue;
    const def = getDefaultLoadout(bike);
    const owned = save.ownedMods[bike.id] || [];
    let upgradedCats = 0;
    for (const cat of MOD_CATEGORIES) {
      const defId = def[cat.id];
      const hasUpgrade = owned.some((modId) => {
        if (modId === defId) return false;
        const item = MOD_MAP[modId];
        return item && item.category === cat.id && item.price > 0;
      });
      if (hasUpgrade) upgradedCats++;
    }
    if (upgradedCats >= MOD_CATEGORIES.length) count++;
  }
  return count;
}

export function countClearedLevels(save: SaveData): number {
  const stars = save.levelStars || {};
  return Object.values(stars).filter((s) => (s || 0) > 0).length;
}

const totalDist = (save: SaveData) => Math.max(save.bestDistanceKm || 0, save.totalDistanceKm || 0);

export const ACHIEVEMENTS: AchievementDef[] = [
  // Distance & Weather
  {
    id: 'dist_5km',
    title: 'First Highway Mile',
    description: 'Cover 5 km total distance across your rides.',
    category: 'distance',
    tier: 'bronze',
    rewardCash: 3500,
    target: 5,
    getValue: totalDist,
    formatValue: (v, t) => `${v.toFixed(1)} / ${t} km`,
  },
  {
    id: 'dist_25km',
    title: 'GT Road Regular',
    description: 'Cover 25 km total distance on the highway.',
    category: 'distance',
    tier: 'silver',
    rewardCash: 12000,
    target: 25,
    getValue: totalDist,
    formatValue: (v, t) => `${v.toFixed(1)} / ${t} km`,
  },
  {
    id: 'dist_100km',
    title: 'Century Cruiser',
    description: 'Reach 100 km total distance ridden.',
    category: 'distance',
    tier: 'gold',
    rewardCash: 45000,
    rewardGems: 2,
    target: 100,
    getValue: totalDist,
    formatValue: (v, t) => `${v.toFixed(1)} / ${t} km`,
  },
  {
    id: 'dist_250km',
    title: 'Cross-Country Legend',
    description: 'Clock 250 km total distance across Pakistan.',
    category: 'distance',
    tier: 'legend',
    rewardCash: 120000,
    target: 250,
    getValue: totalDist,
    formatValue: (v, t) => `${v.toFixed(1)} / ${t} km`,
  },
  {
    id: 'weather_10km',
    title: 'Monsoon Daredevil',
    description: 'Ride 10 km total in Monsoon Rain or Dense Fog.',
    category: 'distance',
    tier: 'silver',
    rewardCash: 20000,
    target: 10,
    getValue: (s) => s.totalWeatherDistanceKm || 0,
    formatValue: (v, t) => `${v.toFixed(1)} / ${t} km`,
  },

  // Stunts & Traffic
  {
    id: 'nearmiss_50',
    title: 'Close Shave',
    description: 'Pull off 50 near misses past highway traffic.',
    category: 'stunts',
    tier: 'bronze',
    rewardCash: 5000,
    target: 50,
    getValue: (s) => s.totalNearMisses || 0,
    formatValue: (v, t) => `${Math.floor(v).toLocaleString()} / ${t.toLocaleString()}`,
  },
  {
    id: 'nearmiss_250',
    title: 'Mirror Grazer',
    description: 'Pull off 250 close calls without crashing.',
    category: 'stunts',
    tier: 'silver',
    rewardCash: 22000,
    target: 250,
    getValue: (s) => s.totalNearMisses || 0,
    formatValue: (v, t) => `${Math.floor(v).toLocaleString()} / ${t.toLocaleString()}`,
  },
  {
    id: 'nearmiss_1000',
    title: 'Phantom Weaver',
    description: 'Achieve 1,000 total near misses in traffic.',
    category: 'stunts',
    tier: 'legend',
    rewardCash: 85000,
    rewardGems: 3,
    target: 1000,
    getValue: (s) => s.totalNearMisses || 0,
    formatValue: (v, t) => `${Math.floor(v).toLocaleString()} / ${t.toLocaleString()}`,
  },
  {
    id: 'overtakes_500',
    title: 'Overtake King',
    description: 'Pass 500 total vehicles on the highway.',
    category: 'stunts',
    tier: 'gold',
    rewardCash: 28000,
    target: 500,
    getValue: (s) => s.totalOvertakes || 0,
    formatValue: (v, t) => `${Math.floor(v).toLocaleString()} / ${t.toLocaleString()}`,
  },
  {
    id: 'wheelie_60s',
    title: 'One-Wheel Showman',
    description: 'Hold wheelies for 60 seconds total.',
    category: 'stunts',
    tier: 'silver',
    rewardCash: 18000,
    target: 60,
    getValue: (s) => s.totalWheelieS || 0,
    formatValue: (v, t) => `${Math.floor(v)}s / ${t}s`,
  },
  {
    id: 'speed_260',
    title: 'Velocity Demon',
    description: 'Hit a blistering 260 km/h top speed.',
    category: 'stunts',
    tier: 'gold',
    rewardCash: 32000,
    target: 260,
    getValue: (s) => s.topSpeedRecordKmh || 0,
    formatValue: (v, t) => `${Math.round(v)} / ${t} km/h`,
  },

  // Garage & Collection
  {
    id: 'mod_1_bike',
    title: 'First Full Build',
    description: 'Fully modify 1 bike (upgrade all 12 mod slots).',
    category: 'garage',
    tier: 'silver',
    rewardCash: 15000,
    target: 1,
    getValue: countFullyModifiedBikes,
    formatValue: (v, t) => `${Math.floor(v)} / ${t} bike`,
  },
  {
    id: 'bikes_6',
    title: 'Pindi Showroom',
    description: 'Own 6 different bikes in your garage.',
    category: 'garage',
    tier: 'bronze',
    rewardCash: 18000,
    target: 6,
    getValue: (s) => s.ownedBikes.length,
    formatValue: (v, t) => `${Math.floor(v)} / ${t} bikes`,
  },
  {
    id: 'bikes_14',
    title: 'Dream Collection',
    description: 'Own 14 bikes in your garage.',
    category: 'garage',
    tier: 'gold',
    rewardCash: 60000,
    target: 14,
    getValue: (s) => s.ownedBikes.length,
    formatValue: (v, t) => `${Math.floor(v)} / ${t} bikes`,
  },
  {
    id: 'bikes_all',
    title: 'Garage Monarch',
    description: `Own all ${BIKES.length} bikes in Desi Highway Rider.`,
    category: 'garage',
    tier: 'legend',
    rewardCash: 175000,
    rewardGems: 4,
    target: BIKES.length,
    getValue: (s) => s.ownedBikes.length,
    formatValue: (v, t) => `${Math.floor(v)} / ${t} bikes`,
  },
  {
    id: 'mod_all_bikes',
    title: 'All Bikes Fully Modified',
    description: `Upgrade all 12 modification slots on every single bike (${BIKES.length}/${BIKES.length}).`,
    category: 'garage',
    tier: 'legend',
    rewardCash: 350000,
    rewardGems: 5,
    target: BIKES.length,
    getValue: countFullyModifiedBikes,
    formatValue: (v, t) => `${Math.floor(v)} / ${t} bikes`,
  },

  // Career & Daily
  {
    id: 'levels_10',
    title: 'Rising Rider',
    description: 'Complete 10 levels on the highway map.',
    category: 'career',
    tier: 'bronze',
    rewardCash: 14000,
    target: 10,
    getValue: countClearedLevels,
    formatValue: (v, t) => `${Math.floor(v)} / ${t} levels`,
  },
  {
    id: 'levels_50',
    title: 'Highway Veteran',
    description: 'Complete 50 levels on the highway map.',
    category: 'career',
    tier: 'gold',
    rewardCash: 80000,
    target: 50,
    getValue: countClearedLevels,
    formatValue: (v, t) => `${Math.floor(v)} / ${t} levels`,
  },
  {
    id: 'levels_100',
    title: 'Grand Champion',
    description: 'Conquer all 100 levels on the map.',
    category: 'career',
    tier: 'legend',
    rewardCash: 250000,
    rewardGems: 5,
    target: 100,
    getValue: countClearedLevels,
    formatValue: (v, t) => `${Math.floor(v)} / ${t} levels`,
  },
  {
    id: 'daily_spins_5',
    title: 'Lucky Spinner',
    description: 'Spin the Daily Reward Wheel 5 times.',
    category: 'career',
    tier: 'bronze',
    rewardCash: 10000,
    target: 5,
    getValue: (s) => Math.max(s.totalDailySpins || 0, s.lastDailySpinAt ? 1 : 0),
    formatValue: (v, t) => `${Math.floor(v)} / ${t} spins`,
  },
];

export function evaluateAchievements(save: SaveData): AchievementStatus[] {
  const claimedSet = new Set(save.claimedTrophies || []);
  return ACHIEVEMENTS.map((def) => {
    const raw = Math.max(0, def.getValue(save));
    const current = Math.min(def.target, raw);
    const pct = Math.min(100, (current / Math.max(1, def.target)) * 100);
    const unlocked = raw >= def.target;
    const claimed = claimedSet.has(def.id);
    return {
      def,
      current,
      pct,
      unlocked,
      claimed,
      claimable: unlocked && !claimed,
    };
  });
}

export function countClaimableTrophies(save: SaveData): number {
  return evaluateAchievements(save).filter((a) => a.claimable).length;
}
