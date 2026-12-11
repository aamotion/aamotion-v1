// =========================================================================
// aamotion Pro — Cinematic Presets, Organic 3D Builders & Safe-Zone HUD (presets.js)
// 8 Lighting Presets | Zero-Z-Fighting Platforms | Organic Hills & Pines |
// Detailed 1024x512 3D Earth Globe | Auto-Wrapped Non-Mirrored Diegetic Boards
// =========================================================================
import * as THREE from "./lib/three.module.js";

export const DECK = 6.0;

// 8 Cinematic Atmosphere & Lighting Presets (Sky 3-stop + Fog + Hemi + Key + Rim + Accent)
export const LIGHT_PRESETS = {
  morning_warm: {
    top: 0x5ca8e6, mid: 0xaedcf7, bot: 0xfff0d4, fog: 0xf4ead8, fogN: 42, fogF: 145,
    hemiSky: 0xfff2dc, hemiGnd: 0x8b7e66, hemiI: 0.85,
    keyCol: 0xffe4b8, keyI: 1.42, keyOff: [20, 22, 16],
    rimCol: 0xa6d8ff, rimI: 0.55, accCol: 0xffd27d, accI: 0.5, accOff: [0, 3.5, -2],
  },
  daylight_crisp: {
    top: 0x4ca2e8, mid: 0x9cd4f8, bot: 0xedf6ff, fog: 0xdbeeff, fogN: 45, fogF: 150,
    hemiSky: 0xdff1ff, hemiGnd: 0x7c8a6c, hemiI: 0.82,
    keyCol: 0xfff6e8, keyI: 1.38, keyOff: [16, 28, 18],
    rimCol: 0x8cc8ff, rimI: 0.55, accCol: 0x5be4ff, accI: 0.65, accOff: [0.3, 4.0, -3.5],
  },
  golden_sunset: {
    top: 0x3b3a6e, mid: 0xd8754e, bot: 0xffc678, fog: 0xf2b579, fogN: 36, fogF: 135,
    hemiSky: 0xffd2a0, hemiGnd: 0x6f5542, hemiI: 0.78,
    keyCol: 0xffb86b, keyI: 1.55, keyOff: [-18, 16, 14],
    rimCol: 0xffdc91, rimI: 0.62, accCol: 0xff9b26, accI: 1.4, accOff: [3.0, 2.8, -4.5],
  },
  siberia_winter: {
    top: 0x3b5370, mid: 0x7996b5, bot: 0xcbdbe9, fog: 0xc4d6e6, fogN: 26, fogF: 112,
    hemiSky: 0xc2d8ee, hemiGnd: 0x8a9eb2, hemiI: 0.88,
    keyCol: 0xdcecff, keyI: 1.18, keyOff: [-14, 22, 16],
    rimCol: 0x9ac6ff, rimI: 0.65, accCol: 0xffc86b, accI: 0.45, accOff: [-4.2, 2.2, -3.2],
  },
  night_cozy: {
    top: 0x0f182c, mid: 0x1e3152, bot: 0x354d75, fog: 0x1d2c48, fogN: 24, fogF: 98,
    hemiSky: 0x6f94c8, hemiGnd: 0x3b2d22, hemiI: 0.66,
    keyCol: 0xffe2b0, keyI: 1.18, keyOff: [-10, 18, 14],
    rimCol: 0x6eb8ff, rimI: 0.60, accCol: 0xffc452, accI: 1.85, accOff: [-1.8, 2.8, -2.0],
  },
  noir_spotlight: {
    top: 0x0b101d, mid: 0x172033, bot: 0x28344c, fog: 0x171f30, fogN: 22, fogF: 88,
    hemiSky: 0x7c96be, hemiGnd: 0x342820, hemiI: 0.56,
    keyCol: 0xfff0cc, keyI: 1.44, keyOff: [4, 22, 14],
    rimCol: 0xffd573, rimI: 0.54, accCol: 0xffd84d, accI: 1.8, accOff: [0, 3.5, -4.0],
  },
  rainy_mood: {
    top: 0x2d3b4d, mid: 0x526478, bot: 0x8598aa, fog: 0x7a8d9e, fogN: 24, fogF: 100,
    hemiSky: 0x9fb5c8, hemiGnd: 0x4b555f, hemiI: 0.76,
    keyCol: 0xd0e2f2, keyI: 0.98, keyOff: [-12, 24, 14],
    rimCol: 0x7cb8e8, rimI: 0.68, accCol: 0xffd17a, accI: 0.9, accOff: [2.5, 2.4, -2.5],
  },
  cosmic_space: {
    top: 0x050814, mid: 0x0e1836, bot: 0x1a2c56, fog: 0x0c1530, fogN: 36, fogF: 140,
    hemiSky: 0x7caeff, hemiGnd: 0x232d4a, hemiI: 0.62,
    keyCol: 0xfff4e0, keyI: 1.50, keyOff: [18, 20, 14],
    rimCol: 0x5be4ff, rimI: 0.85, accCol: 0x5be4ff, accI: 1.6, accOff: [0, 4.0, -3.5],
  },
};

