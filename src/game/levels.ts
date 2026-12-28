import { EnvironmentId, GameModeId, LevelGoalType, LevelSpec, MapBiomeId } from './types';

type PlayableMap = Exclude<MapBiomeId, 'random'>;

const BIOME_CYCLE: PlayableMap[] = [
  'plains',
  'city',
  'industrial',
  'desert',
  'mountain',
  'tunnel',
];

const BIOME_LABELS: Record<PlayableMap, string> = {
  plains: 'GT Road',
  city: 'City Exp.',
  industrial: 'Industrial Zone',
  desert: 'Thar Desert',
  mountain: 'Karakoram Pass',
  winter: 'Winter Snow Pass',
  tunnel: 'Express Tunnel',
};

const MILESTONE_TITLES: Record<number, string> = {
  10: 'GT Road Rookie Boss',
  20: 'City Rush Champion',
  30: 'Factory Highway Ace',
  40: 'Thar Mirage Sprint',
  50: 'Midway Legend Trial',
  60: 'Karakoram Cliff Run',
  70: 'Midnight Tunnel King',
  80: 'Wrong-Way Daredevil',
  90: 'Superbike Apex Exam',
  100: 'Grand Highway Sultan',
};

function generateLevels(): LevelSpec[] {
  const levels: LevelSpec[] = [];

  for (let i = 1; i <= 100; i++) {
    const isMilestone = i % 10 === 0;
    const progress = (i - 1) / 99; // 0..1
    const tier = Math.floor((i - 1) / 10); // 0..9

    // Deterministic biome progression rotating all 6 maps (including Industrial Zone!)
    const map: PlayableMap = isMilestone
      ? BIOME_CYCLE[(tier + 2) % BIOME_CYCLE.length]
      : BIOME_CYCLE[(i - 1) % BIOME_CYCLE.length];

    // Time-of-day escalates nicely toward sunset & night as level rises
    let env: EnvironmentId = 'day';
    if (map === 'tunnel') {
      env = 'night';
    } else if (isMilestone) {
      env = tier % 2 === 0 ? 'sunset' : 'night';
    } else if (i % 5 === 0) {
      env = 'night';
    } else if (i % 3 === 0) {
      env = 'sunset';
    }

    // Mix of modes: One-Way early, Two-Way & Speed Bomb unlocked organically
    let mode: GameModeId = 'oneway';
    if (i >= 18 && i % 4 === 0) mode = 'twoway';
    if (i >= 35 && i % 11 === 0) mode = 'speedbomb';
    if (isMilestone && i >= 30) mode = 'twoway';

    // Varied Bubble-Shooter style rotating objectives across all 100 levels
    const patternIdx = i % 7;
    let goalType: LevelGoalType = 'distance';
    let targetValue = 1000;
    let timeLimitS = 0;
    let title = '';
    let description = '';

    const biomeName = BIOME_LABELS[map];

    if (isMilestone) {
      // Big milestone test every 10 levels!
      goalType = i % 20 === 0 ? 'nearmiss' : 'distance';
      if (goalType === 'distance') {
        targetValue = Math.round((1600 + i * 72) / 100) * 100;
        timeLimitS = Math.round(targetValue / (19 + progress * 24) + 12);
        description = `${(targetValue / 1000).toFixed(1)} km complete karein ${timeLimitS}s mein (${biomeName}).`;
      } else {
        targetValue = Math.round(10 + i * 0.36);
        timeLimitS = Math.round(48 + targetValue * 2.4);
        description = `${targetValue} Near Misses hit karein ${timeLimitS}s mein (${biomeName}).`;
      }
      title = MILESTONE_TITLES[i] || `Boss Level ${i}`;
    } else if (patternIdx === 1 || patternIdx === 4) {
      // Timed Distance Dash
      goalType = 'distance';
      targetValue = Math.round((750 + i * 52) / 50) * 50;
      const avgSpeedMs = 18 + progress * 26;
      timeLimitS = Math.max(24, Math.round(targetValue / avgSpeedMs + 10));
      title = `${biomeName} Dash`;
      description = `${(targetValue / 1000).toFixed(2)} km poora karein ${timeLimitS} seconds mein.`;
    } else if (patternIdx === 2) {
      // Near Miss Rush
      goalType = 'nearmiss';
      targetValue = Math.round(3 + i * 0.28);
      timeLimitS = Math.max(30, Math.round(28 + targetValue * 2.8 - progress * 8));
      title = `Close Call ${targetValue}`;
      description = `${targetValue} gariyon ko qareeb se miss karein (${timeLimitS}s limit).`;
    } else if (patternIdx === 3) {
      // Overtake Count
      goalType = 'overtakes';
      targetValue = Math.round(8 + i * 0.45);
      timeLimitS = Math.max(32, Math.round(26 + targetValue * 2.0 - progress * 10));
      title = `Pass ${targetValue} Cars`;
      description = `${targetValue} traffic gariyan overtake karein ${timeLimitS}s mein.`;
    } else if (patternIdx === 5) {
      // Top Speed Target
      goalType = 'speed';
      targetValue = Math.min(315, Math.round((86 + i * 2.1) / 5) * 5);
      timeLimitS = Math.max(25, Math.round(45 - progress * 12));
      title = `Hit ${targetValue} km/h`;
      description = `Bike ko ${targetValue} km/h tak le jayein ${timeLimitS}s ke andar.`;
    } else if (patternIdx === 6) {
      // Wheelie OR Wrong-Way Skill Challenge
      if (mode === 'twoway' && i >= 16) {
        goalType = 'wrongway';
        targetValue = Math.round(4 + i * 0.16);
        timeLimitS = Math.max(32, Math.round(36 + targetValue * 2.2));
        title = `Wrong-Way ${targetValue}s`;
        description = `Ulta lane mein ${targetValue}s chalayein (${timeLimitS}s limit).`;
      } else {
        goalType = 'wheelie';
        targetValue = Math.round(3 + i * 0.14);
        timeLimitS = Math.max(28, Math.round(30 + targetValue * 2.4));
        title = `Wheelie ${targetValue}s`;
        description = `Total ${targetValue} seconds wheelie lagayein (${timeLimitS}s limit).`;
      }
    } else {
      // Combo Chain Challenge
      goalType = 'combo';
      targetValue = Math.min(12, Math.max(2, Math.floor(2 + i / 12)));
      timeLimitS = Math.max(35, Math.round(42 + targetValue * 4));
      title = `Combo Chain ×${targetValue}`;
      description = `Lagatar ×${targetValue} near-miss combo banayein (${timeLimitS}s mein).`;
    }

    // Steeper escalating cash rewards (balanced for the new higher-price economy!)
    const baseReward = 900 + Math.round(Math.pow(i, 1.52) * 85);
    const roundedReward = Math.round((baseReward * (isMilestone ? 2.2 : 1.0)) / 100) * 100;

    // Traffic density ramps smoothly from calm (0.72×) on Level 1 to packed motorway (1.42×) on Level 100
    const trafficDensity = Number((0.72 + progress * 0.70 + (isMilestone ? 0.1 : 0)).toFixed(2));

    levels.push({
      id: i,
      title,
      description,
      goalType,
      targetValue,
      timeLimitS,
      mode,
      env,
      map,
      rewardCash: roundedReward,
      trafficDensity,
      isMilestone,
    });
  }

  return levels;
}

export const LEVELS: LevelSpec[] = generateLevels();
export const LEVEL_MAP: Record<number, LevelSpec> = LEVELS.reduce((acc, lvl) => {
  acc[lvl.id] = lvl;
  return acc;
}, {} as Record<number, LevelSpec>);
