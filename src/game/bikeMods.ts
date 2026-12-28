import { BikeSpec, ModCategoryId, ModCategoryMeta, ModItem } from './types';

export type BikeModClass =
  | 'cycle'
  | 'desi70'
  | 'desi125'
  | 'tourer150'
  | 'electric'
  | 'superbike';

export function getBikeModClass(bike: BikeSpec): BikeModClass {
  if (bike.archetype === 'cycle') return 'cycle';
  if (bike.archetype === 'yamaha_e01') return 'electric';
  if (
    bike.archetype === 'cd70' ||
    bike.archetype === 'rp70' ||
    bike.archetype === 'cd70dream' ||
    bike.archetype === 'pridor'
  ) {
    return 'desi70';
  }
  if (
    bike.archetype === 'cg125' ||
    bike.archetype === 'cg125se' ||
    bike.archetype === 'us125' ||
    bike.archetype === 'gd110s' ||
    bike.archetype === 'yb125z'
  ) {
    return 'desi125';
  }
  if (
    bike.archetype === 'ybr125g' ||
    bike.archetype === 'cb125f' ||
    bike.archetype === 'gs150' ||
    bike.archetype === 'gr150' ||
    bike.archetype === 'cb150f' ||
    bike.archetype === 'tnt150'
  ) {
    return 'tourer150';
  }
  return 'superbike';
}

export function getBikeClassLabel(bike: BikeSpec): string {
  switch (getBikeModClass(bike)) {
    case 'cycle':
      return 'Bicycle Custom';
    case 'desi70':
      return 'Desi 70 Classic';
    case 'desi125':
      return '125 Street Spec';
    case 'tourer150':
      return '150 Touring / Naked';
    case 'electric':
      return 'Electric Cyber EV';
    case 'superbike':
      return 'Superbike Track Spec';
  }
}

export function getBikeClassAccent(bike: BikeSpec): string {
  switch (getBikeModClass(bike)) {
    case 'cycle':
      return '#10b981';
    case 'desi70':
      return '#ef4444';
    case 'desi125':
      return '#f59e0b';
    case 'tourer150':
      return '#38bdf8';
    case 'electric':
      return '#06b6d4';
    case 'superbike':
      return '#f97316';
  }
}

/** Category names dynamically tailored per bike class so upgrades feel authentic */
export function getCategoriesForBike(
  bike: BikeSpec,
  baseCategories: ModCategoryMeta[]
): ModCategoryMeta[] {
  const cls = getBikeModClass(bike);
  const renameMap: Record<BikeModClass, Partial<Record<ModCategoryId, { label: string; shortLabel: string }>>> = {
    cycle: {
      rims: { label: 'Cycle Wheels', shortLabel: 'Wheels' },
      decals: { label: 'Frame Stickers', shortLabel: 'Stickers' },
      exhaust: { label: 'Bell & Air Horn', shortLabel: 'Horn/Bell' },
      headlight: { label: 'Dynamo & Strobe', shortLabel: 'LED Light' },
      handlebar: { label: 'Drop / Aero Bar', shortLabel: 'Bar' },
      seat: { label: 'Sport Saddle', shortLabel: 'Saddle' },
      engine: { label: 'Pedal & Gears', shortLabel: 'Drivetrain' },
      fender: { label: 'Mud Guard', shortLabel: 'Guard' },
      tires: { label: 'Slick Tires', shortLabel: 'Tires' },
      rear: { label: 'Luggage Carrier', shortLabel: 'Carrier' },
    },
    desi70: {
      exhaust: { label: 'Desi Silencer', shortLabel: 'Silencer' },
      engine: { label: 'Bore & Carburetor', shortLabel: 'Bore Kit' },
      fender: { label: 'Chappa / Mudguard', shortLabel: 'Chappa' },
      decals: { label: 'Tank Sticker', shortLabel: 'Sticker' },
    },
    desi125: {
      exhaust: { label: 'Sound Pipe', shortLabel: 'Pipe' },
      engine: { label: 'Piston & Cam', shortLabel: 'Piston' },
      seat: { label: 'Pindi Custom Seat', shortLabel: 'Seat' },
      decals: { label: '125 Graphics', shortLabel: 'Graphics' },
    },
    tourer150: {
      exhaust: { label: 'Slip-On Exhaust', shortLabel: 'Slip-On' },
      engine: { label: 'EFI / Turbo Tune', shortLabel: 'Tune' },
      fender: { label: 'Rally Beak Guard', shortLabel: 'Beak' },
      rear: { label: 'Touring Carrier', shortLabel: 'Tour Rack' },
    },
    electric: {
      exhaust: { label: 'EV Aero Diffuser', shortLabel: 'Diffuser' },
      engine: { label: 'Battery & Inverter', shortLabel: 'Battery' },
      decals: { label: 'Cyber LED Strips', shortLabel: 'Cyber' },
      headlight: { label: 'Laser Matrix DRL', shortLabel: 'Laser DRL' },
      rear: { label: 'Aero Tail Fin', shortLabel: 'Tail Fin' },
    },
    superbike: {
      exhaust: { label: 'Full GP Exhaust', shortLabel: 'GP Pipe' },
      engine: { label: 'Race ECU & NOS', shortLabel: 'Race ECU' },
      fender: { label: 'Carbon Winglets', shortLabel: 'Winglets' },
      tires: { label: 'Track Slicks & Disc', shortLabel: 'Slicks' },
      rear: { label: 'Carbon Tail Tidy', shortLabel: 'Tail Tidy' },
    },
  };

  const renames = renameMap[cls];
  return baseCategories.map((c) => {
    const ov = renames[c.id];
    return ov ? { ...c, label: ov.label, shortLabel: ov.shortLabel } : c;
  });
}

