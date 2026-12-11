/**
 * aamotion Pro 3D Toon Engine (main.js)
 * Owner: aamotion
 * Features:
 * - 1080x1920 9:16 WebGLRenderer (PCFSoftShadowMap 2048, ACESFilmicToneMapping)
 * - 4-Layer Dynamic Lighting switching via 8 cinematic LIGHT_PRESETS (3-stop sky + Fog + Hemi + Key + Rim + Accent)
 * - Pure White (#FFFFFF) + Black Outline (#000000) Word-by-Word Pop-In Subtitles (NO box/pill, NO colored highlight)
 * - Automatic 9:16 Frustum Pullback Guard (autoPullbackZ) for wide non-cramped framing
 * - Per-Shot Strict Visibility Isolation (zero prop leaks)
 * - Built-in window.qaProbe(frame) 3D Bounding-Box Overlap, Frustum Clipping & MC Presence Verifier
 * - TikTok Safe-Zone Debug Overlay (window.DEBUG_SAFEZONE / ?safezone=1) & Clean Export (window.NO_SUBS / ?nosubs=1)
 */

import * as THREE from './lib/three.module.js';
import { Pen, romanFront, OUTFITS, VALID_EXPRESSIONS, drawReactionFX } from './toon.js';
import {
  clamp, lerp, lerp3, ramp, smoothstep, smootherstep, M, spline,
  camFromKeys, autoPullbackZ, ambientMotion, idle, blinkAt, walk, lipSyncAt,
  SAFE_ZONE, isInsideSafeZone, q,
} from './motion.js';
import {
  DECK, LIGHT_PRESETS, makeToonGradient, makeCanvasTex, addMesh,
  makePlatform, makeOrganicHill, makeCloud, makeSnowPine, makeLushTree,
  makeEarthGlobeTex, makeBoardTex, drawSafeZoneOverlay,
} from './presets.js';
import * as Paint from './paint.js';
import { buildStory } from './story.js';

export const W = 1080;
export const H = 1920;
export const FPS = 30;

const params = new URLSearchParams(window.location.search || '');
window.DEBUG_SAFEZONE = params.get('safezone') === '1' || Boolean(window.DEBUG_SAFEZONE);
window.NO_SUBS = params.get('nosubs') === '1' || Boolean(window.NO_SUBS);

const glCanvas = document.getElementById('c');
const hudCanvas = document.getElementById('hud');
const hudCtx = hudCanvas.getContext('2d');

const hexCss = (n) => '#' + Number(n).toString(16).padStart(6, '0');

// ---------------- Three.js Core Setup ----------------
const renderer = new THREE.WebGLRenderer({
  canvas: glCanvas,
  antialias: true,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance',
});
renderer.setSize(W, H, false);
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(44, W / H, 0.25, 420);
camera.position.set(0, DECK + 2.2, 10.5);
camera.lookAt(0, DECK + 1.4, 0);

// 4-Layer Cinematic Lighting Rig (Hemi + Key + Rim + Accent PointLight)
const hemiLight = new THREE.HemisphereLight(0xdff1ff, 0x7c8a6c, 0.82);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xfff6e8, 1.38);
keyLight.position.set(16, 28, 18);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 1;
keyLight.shadow.camera.far = 90;
const shadowBound = 20;
keyLight.shadow.camera.left = -shadowBound;
keyLight.shadow.camera.right = shadowBound;
keyLight.shadow.camera.top = shadowBound;
keyLight.shadow.camera.bottom = -shadowBound;
keyLight.shadow.bias = -0.0005;
keyLight.shadow.normalBias = 0.03;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x8cc8ff, 0.55);
rimLight.position.set(-14, 14, -16);
scene.add(rimLight);

const accLight = new THREE.PointLight(0x5be4ff, 0.65, 32, 1.6);
accLight.position.set(0.3, DECK + 4.0, -3.5);
scene.add(accLight);

// 3-Stop Dynamic Sky Dome Gradient
const skyCanvas = document.createElement('canvas');
skyCanvas.width = 16;
skyCanvas.height = 512;
const skyCtx = skyCanvas.getContext('2d');
const skyTex = new THREE.CanvasTexture(skyCanvas);
skyTex.colorSpace = THREE.SRGBColorSpace;
const skyDome = new THREE.Mesh(
  new THREE.SphereGeometry(220, 24, 16),
  new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, depthWrite: false, fog: false })
);
scene.add(skyDome);

