import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export interface ProceduralTextures {
  asphalt: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  shoulder: THREE.CanvasTexture;
  desertSand: THREE.CanvasTexture;
  desertBump: THREE.CanvasTexture;
  mountainRock: THREE.CanvasTexture;
  rockBump: THREE.CanvasTexture;
  cityBuildings: THREE.CanvasTexture[];
  tunnelWall: THREE.CanvasTexture;
  truckArt: THREE.CanvasTexture;
  brickWall: THREE.CanvasTexture;
  tireTreadBump: THREE.CanvasTexture;
  garageFloor: THREE.CanvasTexture;
  carbon: THREE.CanvasTexture;
  quiltRed: THREE.CanvasTexture;
  quiltBlack: THREE.CanvasTexture;
  gantrySigns: THREE.CanvasTexture[];
  speedometerDial: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  skinFire: THREE.CanvasTexture;
  skinJoker: THREE.CanvasTexture;
  skinCyber: THREE.CanvasTexture;
  skinCamo: THREE.CanvasTexture;
  skinTiger: THREE.CanvasTexture;
  skinGalaxy: THREE.CanvasTexture;
  skinDragon: THREE.CanvasTexture;
  skinThunder: THREE.CanvasTexture;
  skinVenom: THREE.CanvasTexture;
  paintingSuperbike: THREE.CanvasTexture;
  paintingKarakoram: THREE.CanvasTexture;
  paintingApex: THREE.CanvasTexture;
  paintingTruckArt: THREE.CanvasTexture;
  garageSign: THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = maxAniso;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAniso: number): ProceduralTextures {
  // 1. 4-Lane Highway Asphalt Albedo + Bump Map
  const [roadC, rCtx] = makeCanvas(1024, 1024);
  const [rbC, rbCtx] = makeCanvas(512, 512);
  rCtx.fillStyle = '#262930';
  rCtx.fillRect(0, 0, 1024, 1024);
  rbCtx.fillStyle = '#808080';
  rbCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 30000; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 1024;
    const v = 24 + Math.floor(Math.random() * 40);
    rCtx.fillStyle = `rgb(${v},${v + 1},${v + 4})`;
    rCtx.fillRect(x, y, 2, 2);
  }
  for (let i = 0; i < 20000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 80 + Math.floor(Math.random() * 110);
    rbCtx.fillStyle = `rgb(${v},${v},${v})`;
    rbCtx.fillRect(x, y, 2, 2);
  }

  // Worn tire tracks across 4 lanes
  const laneCenters = [128, 384, 640, 896];
  for (const cx of laneCenters) {
    const grad = rCtx.createLinearGradient(cx - 82, 0, cx + 82, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.28, 'rgba(0,0,0,0.20)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0.03)');
    grad.addColorStop(0.72, 'rgba(0,0,0,0.20)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    rCtx.fillStyle = grad;
    rCtx.fillRect(cx - 82, 0, 164, 1024);
  }

  // Outer white shoulder lines & red/white curbs
  rCtx.fillStyle = '#e5e7eb';
  rCtx.fillRect(16, 0, 16, 1024);
  rCtx.fillRect(992, 0, 16, 1024);
  for (let y = 0; y < 1024; y += 64) {
    rCtx.fillStyle = (y / 64) % 2 === 0 ? '#dc2626' : '#f1f5f9';
    rCtx.fillRect(0, y, 12, 64);
    rCtx.fillRect(1012, y, 12, 64);
  }

  // Center double amber line
  rCtx.fillStyle = '#f59e0b';
  rCtx.fillRect(500, 0, 10, 1024);
  rCtx.fillRect(518, 0, 10, 1024);

  // Dashed lane lines
  rCtx.fillStyle = '#e2e8f0';
  for (let y = 0; y < 1024; y += 160) {
    rCtx.fillRect(250, y + 20, 12, 86);
    rCtx.fillRect(762, y + 20, 12, 86);
  }

  const asphalt = finalizeTexture(roadC, maxAniso, 1, 1, true);
  asphalt.wrapS = THREE.ClampToEdgeWrapping;
  asphalt.wrapT = THREE.RepeatWrapping;

  const asphaltBump = finalizeTexture(rbC, maxAniso, 2, 2, false);

  // 2. Plains grassy shoulder
  const [shC, sCtx] = makeCanvas(512, 512);
  sCtx.fillStyle = '#4e5f36';
  sCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 12000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const p = Math.random();
    sCtx.fillStyle = p < 0.35 ? '#3a4a28' : p < 0.7 ? '#617240' : '#7b6c46';
    sCtx.fillRect(x, y, 4, 6);
  }
  const shoulder = finalizeTexture(shC, maxAniso, 6, 3, true);

  // 3. Desert Sand Dunes Albedo + Ripple Bump Map
  const [dsC, dCtx] = makeCanvas(512, 512);
  const [dbC, dbCtx] = makeCanvas(512, 512);
  dCtx.fillStyle = '#d4a36a';
  dCtx.fillRect(0, 0, 512, 512);
  dbCtx.fillStyle = '#808080';
  dbCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 6) {
    const wave = Math.sin((y / 512) * Math.PI * 16);
    const bright = Math.round(140 + wave * 35);
    dCtx.fillStyle = `rgba(${215 + Math.round(wave * 18)}, ${162 + Math.round(wave * 14)}, ${98 + Math.round(wave * 12)}, 0.45)`;
    dCtx.fillRect(0, y, 512, 4);
    dbCtx.fillStyle = `rgb(${bright},${bright},${bright})`;
    dbCtx.fillRect(0, y, 512, 4);
  }
  for (let i = 0; i < 9000; i++) {
    dCtx.fillStyle = Math.random() > 0.5 ? 'rgba(255,235,190,0.28)' : 'rgba(150,95,48,0.24)';
    dCtx.fillRect(Math.random() * 512, Math.random() * 512, 3, 2);
  }
  const desertSand = finalizeTexture(dsC, maxAniso, 6, 3, true);
  const desertBump = finalizeTexture(dbC, maxAniso, 6, 3, false);

  // 4. Karakoram Mountain Stratified Rock Albedo + Bump Map
  const [mrC, mCtx] = makeCanvas(512, 512);
  const [mbC, mbCtx] = makeCanvas(512, 512);
  mCtx.fillStyle = '#5c5a57';
  mCtx.fillRect(0, 0, 512, 512);
  mbCtx.fillStyle = '#808080';
  mbCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 12) {
    const shade = 70 + Math.floor(Math.random() * 52);
    const warm = Math.floor(Math.random() * 14);
    mCtx.fillStyle = `rgb(${shade + warm},${shade + 4},${shade - 2})`;
    mCtx.fillRect(0, y, 512, 12);
    const bv = 50 + Math.floor(Math.random() * 160);
    mbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    mbCtx.fillRect(0, y, 512, 10);
  }
  for (let i = 0; i < 6000; i++) {
    const c = 40 + Math.floor(Math.random() * 90);
    mCtx.fillStyle = `rgba(${c},${c},${c},0.35)`;
    mCtx.fillRect(Math.random() * 512, Math.random() * 512, 6, 3);
  }
  const mountainRock = finalizeTexture(mrC, maxAniso, 3, 3, true);
  const rockBump = finalizeTexture(mbC, maxAniso, 3, 3, false);

  // 5. City Building Facades (Glass office towers & lit apartments)
  const makeBuildingTex = (base: string, trim: string, litColor: string) => {
    const [bc, bx] = makeCanvas(256, 512);
    bx.fillStyle = base;
    bx.fillRect(0, 0, 256, 512);
    // Horizontal floor ledges
    for (let y = 0; y < 512; y += 32) {
      bx.fillStyle = trim;
      bx.fillRect(0, y, 256, 5);
      for (let x = 14; x < 246; x += 38) {
        const lit = Math.random() < 0.42;
        bx.fillStyle = lit ? litColor : '#0f172a';
        bx.fillRect(x, y + 9, 26, 18);
        if (lit) {
          bx.fillStyle = 'rgba(255,255,255,0.22)';
          bx.fillRect(x, y + 9, 26, 4);
        }
      }
    }
    return finalizeTexture(bc, maxAniso, 1, 1, true);
  };
  const cityBuildings = [
    makeBuildingTex('#243040', '#182230', '#fef08a'),
    makeBuildingTex('#3a3e47', '#262930', '#fde68a'),
    makeBuildingTex('#1e2f44', '#0f172a', '#bae6fd'),
    makeBuildingTex('#443832', '#2b221e', '#fed7aa'),
  ];

  // 6. Enclosed Motorway Tunnel Concrete Wall + Chevron Hazard Strip
  const [twC, tCtx] = makeCanvas(512, 512);
  tCtx.fillStyle = '#474c54';
  tCtx.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 64) {
    tCtx.strokeStyle = '#2d3138';
    tCtx.lineWidth = 4;
    tCtx.strokeRect(x, 0, 64, 512);
  }
  for (let y = 0; y < 512; y += 64) {
    tCtx.strokeStyle = 'rgba(0,0,0,0.25)';
    tCtx.lineWidth = 3;
    tCtx.beginPath();
    tCtx.moveTo(0, y);
    tCtx.lineTo(512, y);
    tCtx.stroke();
  }
  // Caution yellow-black chevron lower wall stripe
  tCtx.fillStyle = '#facc15';
  tCtx.fillRect(0, 405, 512, 48);
  tCtx.fillStyle = '#111827';
  for (let x = -64; x < 576; x += 48) {
    tCtx.beginPath();
    tCtx.moveTo(x, 453);
    tCtx.lineTo(x + 22, 453);
    tCtx.lineTo(x + 42, 405);
    tCtx.lineTo(x + 20, 405);
    tCtx.closePath();
    tCtx.fill();
  }
  // Dark grime base
  tCtx.fillStyle = '#1f2329';
  tCtx.fillRect(0, 453, 512, 59);
  const tunnelWall = finalizeTexture(twC, maxAniso, 3, 1, true);

  // 7. Authentic Pakistani Decorated Truck / Coach Bus Art Texture
  const [taC, taCtx] = makeCanvas(512, 256);
  taCtx.fillStyle = '#065f46';
  taCtx.fillRect(0, 0, 512, 256);
  // Gold & crimson horizontal framing bands
  taCtx.fillStyle = '#facc15';
  taCtx.fillRect(0, 14, 512, 18);
  taCtx.fillRect(0, 224, 512, 18);
  taCtx.fillStyle = '#dc2626';
  taCtx.fillRect(0, 36, 512, 12);
  taCtx.fillRect(0, 208, 512, 12);
  // Colorful diamond & floral medallions
  const colors = ['#facc15', '#ef4444', '#38bdf8', '#f97316', '#f8fafc'];
  for (let x = 40; x < 512; x += 72) {
    taCtx.fillStyle = colors[(x / 72) % colors.length | 0];
    taCtx.beginPath();
    taCtx.arc(x, 128, 30, 0, Math.PI * 2);
    taCtx.fill();
    taCtx.fillStyle = '#065f46';
    taCtx.beginPath();
    taCtx.arc(x, 128, 18, 0, Math.PI * 2);
    taCtx.fill();
    taCtx.fillStyle = '#facc15';
    taCtx.beginPath();
    taCtx.arc(x, 128, 9, 0, Math.PI * 2);
    taCtx.fill();
  }
  const truckArt = finalizeTexture(taC, maxAniso, 2, 1, true);

  // 8. Roadside Brick Wall (Dhaba / Village)
  const [brC, brCtx] = makeCanvas(256, 256);
  brCtx.fillStyle = '#9ca3af';
  brCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 24) {
    const off = (y / 24) % 2 === 0 ? 0 : 24;
    for (let x = -24; x < 280; x += 48) {
      const r = 135 + Math.floor(Math.random() * 32);
      const g = 74 + Math.floor(Math.random() * 20);
      const b = 52 + Math.floor(Math.random() * 14);
      brCtx.fillStyle = `rgb(${r},${g},${b})`;
      brCtx.fillRect(x + off + 2, y + 2, 44, 20);
    }
  }
  const brickWall = finalizeTexture(brC, maxAniso, 2, 1, true);

  // 9. Grooved Motorcycle Tire Tread Bump Map
  const [ttC, ttCtx] = makeCanvas(256, 256);
  ttCtx.fillStyle = '#606060';
  ttCtx.fillRect(0, 0, 256, 256);
  ttCtx.strokeStyle = '#d8d8d8';
  ttCtx.lineWidth = 10;
  for (let y = -64; y < 320; y += 32) {
    ttCtx.beginPath();
    ttCtx.moveTo(0, y);
    ttCtx.lineTo(128, y + 28);
    ttCtx.lineTo(256, y);
    ttCtx.stroke();
  }
  const tireTreadBump = finalizeTexture(ttC, maxAniso, 6, 1, false);

  // 10. Garage Floor — Dark Obsidian Showroom Tile Grid
  const [gfC, gCtx] = makeCanvas(512, 512);
  gCtx.fillStyle = '#090c11';
  gCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 10 + Math.floor(Math.random() * 14);
    gCtx.fillStyle = `rgba(${v},${v + 2},${v + 6},0.48)`;
    gCtx.fillRect(x, y, 3, 3);
  }
  // Subtle micro-carbon sheen lines
  gCtx.strokeStyle = 'rgba(148,163,184,0.03)';
  gCtx.lineWidth = 1;
  for (let p = -512; p < 1024; p += 16) {
    gCtx.beginPath();
    gCtx.moveTo(p, 0);
    gCtx.lineTo(p + 512, 512);
    gCtx.stroke();
  }
  gCtx.strokeStyle = 'rgba(56,189,248,0.08)';
  gCtx.lineWidth = 2;
  gCtx.strokeRect(2, 2, 508, 508);
  gCtx.strokeStyle = 'rgba(255,255,255,0.05)';
  gCtx.beginPath();
  gCtx.moveTo(256, 0);
  gCtx.lineTo(256, 512);
  gCtx.moveTo(0, 256);
  gCtx.lineTo(512, 256);
  gCtx.stroke();
  const garageFloor = finalizeTexture(gfC, maxAniso, 8, 8, true);

  // 11. Carbon Fiber Weave
  const [cbC, cCtx] = makeCanvas(128, 128);
  cCtx.fillStyle = '#151619';
  cCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 8) {
    for (let x = 0; x < 128; x += 8) {
      const diag = ((x + y) / 8) % 2 === 0;
      cCtx.fillStyle = diag ? '#2b2d34' : '#1b1d22';
      cCtx.fillRect(x, y, 7, 4);
      cCtx.fillStyle = diag ? '#191b20' : '#32353d';
      cCtx.fillRect(x, y + 4, 7, 3);
    }
  }
  const carbon = finalizeTexture(cbC, maxAniso, 4, 4, true);

  // 12. Quilted Seats
  const makeQuilt = (base: string, line: string) => {
    const [qc, qx] = makeCanvas(128, 128);
    qx.fillStyle = base;
    qx.fillRect(0, 0, 128, 128);
    qx.strokeStyle = line;
    qx.lineWidth = 2;
    for (let i = -128; i < 256; i += 24) {
      qx.beginPath();
      qx.moveTo(i, 0);
      qx.lineTo(i + 128, 128);
      qx.stroke();
      qx.beginPath();
      qx.moveTo(i + 128, 0);
      qx.lineTo(i, 128);
      qx.stroke();
    }
    return finalizeTexture(qc, maxAniso, 2, 2, true);
  };
  const quiltRed = makeQuilt('#6c1414', '#ef4444');
  const quiltBlack = makeQuilt('#1d1e24', '#f59e0b');

  // 13. Motorway Overhead Green Gantry Signs
  const signTexts = [
    ['M-2 MOTORWAY', 'LAHORE  24 km  ↑', 'ISLAMABAD  352 km  ↗'],
    ['GT ROAD EXPRESS', 'GUJRANWALA  18 km  ↑', 'RAWALPINDI  210 km  ↑'],
    ['M-9 SUPER HIGHWAY', 'KARACHI  42 km  ↑', 'HYDERABAD  118 km  ↗'],
    ['KKH EXPRESS', 'GILGIT  65 km  ↑', 'HUNZA VALLEY  142 km  ↗'],
  ];
  const gantrySigns = signTexts.map((lines) => {
    const [sc, sx] = makeCanvas(1024, 256);
    sx.fillStyle = '#065f46';
    sx.fillRect(0, 0, 1024, 256);
    sx.strokeStyle = '#ffffff';
    sx.lineWidth = 10;
    sx.strokeRect(12, 12, 1000, 232);
    sx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let i = 0; i < 1024; i += 48) {
      sx.fillRect(i, 0, 12, 256);
    }
    sx.fillStyle = '#fde047';
    sx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
    sx.textAlign = 'center';
    sx.fillText(lines[0], 512, 68);
    sx.fillStyle = '#ffffff';
    sx.font = 'bold 48px "Oxanium", sans-serif';
    sx.fillText(lines[1], 512, 142);
    sx.fillStyle = '#e2e8f0';
    sx.font = '600 36px "Plus Jakarta Sans", sans-serif';
    sx.fillText(lines[2], 512, 206);
    return finalizeTexture(sc, maxAniso, 1, 1, true);
  });

  // 14. Cockpit Speedometer dial
  const [spC, spCtx] = makeCanvas(256, 256);
  spCtx.fillStyle = '#0e1116';
  spCtx.beginPath();
  spCtx.arc(128, 128, 124, 0, Math.PI * 2);
  spCtx.fill();
  spCtx.strokeStyle = '#e5e7eb';
  spCtx.lineWidth = 4;
  spCtx.beginPath();
  spCtx.arc(128, 128, 118, 0, Math.PI * 2);
  spCtx.stroke();
  spCtx.strokeStyle = '#ef4444';
  spCtx.lineWidth = 10;
  spCtx.beginPath();
  spCtx.arc(128, 128, 96, -0.35, 0.72);
  spCtx.stroke();
  spCtx.translate(128, 128);
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    const x1 = Math.cos(a) * 84;
    const y1 = Math.sin(a) * 84;
    const x2 = Math.cos(a) * 106;
    const y2 = Math.sin(a) * 106;
    spCtx.strokeStyle = i >= 8 ? '#ef4444' : '#f8fafc';
    spCtx.lineWidth = i % 2 === 0 ? 5 : 3;
    spCtx.beginPath();
    spCtx.moveTo(x1, y1);
    spCtx.lineTo(x2, y2);
    spCtx.stroke();
    if (i % 2 === 0) {
      spCtx.fillStyle = '#f1f5f9';
      spCtx.font = 'bold 20px monospace';
      spCtx.textAlign = 'center';
      spCtx.textBaseline = 'middle';
      spCtx.fillText(String(i * 20), Math.cos(a) * 64, Math.sin(a) * 64);
    }
  }
  const speedometerDial = finalizeTexture(spC, maxAniso, 1, 1, true);

  // 15. Soft contact shadow
  const [csC, csCtx] = makeCanvas(256, 256);
  const cGrad = csCtx.createRadialGradient(128, 128, 16, 128, 128, 120);
  cGrad.addColorStop(0, 'rgba(0,0,0,0.68)');
  cGrad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  cGrad.addColorStop(1, 'rgba(0,0,0,0)');
  csCtx.fillStyle = cGrad;
  csCtx.fillRect(0, 0, 256, 256);
  const contactShadow = finalizeTexture(csC, 1, 1, 1, true);

  // 16. Full-Body Bike Skin: INFERNO FIRE
  const [sfC, sfCtx] = makeCanvas(512, 512);
  const fGrad = sfCtx.createLinearGradient(0, 512, 0, 0);
  fGrad.addColorStop(0, '#09090b');
  fGrad.addColorStop(0.28, '#7f1d1d');
  fGrad.addColorStop(0.62, '#ea580c');
  fGrad.addColorStop(0.86, '#facc15');
  fGrad.addColorStop(1, '#fef08a');
  sfCtx.fillStyle = fGrad;
  sfCtx.fillRect(0, 0, 512, 512);
  // Stylized licking flame tongues across the entire body wrap
  for (let i = 0; i < 16; i++) {
    const bx = i * 36 - 16;
    const h = 160 + (i % 3) * 85 + Math.random() * 60;
    const tg = sfCtx.createLinearGradient(bx, 512, bx, 512 - h);
    tg.addColorStop(0, '#ef4444');
    tg.addColorStop(0.55, '#f97316');
    tg.addColorStop(1, '#fef08a');
    sfCtx.fillStyle = tg;
    sfCtx.beginPath();
    sfCtx.moveTo(bx - 22, 512);
    sfCtx.quadraticCurveTo(bx - 6, 512 - h * 0.55, bx + (i % 2 === 0 ? 18 : -18), 512 - h);
    sfCtx.quadraticCurveTo(bx + 26, 512 - h * 0.45, bx + 42, 512);
    sfCtx.closePath();
    sfCtx.fill();
  }
  for (let i = 0; i < 220; i++) {
    sfCtx.fillStyle = Math.random() > 0.4 ? 'rgba(254,240,138,0.65)' : 'rgba(249,115,22,0.7)';
    sfCtx.beginPath();
    sfCtx.arc(Math.random() * 512, Math.random() * 512, 1.5 + Math.random() * 3.5, 0, Math.PI * 2);
    sfCtx.fill();
  }
  const skinFire = finalizeTexture(sfC, maxAniso, 1, 1, true);

  // 17. Full-Body Bike Skin: JOKER CHAOS (Purple + Acid Green + HA HA + Red Smile!)
  const [sjC, sjCtx] = makeCanvas(512, 512);
  sjCtx.fillStyle = '#3b0764';
  sjCtx.fillRect(0, 0, 512, 512);
  // Diagonal chaos slashes in Joker purple & acid green
  for (let i = -2; i < 8; i++) {
    sjCtx.fillStyle = i % 2 === 0 ? '#6b21a8' : '#4c1d95';
    sjCtx.beginPath();
    sjCtx.moveTo(i * 95, 0);
    sjCtx.lineTo(i * 95 + 52, 0);
    sjCtx.lineTo(i * 95 - 70, 512);
    sjCtx.lineTo(i * 95 - 122, 512);
    sjCtx.closePath();
    sjCtx.fill();
  }
  // Acid green splatters
  for (let i = 0; i < 24; i++) {
    const sx = Math.random() * 512;
    const sy = Math.random() * 512;
    sjCtx.fillStyle = i % 4 === 0 ? '#dc2626' : '#84cc16';
    sjCtx.beginPath();
    sjCtx.arc(sx, sy, 8 + Math.random() * 20, 0, Math.PI * 2);
    sjCtx.fill();
  }
  // Bold tilted "HA HA" graffiti lettering
  sjCtx.textAlign = 'center';
  sjCtx.textBaseline = 'middle';
  const hahas = [
    [130, 120, -0.35, 58, '#a3e635'],
    [370, 145, 0.25, 64, '#bef264'],
    [255, 290, -0.18, 72, '#84cc16'],
    [125, 415, 0.3, 52, '#d9f99d'],
    [385, 405, -0.28, 56, '#a3e635'],
  ] as const;
  for (const [hx, hy, rot, sz, col] of hahas) {
    sjCtx.save();
    sjCtx.translate(hx, hy);
    sjCtx.rotate(rot);
    sjCtx.font = `900 ${sz}px Impact, sans-serif`;
    sjCtx.strokeStyle = '#0f0518';
    sjCtx.lineWidth = 6;
    sjCtx.strokeText('HA HA', 0, 0);
    sjCtx.fillStyle = col;
    sjCtx.fillText('HA HA', 0, 0);
    sjCtx.restore();
  }
  // Iconic crimson grin ribbon
  sjCtx.strokeStyle = '#dc2626';
  sjCtx.lineWidth = 14;
  sjCtx.beginPath();
  sjCtx.arc(256, 210, 125, 0.25, Math.PI - 0.25);
  sjCtx.stroke();
  const skinJoker = finalizeTexture(sjC, maxAniso, 1, 1, true);

  // 18. Full-Body Bike Skin: CYBER NEON GRID
  const [scnC, scnCtx] = makeCanvas(512, 512);
  const cyGrad = scnCtx.createLinearGradient(0, 0, 512, 512);
  cyGrad.addColorStop(0, '#090d1a');
  cyGrad.addColorStop(0.5, '#13112b');
  cyGrad.addColorStop(1, '#1e0a24');
  scnCtx.fillStyle = cyGrad;
  scnCtx.fillRect(0, 0, 512, 512);
  scnCtx.strokeStyle = '#06b6d4';
  scnCtx.lineWidth = 3;
  for (let i = 0; i <= 512; i += 42) {
    scnCtx.beginPath();
    scnCtx.moveTo(i, 0);
    scnCtx.lineTo(i, 512);
    scnCtx.stroke();
  }
  scnCtx.strokeStyle = '#ec4899';
  for (let i = 0; i <= 512; i += 42) {
    scnCtx.beginPath();
    scnCtx.moveTo(0, i);
    scnCtx.lineTo(512, i);
    scnCtx.stroke();
  }
  scnCtx.strokeStyle = '#38bdf8';
  scnCtx.lineWidth = 10;
  scnCtx.beginPath();
  scnCtx.moveTo(0, 256);
  scnCtx.lineTo(140, 256);
  scnCtx.lineTo(190, 180);
  scnCtx.lineTo(310, 330);
  scnCtx.lineTo(360, 256);
  scnCtx.lineTo(512, 256);
  scnCtx.stroke();
  const skinCyber = finalizeTexture(scnC, maxAniso, 1, 1, true);

  // 19. Full-Body Bike Skin: DESERT ARMY CAMO
  const [scmC, scmCtx] = makeCanvas(512, 512);
  scmCtx.fillStyle = '#4d5d44';
  scmCtx.fillRect(0, 0, 512, 512);
  const camoCols = ['#2f3928', '#8b7e5f', '#635c43', '#1f261b', '#a89f81'];
  for (let i = 0; i < 65; i++) {
    scmCtx.fillStyle = camoCols[i % camoCols.length];
    scmCtx.beginPath();
    scmCtx.ellipse(
      Math.random() * 512,
      Math.random() * 512,
      28 + Math.random() * 58,
      16 + Math.random() * 34,
      Math.random() * Math.PI,
      0,
      Math.PI * 2
    );
    scmCtx.fill();
  }
  const skinCamo = finalizeTexture(scmC, maxAniso, 1, 1, true);

  // 20. Full-Body Bike Skin: BENGAL TIGER
  const [stC, stCtx] = makeCanvas(512, 512);
  const tigGrad = stCtx.createLinearGradient(0, 0, 0, 512);
  tigGrad.addColorStop(0, '#c2410c');
  tigGrad.addColorStop(0.5, '#f97316');
  tigGrad.addColorStop(1, '#fbbf24');
  stCtx.fillStyle = tigGrad;
  stCtx.fillRect(0, 0, 512, 512);
  stCtx.fillStyle = '#0f0f12';
  for (let y = 0; y < 512; y += 38) {
    stCtx.beginPath();
    stCtx.moveTo(0, y);
    stCtx.quadraticCurveTo(180, y + 26, 260 + Math.random() * 40, y + 4);
    stCtx.quadraticCurveTo(180, y + 36, 0, y + 18);
    stCtx.closePath();
    stCtx.fill();
    stCtx.beginPath();
    stCtx.moveTo(512, y + 18);
    stCtx.quadraticCurveTo(320, y - 6, 220 + Math.random() * 40, y + 22);
    stCtx.quadraticCurveTo(320, y + 10, 512, y + 34);
    stCtx.closePath();
    stCtx.fill();
  }
  const skinTiger = finalizeTexture(stC, maxAniso, 1, 1, true);

  // 21. Full-Body Bike Skin: COSMIC GALAXY
  const [sgC, sgCtx] = makeCanvas(512, 512);
  sgCtx.fillStyle = '#09071a';
  sgCtx.fillRect(0, 0, 512, 512);
  const neb1 = sgCtx.createRadialGradient(140, 170, 20, 140, 170, 240);
  neb1.addColorStop(0, 'rgba(168,85,247,0.85)');
  neb1.addColorStop(0.5, 'rgba(59,130,246,0.45)');
  neb1.addColorStop(1, 'rgba(0,0,0,0)');
  sgCtx.fillStyle = neb1;
  sgCtx.fillRect(0, 0, 512, 512);
  const neb2 = sgCtx.createRadialGradient(380, 340, 20, 380, 340, 240);
  neb2.addColorStop(0, 'rgba(236,72,153,0.75)');
  neb2.addColorStop(0.5, 'rgba(6,182,212,0.42)');
  neb2.addColorStop(1, 'rgba(0,0,0,0)');
  sgCtx.fillStyle = neb2;
  sgCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 420; i++) {
    const r = Math.random() > 0.92 ? 2.6 : 1.1;
    sgCtx.fillStyle = Math.random() > 0.8 ? '#bae6fd' : '#ffffff';
    sgCtx.beginPath();
    sgCtx.arc(Math.random() * 512, Math.random() * 512, r, 0, Math.PI * 2);
    sgCtx.fill();
  }
  const skinGalaxy = finalizeTexture(sgC, maxAniso, 1, 1, true);

  // 22. Full-Body Bike Skin: DRAGON SCALE FIRE
  const [sdC, sdCtx] = makeCanvas(512, 512);
  const dGrad = sdCtx.createLinearGradient(0, 0, 512, 512);
  dGrad.addColorStop(0, '#140608');
  dGrad.addColorStop(0.5, '#450a0a');
  dGrad.addColorStop(1, '#7f1d1d');
  sdCtx.fillStyle = dGrad;
  sdCtx.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 18; row++) {
    for (let col = -1; col < 15; col++) {
      const cx = col * 42 + (row % 2) * 21;
      const cy = row * 32;
      sdCtx.beginPath();
      sdCtx.arc(cx, cy, 24, 0, Math.PI, false);
      sdCtx.fillStyle = (row + col) % 3 === 0 ? '#991b1b' : '#1c0a0a';
      sdCtx.fill();
      sdCtx.strokeStyle = (row + col) % 2 === 0 ? '#f59e0b' : '#ef4444';
      sdCtx.lineWidth = 2.4;
      sdCtx.stroke();
    }
  }
  const skinDragon = finalizeTexture(sdC, maxAniso, 1, 1, true);

  // 23. Full-Body Bike Skin: ELECTRIC THUNDER
  const [sthC, sthCtx] = makeCanvas(512, 512);
  const thGrad = sthCtx.createLinearGradient(0, 0, 0, 512);
  thGrad.addColorStop(0, '#020617');
  thGrad.addColorStop(0.5, '#0c4a6e');
  thGrad.addColorStop(1, '#082f49');
  sthCtx.fillStyle = thGrad;
  sthCtx.fillRect(0, 0, 512, 512);
  const drawBolt = (sx: number, sy: number, width: number, col: string) => {
    sthCtx.strokeStyle = col;
    sthCtx.lineWidth = width;
    sthCtx.beginPath();
    let x = sx;
    let y = sy;
    sthCtx.moveTo(x, y);
    for (let s = 0; s < 8; s++) {
      x += (Math.random() - 0.45) * 90;
      y += 68;
      sthCtx.lineTo(x, y);
    }
    sthCtx.stroke();
  };
  for (let b = 0; b < 7; b++) {
    const bx = 40 + b * 72;
    drawBolt(bx, 0, 10, 'rgba(56,189,248,0.35)');
    drawBolt(bx, 0, 3.5, '#e0f2fe');
  }
  const skinThunder = finalizeTexture(sthC, maxAniso, 1, 1, true);

  // 24. Full-Body Bike Skin: TOXIC VENOM CARBON
  const [svC, svCtx] = makeCanvas(512, 512);
  svCtx.fillStyle = '#090c0e';
  svCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 16) {
    for (let x = 0; x < 512; x += 16) {
      svCtx.fillStyle = ((x + y) / 16) % 2 === 0 ? '#14191e' : '#0b0e12';
      svCtx.fillRect(x, y, 14, 14);
    }
  }
  for (let i = -2; i < 10; i++) {
    svCtx.strokeStyle = i % 2 === 0 ? '#22c55e' : '#84cc16';
    svCtx.lineWidth = i % 3 === 0 ? 18 : 8;
    svCtx.beginPath();
    svCtx.moveTo(i * 68, 0);
    svCtx.quadraticCurveTo(i * 68 + 60, 256, i * 68 - 40, 512);
    svCtx.stroke();
  }
  for (let i = 0; i < 36; i++) {
    svCtx.fillStyle = 'rgba(132,204,22,0.72)';
    svCtx.beginPath();
    svCtx.arc(Math.random() * 512, Math.random() * 512, 4 + Math.random() * 14, 0, Math.PI * 2);
    svCtx.fill();
  }
  const skinVenom = finalizeTexture(svC, maxAniso, 1, 1, true);

  // 25. Garage Back-Wall Art Paintings (4 Custom Framed Canvases)
  // Painting 1: Neon Superbike Silhouette
  const [p1C, p1] = makeCanvas(512, 384);
  const p1Bg = p1.createLinearGradient(0, 0, 512, 384);
  p1Bg.addColorStop(0, '#070a12');
  p1Bg.addColorStop(0.55, '#17122b');
  p1Bg.addColorStop(1, '#2d0c24');
  p1.fillStyle = p1Bg;
  p1.fillRect(0, 0, 512, 384);
  // Sunset neon disc
  const p1Sun = p1.createLinearGradient(0, 70, 0, 270);
  p1Sun.addColorStop(0, '#fde047');
  p1Sun.addColorStop(0.5, '#f97316');
  p1Sun.addColorStop(1, '#ec4899');
  p1.fillStyle = p1Sun;
  p1.beginPath();
  p1.arc(256, 175, 96, 0, Math.PI * 2);
  p1.fill();
  // Horizon cut stripes
  p1.fillStyle = '#120d22';
  for (let y = 175; y < 275; y += 18) p1.fillRect(140, y, 240, 6);
  // Abstract speed streaks + stylized bike wheels
  p1.strokeStyle = '#38bdf8';
  p1.lineWidth = 4;
  p1.beginPath();
  p1.arc(178, 250, 46, 0, Math.PI * 2);
  p1.stroke();
  p1.beginPath();
  p1.arc(340, 250, 46, 0, Math.PI * 2);
  p1.stroke();
  p1.strokeStyle = '#fef08a';
  p1.lineWidth = 7;
  p1.beginPath();
  p1.moveTo(178, 250);
  p1.lineTo(240, 178);
  p1.lineTo(318, 192);
  p1.lineTo(340, 250);
  p1.stroke();
  p1.fillStyle = '#f8fafc';
  p1.font = 'bold 28px "Oxanium", sans-serif';
  p1.textAlign = 'center';
  p1.fillText('MIDNIGHT SUPERBIKE', 256, 344);
  const paintingSuperbike = finalizeTexture(p1C, maxAniso, 1, 1, true);

  // Painting 2: Karakoram Highway Golden Hour
  const [p2C, p2] = makeCanvas(512, 384);
  const p2Sky = p2.createLinearGradient(0, 0, 0, 260);
  p2Sky.addColorStop(0, '#0f172a');
  p2Sky.addColorStop(0.5, '#7c2d12');
  p2Sky.addColorStop(1, '#fbbf24');
  p2.fillStyle = p2Sky;
  p2.fillRect(0, 0, 512, 384);
  p2.fillStyle = '#fef3c7';
  p2.beginPath();
  p2.arc(256, 175, 48, 0, Math.PI * 2);
  p2.fill();
  // Peaks
  p2.fillStyle = '#1e293b';
  p2.beginPath();
  p2.moveTo(0, 255); p2.lineTo(95, 118); p2.lineTo(190, 210);
  p2.lineTo(285, 92); p2.lineTo(395, 198); p2.lineTo(512, 126);
  p2.lineTo(512, 270); p2.lineTo(0, 270); p2.closePath();
  p2.fill();
  // Snow caps
  p2.fillStyle = '#e2e8f0';
  p2.beginPath(); p2.moveTo(285, 92); p2.lineTo(250, 140); p2.lineTo(318, 132); p2.closePath(); p2.fill();
  p2.beginPath(); p2.moveTo(95, 118); p2.lineTo(68, 158); p2.lineTo(124, 155); p2.closePath(); p2.fill();
  // Winding highway ribbon
  p2.fillStyle = '#090d14';
  p2.beginPath(); p2.moveTo(228, 232); p2.lineTo(284, 232); p2.lineTo(440, 384); p2.lineTo(72, 384); p2.closePath(); p2.fill();
  p2.strokeStyle = '#f59e0b';
  p2.lineWidth = 4;
  p2.setLineDash([16, 12]);
  p2.beginPath(); p2.moveTo(256, 236); p2.lineTo(256, 384); p2.stroke();
  p2.setLineDash([]);
  p2.fillStyle = '#fde68a';
  p2.font = 'bold 26px "Oxanium", sans-serif';
  p2.textAlign = 'center';
  p2.fillText('KARAKORAM PASS', 256, 46);
  const paintingKarakoram = finalizeTexture(p2C, maxAniso, 1, 1, true);

  // Painting 3: Apex Checkered Motorsport Poster
  const [p3C, p3] = makeCanvas(512, 384);
  p3.fillStyle = '#090c12';
  p3.fillRect(0, 0, 512, 384);
  // Diagonal racing stripes
  p3.fillStyle = '#dc2626';
  p3.beginPath(); p3.moveTo(0, 320); p3.lineTo(240, 0); p3.lineTo(320, 0); p3.lineTo(80, 384); p3.lineTo(0, 384); p3.fill();
  p3.fillStyle = '#f59e0b';
  p3.beginPath(); p3.moveTo(90, 384); p3.lineTo(330, 0); p3.lineTo(368, 0); p3.lineTo(128, 384); p3.fill();
  // Checkered strip
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 12; c++) {
      p3.fillStyle = (r + c) % 2 === 0 ? '#f8fafc' : '#111827';
      p3.fillRect(c * 43, 302 + r * 24, 43, 24);
    }
  }
  p3.fillStyle = '#f8fafc';
  p3.font = 'bold 92px "Oxanium", sans-serif';
  p3.textAlign = 'center';
  p3.fillText('APEX', 290, 175);
  p3.fillStyle = '#38bdf8';
  p3.font = 'bold 28px "Plus Jakarta Sans", sans-serif';
  p3.fillText('BORN FOR SPEED · 300+', 285, 224);
  const paintingApex = finalizeTexture(p3C, maxAniso, 1, 1, true);

  // Painting 4: Royal Desi Mandala Art Frame
  const [p4C, p4] = makeCanvas(512, 384);
  p4.fillStyle = '#062c22';
  p4.fillRect(0, 0, 512, 384);
  p4.strokeStyle = '#facc15';
  p4.lineWidth = 10;
  p4.strokeRect(18, 18, 476, 348);
  const cx4 = 256, cy4 = 186;
  const cols4 = ['#ec4899', '#f97316', '#facc15', '#38bdf8', '#22c55e'];
  for (let ring = 0; ring < 5; ring++) {
    const rad = 116 - ring * 21;
    p4.fillStyle = cols4[ring];
    p4.beginPath();
    p4.arc(cx4, cy4, rad, 0, Math.PI * 2);
    p4.fill();
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2 + ring * 0.25;
      p4.fillStyle = '#090d14';
      p4.beginPath();
      p4.arc(cx4 + Math.cos(a) * (rad * 0.78), cy4 + Math.sin(a) * (rad * 0.78), 6, 0, Math.PI * 2);
      p4.fill();
    }
  }
  p4.fillStyle = '#fef08a';
  p4.font = 'bold 26px "Oxanium", sans-serif';
  p4.textAlign = 'center';
  p4.fillText('LAHORE CUSTOM ART', 256, 350);
  const paintingTruckArt = finalizeTexture(p4C, maxAniso, 1, 1, true);

  // 26. Neon Garage Workshop Sign
  const [gsC, gsCtx] = makeCanvas(1024, 256);
  gsCtx.fillStyle = '#05080f';
  gsCtx.fillRect(0, 0, 1024, 256);
  gsCtx.strokeStyle = '#f59e0b';
  gsCtx.lineWidth = 10;
  gsCtx.strokeRect(14, 14, 996, 228);
  gsCtx.strokeStyle = '#38bdf8';
  gsCtx.lineWidth = 3;
  gsCtx.strokeRect(28, 28, 968, 200);
  gsCtx.textAlign = 'center';
  gsCtx.textBaseline = 'middle';
  gsCtx.font = 'bold 74px "Oxanium", sans-serif';
  gsCtx.fillStyle = '#f59e0b';
  gsCtx.fillText('DESI SPEED GARAGE', 512, 108);
  gsCtx.font = 'bold 30px "Plus Jakarta Sans", sans-serif';
  gsCtx.fillStyle = '#bae6fd';
  gsCtx.fillText('SHOWROOM  ·  SKINS  ·  DYNO LAB', 512, 178);
  const garageSign = finalizeTexture(gsC, maxAniso, 1, 1, true);

  return {
    asphalt,
    asphaltBump,
    shoulder,
    desertSand,
    desertBump,
    mountainRock,
    rockBump,
    cityBuildings,
    tunnelWall,
    truckArt,
    brickWall,
    tireTreadBump,
    garageFloor,
    carbon,
    quiltRed,
    quiltBlack,
    gantrySigns,
    speedometerDial,
    contactShadow,
    skinFire,
    skinJoker,
    skinCyber,
    skinCamo,
    skinTiger,
    skinGalaxy,
    skinDragon,
    skinThunder,
    skinVenom,
    paintingSuperbike,
    paintingKarakoram,
    paintingApex,
    paintingTruckArt,
    garageSign,
    dispose: () => {
      asphalt.dispose();
      asphaltBump.dispose();
      shoulder.dispose();
      desertSand.dispose();
      desertBump.dispose();
      mountainRock.dispose();
      rockBump.dispose();
      cityBuildings.forEach((t) => t.dispose());
      tunnelWall.dispose();
      truckArt.dispose();
      brickWall.dispose();
      tireTreadBump.dispose();
      garageFloor.dispose();
      carbon.dispose();
      quiltRed.dispose();
      quiltBlack.dispose();
      gantrySigns.forEach((t) => t.dispose());
      speedometerDial.dispose();
      contactShadow.dispose();
      skinFire.dispose();
      skinJoker.dispose();
      skinCyber.dispose();
      skinCamo.dispose();
      skinTiger.dispose();
      skinGalaxy.dispose();
      skinDragon.dispose();
      skinThunder.dispose();
      skinVenom.dispose();
      paintingSuperbike.dispose();
      paintingKarakoram.dispose();
      paintingApex.dispose();
      paintingTruckArt.dispose();
      garageSign.dispose();
    },
  };
}