/** Curated mod ID lists per bike class so each bike genuinely feels distinct */
const CLASS_MOD_ALLOW: Record<BikeModClass, Partial<Record<ModCategoryId, string[]>>> = {
  cycle: {
    rims: ['rim_stock', 'rim_5star', 'rim_redlip', 'rim_cyan_turbo', 'rim_carbon_disc'],
    paint: ['paint_stock', 'paint_emerald', 'paint_crimson', 'paint_pearl', 'paint_stealth', 'paint_sunset_orange', 'paint_fire', 'paint_joker', 'paint_cyber_neon', 'paint_camo', 'paint_tiger', 'paint_galaxy', 'paint_truck_art', 'paint_dragon', 'paint_thunder', 'paint_venom', 'paint_metal_silver', 'paint_metal_ruby', 'paint_metal_cobalt', 'paint_metal_copper', 'paint_metal_titanium', 'paint_metal_lime'],
    decals: ['decal_stock', 'decal_classic_stripe', 'decal_pakistan', 'decal_cyber'],
    exhaust: ['ex_stock', 'ex_chrome_mega', 'ex_shorty_black'],
    headlight: ['hl_stock', 'hl_white_led', 'hl_angel', 'hl_matrix_rgb'],
    handlebar: ['hb_stock', 'hb_drag_flat', 'hb_clipon', 'hb_carbon_barend'],
    seat: ['seat_stock', 'seat_tan', 'seat_quilt_red', 'seat_alcantara'],
    engine: ['eng_stock', 'eng_polish', 'eng_bigbore', 'eng_stage2'],
    fender: ['fn_stock', 'fn_painted', 'fn_bobber'],
    tires: ['tr_stock', 'tr_wide', 'tr_redwall', 'tr_semislick'],
    underglow: ['ug_none', 'ug_ice', 'ug_emerald', 'ug_rgb'],
    rear: ['rr_stock', 'rr_rack', 'rr_grab'],
  },
  desi70: {
    rims: ['rim_stock', 'rim_5star', 'rim_chrome', 'rim_redlip', 'rim_gold_y', 'rim_rosegold'],
    paint: ['paint_stock', 'paint_crimson', 'paint_stealth', 'paint_emerald', 'paint_sapphire', 'paint_gold24k', 'paint_fire', 'paint_joker', 'paint_cyber_neon', 'paint_camo', 'paint_tiger', 'paint_galaxy', 'paint_truck_art', 'paint_dragon', 'paint_thunder', 'paint_venom', 'paint_metal_silver', 'paint_metal_ruby', 'paint_metal_cobalt', 'paint_metal_copper', 'paint_metal_titanium', 'paint_metal_lime'],
    decals: ['decal_stock', 'decal_classic_stripe', 'decal_flame', 'decal_pakistan'],
    exhaust: ['ex_stock', 'ex_chrome_mega', 'ex_shorty_black', 'ex_dual_shotgun'],
    headlight: ['hl_stock', 'hl_white_led', 'hl_angel', 'hl_demon_red'],
    handlebar: ['hb_stock', 'hb_drag_flat', 'hb_clipon', 'hb_cruiser'],
    seat: ['seat_stock', 'seat_tan', 'seat_quilt_red', 'seat_cream_dual'],
    engine: ['eng_stock', 'eng_polish', 'eng_bigbore', 'eng_stage2', 'eng_nitro'],
    fender: ['fn_stock', 'fn_painted', 'fn_bobber', 'fn_high_moto'],
    tires: ['tr_stock', 'tr_wide', 'tr_redwall', 'tr_semislick'],
    underglow: ['ug_none', 'ug_amber', 'ug_red', 'ug_emerald', 'ug_rgb'],
    rear: ['rr_stock', 'rr_rack', 'rr_grab'],
  },
  desi125: {
    rims: ['rim_stock', 'rim_5star', 'rim_chrome', 'rim_redlip', 'rim_gold_y', 'rim_rosegold', 'rim_rainbow_forged'],
    paint: ['paint_stock', 'paint_crimson', 'paint_pearl', 'paint_stealth', 'paint_sapphire', 'paint_sunset_orange', 'paint_gold24k', 'paint_fire', 'paint_joker', 'paint_cyber_neon', 'paint_camo', 'paint_tiger', 'paint_galaxy', 'paint_truck_art', 'paint_dragon', 'paint_thunder', 'paint_venom', 'paint_metal_silver', 'paint_metal_ruby', 'paint_metal_cobalt', 'paint_metal_copper', 'paint_metal_titanium', 'paint_metal_lime'],
    decals: ['decal_stock', 'decal_classic_stripe', 'decal_racing_gt', 'decal_flame', 'decal_pakistan'],
    exhaust: ['ex_stock', 'ex_chrome_mega', 'ex_shorty_black', 'ex_dual_shotgun', 'ex_gold_screamer'],
    headlight: ['hl_stock', 'hl_white_led', 'hl_angel', 'hl_dual_proj', 'hl_demon_red'],
    handlebar: ['hb_stock', 'hb_drag_flat', 'hb_clipon', 'hb_gold_fighter', 'hb_cruiser'],
    seat: ['seat_stock', 'seat_tan', 'seat_quilt_red', 'seat_cream_dual', 'seat_carbon_hump'],
    engine: ['eng_stock', 'eng_polish', 'eng_bigbore', 'eng_stage2', 'eng_turbo', 'eng_nitro'],
    fender: ['fn_stock', 'fn_painted', 'fn_bobber', 'fn_high_moto', 'fn_carbon'],
    tires: ['tr_stock', 'tr_wide', 'tr_redwall', 'tr_semislick'],
    underglow: ['ug_none', 'ug_amber', 'ug_ice', 'ug_red', 'ug_rgb'],
    rear: ['rr_stock', 'rr_rack', 'rr_grab', 'rr_wing'],
  },
  tourer150: {
    rims: ['rim_stock', 'rim_5star', 'rim_redlip', 'rim_gold_y', 'rim_cyan_turbo', 'rim_rosegold', 'rim_carbon_disc'],
    paint: ['paint_stock', 'paint_pearl', 'paint_stealth', 'paint_emerald', 'paint_sapphire', 'paint_sunset_orange', 'paint_carbon', 'paint_chameleon', 'paint_fire', 'paint_joker', 'paint_cyber_neon', 'paint_camo', 'paint_tiger', 'paint_galaxy', 'paint_truck_art', 'paint_dragon', 'paint_thunder', 'paint_venom', 'paint_metal_silver', 'paint_metal_ruby', 'paint_metal_cobalt', 'paint_metal_copper', 'paint_metal_titanium', 'paint_metal_lime'],
    decals: ['decal_stock', 'decal_racing_gt', 'decal_flame', 'decal_pakistan', 'decal_cyber'],
    exhaust: ['ex_stock', 'ex_shorty_black', 'ex_akrapovic', 'ex_titanium', 'ex_dual_shotgun'],
    headlight: ['hl_stock', 'hl_white_led', 'hl_angel', 'hl_dual_proj', 'hl_matrix_rgb'],
    handlebar: ['hb_stock', 'hb_drag_flat', 'hb_gold_fighter', 'hb_cruiser', 'hb_carbon_barend'],
    seat: ['seat_stock', 'seat_tan', 'seat_quilt_red', 'seat_alcantara', 'seat_carbon_hump'],
    engine: ['eng_stock', 'eng_polish', 'eng_bigbore', 'eng_stage2', 'eng_turbo', 'eng_nitro'],
    fender: ['fn_stock', 'fn_painted', 'fn_high_moto', 'fn_carbon'],
    tires: ['tr_stock', 'tr_wide', 'tr_redwall', 'tr_semislick', 'tr_trackslick'],
    underglow: ['ug_none', 'ug_amber', 'ug_ice', 'ug_emerald', 'ug_rgb'],
    rear: ['rr_stock', 'rr_rack', 'rr_grab', 'rr_wing', 'rr_carbon_tidy'],
  },
  electric: {
    rims: ['rim_stock', 'rim_cyan_turbo', 'rim_carbon_disc', 'rim_rainbow_forged'],
    paint: ['paint_stock', 'paint_pearl', 'paint_stealth', 'paint_sapphire', 'paint_carbon', 'paint_chameleon', 'paint_fire', 'paint_joker', 'paint_cyber_neon', 'paint_camo', 'paint_tiger', 'paint_galaxy', 'paint_truck_art', 'paint_dragon', 'paint_thunder', 'paint_venom', 'paint_metal_silver', 'paint_metal_ruby', 'paint_metal_cobalt', 'paint_metal_copper', 'paint_metal_titanium', 'paint_metal_lime'],
    decals: ['decal_stock', 'decal_cyber', 'decal_racing_gt'],
    exhaust: ['ex_stock', 'ex_akrapovic', 'ex_titanium', 'ex_gold_screamer'],
    headlight: ['hl_stock', 'hl_white_led', 'hl_angel', 'hl_matrix_rgb'],
    handlebar: ['hb_stock', 'hb_drag_flat', 'hb_clipon', 'hb_carbon_barend'],
    seat: ['seat_stock', 'seat_cream_dual', 'seat_alcantara', 'seat_carbon_hump'],
    engine: ['eng_stock', 'eng_polish', 'eng_stage2', 'eng_turbo', 'eng_nitro'],
    fender: ['fn_stock', 'fn_painted', 'fn_carbon'],
    tires: ['tr_stock', 'tr_semislick', 'tr_trackslick'],
    underglow: ['ug_none', 'ug_ice', 'ug_rgb'],
    rear: ['rr_stock', 'rr_wing', 'rr_carbon_tidy'],
  },
  superbike: {
    rims: ['rim_stock', 'rim_redlip', 'rim_gold_y', 'rim_cyan_turbo', 'rim_carbon_disc', 'rim_rainbow_forged'],
    paint: ['paint_stock', 'paint_stealth', 'paint_crimson', 'paint_pearl', 'paint_sapphire', 'paint_carbon', 'paint_chameleon', 'paint_gold24k', 'paint_fire', 'paint_joker', 'paint_cyber_neon', 'paint_camo', 'paint_tiger', 'paint_galaxy', 'paint_truck_art', 'paint_dragon', 'paint_thunder', 'paint_venom', 'paint_metal_silver', 'paint_metal_ruby', 'paint_metal_cobalt', 'paint_metal_copper', 'paint_metal_titanium', 'paint_metal_lime'],
    decals: ['decal_stock', 'decal_racing_gt', 'decal_cyber', 'decal_pakistan'],
    exhaust: ['ex_stock', 'ex_shorty_black', 'ex_akrapovic', 'ex_titanium', 'ex_gold_screamer'],
    headlight: ['hl_stock', 'hl_angel', 'hl_dual_proj', 'hl_demon_red', 'hl_matrix_rgb'],
    handlebar: ['hb_stock', 'hb_clipon', 'hb_gold_fighter', 'hb_carbon_barend'],
    seat: ['seat_stock', 'seat_quilt_red', 'seat_alcantara', 'seat_carbon_hump'],
    engine: ['eng_stock', 'eng_polish', 'eng_stage2', 'eng_turbo', 'eng_nitro'],
    fender: ['fn_stock', 'fn_painted', 'fn_carbon'],
    tires: ['tr_stock', 'tr_wide', 'tr_redwall', 'tr_semislick', 'tr_trackslick'],
    underglow: ['ug_none', 'ug_ice', 'ug_red', 'ug_amber', 'ug_rgb'],
    rear: ['rr_stock', 'rr_grab', 'rr_wing', 'rr_carbon_tidy'],
  },
};