let currentLightingKey = '';
function applyLightingPreset(presetKey = 'daylight_crisp') {
  const key = LIGHT_PRESETS[presetKey] ? presetKey : 'daylight_crisp';
  if (key === currentLightingKey) return;
  currentLightingKey = key;
  const P = LIGHT_PRESETS[key];

  const grad = skyCtx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, hexCss(P.top));
  grad.addColorStop(0.36, hexCss(P.mid));
  grad.addColorStop(0.62, hexCss(P.bot));
  grad.addColorStop(1.0, hexCss(P.bot));
  skyCtx.fillStyle = grad;
  skyCtx.fillRect(0, 0, 16, 512);
  skyTex.needsUpdate = true;

  scene.background = new THREE.Color(P.bot);
  scene.fog = new THREE.Fog(P.fog, P.fogN, P.fogF);

  hemiLight.color.setHex(P.hemiSky);
  hemiLight.groundColor.setHex(P.hemiGnd);
  hemiLight.intensity = P.hemiI;

  keyLight.color.setHex(P.keyCol);
  keyLight.intensity = P.keyI;
  keyLight.position.set(P.keyOff[0], DECK + P.keyOff[1], P.keyOff[2]);

  rimLight.color.setHex(P.rimCol);
  rimLight.intensity = P.rimI;

  accLight.color.setHex(P.accCol);
  accLight.intensity = P.accI;
  accLight.position.set(P.accOff[0], DECK + P.accOff[1], P.accOff[2]);
}
applyLightingPreset('daylight_crisp');

// ---------------- Actor Rig Factory ----------------
const toonGrad = makeToonGradient();
const makeToonMat = (color, extra = {}) =>
  new THREE.MeshToonMaterial({ color, gradientMap: toonGrad, ...extra });

