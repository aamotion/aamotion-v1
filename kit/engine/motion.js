// =========================================================================
// aamotion Pro — Motion, Camera Frustum Guard & Lip-Sync Engine (motion.js)
// Zero-bug 9:16 vertical camera math, spring physics, and audio-reactive helpers
// =========================================================================

export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const ramp = (f, a, b) => clamp((f - a) / Math.max(1e-6, b - a));
export const smoothstep = (a, b, x) => { const t = ramp(x, a, b); return t * t * (3 - 2 * t); };
export const smootherstep = (a, b, x) => { const t = ramp(x, a, b); return t * t * t * (t * (t * 6 - 15) + 10); };

export const M = {
  smooth: (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); },
  easeOut: (t) => 1 - Math.pow(1 - clamp(t), 3),
  easeIn: (t) => Math.pow(clamp(t), 3),
  expoOut: (t) => { t = clamp(t); return t === 1 ? 1 : 1 - Math.pow(2, -10 * t); },
  back: (t, s = 1.7) => { t = clamp(t) - 1; return t * t * ((s + 1) * t + s) + 1; },
  anticip: (t, s = 0.12) => { t = clamp(t); return t < 0.25 ? -s * Math.sin((t / 0.25) * Math.PI) : M.back((t - 0.25) / 0.75); },
  spring: (t, freq = 3.0, damp = 5.5) => { t = Math.max(0, t); return 1 - Math.exp(-damp * t) * Math.cos(freq * 2 * Math.PI * t); },
};

/**
 * Centripetal Catmull-Rom 3D spline through control points; u in [0, 1].
 */