/** Class-specific flavor names & subtitles so every bike feels custom-engineered */
const CLASS_FLAVOR: Record<
  BikeModClass,
  Partial<Record<string, { name: string; subtitle: string; priceMult?: number; speedAdd?: number; beautyAdd?: number }>>
> = {
  cycle: {
    rim_stock: { name: 'Steel Wire Rim', subtitle: 'Classic Sohrab 36-spoke' },
    rim_5star: { name: 'Fixed-Gear 5-Spoke', subtitle: 'Urban alloy wheelset', priceMult: 0.35, speedAdd: 1 },
    rim_redlip: { name: 'Track Red Deep-Dish', subtitle: 'Light sprint rim', priceMult: 0.35, speedAdd: 2 },
    rim_cyan_turbo: { name: 'Aero Tri-Spoke Cyan', subtitle: 'Pro velodrome wheel', priceMult: 0.32, speedAdd: 4 },
    rim_carbon_disc: { name: 'Full Carbon Disc', subtitle: 'Tour de France aero wheel', priceMult: 0.3, speedAdd: 6 },
    ex_stock: { name: 'Brass Ding Bell', subtitle: 'Classic cycle bell' },
    ex_chrome_mega: { name: 'Chrome Squeeze Horn', subtitle: 'Loud market horn', priceMult: 0.3 },
    ex_shorty_black: { name: 'Compressed Air Horn', subtitle: 'Highway warning horn', priceMult: 0.3 },
    eng_stock: { name: 'Single-Speed Chain', subtitle: 'Standard pedal ratio' },
    eng_polish: { name: 'Shimano 7-Speed Hub', subtitle: 'Smooth uphill shifting', priceMult: 0.35, speedAdd: 2 },
    eng_bigbore: { name: '21-Speed Race Cassette', subtitle: 'High-cadence gearing', priceMult: 0.32, speedAdd: 4 },
    eng_stage2: { name: 'Hidden E-Hub Assist', subtitle: 'Secret pedal power boost!', priceMult: 0.32, speedAdd: 8, beautyAdd: 6 },
    hl_stock: { name: 'No Front Lamp', subtitle: 'Daylight reflector only' },
    hl_white_led: { name: 'USB Rechargeable LED', subtitle: 'Bright night commuting', priceMult: 0.4 },
    hl_angel: { name: 'Dynamo Halo Beam', subtitle: 'Pedal-powered glow', priceMult: 0.4 },
    hl_matrix_rgb: { name: 'Dual Strobe RGB Bar', subtitle: 'Pro cycling visibility', priceMult: 0.38 },
    rr_stock: { name: 'No Carrier', subtitle: 'Lightweight stripped tail' },
    rr_rack: { name: 'Classic Steel Carrier', subtitle: 'Pakistani double-stand rack', priceMult: 0.4 },
    rr_grab: { name: 'Aero Saddle Rack', subtitle: 'Minimal aluminum stay', priceMult: 0.4 },
  },
  desi70: {
    rim_gold_y: { name: 'Golden Lahore Spokes', subtitle: 'Famous 70 showpiece alloy', priceMult: 0.65 },
    ex_chrome_mega: { name: 'Patakha Tube Silencer', subtitle: 'Classic thumping CD 70 roar', priceMult: 0.6 },
    ex_shorty_black: { name: 'Matte Short Chappa Pipe', subtitle: 'Street drag bark', priceMult: 0.6 },
    ex_dual_shotgun: { name: 'Twin Chrome Exhaust', subtitle: 'Show-bike dual pipe setup', priceMult: 0.65 },
    eng_polish: { name: 'High-Flow Carb + Tune', subtitle: 'Crisp 70cc throttle pickup', priceMult: 0.6 },
    eng_bigbore: { name: '85cc Big-Bore Kit', subtitle: 'Hidden extra displacement!', priceMult: 0.6, speedAdd: 3 },
    eng_stage2: { name: '100cc Racing Head', subtitle: 'Full sleeper motorway build', priceMult: 0.62, speedAdd: 5 },
    fn_bobber: { name: 'Cut Chappa Fender', subtitle: 'Iconic Lahore short front guard', priceMult: 0.65 },
    decal_classic_stripe: { name: 'Atlas 70 Retro Strip', subtitle: 'Classic Pakistani tank sticker', priceMult: 0.6 },
    decal_flame: { name: 'Pindi Flame Sticker', subtitle: 'Custom fiery tank vinyl', priceMult: 0.65 },
  },
  desi125: {
    ex_chrome_mega: { name: 'Loud Double-Bore Pipe', subtitle: 'Signature CG 125 highway boom', priceMult: 0.85, speedAdd: 2 },
    ex_shorty_black: { name: 'Open Sound Shot-Pipe', subtitle: 'Pure street resonance', priceMult: 0.85 },
    ex_gold_screamer: { name: 'Golden Screamer 125', subtitle: 'Showpiece loud header', priceMult: 0.85, beautyAdd: 4 },
    eng_bigbore: { name: '150cc Bara Piston Kit', subtitle: 'Heavy low-end torque surge', priceMult: 0.85, speedAdd: 4 },
    eng_stage2: { name: 'Mikuni Carb + Race Cam', subtitle: 'Screaming top-end pull', priceMult: 0.88, speedAdd: 5 },
    seat_quilt_red: { name: 'Pindi Quilted Red Seat', subtitle: 'Hand-stitched diamond tuck', priceMult: 0.85, beautyAdd: 4 },
    hb_cruiser: { name: 'High Chrome 125 Bar', subtitle: 'Classic upright cruiser stance', priceMult: 0.85 },
    decal_racing_gt: { name: '125 Boxer Wing Decal', subtitle: 'Sharp factory-plus graphics', priceMult: 0.85 },
  },
  tourer150: {
    fn_high_moto: { name: 'Adventure Rally Beak', subtitle: 'Tall touring front fender', priceMult: 1.0, beautyAdd: 4 },
    ex_akrapovic: { name: 'Streetfighter Carbon Pipe', subtitle: 'Deep 150cc twin-tone note', priceMult: 1.0 },
    eng_stage2: { name: 'EFI Remap + Big Valve', subtitle: 'Sharper highway overtake', priceMult: 1.05, speedAdd: 3 },
    hb_gold_fighter: { name: 'Touring Fatbar Gold', subtitle: 'Wide leverage crossbar', priceMult: 1.0 },
    rr_rack: { name: 'Expedition Top-Box Rack', subtitle: 'Northern areas tour mount', priceMult: 1.0 },
  },
  electric: {
    rim_cyan_turbo: { name: 'Neon Hub Aero Wheel', subtitle: 'Glowing electric fin rim', speedAdd: 2, beautyAdd: 6 },
    rim_carbon_disc: { name: 'Maglev Carbon Disc', subtitle: 'Ultra-low drag EV wheel', speedAdd: 4, beautyAdd: 6 },
    ex_stock: { name: 'Silent EV Core', subtitle: 'Whisper-quiet stock diffuser' },
    ex_akrapovic: { name: 'Carbon Under-Diffuser', subtitle: 'Rear aero venturi splitter', speedAdd: 3, beautyAdd: 4 },
    ex_titanium: { name: 'Cyber Turbine Hum', subtitle: 'Synthesized jet whine module', speedAdd: 5, beautyAdd: 6 },
    ex_gold_screamer: { name: 'Plasma Aero Thruster', subtitle: 'Dual LED vent diffuser', speedAdd: 7, beautyAdd: 8 },
    eng_stock: { name: '48V Stock Battery', subtitle: 'Standard range EV pack' },
    eng_polish: { name: '72V Li-Ion Boost Cell', subtitle: 'Higher instant torque', speedAdd: 4 },
    eng_stage2: { name: 'Liquid-Cooled Inverter', subtitle: 'Sustained top-end output', speedAdd: 6 },
    eng_turbo: { name: 'Dual-Motor Overclock', subtitle: 'Brutal electric launch!', speedAdd: 9, beautyAdd: 6 },
    eng_nitro: { name: 'Hypercapacitor NOS', subtitle: 'Unlocks Spacebar Overboost!', speedAdd: 12, beautyAdd: 8 },
  },
  superbike: {
    rim_gold_y: { name: 'Forged Marchesini Gold', subtitle: 'Race-spec Y-spoke alloy', priceMult: 1.35, speedAdd: 2 },
    rim_carbon_disc: { name: 'BST Carbon Fiber Rim', subtitle: 'Featherweight track wheel', priceMult: 1.4, speedAdd: 4, beautyAdd: 4 },
    rim_rainbow_forged: { name: 'Titanium Mag-Forged', subtitle: 'Factory WSBK wheelset', priceMult: 1.45, speedAdd: 6, beautyAdd: 6 },
    ex_akrapovic: { name: 'Akrapovic Carbon GP', subtitle: 'Authentic track slip-on', priceMult: 1.35, speedAdd: 3, beautyAdd: 4 },
    ex_titanium: { name: 'Full Titanium System', subtitle: 'Heat-blued headers & weight drop', priceMult: 1.4, speedAdd: 5, beautyAdd: 6 },
    ex_gold_screamer: { name: 'SC-Project GP Screamer', subtitle: 'De-cat flame-popping beast', priceMult: 1.45, speedAdd: 8, beautyAdd: 8 },
    eng_polish: { name: 'Race Airbox + Quickshift', subtitle: 'Clutchless lightning shifts', priceMult: 1.35, speedAdd: 4 },
    eng_stage2: { name: 'Dyno ECU Flash Stage 2', subtitle: 'Raised rev limiter + punch', priceMult: 1.4, speedAdd: 7 },
    eng_turbo: { name: 'Supercharger Kit', subtitle: 'Insane motorway top end!', priceMult: 1.45, speedAdd: 12, beautyAdd: 6 },
    eng_nitro: { name: 'MotoGP NOS Spec Tune', subtitle: 'Unlocks Spacebar Nitro Boost!', priceMult: 1.5, speedAdd: 16, beautyAdd: 8 },
    fn_carbon: { name: 'MotoGP Aero Winglets', subtitle: 'High-speed front downforce', priceMult: 1.35, speedAdd: 2, beautyAdd: 4 },
    tr_trackslick: { name: 'Pirelli Dual-Disc Slick', subtitle: 'Maximum track grip & stop', priceMult: 1.35, speedAdd: 3 },
  },
};