function makeActor(outfitKey = 'mc_almamater', opts = {}) {
  const {
    name = outfitKey,
    scale = 1.0,
    seed = 3,
    x = 0,
    y = DECK,
    z = 0,
    collidable = true,
  } = opts;

  const group = new THREE.Group();
  group.name = name;
  group.position.set(x, y, z);
  group.scale.setScalar(scale);

  const cv = document.createElement('canvas');
  cv.width = 600;
  cv.height = 1024;
  const ctx2d = cv.getContext('2d');
  const pen = new Pen(ctx2d);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;

  const planeW = 1.48;
  const planeH = 2.52;
  const bodyGeo = new THREE.PlaneGeometry(planeW, planeH);
  // Shift upward so y=0 is exact sole of feet!
  bodyGeo.translate(0, planeH * 0.5 - 0.06, 0);
  const bodyMat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    alphaTest: 0.08,
    side: THREE.DoubleSide,
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  group.add(bodyMesh);

  // Ground contact shadow disc (sits cleanly at y=0.018 above floor -> zero Z-fighting)
  const shCv = document.createElement('canvas');
  shCv.width = 128; shCv.height = 128;
  const sg = shCv.getContext('2d');
  const sgr = sg.createRadialGradient(64, 64, 8, 64, 64, 60);
  sgr.addColorStop(0, 'rgba(15,20,30,0.42)');
  sgr.addColorStop(1, 'rgba(15,20,30,0.0)');
  sg.fillStyle = sgr; sg.fillRect(0, 0, 128, 128);
  const shTex = new THREE.CanvasTexture(shCv);
  const shMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 0.58),
    new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false })
  );
  shMesh.rotation.x = -Math.PI / 2;
  shMesh.position.y = 0.018;
  group.add(shMesh);

  // Floating Reaction FX card (?, !, idea, sweat, anger, sparkle, heart, z)
  const fxCv = document.createElement('canvas');
  fxCv.width = 600; fxCv.height = 800;
  const fxPen = new Pen(fxCv.getContext('2d'));
  const fxTex = new THREE.CanvasTexture(fxCv);
  fxTex.colorSpace = THREE.SRGBColorSpace;
  const fxMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.82, 1.08),
    new THREE.MeshBasicMaterial({ map: fxTex, transparent: true, depthWrite: false })
  );
  fxMesh.position.set(0.62, 2.38, 0.08);
  fxMesh.visible = false;
  group.add(fxMesh);

  group.userData = {
    isActor: true,
    isMC: outfitKey === 'mc_almamater',
    outfitKey,
    actorName: name,
    collidable,
    halfW: 0.45 * scale,
    height: 2.25 * scale,
  };

  let lastHash = '';
  const state = {
    expr: 'neutral',
    L: 'hang',
    R: 'hang',
    facing: 0,
    look: 0,
    tilt: 0,
    headTilt: 0,
    bob: 0,
    step: 0,
    blink: 0,
    mouthOpen: 0,
    wv: 0,
    lift: 0,
    swirl: 0,
    nohelmet: false,
  };

  function draw(overrides = {}) {
    Object.assign(state, overrides);
    const hash = `${state.expr}|${state.L}|${state.R}|${state.facing.toFixed(2)}|${state.look.toFixed(2)}|${state.tilt.toFixed(1)}|${state.headTilt.toFixed(1)}|${state.bob.toFixed(3)}|${state.step.toFixed(3)}|${state.blink.toFixed(2)}|${state.mouthOpen.toFixed(2)}|${state.wv.toFixed(2)}|${state.lift.toFixed(2)}|${state.swirl.toFixed(2)}|${state.nohelmet}`;
    if (hash === lastHash) return;
    lastHash = hash;
    ctx2d.clearRect(0, 0, 600, 1024);
    romanFront(pen, outfitKey, { ...state, seed });
    tex.needsUpdate = true;
  }

  function setReaction(type = null, t = 0) {
    if (!type) {
      fxMesh.visible = false;
      return;
    }
    fxMesh.visible = true;
    fxCv.getContext('2d').clearRect(0, 0, 600, 800);
    drawReactionFX(fxPen, type, t);
    fxTex.needsUpdate = true;
    fxMesh.position.y = 2.38 + Math.sin(t * 6) * 0.05;
  }

  function faceCamera(cam) {
    const dx = cam.position.x - group.position.x;
    const dz = cam.position.z - group.position.z;
    group.rotation.y = Math.atan2(dx, dz);
  }

  draw();

  return {
    group,
    bodyMesh,
    fxMesh,
    state,
    draw,
    setReaction,
    faceCamera,
    setPos(px, py, pz) { group.position.set(px, py, pz); },
  };
}

// ---------------- Pure-White Word-by-Word Pop-In Subtitle Engine ----------------
const SUB_FONT_SIZE = 62;
const SUB_FONT = `900 ${SUB_FONT_SIZE}px "Arial Black", "Montserrat", "Inter", system-ui, sans-serif`;
const SUB_MAX_WIDTH = 860;
const SUB_LINE_HEIGHT = 76;
const SUB_CENTER_X = W * 0.5;
const SUB_BASE_Y = 1435;

function buildSubtitleChunks(words) {
  if (!Array.isArray(words) || words.length === 0) return [];
  hudCtx.save();
  hudCtx.font = SUB_FONT;

  const chunks = [];
  let cur = [];

  const flush = () => {
    if (!cur.length) return;
    const lines = [[]];
    let lineW = 0;
    const spaceW = hudCtx.measureText(' ').width;

    for (const item of cur) {
      const label = String(item.w || '').trim();
      if (!label) continue;
      const ww = hudCtx.measureText(label).width;
      const needed = lines[lines.length - 1].length > 0 ? spaceW + ww : ww;
      if (lineW + needed > SUB_MAX_WIDTH && lines.length < 2 && lines[0].length > 0) {
        lines.push([{ ...item, label, width: ww }]);
        lineW = ww;
      } else {
        lines[lines.length - 1].push({ ...item, label, width: ww });
        lineW += needed;
      }
    }

    const positioned = [];
    const totalLines = lines.length;
    const startY = SUB_BASE_Y - ((totalLines - 1) * SUB_LINE_HEIGHT) * 0.5;

    for (let li = 0; li < totalLines; li++) {
      const line = lines[li];
      const totalW = line.reduce((acc, it, idx) => acc + it.width + (idx > 0 ? spaceW : 0), 0);
      let cursorX = SUB_CENTER_X - totalW * 0.5;
      const y = startY + li * SUB_LINE_HEIGHT;
      for (const it of line) {
        positioned.push({
          ...it,
          cx: cursorX + it.width * 0.5,
          cy: y,
        });
        cursorX += it.width + spaceW;
      }
    }

    chunks.push({
      start: cur[0].s,
      end: cur[cur.length - 1].e + 0.18,
      words: positioned,
    });
    cur = [];
  };

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    cur.push(w);
    const text = String(w.w || '').trim();
    const endsPunct = /[.!?;:,]$/.test(text);
    const nextGap = (i + 1 < words.length) ? (words[i + 1].s - w.e) : 99;
    const shouldBreak =
      cur.length >= 6 ||
      (cur.length >= 4 && endsPunct) ||
      (cur.length >= 3 && /[.!?]$/.test(text)) ||
      nextGap > 0.42;
    if (shouldBreak) flush();
  }
  flush();
  hudCtx.restore();
  return chunks;
}

