import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Gauge,
  Gem,
  Lock,
  Palette,
  Play,
  RotateCw,
  ShoppingBag,
  Sparkles,
  User,
  Wrench,
} from 'lucide-react';
import { DEFAULT_RIDER } from '../game/bikeBuilder';
import {
  getBikeClassAccent,
  getBikeClassLabel,
  getBikeModClass,
  getCategoriesForBike,
  getModsForBikeCategory,
} from '../game/bikeMods';
import {
  BIKES,
  computeBikeStats,
  formatRs,
  MOD_CATEGORIES,
  MOD_ITEMS,
} from '../game/catalog';
import {
  BikeLoadout,
  BikeSpec,
  GarageFocusZone,
  ModCategoryId,
  ModItem,
  RiderCustomization,
  RiderHelmetStyle,
  SaveData,
} from '../game/types';

export type GarageStudioTab = 'showroom' | 'modify' | 'rider';

interface GaragePanelProps {
  save: SaveData;
  viewingBike: BikeSpec;
  previewLoadout: BikeLoadout;
  riderCustom: RiderCustomization;
  initialTab?: GarageStudioTab;
  onRiderChange: (next: RiderCustomization) => void;
  onRiderModeChange: (active: boolean) => void;
  onSelectBikeIndex: (bikeId: string) => void;
  onBuyBike: (bike: BikeSpec) => void;
  onCategoryChange: (cat: ModCategoryId, focus: GarageFocusZone) => void;
  onPreviewMod: (item: ModItem) => void;
  onPurchaseOrEquipMod: (item: ModItem) => void;
  onResetPreview: () => void;
  onBackMenu: () => void;
  onOpenPlay: () => void;
  onAutoSpinToggle: () => void;
}

type BikeFilterId = 'all' | 'owned' | 'desi' | 'tourer' | 'superbike';

const SKIN_TONES = ['#f6d5b8', '#e8be96', '#d8a478', '#b87d50', '#8d5a34', '#5b3922'];
const HAIR_COLORS = ['#111318', '#2f1e14', '#5c3a21', '#92400e', '#d6c3a5', '#b91c1c', '#22c55e'];
const JACKET_COLORS = ['#0f131a', '#991b1b', '#065f46', '#1e3a8a', '#7c2d12', '#581c87', '#d4d4d8'];
const ACCENT_COLORS = ['#f59e0b', '#22d3ee', '#ef4444', '#22c55e', '#e879f9', '#f8fafc'];
const HELMET_COLORS = ['#14171f', '#dc2626', '#f8fafc', '#0284c7', '#16a34a', '#eab308', '#7e22ce'];
const HELMET_STYLES: { id: RiderHelmetStyle; label: string }[] = [
  { id: 'fullface', label: 'Full Face' },
  { id: 'openface', label: 'Open Face' },
  { id: 'none', label: 'No Helmet' },
];