/** Individual flagship bike overrides so signature bikes feel truly bespoke */
const BIKE_SIGNATURE_FLAVOR: Record<
  string,
  Partial<Record<string, { name: string; subtitle: string }>>
> = {
  bmw_s1000rr: {
    paint_stock: { name: 'BMW M-Sport Motorsport', subtitle: 'White, Blue & Red factory livery' },
    ex_akrapovic: { name: 'M-Perf Akrapovic Ti', subtitle: 'Factory BMW Motorrad pipe' },
    rim_carbon_disc: { name: 'BMW M Carbon Wheel', subtitle: 'Authentic M-Package wheelset' },
  },
  ducati_panigale_v4: {
    paint_stock: { name: 'Ducati Corse Rosso', subtitle: 'Iconic Bologna racing red' },
    ex_gold_screamer: { name: 'Termignoni Underbelly', subtitle: 'Twin Corse racing canisters' },
    rim_gold_y: { name: 'Panigale Magnesium Gold', subtitle: 'Factory V4R forged rim' },
  },
  ktm_duke390: {
    paint_stock: { name: 'KTM Ready-to-Race', subtitle: 'Black fairing + orange trellis' },
    ex_shorty_black: { name: 'PowerParts Side Stub', subtitle: 'Sharp single-cylinder bark' },
    rim_redlip: { name: 'Orange Factory Alloy', subtitle: 'Signature Duke cast wheel' },
  },
  kawasaki_ninja400: {
    paint_stock: { name: 'KRT Lime Green', subtitle: 'Kawasaki Racing Team finish' },
    ex_akrapovic: { name: 'Yoshimura Alpha Carbon', subtitle: 'Screaming parallel-twin tone' },
  },
  yamaha_r15v4: {
    paint_stock: { name: 'R15 Stealth Obsidian', subtitle: 'Dark gloss + gold USD forks' },
    decal_racing_gt: { name: 'Monster MotoGP Decal', subtitle: 'Factory Yamaha track kit' },
  },
  suzuki_gsxr150: {
    paint_stock: { name: 'Ecstar Racing Blue', subtitle: 'Suzuki MotoGP metallic blue' },
    decal_racing_gt: { name: 'Suzuki ECSTAR Graphics', subtitle: 'Bold white team vinyl' },
  },
  honda_cd70: {
    paint_stock: { name: 'Atlas Honda Red', subtitle: 'Pakistan’s iconic classic red' },
    decal_classic_stripe: { name: 'CD 70 Gold Wing Decal', subtitle: 'Authentic showroom graphic' },
  },
  honda_cg125: {
    paint_stock: { name: 'CG 125 Atlas Crimson', subtitle: 'Timeless Pakistani boxer red' },
    ex_chrome_mega: { name: 'CG 125 Sound Plate', subtitle: 'Original booming silencer' },
  },
};

