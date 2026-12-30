// Shared scene helpers
import { clamp, inv, lerp, E, show, rise, setStyle } from "../lib/anim.js";

export const q = (root, sel) => root.querySelector(sel);
export const qa = (root, sel) => Array.from(root.querySelectorAll(sel));

/** Drive a .hl element's fill (swipe) or circle. */
export function setHL(el, p, mode = "swipe") {
  if (!el) return;
  const fill = el.querySelector(".hl-fill");
  if (!fill) return;
  if (mode === "circle") {
    fill.style.transform = "none";
    fill.style.opacity = String(clamp(p));
    fill.style.visibility = p > 0.001 ? "visible" : "hidden";
    return;
  }
  fill.style.transform = `scaleX(${clamp(p).toFixed(4)}) skewX(-9deg)`;
}

/** Appear / disappear block: visible during [inAt, outAt), sliding up and fading. */
export function lifecycle(el, t, inAt, outAt = Infinity, { dur = 0.5, dy = 36, fadeOut = 0.3, dx = 0 } = {}) {
  const pin = inv(inAt, inAt + dur, t);
  const pout = outAt === Infinity ? 0 : inv(outAt, outAt + fadeOut, t);
  if (pin <= 0 || pout >= 1) {
    el.style.visibility = "hidden";
    el.style.opacity = "0";
    return { pin: 0, pout: 1 };
  }
  const e = E.outCubic(pin);
  const o = E.inOutCubic(pout);
  el.style.visibility = "visible";
  el.style.opacity = String(Math.min(1, pin * 1.8) * (1 - o));
  el.style.transform = `translate3d(${((1 - e) * dx).toFixed(2)}px, ${((1 - e) * dy - o * dy * 0.7).toFixed(2)}px, 0)`;
  return { pin, pout };
}

/** Slam a stamp in at t0 (scale 2.4 -> 1, tilt settles, opacity 0 -> 1). */
export function slam(el, t, t0, { from = 2.2, rot = -6, dur = 0.22, outAt = Infinity, fadeOut = 0.3, wobble = true } = {}) {
  if (t < t0) {
    el.style.visibility = "hidden";
    el.style.opacity = "0";
    return 0;
  }
  const p = inv(t0, t0 + dur, t);
  const e = E.outCubic(p);
  const vis = outAt === Infinity ? 1 : 1 - E.inOutCubic(inv(outAt, outAt + fadeOut, t));
  if (vis <= 0) {
    el.style.visibility = "hidden";
    el.style.opacity = "0";
    return 0;
  }
  el.style.visibility = "visible";
  const settle = wobble ? Math.exp(-Math.max(0, t - t0 - dur) * 14) * Math.sin((t - t0) * 42) * 2.2 : 0;
  const scale = lerp(from, 1, e);
  el.style.opacity = String(Math.min(1, p * 2.4) * vis);
  el.style.transform = `rotate(${(rot + settle).toFixed(2)}deg) scale(${scale.toFixed(3)})`;
  return e;
}

/** Shake helper writing into a wrapper element's translate. */
export function applyShake(el, t, events) {
  let x = 0;
  let y = 0;
  let r = 0;
  for (const ev of events) {
    const tt = ev.t;
    if (t < tt || t > tt + 0.4) continue;
    const u = (t - tt) / 0.4;
    const decay = Math.pow(1 - u, 2.2);
    const amp = (ev.amp ?? 12) * decay;
    x += Math.sin((t - tt) * 78) * amp;
    y += Math.cos((t - tt) * 97) * amp * 0.7;
    r += Math.sin((t - tt) * 61) * amp * 0.05;
  }
  el.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${r.toFixed(3)}deg)`;
}

/** Counter text for money values. */
export function setMoney(el, value) {
  el.textContent = "₹" + Math.round(value).toLocaleString("en-IN");
}

export { clamp, inv, lerp, E, show, rise, setStyle };
