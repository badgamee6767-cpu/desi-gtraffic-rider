import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Clock, Gem, Gift, Sparkles, Wrench, X } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { formatRs, MOD_CATEGORIES } from '../game/catalog';
import {
  DAILY_WHEEL_SLICES,
  DailySpinOutcome,
  formatSpinCooldown,
  getSpinCooldownMs,
  pickWeightedSliceIndex,
  resolveDailySpinOutcome,
} from '../game/dailyWheel';
import { BikeSpec, ModItem, SaveData } from '../game/types';

interface DailyWheelModalProps {
  save: SaveData;
  activeBike: BikeSpec;
  onClaimReward: (outcome: DailySpinOutcome, timestamp: number) => void;
  onEquipPart: (part: ModItem) => void;
  onClose: () => void;
}

const SLICE_COUNT = DAILY_WHEEL_SLICES.length;
const SLICE_DEG = 360 / SLICE_COUNT; // 45 deg
const CENTER = 180;
const OUTER_R = 166;
const INNER_R = 152;
const LABEL_R = 102;

function polarToCartesian(cx: number, cy: number, r: number, angleDegFromTop: number) {
  const rad = ((angleDegFromTop - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeSlicePath(index: number, radius: number): string {
  const startAngle = index * SLICE_DEG;
  const endAngle = startAngle + SLICE_DEG;
  const start = polarToCartesian(CENTER, CENTER, radius, startAngle);
  const end = polarToCartesian(CENTER, CENTER, radius, endAngle);
  const largeArc = SLICE_DEG > 180 ? 1 : 0;
  return `M ${CENTER} ${CENTER} L ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)} Z`;
}

export function DailyWheelModal({
  save,
  activeBike,
  onClaimReward,
  onEquipPart,
  onClose,
}: DailyWheelModalProps) {
  const [angleDeg, setAngleDeg] = useState(0);
  const [pointerKick, setPointerKick] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [outcome, setOutcome] = useState<DailySpinOutcome | null>(null);
  const [equippedPartId, setEquippedPartId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const rafRef = useRef<number>(0);
  const angleRef = useRef(0);
  const lastPegRef = useRef(0);
  const kickTimeoutRef = useRef<number>(0);

  const cooldownMs = getSpinCooldownMs(save.lastDailySpinAt, nowMs);
  const canSpin = cooldownMs <= 0 && !spinning;

  // Live 1-second timer tick for the 24-hour cooldown display
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    return () => {
      cancelAnimationFrame(rafRef.current);
      window.clearTimeout(kickTimeoutRef.current);
    };
  }, []);

  const handleSpin = () => {
    if (!canSpin) return;
    soundEngine.playClick();
    setOutcome(null);
    setEquippedPartId(null);
    setSpinning(true);

    const winnerIdx = pickWeightedSliceIndex();
    const ownedIds = save.ownedMods[activeBike.id] || [];
    const computedOutcome = resolveDailySpinOutcome(winnerIdx, activeBike, ownedIds);

    // Immediately compute exact stop angle so 12-o'clock pointer hits winner slice cleanly
    const startAngle = angleRef.current;
    const currentMod = ((startAngle % 360) + 360) % 360;
    const sliceCenter = winnerIdx * SLICE_DEG + SLICE_DEG * 0.5;
    const jitter = (Math.random() - 0.5) * 18; // stay well within ±22.5°
    const desiredMod = ((360 - sliceCenter + jitter) % 360 + 360) % 360;
    const deltaMod = (desiredMod - currentMod + 360) % 360;
    const fullTurns = 6 + Math.floor(Math.random() * 2); // 6–7 crisp rotations
    const targetAngle = startAngle + fullTurns * 360 + deltaMod;

    const durationMs = 4600;
    const startTime = performance.now();
    lastPegRef.current = Math.floor(startAngle / SLICE_DEG);

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      // Smooth quintic ease-out for thrilling slow-down across the last pegs
      const eased = 1 - Math.pow(1 - t, 4.2);
      const nextAngle = startAngle + (targetAngle - startAngle) * eased;
      angleRef.current = nextAngle;
      setAngleDeg(nextAngle);

      const pegIdx = Math.floor(nextAngle / SLICE_DEG);
      if (pegIdx !== lastPegRef.current) {
        lastPegRef.current = pegIdx;
        soundEngine.playWheelTick();
        setPointerKick(-20);
        window.clearTimeout(kickTimeoutRef.current);
        kickTimeoutRef.current = window.setTimeout(() => setPointerKick(0), 65);
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        setSpinning(false);
        setOutcome(computedOutcome);
        const ts = Date.now();
        setNowMs(ts);
        onClaimReward(computedOutcome, ts);
        soundEngine.playWheelWin(
          Boolean(computedOutcome.wonPart) || computedOutcome.cashAwarded >= 150000
        );
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  const handleEquipNow = (part: ModItem) => {
    onEquipPart(part);
    setEquippedPartId(part.id);
    soundEngine.playCash();
  };

  const wonCategoryLabel = outcome?.wonPart
    ? MOD_CATEGORIES.find((c) => c.id === outcome.wonPart!.category)?.label || outcome.wonPart.category
    : '';

  const rarityBadgeClass = (rarity: string) => {
    if (rarity === 'Legend') return 'border-orange-400/60 bg-orange-500/20 text-orange-300';
    if (rarity === 'Luxury') return 'border-purple-400/60 bg-purple-500/20 text-purple-300';
    return 'border-sky-400/60 bg-sky-500/20 text-sky-300';
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/88 p-3 sm:p-4">
      <div className="relative flex max-h-[95vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-amber-400/25 bg-[#05070c] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-[#080b12] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15 text-amber-400">
              <Gift className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-extrabold text-white">Daily Reward Wheel</h2>
              <p className="text-[11px] text-slate-400">
                1 free spin every 24 hours · Rare mods tailored for{' '}
                <span className="font-semibold text-amber-300">{activeBike.name}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={spinning}
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 transition hover:border-white/30 hover:text-white disabled:opacity-40"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Wheel Stage */}
        <div className="mod-scroll flex-1 overflow-y-auto px-5 py-5">
          <div className="relative mx-auto flex w-full max-w-[336px] items-center justify-center">
            {/* Mechanical Top Pointer Flapper */}
            <div
              className="pointer-events-none absolute -top-2 left-1/2 z-20 -translate-x-1/2 origin-top transition-transform duration-75"
              style={{ transform: `translateX(-50%) rotate(${pointerKick}deg)` }}
            >
              <svg width="34" height="40" viewBox="0 0 34 40">
                <path
                  d="M17 38 L4 8 Q17 0 30 8 Z"
                  fill="#f59e0b"
                  stroke="#fef3c7"
                  strokeWidth="2.2"
                />
                <circle cx="17" cy="10" r="4.2" fill="#0e1219" stroke="#fef3c7" strokeWidth="1.6" />
              </svg>
            </div>

            {/* Rotating Wheel SVG */}
            <svg viewBox="0 0 360 360" className="h-auto w-full drop-shadow-[0_14px_34px_rgba(0,0,0,0.65)]">
              {/* Static outer chrome rim */}
              <circle cx={CENTER} cy={CENTER} r={OUTER_R + 6} fill="#181e29" stroke="#f59e0b" strokeWidth="3" />
              <circle cx={CENTER} cy={CENTER} r={OUTER_R} fill="#0b0f14" stroke="#334155" strokeWidth="2" />

              {/* Rotating wedges group */}
              <g style={{ transformOrigin: `${CENTER}px ${CENTER}px`, transform: `rotate(${angleDeg}deg)` }}>
                {DAILY_WHEEL_SLICES.map((slice, i) => {
                  const midAngle = i * SLICE_DEG + SLICE_DEG * 0.5;
                  const labelPos = polarToCartesian(CENTER, CENTER, LABEL_R, midAngle);
                  const pegPos = polarToCartesian(CENTER, CENTER, INNER_R + 5, i * SLICE_DEG);
                  const isWinner = outcome?.sliceIndex === i && !spinning;

                  return (
                    <g key={slice.id}>
                      <path
                        d={describeSlicePath(i, INNER_R)}
                        fill={slice.color}
                        stroke={isWinner ? '#fde047' : '#0b0f14'}
                        strokeWidth={isWinner ? 3.5 : 2}
                      />
                      {/* Colored accent arc band near outer rim */}
                      {(() => {
                        const a1 = polarToCartesian(CENTER, CENTER, INNER_R - 4, i * SLICE_DEG + 1.5);
                        const a2 = polarToCartesian(CENTER, CENTER, INNER_R - 4, (i + 1) * SLICE_DEG - 1.5);
                        return (
                          <path
                            d={`M ${a1.x.toFixed(2)} ${a1.y.toFixed(2)} A ${INNER_R - 4} ${INNER_R - 4} 0 0 1 ${a2.x.toFixed(2)} ${a2.y.toFixed(2)}`}
                            fill="none"
                            stroke={slice.accent}
                            strokeWidth="6"
                            strokeLinecap="round"
                            strokeOpacity="0.85"
                          />
                        );
                      })()}
                      {/* Wedge label oriented radially */}
                      <g
                        transform={`translate(${labelPos.x.toFixed(2)}, ${labelPos.y.toFixed(2)}) rotate(${(midAngle - 90).toFixed(2)})`}
                      >
                        <text
                          textAnchor="middle"
                          dominantBaseline="central"
                          y="-6"
                          fill={slice.textColor}
                          fontSize="13.5"
                          fontWeight="800"
                          fontFamily="ui-sans-serif, system-ui, sans-serif"
                        >
                          {slice.label}
                        </text>
                        <text
                          textAnchor="middle"
                          dominantBaseline="central"
                          y="10"
                          fill={slice.accent}
                          fontSize="9.2"
                          fontWeight="700"
                          letterSpacing="0.4"
                          fontFamily="ui-sans-serif, system-ui, sans-serif"
                        >
                          {slice.subLabel}
                        </text>
                      </g>
                      {/* Golden metallic divider peg */}
                      <circle
                        cx={pegPos.x}
                        cy={pegPos.y}
                        r="4.5"
                        fill="#fde68a"
                        stroke="#78350f"
                        strokeWidth="1.4"
                      />
                    </g>
                  );
                })}
              </g>

              {/* Center Hub Cap */}
              <circle cx={CENTER} cy={CENTER} r="32" fill="#0b0f14" stroke="#f59e0b" strokeWidth="4" />
              <circle cx={CENTER} cy={CENTER} r="22" fill="#1e293b" stroke="#475569" strokeWidth="1.5" />
              <text
                x={CENTER}
                y={CENTER + 1}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#fbbf24"
                fontSize="11"
                fontWeight="900"
                letterSpacing="0.8"
                fontFamily="ui-sans-serif, system-ui, sans-serif"
              >
                {spinning ? '•••' : 'SPIN'}
              </text>
            </svg>
          </div>

          {/* Prize Outcome Card */}
          {outcome && !spinning && (
            <div className="mt-4 rounded-2xl border border-amber-400/50 bg-amber-500/10 p-4 text-center">
              <div className="flex items-center justify-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-300">
                <Sparkles className="h-4 w-4" />
                {outcome.wonPart
                  ? 'Rare Mod Part Unlocked!'
                  : outcome.gemsAwarded
                  ? 'Rare Revive Gem Won!'
                  : outcome.wasDuplicateFallback
                  ? 'All Mods Owned — Cash Bonus!'
                  : 'Cash Prize Won!'}
              </div>

              {outcome.gemsAwarded ? (
                <div className="mt-2 flex flex-col items-center">
                  <div className="flex items-center gap-2 font-mono-num text-3xl font-black text-cyan-300">
                    <Gem className="h-7 w-7" />
                    +{outcome.gemsAwarded} {outcome.gemsAwarded === 1 ? 'GEM' : 'GEMS'}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-300">
                    Use it to respawn on the highway when you crash!
                  </div>
                </div>
              ) : outcome.wonPart ? (
                <div className="mt-2.5 flex flex-col items-center gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-5 w-5 rounded-full border border-white/30"
                      style={{ backgroundColor: outcome.wonPart.swatch }}
                    />
                    <span className="font-display text-lg font-extrabold text-white">
                      {outcome.wonPart.name}
                    </span>
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-extrabold uppercase ${rarityBadgeClass(
                        outcome.wonPart.rarity
                      )}`}
                    >
                      {outcome.wonPart.rarity}
                    </span>
                  </div>
                  <div className="text-xs text-slate-300">
                    {wonCategoryLabel} · Unlocked for {activeBike.name}
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-mono-num text-emerald-300">
                    {outcome.wonPart.bonus.speed > 0 && <span>+{outcome.wonPart.bonus.speed} km/h</span>}
                    {outcome.wonPart.bonus.accel > 0 && <span>+{outcome.wonPart.bonus.accel} Accel</span>}
                    {outcome.wonPart.bonus.handling > 0 && <span>+{outcome.wonPart.bonus.handling} Hand.</span>}
                    {outcome.wonPart.bonus.braking > 0 && <span>+{outcome.wonPart.bonus.braking} Brake</span>}
                    {outcome.wonPart.bonus.beauty > 0 && <span>+{outcome.wonPart.bonus.beauty} Style</span>}
                  </div>
                  <button
                    type="button"
                    disabled={equippedPartId === outcome.wonPart.id}
                    onClick={() => handleEquipNow(outcome.wonPart!)}
                    className={`mt-1 flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                      equippedPartId === outcome.wonPart.id
                        ? 'border border-emerald-400/50 bg-emerald-500/20 text-emerald-300'
                        : 'bg-emerald-500 text-black hover:bg-emerald-400'
                    }`}
                  >
                    {equippedPartId === outcome.wonPart.id ? (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        Equipped on {activeBike.name}
                      </>
                    ) : (
                      <>
                        <Wrench className="h-4 w-4" />
                        Equip Now
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <div className="mt-1.5">
                  <div className="font-mono-num text-3xl font-extrabold text-amber-400">
                    +{formatRs(outcome.cashAwarded)}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-300">
                    Added straight to your wallet
                    {outcome.wasDuplicateFallback ? ` (${outcome.slice.partRarity} pool complete)` : ''}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Action CTA / 24h Cooldown Status */}
          <div className="mt-4">
            {canSpin ? (
              <button
                type="button"
                onClick={handleSpin}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-3.5 font-display text-base font-extrabold text-black shadow-lg transition hover:bg-amber-400 active:scale-[0.99]"
              >
                <Gift className="h-5 w-5" />
                SPIN FOR FREE
              </button>
            ) : spinning ? (
              <button
                type="button"
                disabled
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/15 py-3.5 font-display text-base font-extrabold text-amber-300"
              >
                Spinning...
              </button>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-xl border border-white/12 bg-[#090d13] px-4 py-3 text-center">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                  <Clock className="h-4 w-4 text-amber-400" />
                  Next free spin in
                </div>
                <div className="mt-1 font-mono-num text-2xl font-extrabold tracking-wider text-amber-400">
                  {formatSpinCooldown(cooldownMs)}
                </div>
              </div>
            )}
          </div>

          {/* Prize Legend */}
          <div className="mt-4 grid grid-cols-3 gap-2 text-center text-[10px]">
            <div className="rounded-lg border border-sky-400/25 bg-sky-500/10 px-2 py-1.5">
              <div className="font-extrabold text-sky-300">PRO PART</div>
              <div className="text-slate-400">14% chance</div>
            </div>
            <div className="rounded-lg border border-purple-400/25 bg-purple-500/10 px-2 py-1.5">
              <div className="font-extrabold text-purple-300">LUXURY PART</div>
              <div className="text-slate-400">9% chance</div>
            </div>
            <div className="rounded-lg border border-orange-400/25 bg-orange-500/10 px-2 py-1.5">
              <div className="font-extrabold text-orange-300">LEGEND PART</div>
              <div className="text-slate-400">4% chance</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
