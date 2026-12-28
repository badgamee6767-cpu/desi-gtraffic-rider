import { tailorModForBike } from './bikeMods';
import { MOD_ITEMS } from './catalog';
import { BikeSpec, ModItem } from './types';

export const DAILY_SPIN_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24 hours

export type WheelSliceKind = 'cash' | 'part' | 'gems';
export type RarePartRarity = 'Pro' | 'Luxury' | 'Legend';

export interface DailyWheelSlice {
  id: string;
  kind: WheelSliceKind;
  label: string;
  subLabel: string;
  cashAmount?: number;
  gemsAmount?: number;
  partRarity?: RarePartRarity;
  fallbackCash?: number;
  weight: number;
  color: string;
  accent: string;
  textColor: string;
}

export const DAILY_WHEEL_SLICES: DailyWheelSlice[] = [
  {
    id: 'cash_15k',
    kind: 'cash',
    label: 'Rs. 15K',
    subLabel: 'Cash Bonus',
    cashAmount: 15000,
    weight: 26,
    color: '#1f2937',
    accent: '#94a3b8',
    textColor: '#f8fafc',
  },
  {
    id: 'part_pro',
    kind: 'part',
    label: 'PRO PART',
    subLabel: 'Rare Mod',
    partRarity: 'Pro',
    fallbackCash: 60000,
    weight: 14,
    color: '#0c4a6e',
    accent: '#38bdf8',
    textColor: '#e0f2fe',
  },
  {
    id: 'cash_35k',
    kind: 'cash',
    label: 'Rs. 35K',
    subLabel: 'Cash Bonus',
    cashAmount: 35000,
    weight: 22,
    color: '#1c2433',
    accent: '#cbd5e1',
    textColor: '#f8fafc',
  },
  {
    id: 'gem_1',
    kind: 'gems',
    label: '+1 GEM',
    subLabel: 'Revive Token',
    gemsAmount: 1,
    weight: 6,
    color: '#0e4f5e',
    accent: '#22d3ee',
    textColor: '#ecfeff',
  },
  {
    id: 'part_luxury',
    kind: 'part',
    label: 'LUXURY',
    subLabel: 'Rare Mod',
    partRarity: 'Luxury',
    fallbackCash: 120000,
    weight: 9,
    color: '#4c1d95',
    accent: '#c084fc',
    textColor: '#f5f3ff',
  },
  {
    id: 'cash_75k',
    kind: 'cash',
    label: 'Rs. 75K',
    subLabel: 'Street Pot',
    cashAmount: 75000,
    weight: 14,
    color: '#1e293b',
    accent: '#fbbf24',
    textColor: '#fef3c7',
  },
  {
    id: 'part_legend',
    kind: 'part',
    label: 'LEGEND',
    subLabel: 'Ultra Rare',
    partRarity: 'Legend',
    fallbackCash: 220000,
    weight: 4,
    color: '#9a3412',
    accent: '#fb923c',
    textColor: '#ffedd5',
  },
  {
    id: 'cash_250k',
    kind: 'cash',
    label: 'Rs. 250K',
    subLabel: 'JACKPOT',
    cashAmount: 250000,
    weight: 5,
    color: '#b45309',
    accent: '#fde047',
    textColor: '#fefce8',
  },
];

export interface DailySpinOutcome {
  sliceIndex: number;
  slice: DailyWheelSlice;
  cashAwarded: number;
  gemsAwarded?: number;
  wonPart: ModItem | null;
  wasDuplicateFallback: boolean;
}

export function getSpinCooldownMs(lastSpinAt?: number, now = Date.now()): number {
  if (!lastSpinAt || lastSpinAt <= 0) return 0;
  return Math.max(0, lastSpinAt + DAILY_SPIN_COOLDOWN_MS - now);
}

export function formatSpinCooldown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function pickWeightedSliceIndex(): number {
  const totalWeight = DAILY_WHEEL_SLICES.reduce((sum, s) => sum + s.weight, 0);
  let roll = Math.random() * totalWeight;
  for (let i = 0; i < DAILY_WHEEL_SLICES.length; i++) {
    roll -= DAILY_WHEEL_SLICES[i].weight;
    if (roll <= 0) return i;
  }
  return 0;
}

export function resolveDailySpinOutcome(
  sliceIndex: number,
  activeBike: BikeSpec,
  ownedModIdsForBike: string[]
): DailySpinOutcome {
  const slice = DAILY_WHEEL_SLICES[sliceIndex] || DAILY_WHEEL_SLICES[0];

  if (slice.kind === 'gems') {
    return {
      sliceIndex,
      slice,
      cashAwarded: 0,
      gemsAwarded: slice.gemsAmount || 1,
      wonPart: null,
      wasDuplicateFallback: false,
    };
  }

  if (slice.kind === 'cash' || !slice.partRarity) {
    return {
      sliceIndex,
      slice,
      cashAwarded: slice.cashAmount || 15000,
      wonPart: null,
      wasDuplicateFallback: false,
    };
  }

  // Pick a random unowned modification of the landed rarity tailored to the active bike
  const candidates = MOD_ITEMS.filter(
    (item) =>
      item.rarity === slice.partRarity &&
      item.price > 0 &&
      !ownedModIdsForBike.includes(item.id)
  );

  if (candidates.length === 0) {
    return {
      sliceIndex,
      slice,
      cashAwarded: slice.fallbackCash || 100000,
      wonPart: null,
      wasDuplicateFallback: true,
    };
  }

  const chosenRaw = candidates[Math.floor(Math.random() * candidates.length)];
  const tailored = tailorModForBike(activeBike, chosenRaw);
  return {
    sliceIndex,
    slice,
    cashAwarded: 0,
    wonPart: tailored,
    wasDuplicateFallback: false,
  };
}