export function GaragePanel({
  save,
  viewingBike,
  previewLoadout,
  riderCustom,
  initialTab = 'showroom',
  onRiderChange,
  onRiderModeChange,
  onSelectBikeIndex,
  onBuyBike,
  onCategoryChange,
  onPreviewMod,
  onPurchaseOrEquipMod,
  onResetPreview,
  onBackMenu,
  onOpenPlay,
  onAutoSpinToggle,
}: GaragePanelProps) {
  const [studioTab, setStudioTab] = useState<GarageStudioTab>(initialTab);
  const [activeCat, setActiveCat] = useState<ModCategoryId>('paint');
  const [bikeFilter, setBikeFilter] = useState<BikeFilterId>('all');
  const [dockOpen, setDockOpen] = useState(true);

  const curRider: RiderCustomization = riderCustom || DEFAULT_RIDER;
  const patchRider = (patch: Partial<RiderCustomization>) => {
    onRiderChange({ ...curRider, ...patch });
  };

  // Sync standing 3D rider visibility beside the bike when entering/leaving Rider tab
  useEffect(() => {
    onRiderModeChange(studioTab === 'rider');
  }, [studioTab, onRiderModeChange]);

  const switchTab = (tab: GarageStudioTab) => {
    setStudioTab(tab);
    setDockOpen(true);
    if (tab === 'modify') {
      const meta = bikeCategories.find((c) => c.id === activeCat);
      if (meta) onCategoryChange(activeCat, meta.focus);
    } else if (tab === 'showroom') {
      onCategoryChange('paint', 'hero');
    }
  };

  const bikeIdx = BIKES.findIndex((b) => b.id === viewingBike.id);
  const isBikeOwned = save.ownedBikes.includes(viewingBike.id);
  const isBikeActive = save.selectedBikeId === viewingBike.id;
  const equippedLoadout = save.equippedMods[viewingBike.id] || previewLoadout;
  const ownedModIds = save.ownedMods[viewingBike.id] || [];

  const equippedStats = computeBikeStats(viewingBike, equippedLoadout);
  const previewStats = computeBikeStats(viewingBike, previewLoadout);

  const classLabel = getBikeClassLabel(viewingBike);
  const classAccent = getBikeClassAccent(viewingBike);

  const bikeCategories = useMemo(
    () => getCategoriesForBike(viewingBike, MOD_CATEGORIES),
    [viewingBike]
  );
  const activeCatMeta =
    bikeCategories.find((c) => c.id === activeCat) || bikeCategories[0];

  const catItems = useMemo(
    () => getModsForBikeCategory(viewingBike, activeCat, MOD_ITEMS),
    [viewingBike, activeCat]
  );

  const filteredBikes = useMemo(() => {
    return BIKES.filter((b) => {
      if (bikeFilter === 'owned') return save.ownedBikes.includes(b.id);
      const cls = getBikeModClass(b);
      if (bikeFilter === 'desi') return cls === 'cycle' || cls === 'desi70' || cls === 'desi125';
      if (bikeFilter === 'tourer') return cls === 'tourer150' || cls === 'electric';
      if (bikeFilter === 'superbike') return cls === 'superbike';
      return true;
    });
  }, [bikeFilter, save.ownedBikes]);

  const activePreviewId = previewLoadout[activeCat];
  const activeEquippedId = equippedLoadout[activeCat];
  const selectedItem = catItems.find((i) => i.id === activePreviewId) || catItems[0];
  const isSelectedOwned =
    selectedItem.price === 0 || ownedModIds.includes(selectedItem.id);
  const isSelectedEquipped = activeEquippedId === selectedItem.id;
  const canAffordMod = Boolean(save.isAdmin) || save.cash >= selectedItem.price;
  const canAffordBike = Boolean(save.isAdmin) || save.cash >= viewingBike.price;

  const goPrev = () => {
    const prev = (bikeIdx - 1 + BIKES.length) % BIKES.length;
    onSelectBikeIndex(BIKES[prev].id);
  };
  const goNext = () => {
    const next = (bikeIdx + 1) % BIKES.length;
    onSelectBikeIndex(BIKES[next].id);
  };

  const handleCat = (catId: ModCategoryId) => {
    setActiveCat(catId);
    const meta = bikeCategories.find((c) => c.id === catId);
    if (meta) onCategoryChange(catId, meta.focus);
  };

  const statRows: { label: string; cur: number; next: number; max: number; unit?: string }[] = [
    { label: 'Top Speed', cur: equippedStats.topSpeed, next: previewStats.topSpeed, max: 390, unit: ' km/h' },
    { label: 'Acceleration', cur: equippedStats.accel, next: previewStats.accel, max: 100 },
    { label: 'Handling', cur: equippedStats.handling, next: previewStats.handling, max: 100 },
    { label: 'Braking', cur: equippedStats.braking, next: previewStats.braking, max: 100 },
    { label: 'Style / Beauty', cur: equippedStats.beauty, next: previewStats.beauty, max: 420 },
  ];

  const rarityColor: Record<ModItem['rarity'], string> = {
    Stock: '#94a3b8',
    Street: '#22c55e',
    Custom: '#38bdf8',
    Pro: '#f59e0b',
    Luxury: '#ec4899',
    Legend: '#fbbf24',
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      {/* DARK TOP BAR */}
      <div className="flex flex-wrap items-start justify-between gap-3 px-4 pt-3.5 sm:px-5">
        {/* Left: Menu + Spin + Studio Tab Switcher */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              onRiderModeChange(false);
              onResetPreview();
              onBackMenu();
            }}
            className="flex h-10 items-center gap-1 rounded-xl border border-white/12 bg-[#05070c]/95 px-3 text-xs font-bold text-slate-200 transition hover:border-amber-400 hover:text-white"
          >
            <ChevronLeft className="h-4 w-4 text-amber-400" />
            Menu
          </button>

          <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-[#05070c]/95 p-1">
            <button
              onClick={() => switchTab('showroom')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
                studioTab === 'showroom'
                  ? 'bg-amber-500 text-black'
                  : 'text-slate-300 hover:bg-white/8 hover:text-white'
              }`}
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              Showroom
            </button>
            <button
              onClick={() => switchTab('modify')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
                studioTab === 'modify'
                  ? 'bg-amber-500 text-black'
                  : 'text-slate-300 hover:bg-white/8 hover:text-white'
              }`}
            >
              <Wrench className="h-3.5 w-3.5" />
              Mods &amp; Skins
            </button>
            <button
              onClick={() => switchTab('rider')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
                studioTab === 'rider'
                  ? 'bg-cyan-400 text-black'
                  : 'text-cyan-200 hover:bg-cyan-500/15'
              }`}
            >
              <User className="h-3.5 w-3.5" />
              Rider
            </button>
          </div>

          <button
            onClick={onAutoSpinToggle}
            title="Toggle turntable spin"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/12 bg-[#05070c]/95 text-slate-300 transition hover:border-cyan-400 hover:text-cyan-300"
          >
            <RotateCw className="h-4 w-4" />
          </button>
        </div>

        {/* Right: Dark Currency Strip */}
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-[#050a12]/95 px-3 py-2 font-mono-num text-xs font-extrabold text-cyan-200">
            <Gem className="h-3.5 w-3.5 text-cyan-300" />
            {save.isAdmin ? '∞' : (save.gems ?? 0)}
          </div>
          <div className="rounded-xl border border-amber-400/40 bg-[#080b10]/95 px-3.5 py-2 font-mono-num text-sm font-black text-amber-400">
            {save.isAdmin ? 'Rs. ∞' : formatRs(save.cash)}
          </div>
        </div>
      </div>

      {/* MIDDLE ROW: Compact Side Specs (left bike header in Showroom/Modify, Rider Panel in Rider tab) */}
      <div className="flex flex-1 items-center justify-between gap-4 px-4 sm:px-5 pointer-events-none">
        {studioTab === 'rider' ? (
          /* RIDER CUSTOMIZER LEFT RAIL — leaves center/right completely open to see Player standing beside Bike! */
          <div className="pointer-events-auto w-68 sm:w-76 rounded-2xl border border-cyan-400/35 bg-[#05080f]/94 p-4 shadow-[0_20px_60px_rgba(0,0,0,0.85)]">
            <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5">
              <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-cyan-300">
                <User className="h-4 w-4" />
                Customize Rider
              </div>
              <span className="text-[10px] font-semibold text-emerald-300">LIVE PREVIEW</span>
            </div>

            <div className="space-y-3">
              <div>
                <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Skin Tone
                </div>
                <div className="flex items-center gap-2">
                  {SKIN_TONES.map((hex) => (
                    <button
                      key={hex}
                      onClick={() => patchRider({ skinTone: hex })}
                      aria-label={`Skin ${hex}`}
                      className={`h-6 w-6 rounded-full border-2 transition ${
                        curRider.skinTone === hex
                          ? 'scale-115 border-cyan-300 shadow-[0_0_10px_rgba(34,211,238,0.75)]'
                          : 'border-white/20 hover:border-white'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Hair Color
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {HAIR_COLORS.map((hex) => (
                    <button
                      key={hex}
                      onClick={() => patchRider({ hairColor: hex })}
                      aria-label={`Hair ${hex}`}
                      className={`h-6 w-6 rounded-full border-2 transition ${
                        curRider.hairColor === hex
                          ? 'scale-115 border-cyan-300 shadow-[0_0_10px_rgba(34,211,238,0.75)]'
                          : 'border-white/20 hover:border-white'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Helmet Style
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {HELMET_STYLES.map((st) => (
                    <button
                      key={st.id}
                      onClick={() => patchRider({ helmetStyle: st.id })}
                      className={`rounded-lg border py-1.5 text-[10px] font-bold transition ${
                        curRider.helmetStyle === st.id
                          ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                          : 'border-white/10 bg-[#0b1018] text-slate-400 hover:border-white/30 hover:text-white'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              {curRider.helmetStyle !== 'none' && (
                <div>
                  <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Helmet Color
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {HELMET_COLORS.map((hex) => (
                      <button
                        key={hex}
                        onClick={() => patchRider({ helmetColor: hex })}
                        aria-label={`Helmet ${hex}`}
                        className={`h-6 w-6 rounded-full border-2 transition ${
                          curRider.helmetColor === hex
                            ? 'scale-115 border-amber-400 shadow-[0_0_10px_rgba(245,158,11,0.7)]'
                            : 'border-white/20 hover:border-white'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
              )}

              <div>
                <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Racing Jacket &amp; Accent
                </div>
                <div className="mb-2 flex flex-wrap items-center gap-1.5">
                  {JACKET_COLORS.map((hex) => (
                    <button
                      key={hex}
                      onClick={() => patchRider({ jacketColor: hex })}
                      aria-label={`Jacket ${hex}`}
                      className={`h-5 w-5 rounded-md border-2 transition ${
                        curRider.jacketColor === hex
                          ? 'scale-110 border-amber-400'
                          : 'border-white/20 hover:border-white'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  {ACCENT_COLORS.map((hex) => (
                    <button
                      key={hex}
                      onClick={() => patchRider({ jacketAccent: hex })}
                      aria-label={`Accent ${hex}`}
                      className={`h-4 w-7 rounded border-2 transition ${
                        curRider.jacketAccent === hex
                          ? 'scale-105 border-white'
                          : 'border-white/20 hover:border-white/60'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <button
              onClick={onOpenPlay}
              className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-2.5 text-xs font-black uppercase tracking-wider text-black transition hover:bg-emerald-400"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Ride With This Look
            </button>
          </div>
        ) : (
          /* SHOWROOM / MODIFY COMPACT LEFT BIKE TITLE */
          <div className="pointer-events-auto self-start mt-3 w-64 sm:w-72 rounded-2xl border border-white/10 border-l-4 border-l-amber-400 bg-[#05070c]/90 p-3.5 shadow-2xl">
            <div className="flex items-center gap-2 text-[10px]">
              <span className="font-extrabold uppercase tracking-wider text-amber-400">{viewingBike.brand}</span>
              <span className="text-slate-600">·</span>
              <span className="font-mono-num font-bold text-cyan-300">{viewingBike.ccLabel}</span>
              <span
                className="ml-auto rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase"
                style={{
                  borderColor: `${classAccent}66`,
                  backgroundColor: `${classAccent}1f`,
                  color: classAccent,
                }}
              >
                {classLabel.split(' ')[0]}
              </span>
            </div>
            <h2 className="mt-1 font-display text-2xl font-black leading-tight text-white">
              {viewingBike.name}
            </h2>
            <p className="mt-0.5 text-[11px] leading-snug text-slate-400 line-clamp-2">
              {viewingBike.tagline}
            </p>
            <div className="mt-2.5 flex items-center gap-1.5">
              <button
                onClick={goPrev}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-[#0b1018] text-white transition hover:border-amber-400 hover:text-amber-300"
                aria-label="Previous bike"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                onClick={goNext}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-[#0b1018] text-white transition hover:border-amber-400 hover:text-amber-300"
                aria-label="Next bike"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <span className="ml-auto font-mono-num text-[11px] font-bold text-slate-400">
                {bikeIdx + 1} / {BIKES.length}
              </span>
            </div>
          </div>
        )}

        {/* RIGHT: Sleek Dark Performance & Purchase Panel */}
        {studioTab !== 'rider' && (
          <div className="pointer-events-auto hidden md:flex self-start mt-3 w-64 flex-col gap-2 rounded-2xl border border-white/10 border-t-2 border-t-cyan-400/70 bg-[#05070c]/92 p-4 shadow-2xl">
            <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              <span className="flex items-center gap-1.5">
                <Gauge className="h-3.5 w-3.5 text-cyan-400" />
                Bike Specs
              </span>
              <span className="font-mono-num text-cyan-300">
                {equippedStats.hasNitro ? 'NOS READY' : 'STREET'}
              </span>
            </div>

            <div className="mt-1 flex flex-col gap-2">
              {statRows.map((s) => {
                const delta = s.next - s.cur;
                const curPct = Math.min(100, (s.cur / s.max) * 100);
                const nextPct = Math.min(100, (s.next / s.max) * 100);
                return (
                  <div key={s.label}>
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <span className="text-slate-400">{s.label}</span>
                      <span className="font-mono-num font-bold text-white">
                        {s.next}
                        {s.unit || ''}
                        {delta > 0 && (
                          <span className="ml-1 rounded bg-emerald-500/20 px-1 text-[9px] text-emerald-300">
                            +{delta}
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/8">
                      <div
                        className="absolute inset-y-0 left-0 rounded-full bg-emerald-400 transition-all duration-200"
                        style={{ width: `${Math.max(curPct, nextPct)}%` }}
                      />
                      <div
                        className="absolute inset-y-0 left-0 rounded-full bg-amber-400 transition-all duration-200"
                        style={{ width: `${Math.min(curPct, nextPct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Prominent Showroom Purchase / Ride CTA */}
            <div className="mt-2 border-t border-white/10 pt-3">
              {!isBikeOwned ? (
                <button
                  onClick={() => onBuyBike(viewingBike)}
                  disabled={!canAffordBike}
                  className={`flex w-full flex-col items-center justify-center rounded-xl py-2.5 text-center transition ${
                    canAffordBike
                      ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-black shadow-[0_0_20px_rgba(245,158,11,0.35)] hover:from-amber-400 hover:to-orange-400'
                      : 'cursor-not-allowed border border-white/10 bg-[#0d111a] text-slate-500'
                  }`}
                >
                  <span className="flex items-center gap-1 font-display text-xs font-black uppercase tracking-wider">
                    <Lock className="h-3.5 w-3.5" />
                    Buy Bike
                  </span>
                  <span className="font-mono-num text-[11px] font-bold">
                    {formatRs(viewingBike.price)}
                  </span>
                </button>
              ) : (
                <button
                  onClick={onOpenPlay}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-2.5 font-display text-xs font-black uppercase tracking-wider text-black transition hover:bg-emerald-400"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  {isBikeActive ? 'Ride Now' : 'Equip & Ride'}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM DOCK: Redesigned Showroom Dealership OR Mods & Skins Studio */}
      {studioTab !== 'rider' && (
        <div className="pointer-events-auto mx-auto flex w-full max-w-[1160px] flex-col items-center px-2 sm:px-4 pb-3">
          <button
            onClick={() => setDockOpen((v) => !v)}
            className="mb-1 flex items-center gap-1.5 rounded-t-xl border border-b-0 border-white/12 bg-[#05070c]/95 px-4 py-1 text-[11px] font-bold text-slate-300 hover:text-amber-300"
          >
            {dockOpen ? <ChevronDown className="h-3.5 w-3.5 text-amber-400" /> : <ChevronUp className="h-3.5 w-3.5 text-amber-400" />}
            {studioTab === 'showroom'
              ? dockOpen ? 'Hide Showroom' : 'Browse All Bikes'
              : dockOpen ? 'Hide Mods & Skins' : `Show Mods (${activeCatMeta.label})`}
          </button>

          {dockOpen && studioTab === 'showroom' && (
            /* === BRAND NEW DARK BIKE PURCHASE / SHOWROOM DOCK === */
            <div className="w-full rounded-2xl border border-white/12 border-t-2 border-t-amber-500/80 bg-[#05070c]/96 p-3.5 shadow-[0_-12px_40px_rgba(0,0,0,0.85)]">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-2">
                <div className="flex items-center gap-1.5 overflow-x-auto">
                  {(
                    [
                      { id: 'all', label: `All (${BIKES.length})` },
                      { id: 'owned', label: `Owned (${save.ownedBikes.length})` },
                      { id: 'desi', label: 'Desi 70/125' },
                      { id: 'tourer', label: '150 / EV' },
                      { id: 'superbike', label: 'Superbikes' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setBikeFilter(f.id)}
                      className={`rounded-lg px-3 py-1 text-[11px] font-extrabold transition whitespace-nowrap ${
                        bikeFilter === f.id
                          ? 'bg-amber-500 text-black'
                          : 'bg-[#0b1018] text-slate-400 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {/* Mobile quick Buy / Ride CTA */}
                <div className="md:hidden">
                  {!isBikeOwned ? (
                    <button
                      onClick={() => onBuyBike(viewingBike)}
                      disabled={!canAffordBike}
                      className={`rounded-lg px-3.5 py-1.5 text-[11px] font-black ${
                        canAffordBike ? 'bg-amber-500 text-black' : 'bg-white/10 text-slate-500'
                      }`}
                    >
                      Buy {formatRs(viewingBike.price)}
                    </button>
                  ) : (
                    <button
                      onClick={onOpenPlay}
                      className="rounded-lg bg-emerald-500 px-3.5 py-1.5 text-[11px] font-black text-black"
                    >
                      Ride Now
                    </button>
                  )}
                </div>
              </div>

              <div className="mod-scroll flex items-stretch gap-2.5 overflow-x-auto pb-1">
                {filteredBikes.map((bike) => {
                  const owned = save.ownedBikes.includes(bike.id);
                  const selected = bike.id === viewingBike.id;
                  const accent = getBikeClassAccent(bike);
                  const powerPct = Math.min(100, (bike.baseStats.topSpeed / 340) * 100);
                  return (
                    <button
                      key={bike.id}
                      onClick={() => onSelectBikeIndex(bike.id)}
                      className={`flex min-w-[168px] flex-col justify-between rounded-xl border p-3 text-left transition shrink-0 ${
                        selected
                          ? 'border-amber-400 bg-[#14110b] shadow-[0_0_20px_rgba(245,158,11,0.2)]'
                          : owned
                          ? 'border-emerald-500/35 bg-[#081210] hover:border-emerald-400/70'
                          : 'border-white/10 bg-[#090d14] hover:border-white/30'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: bike.stockColor }}
                          />
                          <span
                            className="text-[9px] font-black uppercase tracking-wider"
                            style={{ color: owned ? '#34d399' : accent }}
                          >
                            {save.selectedBikeId === bike.id ? 'ACTIVE' : owned ? 'OWNED' : bike.ccLabel}
                          </span>
                        </div>
                        <div className="mt-1.5 truncate font-display text-sm font-black text-white">
                          {bike.name}
                        </div>
                        <div className="text-[10px] text-slate-400">{bike.brand}</div>
                      </div>

                      <div className="mt-2.5">
                        <div className="mb-1 flex items-center justify-between font-mono-num text-[10px] text-slate-400">
                          <span>{bike.baseStats.topSpeed} km/h</span>
                          <span className={owned ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
                            {owned ? 'Unlocked' : formatRs(bike.price)}
                          </span>
                        </div>
                        <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${powerPct}%`, backgroundColor: owned ? '#34d399' : '#f59e0b' }}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {dockOpen && studioTab === 'modify' && (
            /* === DARK MODS & FULL-BODY SKINS DOCK === */
            <div className="w-full rounded-2xl border border-white/12 border-t-2 border-t-cyan-500/75 bg-[#05070c]/96 p-3.5 shadow-[0_-12px_40px_rgba(0,0,0,0.85)]">
              <div className="mod-scroll flex items-center gap-1.5 overflow-x-auto pb-2.5 border-b border-white/8">
                {bikeCategories.map((cat) => {
                  const active = cat.id === activeCat;
                  const isSkinTab = cat.id === 'paint';
                  return (
                    <button
                      key={cat.id}
                      onClick={() => handleCat(cat.id)}
                      className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-extrabold transition whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-amber-500 text-black'
                          : isSkinTab
                          ? 'border border-cyan-400/45 bg-cyan-500/12 text-cyan-200 hover:bg-cyan-500/25'
                          : 'bg-[#0b1018] text-slate-300 hover:bg-white/12 hover:text-white'
                      }`}
                    >
                      {isSkinTab && <Palette className="h-3.5 w-3.5" />}
                      {cat.shortLabel}
                    </button>
                  );
                })}
              </div>

              <div className="mt-2.5 flex flex-col gap-2.5 sm:flex-row sm:items-stretch">
                <div className="mod-scroll flex flex-1 items-center gap-2 overflow-x-auto pb-1">
                  {catItems.map((item) => {
                    const owned = item.price === 0 || ownedModIds.includes(item.id);
                    const equipped = activeEquippedId === item.id;
                    const selected = activePreviewId === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => onPreviewMod(item)}
                        className={`flex min-w-[162px] flex-col rounded-xl border p-2.5 text-left transition shrink-0 ${
                          selected
                            ? 'border-amber-400 bg-[#171209]'
                            : equipped
                            ? 'border-emerald-400/50 bg-[#071410]'
                            : 'border-white/10 bg-[#090d14] hover:border-cyan-400/45'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1">
                            <span
                              className="h-4 w-4 rounded-full border border-white/30"
                              style={{ backgroundColor: item.swatch }}
                            />
                            {item.swatch2 && (
                              <span
                                className="-ml-2 h-4 w-4 rounded-full border border-white/30"
                                style={{ backgroundColor: item.swatch2 }}
                              />
                            )}
                          </div>
                          <span
                            className="text-[9px] font-black uppercase tracking-wide"
                            style={{ color: rarityColor[item.rarity] }}
                          >
                            {equipped ? 'Active' : owned ? 'Owned' : item.rarity}
                          </span>
                        </div>
                        <div className="mt-1.5 truncate text-xs font-bold text-white">
                          {item.name}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-[10px] text-slate-400 font-mono-num">
                          {item.bonus.speed > 0 && (
                            <span className="text-cyan-300 font-semibold">+{item.bonus.speed}km/h</span>
                          )}
                          {item.bonus.beauty > 0 && (
                            <span className="text-amber-300 flex items-center gap-0.5 font-semibold">
                              <Sparkles className="h-2.5 w-2.5" />
                              +{item.bonus.beauty}
                            </span>
                          )}
                        </div>
                        <div className="mt-1 font-mono-num text-[11px] font-bold text-slate-200">
                          {owned ? (equipped ? 'Installed' : 'Free Equip') : formatRs(item.price)}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Action Buy / Equip Panel */}
                <div className="flex sm:w-56 shrink-0 flex-col justify-between rounded-xl border border-white/10 bg-[#090d14] p-3">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                      {activeCatMeta.label}
                    </div>
                    <div className="mt-0.5 truncate text-sm font-bold text-white">
                      {selectedItem.name}
                    </div>
                    <div className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-400">
                      {selectedItem.subtitle}
                    </div>
                  </div>
                  <div className="mt-2.5">
                    {!isBikeOwned ? (
                      <button
                        onClick={() => onBuyBike(viewingBike)}
                        disabled={!canAffordBike}
                        className={`w-full rounded-xl py-2.5 text-xs font-extrabold transition ${
                          canAffordBike
                            ? 'bg-amber-500 text-black hover:bg-amber-400'
                            : 'bg-white/10 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        Buy Bike First
                      </button>
                    ) : isSelectedEquipped ? (
                      <div className="flex w-full items-center justify-center gap-1 rounded-xl bg-emerald-500/20 py-2.5 text-xs font-bold text-emerald-300">
                        <Check className="h-3.5 w-3.5" />
                        Equipped
                      </div>
                    ) : isSelectedOwned ? (
                      <button
                        onClick={() => onPurchaseOrEquipMod(selectedItem)}
                        className="w-full rounded-xl bg-emerald-500 py-2.5 text-xs font-extrabold text-black transition hover:bg-emerald-400"
                      >
                        Equip Now
                      </button>
                    ) : (
                      <button
                        onClick={() => onPurchaseOrEquipMod(selectedItem)}
                        disabled={!canAffordMod}
                        className={`w-full rounded-xl py-2.5 text-xs font-extrabold transition ${
                          canAffordMod
                            ? 'bg-amber-500 text-black hover:bg-amber-400'
                            : 'bg-white/10 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {canAffordMod
                          ? `Buy ${formatRs(selectedItem.price)}`
                          : `Need ${formatRs(selectedItem.price - save.cash)}`}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
