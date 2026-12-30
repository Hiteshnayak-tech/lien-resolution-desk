// Tiny deterministic animation toolkit. Every visual is a pure function of time t.
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const inv = (a, b, v) => (b === a ? (v >= b ? 1 : 0) : clamp((v - a) / (b - a)));
export const smooth = (t) => {
  t = clamp(t);
  return t * t * (3 - 2 * t);
};

export const E = {
  linear: (t) => t,
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  outQuint: (t) => 1 - Math.pow(1 - t, 5),
  outExpo: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  inCubic: (t) => t * t * t,
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  inOutQuint: (t) => (t < 0.5 ? 16 * t ** 5 : 1 - Math.pow(-2 * t + 2, 5) / 2),
  outBack: (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
  outBackSoft: (t) => {
    const c1 = 0.9;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
  outElastic: (t) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
  },
};

/** Eased transition between two times. */
export function tw(t, a, b, from = 0, to = 1, ease = E.outCubic) {
  return lerp(from, to, ease(inv(a, b, t)));
}

/** Piecewise keyframe interpolation. keys = [[time, valueOrArray, ease?], ...]; ease applies to the segment ending at that key. */
export function track(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1, ease] = keys[i];
    if (t <= t1) {
      const [t0, v0] = keys[i - 1];
      const f = (ease || E.outCubic)(inv(t0, t1, t));
      if (Array.isArray(v0)) return v0.map((x, j) => lerp(x, v1[j], f));
      if (typeof v0 === "object" && v0 && typeof v1 === "object") {
        const out = {};
        for (const k of Object.keys(v0)) out[k] = lerp(v0[k], v1[k] ?? v0[k], f);
        return out;
      }
      return lerp(v0, v1, f);
    }
  }
  return keys[keys.length - 1][1];
}

/** 0 -> 1 -> 0 bump between t0 and t1 with optional hold. */
export function bump(t, t0, t1, hold = 0.35) {
  if (t <= t0 || t >= t1) return 0;
  const x = inv(t0, t1, t);
  const h = inv(0.15, 0.15 + hold * 0.5, x) - inv(0.6, 0.85, x) * 0;
  const rise = E.outCubic(inv(0, 0.15 + hold * 0.3, x));
  const fall = 1 - E.inOutCubic(inv(0.72, 1, x));
  return Math.min(rise, fall);
}

/** Deterministic pseudo-random 0..1. */
export const rnd = (seed) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** 0..1 blink value at time t with a pseudo-random rhythm. */
export function blinkAt(t, seed = 0) {
  const base = 2.6 + rnd(seed) * 1.8;
  const phase = (t + rnd(seed + 5) * 4) % base;
  return phase < 0.13 ? Math.sin((phase / 0.13) * Math.PI) : 0;
}

/** Small deterministic camera shake. */
export function shake(t, t0, strength = 10, dur = 0.35) {
  const x = inv(t0, t0 + dur, t);
  if (x <= 0 || x >= 1) return [0, 0];
  const decay = Math.pow(1 - x, 2);
  const amp = strength * decay;
  return [Math.sin((t - t0) * 71) * amp, Math.cos((t - t0) * 93) * amp * 0.7];
}

export const fmtINR = (n) => "₹" + Math.round(n).toLocaleString("en-IN");

export function setStyle(el, styles) {
  for (const k in styles) el.style[k] = styles[k];
}

/** Common show/hide with bottom-up entrance. Returns nothing; applies styles. */
export function rise(el, local, start, dur = 0.5, dy = 34) {
  const p = inv(start, start + dur, local);
  if (p <= 0) {
    el.style.opacity = "0";
    el.style.visibility = "hidden";
    return 0;
  }
  el.style.visibility = "visible";
  const e = E.outCubic(p);
  el.style.opacity = String(Math.min(1, p * 1.6));
  el.style.transform = `translate3d(0, ${(1 - e) * dy}px, 0)`;
  return e;
}

export function show(el, p) {
  el.style.opacity = String(clamp(p));
  el.style.visibility = p > 0.001 ? "visible" : "hidden";
}