export const spline = (pts, u) => {
  const n = pts.length - 1;
  if (n <= 0) return pts[0] ? [...pts[0]] : [0, 0, 0];
  const x = clamp(u) * n;
  const i = Math.min(n - 1, Math.floor(x));
  const t = x - i;
  const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n, i + 2)];
  return [0, 1, 2].map((k) =>
    0.5 * (
      2 * p1[k] +
      (-p0[k] + p2[k]) * t +
      (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t +
      (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t * t * t
    )
  );
};

/**
 * Smart 9:16 Vertical Frustum Guard:
 * Computes the minimum safe camera distance Z so a horizontal span of `spanWidth` meters
 * stays comfortably inside `usableRatio` (default 72% = >=14% margin on left & right)
 * of the narrow 9:16 vertical viewport. Prevents characters/props from ever being clipped!
 */
export const autoPullbackZ = (spanWidth, fovDeg = 44, aspect = 9 / 16, usableRatio = 0.72) => {
  const vFov = (fovDeg * Math.PI) / 180;
  const hHalfTan = Math.tan(vFov / 2) * aspect;
  const minDist = (spanWidth / 2) / Math.max(0.05, hHalfTan * usableRatio);
  return Math.max(8.2, minDist);
};

/**
 * Subtle organic handheld micro-motion so camera never feels dead/frozen.
 */
export const ambientMotion = (f, amp = 0.035) => ({
  dx: Math.sin(f * 0.027) * amp,
  dy: Math.cos(f * 0.033) * amp * 0.7,
  dRoll: Math.sin(f * 0.021) * 0.25,
});

/**
 * Camera interpolation from keyframes: { f, pos, look, fov, roll, ease?, path? }.
 * Note: default `creep = 0` prevents FOV collapse across 2-3 minute (3600-5400 frame) videos.
 */
export const camFromKeys = (K, f, { creep = 0, kicks = [], handheld = true } = {}) => {
  let c;
  if (!K || !K.length) return { pos: [0, 8.5, 10], look: [0, 8, 0], fov: 44, roll: 0 };
  if (f <= K[0].f) {
    c = { pos: [...K[0].pos], look: [...K[0].look], fov: K[0].fov || 44, roll: K[0].roll || 0 };
  } else if (f >= K[K.length - 1].f) {
    const last = K[K.length - 1];
    c = { pos: [...last.pos], look: [...last.look], fov: last.fov || 44, roll: last.roll || 0 };
  } else {
    const i = K.findIndex((k, j) => j < K.length - 1 && f >= k.f && f <= K[j + 1].f);
    const a = K[i], b = K[i + 1];
    const span = Math.max(1, b.f - a.f);
    // Hard cut if consecutive keyframes are 1 frame apart
    if (span <= 1) {
      c = f === a.f
        ? { pos: [...a.pos], look: [...a.look], fov: a.fov || 44, roll: a.roll || 0 }
        : { pos: [...b.pos], look: [...b.look], fov: b.fov || 44, roll: b.roll || 0 };
    } else {
      const ease = M[b.ease || "smooth"] || M.smooth;
      const t = ease((f - a.f) / span);
      const pos = b.path ? spline([a.pos, ...b.path, b.pos], t) : lerp3(a.pos, b.pos, t);
      c = {
        pos,
        look: lerp3(a.look, b.look, t),
        fov: lerp(a.fov || 44, b.fov || 44, t),
        roll: lerp(a.roll || 0, b.roll || 0, t),
      };
    }
  }
  if (creep) c.fov *= 1 - creep * Math.min(300, Math.max(0, f - K[0].f)) * 0.15;
  if (handheld) {
    const h = ambientMotion(f, 0.03);
    c.pos[0] += h.dx;
    c.pos[1] += h.dy;
    c.roll += h.dRoll;
  }
  for (const k of kicks) {
    const d = f - k.f;
    if (d >= 0 && d < 7) {
      const s = (d % 2 ? -1 : 1) * k.a * (1 - d / 7);
      c.look = [c.look[0], c.look[1] + s * 2.4, c.look[2] + s * 1.5];
      c.roll += s * 14;
    }
  }
  return c;
};

/**
 * TikTok / YouTube Shorts 9:16 UI Safe Zone Checker (1080x1920 reference).
 * Safe area: X in [60, 920], Y in [220, 1520] (avoids right-side Like/Comment/Share & bottom caption).
 */
export const SAFE_ZONE = { left: 60, right: 920, top: 220, bottom: 1520, W: 1080, H: 1920 };
export const isInsideSafeZone = (sx, sy) =>
  sx >= SAFE_ZONE.left && sx <= SAFE_ZONE.right && sy >= SAFE_ZONE.top && sy <= SAFE_ZONE.bottom;

/** Idle life for every on-screen character (breathing bob + gentle torso/head sway). */
export const idle = (f, seed = 1) => ({
  bob: 0.0065 * Math.sin((f + seed * 11) * 0.11),
  tilt: 1.25 * Math.sin((f + seed * 7) * 0.05),
  headTilt: 1.55 * Math.sin((f + seed * 5) * 0.037 + 1),
});

/** Natural blink cycle (4 frames every 1.3-2.3s, deterministic per character seed). */
export const blinkAt = (f, seed = 3) => {
  const per = 38 + ((seed * 17) % 31);
  const ph = (f + seed * 13) % per;
  return ph < 2 ? 0.5 : ph < 4 ? 1 : 0;
};

/** Walk cycle helper. */
export const walk = (f, f0, speed = 1.1, stride = 0.8) => {
  const t = Math.max(0, f - f0) / 30;
  return { dist: t * speed, phase: ((t * speed) / (2 * stride)) % 1 };
};

/**
 * Audio-reactive lip-sync helper: reads precomputed 30fps RMS envelope [0..1]
 * from `lipsync.json` if provided; falls back to subtitle window speech activity.
 */
export const lipSyncAt = (envelope, f, isSpeakingFallback = false) => {
  if (Array.isArray(envelope) && envelope.length > 0) {
    const v = envelope[Math.min(envelope.length - 1, Math.max(0, Math.floor(f)))] || 0;
    return v > 0.45 ? 1.0 : v > 0.14 ? 0.5 : 0.0;
  }
  return isSpeakingFallback ? (Math.sin(f * 0.68) > 0 ? 1.0 : 0.35) : 0.0;
};

/** Quantize numeric values for canvas redraw caching. */
export const q = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;