export function tailorModForBike(bike: BikeSpec, base: ModItem): ModItem {
  if (!base) return base;
  const cls = getBikeModClass(bike);
  const flavor = CLASS_FLAVOR[cls]?.[base.id];
  const sig = BIKE_SIGNATURE_FLAVOR[bike.id]?.[base.id];

  const price =
    base.price === 0
      ? 0
      : Math.max(800, Math.round((base.price * (flavor?.priceMult ?? 1.0)) / 100) * 100);

  return {
    ...base,
    name: sig?.name || flavor?.name || base.name,
    subtitle: sig?.subtitle || flavor?.subtitle || base.subtitle,
    price,
    bonus: {
      ...base.bonus,
      speed: base.bonus.speed + (flavor?.speedAdd ?? 0),
      beauty: base.bonus.beauty + (flavor?.beautyAdd ?? 0),
    },
  };
}

export function getModsForBikeCategory(
  bike: BikeSpec,
  category: ModCategoryId,
  allMods: ModItem[]
): ModItem[] {
  const cls = getBikeModClass(bike);
  const allowedIds = CLASS_MOD_ALLOW[cls]?.[category];
  const pool = allMods.filter((m) => m.category === category);

  // Always keep bike's own default paint/rim inside allowed pool!
  const defaultId =
    category === 'paint' ? bike.defaultPaintId : category === 'rims' ? bike.defaultRimId : '';

  const filtered = allowedIds
    ? pool.filter((m) => allowedIds.includes(m.id) || m.id === defaultId || m.price === 0)
    : pool;

  return filtered.map((m) => tailorModForBike(bike, m));
}