function drawWordByWordSubtitles(ctx, chunks, t) {
  if (window.NO_SUBS || !chunks || chunks.length === 0) return;

  let active = null;
  for (let i = 0; i < chunks.length; i++) {
    const ch = chunks[i];
    const nextStart = (i + 1 < chunks.length) ? chunks[i + 1].start : Infinity;
    const effectiveEnd = Math.min(ch.end, nextStart);
    if (t >= ch.start && t < effectiveEnd) {
      active = ch;
      break;
    }
  }
  if (!active) return;

  ctx.save();
  ctx.font = SUB_FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  for (const w of active.words) {
    if (t < w.s) continue;

    const age = clamp((t - w.s) / 0.14, 0, 1);
    const springPop = (u) => { const c = 1.70158; const k = u - 1; return 1 + (c + 1) * k * k * k + c * k * k; };
    const scale = age < 1 ? (0.72 + 0.28 * springPop(age)) : 1.0;
    const alpha = clamp(age * 2.2, 0, 1);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(w.cx, w.cy);
    ctx.scale(scale, scale);

    ctx.shadowColor = 'rgba(0, 0, 0, 0.48)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 5;

    ctx.lineWidth = 15;
    ctx.strokeStyle = '#000000';
    ctx.strokeText(w.label, 0, 0);

    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(w.label, 0, 0);

    ctx.restore();
  }
  ctx.restore();
}

// ---------------- Story Context & Initialization ----------------
const engineCtx = {
  THREE,
  DECK,
  scene,
  camera,
  renderer,
  Paint,
  toonGrad,
  makeToonMat,
  OUTFITS,
  VALID_EXPRESSIONS,
  LIGHT_PRESETS,
  makeActor,
  makeMC: (opts = {}) => makeActor('mc_almamater', { name: 'MC', ...opts }),
  makePlatform,
  makeOrganicHill,
  makeCloud,
  makeSnowPine,
  makeLushTree,
  makeEarthGlobeTex,
  makeBoardTex,
  makeCanvasTex,
  addMesh,
  clamp,
  lerp,
  lerp3,
  ramp,
  smoothstep,
  smootherstep,
  M,
  spline,
  camFromKeys,
  autoPullbackZ,
  ambientMotion,
  idle,
  blinkAt,
  walk,
  lipSyncAt,
  SAFE_ZONE,
  isInsideSafeZone,
  q,
};

const story = buildStory(engineCtx);
const shots = story.shots || [];
const words = story.words || [];
const lipsync = story.lipsync || null;
const totalDuration = story.duration || (shots.length ? shots[shots.length - 1].end : 10);
const totalFrames = Math.max(1, Math.round(totalDuration * FPS));
const subChunks = buildSubtitleChunks(words);

for (let i = 0; i < shots.length; i++) {
  const s = shots[i];
  if (s.group && !s.group.parent) {
    s.group.visible = false;
    scene.add(s.group);
  }
}

window.TOTAL_FRAMES = totalFrames;
window.DURATION = totalDuration;
window.FPS = FPS;
window.SHOTS_META = shots.map((s, i) => ({
  index: i,
  name: s.name || `shot_${i + 1}`,
  start: s.start,
  end: s.end,
  startFrame: Math.floor(s.start * FPS),
  endFrame: Math.min(totalFrames - 1, Math.ceil(s.end * FPS) - 1),
  lighting: s.lighting || 'daylight_crisp',
}));