export const makeToonGradient = () => {
  const c = document.createElement("canvas"); c.width = 8; c.height = 1;
  const g = c.getContext("2d");
  [78, 120, 166, 206, 232, 246, 252, 255].forEach((v, i) => {
    g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(i, 0, 1, 1);
  });
  const t = new THREE.CanvasTexture(c);
  t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  return t;
};

export const makeCanvasTex = (w, h, fn, rx = 1, ry = 1) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  fn(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  return t;
};

export const addMesh = (parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, cast = true, recv = true) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  m.castShadow = cast; m.receiveShadow = recv;
  parent.add(m);
  return m;
};

/**
 * ZERO Z-FIGHTING PLATFORM:
 * Sub-deck foundation sits strictly below y = 5.70; top floor slab sits cleanly y = 5.70..6.00.
 * Never shares a coplanar top face at y = DECK.
 */
export const makePlatform = (parent, cx, cz, w, d, topMat, baseMat) => {
  const g = new THREE.Group();
  addMesh(g, new THREE.BoxGeometry(w + 0.8, 5.7, d + 0.8), baseMat, cx, 2.85, cz, 0, 0, 0, false, true);
  addMesh(g, new THREE.BoxGeometry(w, 0.30, d), topMat, cx, 5.85, cz, 0, 0, 0, false, true);
  parent.add(g);
  return g;
};

/** Organic rounded hill/mountain (NEVER stiff pointy cones). */
export const makeOrganicHill = (parent, x, z, rx, ry, rz, mat) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), mat);
  m.scale.set(rx, ry, rz);
  m.position.set(x, 2.0, z);
  m.castShadow = false; m.receiveShadow = true;
  parent.add(m);
  return m;
};

/** Fluffy stylized multi-puff cloud. */
export const makeCloud = (parent, x, y, z, s = 1, mat) => {
  const g = new THREE.Group(); g.position.set(x, y, z);
  [[0, 0, 0, 2.2], [1.8, -0.2, 0.2, 1.6], [-1.7, -0.25, 0.1, 1.5], [0.7, 0.75, -0.2, 1.5], [-0.8, 0.65, 0.2, 1.35]]
    .forEach(([px, py, pz, r]) => addMesh(g, new THREE.SphereGeometry(r * s, 14, 10), mat, px * s, py * s, pz * s, 0, 0, 0, false, false));
  parent.add(g);
  return g;
};

/** Organic snow-dusted evergreen pine (layered rounded boughs). */
export const makeSnowPine = (parent, x, z, s = 1, trunkMat, pineMat, snowMat) => {
  const g = new THREE.Group(); g.position.set(x, DECK, z);
  addMesh(g, new THREE.CylinderGeometry(0.16 * s, 0.28 * s, 1.8 * s, 10), trunkMat, 0, 0.9 * s, 0);
  [[1.8, 1.55, 0.72], [2.75, 1.25, 0.65], [3.55, 0.92, 0.56], [4.2, 0.58, 0.48]].forEach(([ty, rad, h]) => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), pineMat);
    b.scale.set(rad * s, h * s, rad * s); b.position.y = ty * s; b.castShadow = true; b.receiveShadow = true; g.add(b);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), snowMat);
    cap.scale.set(rad * 0.96 * s, h * 0.82 * s, rad * 0.96 * s); cap.position.y = (ty + 0.12) * s; cap.receiveShadow = true; g.add(cap);
  });
  parent.add(g);
  return g;
};

/** Lush tropical/banyan tree (6-puff organic rounded canopy). */
export const makeLushTree = (parent, x, z, s = 1, trunkMat, leafMat1, leafMat2) => {
  const g = new THREE.Group(); g.position.set(x, DECK, z);
  addMesh(g, new THREE.CylinderGeometry(0.22 * s, 0.36 * s, 2.2 * s, 10), trunkMat, 0, 1.1 * s, 0);
  [[0, 2.8, 0, 1.45, leafMat1], [-0.95, 2.4, 0.3, 1.05, leafMat2], [0.95, 2.45, -0.2, 1.08, leafMat1],
   [0.2, 3.5, 0.1, 1.02, leafMat2], [-0.5, 3.1, -0.5, 0.92, leafMat1], [0.55, 2.9, 0.55, 0.90, leafMat2]]
    .forEach(([px, py, pz, r, m]) => addMesh(g, new THREE.SphereGeometry(r * s, 14, 10), m, px * s, py * s, pz * s));
  parent.add(g);
  return g;
};