function getShotIndexAt(t) {
  for (let i = 0; i < shots.length; i++) {
    if (t >= shots[i].start && t < shots[i].end) return i;
  }
  return Math.max(0, shots.length - 1);
}

// ---------------- Deterministic Frame Renderer ----------------
function renderFrame(frameIndex = 0) {
  const f = clamp(Math.floor(frameIndex), 0, totalFrames - 1);
  const t = f / FPS;
  const shotIdx = getShotIndexAt(t);
  const shot = shots[shotIdx];

  for (let i = 0; i < shots.length; i++) {
    if (shots[i].group) shots[i].group.visible = (i === shotIdx);
  }

  if (shot) {
    applyLightingPreset(shot.lighting || 'daylight_crisp');

    const localT = clamp(t - shot.start, 0, Math.max(0.001, shot.end - shot.start));
    const localU = localT / Math.max(0.001, shot.end - shot.start);

    if (shot.camKeys && shot.camKeys.length) {
      // camFromKeys accepts objects { f/t, pos, look, fov, roll, ease } OR arrays [frame, pos, look, fov]
      const normKeys = shot.camKeys.map((k) =>
        Array.isArray(k)
          ? { f: k[0], pos: k[1], look: k[2], fov: k[3] || shot.fov || 44 }
          : { ...k, f: k.f !== undefined ? k.f : Math.round((k.t || 0) * FPS), look: k.look || k.target || [0, DECK + 1.4, 0], fov: k.fov || shot.fov || 44 }
      );
      const c = camFromKeys(normKeys, f, { creep: 0, handheld: shot.handheld !== false });
      camera.fov = c.fov || shot.fov || 44;
      camera.position.set(c.pos[0], c.pos[1], c.pos[2]);
      camera.lookAt(c.look[0], c.look[1], c.look[2]);
    } else {
      const focus = shot.focus || [0, DECK + 1.4, 0];
      const fov = shot.fov || 44;
      camera.fov = fov;
      const basePos = shot.camPos ? [...shot.camPos] : [focus[0], focus[1] + 1.15, focus[2] + 9.8];
      camera.position.set(basePos[0], basePos[1], basePos[2]);
      camera.lookAt(focus[0], focus[1], focus[2]);
    }

    if (shot.autoPullback !== false && shot.spanW && shot.spanW > 0) {
      const focus = shot.focus || [0, DECK + 1.4, 0];
      const minZDist = autoPullbackZ(shot.spanW, camera.fov, W / H, 0.72);
      const dx = camera.position.x - focus[0];
      const dy = camera.position.y - focus[1];
      const dz = camera.position.z - focus[2];
      const curDist = Math.hypot(dx, dz);
      if (curDist < minZDist && curDist > 0.001) {
        const ratio = minZDist / curDist;
        camera.position.set(focus[0] + dx * ratio, focus[1] + dy, focus[2] + dz * ratio);
        camera.lookAt(focus[0], focus[1], focus[2]);
      }
    }

    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);

    const isSpeaking = words.some((w) => t >= w.s && t <= w.e);
    const mouthAmp = lipSyncAt(lipsync, f, isSpeaking);

    if (typeof shot.update === 'function') {
      shot.update({
        t,
        f,
        localT,
        localU,
        mouthAmp,
        camera,
        ambientMotion,
        idle,
        blinkAt,
        walk,
      });
    }
  }

  renderer.render(scene, camera);

  hudCtx.clearRect(0, 0, W, H);
  if (shot && typeof shot.drawHud === 'function') {
    shot.drawHud(hudCtx, { t, f, W, H });
  }
  drawWordByWordSubtitles(hudCtx, subChunks, t);
  if (window.DEBUG_SAFEZONE) {
    drawSafeZoneOverlay(hudCtx, W, H);
  }

  return true;
}

// ---------------- Automated Zero-Bug QA Probe ----------------
function qaProbe(frameIndex = 0) {
  renderFrame(frameIndex);
  scene.updateMatrixWorld(true);

  const f = clamp(Math.floor(frameIndex), 0, totalFrames - 1);
  const t = f / FPS;
  const shotIdx = getShotIndexAt(t);
  const shot = shots[shotIdx];

  const errors = [...window.__AAMOTION_ERRORS__];
  const warnings = [];
  const collidables = [];
  let mcVisible = false;

  if (shot && shot.group) {
    shot.group.traverse((obj) => {
      if (!obj.visible) return;
      if (obj.userData && obj.userData.isMC) mcVisible = true;
      if (obj.userData && obj.userData.collidable) {
        const box = new THREE.Box3().setFromObject(obj);
        if (!box.isEmpty()) {
          collidables.push({
            name: obj.name || obj.userData.actorName || 'mesh',
            isActor: !!obj.userData.isActor,
            isMC: !!obj.userData.isMC,
            box,
            pos: obj.getWorldPosition(new THREE.Vector3()),
          });
        }
      }
    });
  }

  if (!mcVisible) {
    errors.push(`MC (mc_almamater) tidak terlihat pada shot "${shot?.name || shotIdx}" (frame ${f})`);
  }

  const overlaps = [];
  for (let i = 0; i < collidables.length; i++) {
    for (let j = i + 1; j < collidables.length; j++) {
      const A = collidables[i], B = collidables[j];
      const ox = Math.min(A.box.max.x, B.box.max.x) - Math.max(A.box.min.x, B.box.min.x);
      const oy = Math.min(A.box.max.y, B.box.max.y) - Math.max(A.box.min.y, B.box.min.y);
      const oz = Math.min(A.box.max.z, B.box.max.z) - Math.max(A.box.min.z, B.box.min.z);
      if (ox > 0.28 && oy > 0.35 && oz > 0.28) {
        const msg = `Overlap 3D terdeteksi antara "${A.name}" dan "${B.name}" (ox=${ox.toFixed(2)}m, oz=${oz.toFixed(2)}m) di shot "${shot?.name}"`;
        overlaps.push(msg);
        errors.push(msg);
      }
    }
  }

  const frustumIssues = [];
  const proj = new THREE.Vector3();
  for (const item of collidables) {
    if (!item.isActor) continue;
    const headPt = new THREE.Vector3(item.pos.x, item.box.max.y, item.pos.z);
    const feetPt = new THREE.Vector3(item.pos.x, item.box.min.y, item.pos.z);
    proj.copy(headPt).project(camera);
    const hy = (-proj.y * 0.5 + 0.5) * H;
    if (proj.z > 1 || proj.z < -1 || Math.abs(proj.x) > 0.94 || proj.y > 0.96 || proj.y < -0.94) {
      const msg = `Aktor "${item.name}" terpotong frustum kamera (NDC x=${proj.x.toFixed(2)}, y=${proj.y.toFixed(2)}) di shot "${shot?.name}"`;
      frustumIssues.push(msg);
      warnings.push(msg);
    }
    if (hy > 1420) {
      warnings.push(`Kepala aktor "${item.name}" masuk zona subtitle (y=${Math.round(hy)}px) di shot "${shot?.name}"`);
    }
    proj.copy(feetPt).project(camera);
    if (proj.z > 1 || proj.z < -1) {
      frustumIssues.push(`Kaki aktor "${item.name}" berada di belakang kamera di shot "${shot?.name}"`);
    }
  }

  return {
    frame: f,
    time: Number(t.toFixed(3)),
    shot: shot?.name || `shot_${shotIdx + 1}`,
    ok: errors.length === 0,
    mcVisible,
    actorCount: collidables.filter((c) => c.isActor).length,
    overlaps,
    frustumIssues,
    warnings,
    errors,
  };
}

function captureComposite() {
  const out = document.createElement('canvas');
  out.width = W; out.height = H;
  const g = out.getContext('2d');
  g.drawImage(glCanvas, 0, 0);
  g.drawImage(hudCanvas, 0, 0);
  return out.toDataURL('image/png');
}

window.renderFrame = renderFrame;
window.qaProbe = qaProbe;
window.captureComposite = captureComposite;
window.READY = true;

const initialFrame = parseInt(params.get('frame') || '0', 10) || 0;
renderFrame(initialFrame);