/** High-resolution 1024x512 procedural Earth World Map texture (continents + Nusantara + clouds). */
export const makeEarthGlobeTex = () => {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 512;
  const g = c.getContext("2d");
  const og = g.createLinearGradient(0, 0, 0, 512);
  og.addColorStop(0, "#1d5b96"); og.addColorStop(0.25, "#1f75b8");
  og.addColorStop(0.5, "#2388cc"); og.addColorStop(0.75, "#1f75b8"); og.addColorStop(1, "#184c82");
  g.fillStyle = og; g.fillRect(0, 0, 1024, 512);

  g.strokeStyle = "rgba(255,255,255,0.14)"; g.lineWidth = 1.2;
  for (let x = 0; x <= 1024; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); }
  for (let y = 0; y <= 512; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }

  const poly = (pts, fill = "#58a852", stroke = "#2e6b34") => {
    g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
    g.fillStyle = fill; g.fill(); g.strokeStyle = stroke; g.lineWidth = 2.5; g.stroke();
  };
  poly([[90,85],[180,68],[265,78],[285,125],[255,165],[215,195],[210,235],[182,225],[155,190],[122,165],[98,125]], "#5ca953");
  poly([[310,48],[365,42],[382,78],[345,102],[312,86]], "#dce9f2", "#8ca6ba");
  poly([[228,248],[272,255],[312,292],[302,348],[272,402],[246,422],[232,375],[222,315]], "#63b357");
  poly([[455,88],[518,75],[565,92],[560,136],[525,148],[482,152],[454,132]], "#62af57");
  poly([[452,168],[522,165],[572,195],[595,248],[565,335],[525,382],[492,368],[478,290],[442,240]], "#c4b264", "#8a7a3e");
  poly([[565,78],[675,65],[795,72],[885,95],[862,148],[822,192],[782,225],[735,232],[695,252],[655,212],[605,215],[575,180],[558,132]], "#5da652");
  poly([[682,202],[722,205],[708,262],[686,252]], "#6db55b");
  // Nusantara (Sumatra, Jawa, Kalimantan, Sulawesi, Papua)
  poly([[758,272],[785,286],[780,296],[754,282]], "#4fa34a");
  poly([[790,298],[826,300],[826,309],[790,307]], "#4fa34a");
  poly([[802,266],[832,266],[835,288],[804,288]], "#4fa34a");
  poly([[842,272],[858,274],[854,292],[840,290]], "#4fa34a");
  poly([[874,282],[914,288],[910,304],[872,298]], "#4fa34a");
  poly([[808,332],[888,325],[915,365],[888,408],[825,402],[798,372]], "#cf9a5a", "#8f6234");
  g.fillStyle = "#eef6fc"; g.fillRect(0, 0, 1024, 34); g.fillRect(0, 474, 1024, 38);
  g.fillStyle = "rgba(255,255,255,0.26)";
  for (let i = 0; i < 20; i++) {
    g.beginPath(); g.ellipse((i * 97 + 40) % 980, 70 + (i * 53) % 360, 38 + (i % 3) * 18, 9 + (i % 2) * 5, 0.15, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

/**
 * Auto-wrapped, non-mirrored diegetic board texture generator.
 * Prevents text overflow or clipping on in-world signs, blueprints, receipts, and dossiers.
 */
export const makeBoardTex = (w, h, { bg = "#16355c", border = "#a6e1ff", title = "", subtitle = "", lines = [], titleCol = "#ffd84d", textCol = "#ffffff" } = {}) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d");
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = border; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, h - 28);

  const wrap = (txt, maxW, font) => {
    g.font = font;
    const words = String(txt).split(/\s+/), out = [];
    let cur = "";
    for (const wd of words) {
      const test = cur ? cur + " " + wd : wd;
      if (cur && g.measureText(test).width > maxW) { out.push(cur); cur = wd; }
      else cur = test;
    }
    if (cur) out.push(cur);
    return out;
  };

  g.textAlign = "center"; g.textBaseline = "middle";
  let y = 78;
  if (title) {
    g.fillStyle = titleCol;
    for (const ln of wrap(title, w - 76, "900 44px 'Arial Black', Arial")) {
      g.fillText(ln, w / 2, y); y += 52;
    }
  }
  if (subtitle) {
    g.fillStyle = border;
    for (const ln of wrap(subtitle, w - 76, "700 28px Arial")) {
      g.fillText(ln, w / 2, y); y += 38;
    }
  }
  y += 18;
  g.fillStyle = textCol;
  for (const row of lines) {
    for (const ln of wrap(row, w - 84, "700 30px Arial")) {
      g.fillText(ln, w / 2, y); y += 42;
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

/** TikTok / Shorts Safe-Zone Visual Debugger Overlay (enabled when window.DEBUG_SAFEZONE === true). */
export const drawSafeZoneOverlay = (ctx, OW = 1080, OH = 1920) => {
  ctx.save();
  ctx.fillStyle = "rgba(255, 50, 80, 0.22)";
  ctx.fillRect(0, 0, OW, 220);                 // Top UI bar
  ctx.fillRect(0, 1520, OW, OH - 1520);        // Bottom caption/nav bar
  ctx.fillRect(920, 220, OW - 920, 1300);      // Right Like/Comment/Share column
  ctx.fillRect(0, 220, 60, 1300);              // Left margin
  ctx.strokeStyle = "#00ffaa"; ctx.lineWidth = 4; ctx.setLineDash([14, 10]);
  ctx.strokeRect(60, 220, 860, 1300);
  ctx.setLineDash([]);
  ctx.fillStyle = "#00ffaa"; ctx.font = "900 24px Arial";
  ctx.fillText("TIKTOK / SHORTS SAFE ZONE (60..920 x 220..1520)", 76, 250);
  ctx.restore();
};
