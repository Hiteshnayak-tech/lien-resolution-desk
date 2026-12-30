// Rick's choreography: a pure function from global time to pose.
// Arms are rig-local (R hand is the pointing hand); flip mirrors the whole rig, so a flipped Rick
// standing on the right points to the LEFT of the frame.
import { clamp, inv, lerp, E, bump, blinkAt } from "../lib/anim.js";

const HIDDEN = { visible: false, x: 1960, y: 952, scale: 0.95, flip: true };
const mixN = (a, b, p) => lerp(a, b, p);
const mixA = (a, b, p) => [lerp(a[0], b[0], p), lerp(a[1], b[1], p)];
const step = (t, a, b, ease = E.outCubic) => ease(inv(a, b, t));

export function createChoreo(TL) {
  const w = (b, word, nth = 0, off = 0) => TL.w(b, word, nth, off);
  const beat = (id) => TL.beat(id);
  const hostStart = TL.start("host");
  const hostEnd = TL.end("host");
  const tRick = w("host", "Rick");
  const tDesk = w("host", "desk");

  function mouthOf(t) {
    const env = TL.envAt(t);
    return env < 0.045 ? 0 : clamp(env * 1.3, 0, 1.08);
  }

  /* ------------------------------------------------------------------ COLD OPEN + HOST */
  function hook(t) {
    if (t < hostStart - 0.02) return HIDDEN;
    const p = inv(hostStart + 0.06, hostStart + 0.98, t);
    const x = lerp(1950, 1582, E.outCubic(p));
    const moving = p > 0 && p < 1;
    const hop = bump(t, tRick - 0.02, tRick + 0.5, 0.2) * 0.9;
    const leave = E.inOutCubic(inv(hostEnd - 0.42, hostEnd - 0.12, t));
    const pt = E.outCubic(inv(tDesk - 0.36, tDesk - 0.02, t)) * (1 - leave);
    return {
      visible: true,
      x: x + leave * 16,
      y: 952,
      scale: 0.95,
      flip: true,
      walk: moving ? 1 : 0,
      walkPhase: (t - hostStart) * 15,
      hop,
      bob: Math.sin(t * 2.3) * 2.4,
      armL: [lerp(106, 124, pt * 0.4), lerp(452, 440, pt * 0.4)],
      armR: [lerp(354, 400, pt), lerp(452, 288, pt)],
      bendL: 1,
      bendR: pt > 0.3 ? 1 : -1,
      pointer: pt,
      pointerAngle: -14 + Math.sin(t * 6.8) * 2.4 * pt,
      lookX: lerp(-0.2, 0.64, pt),
      lookY: lerp(0, -0.08, pt),
      brow: lerp(0.12, -0.04, pt) + 0.07 * Math.sin(t * 1.7),
      browAsym: lerp(0.2, 0.42, pt),
      smile: 0.95,
      mouth: mouthOf(t),
      wide: 0.22,
      blink: blinkAt(t, 3),
      tilt: Math.sin(t * 1.5) * 1.5 - pt * 2.2,
      headDx: -4 * pt,
    };
  }

  /* ------------------------------------------------------------------ ACT I · THE TRAP */
  const trapT = {
    t1: TL.start("trap1"),
    t2: TL.start("trap2"),
    t3: TL.start("trap3"),
    hold: w("trap1", "holds"),
    holds3: w("trap3", "hold"),
    not3: w("trap3", "not"),
    wrong: w("trap3", "wrong"),
    only: w("trap2", "Only"),
    one: w("trap2", "one"),
    out: w("trap2", "Out"),
    two: w("trap2", "two"),
    sixtyTwo: w("trap2", "sixty-two"),
    stays: w("trap2", "stays"),
  };
  function trap(t) {
    const X = 1672;
    const Y = 952;
    const S = 0.92;
    // walk in after the chapter card lifts
    const inP = inv(trapT.t1 + 1.08, trapT.t1 + 1.72, t);
    const x = lerp(2010, X, E.outCubic(inP));
    const moving = inP > 0 && inP < 1;
    // pointer amount over the act
    const ptUp = step(t, trapT.t1 + 1.7, trapT.t1 + 2.05);
    const ptDown1 = step(t, trapT.t2 - 0.45, trapT.t2 - 0.22, E.inOutCubic);
    const ptUp2 = step(t, trapT.only - 0.3, trapT.only + 0.05);
    const ptDown2 = step(t, trapT.t3 - 0.5, trapT.t3 - 0.25, E.inOutCubic);
    const pointer = clamp(ptUp * (1 - ptDown1) + ptUp2 * (1 - ptDown2), 0, 1);

    // Pointing target (local, flipped): wave between high and low
    let armR = [398, 275];
    let armL = [110, 446];
    let bendR = 1;
    let pAngle = -26;
    let visualLook = [-0.62, -0.06];
    let brow = 0.05;
    let browAsym = 0.3;
    let smile = 0.9;
    let wide = 0.2;
    let hop = 0;
    let tilt = Math.sin(t * 1.4) * 1.4;

    if (t < trapT.t2) {
      // pointing at the flow: raise higher on the account, then poke toward the bank
      const toAccount = step(t, w("trap1", "innocent") - 0.3, w("trap1", "innocent") + 0.1);
      const toBank = step(t, trapT.hold - 0.25, trapT.hold + 0.15);
      armR = mixA([398, 280], [396, 262], toAccount);
      armR = mixA(armR, [400, 276], toBank);
      pAngle = lerp(-24, -30, toAccount) + lerp(0, -4, toBank);
      pAngle += Math.sin(t * 6.5) * 2.0;
      // poke on "holds"
      pAngle += bump(t, trapT.hold - 0.02, trapT.hold + 0.55, 0.1) * 5 * Math.sin((t - trapT.hold) * 16);
      hop = bump(t, w("trap1", "innocent") - 0.03, w("trap1", "innocent") + 0.42, 0.15) * 0.45;
      brow = lerp(0.15, -0.12, toBank);
      smile = lerp(0.92, 0.72, toBank);
      visualLook = [lerp(-0.45, -0.62, toAccount), lerp(-0.02, -0.1, toAccount)];
    } else if (t < trapT.t3) {
      // MONEY NUMBERS: point at the headline, then the total, then the usable slice
      const toTotal = step(t, trapT.out - 0.25, trapT.out + 0.15);
      const toUsable = step(t, trapT.sixtyTwo - 0.2, trapT.sixtyTwo + 0.15);
      armR = mixA([398, 262], [396, 244], toTotal);
      armR = mixA(armR, [400, 292], toUsable);
      pAngle = lerp(-30, -22, toTotal) + lerp(0, -6, toUsable) + Math.sin(t * 6.2) * 2.0;
      hop = bump(t, trapT.stays - 0.05, trapT.stays + 0.5, 0.18) * 0.55 + bump(t, trapT.one - 0.05, trapT.one + 0.45, 0.12) * 0.3;
      brow = lerp(-0.05, 0.22, toUsable);
      browAsym = lerp(0.25, 0.5, toUsable);
      smile = lerp(0.72, 1.0, toUsable);
      wide = lerp(0.15, 0.4, toUsable);
      visualLook = [lerp(-0.5, -0.42, toUsable), lerp(-0.12, 0.12, toUsable)];
    } else {
      // TRAP 3: no pointer — open hands, serious then warm
      const open = step(t, trapT.t3 + 0.95, trapT.t3 + 1.35);
      const settle = step(t, trapT.t3 + 3.9, trapT.t3 + 4.4);
      const armsOpen = open * (1 - settle);
      armR = mixA([354, 452], [392, 288], armsOpen);
      armL = mixA([106, 452], [86, 318], armsOpen);
      bendR = armsOpen > 0.3 ? 1 : -1;
      const emph = bump(t, trapT.not3 - 0.02, trapT.not3 + 0.55, 0.12);
      const nod = bump(t, trapT.wrong - 0.05, trapT.wrong + 0.5, 0.15);
      armR = [armR[0] + emph * 4, armR[1] - emph * 12 + nod * 14];
      hop = nod * 0.22;
      brow = lerp(0.1, 0.55, emph) + nod * 0.15;
      browAsym = 0.1;
      smile = lerp(0.42, 0.95, step(t, trapT.wrong, trapT.wrong + 0.5));
      wide = lerp(0.1, 0.35, emph);
      visualLook = [-0.5, -0.02];
      tilt = Math.sin(t * 1.4) * 1.4 - emph * 2.5 * Math.sin((t - trapT.not3) * 10) * 0.5;
    }

    return {
      visible: true,
      x,
      y: Y,
      scale: S,
      flip: true,
      walk: moving ? 1 : 0,
      walkPhase: (t - trapT.t1 - 1.08) * 15,
      hop,
      bob: Math.sin(t * 2.2) * 2.2,
      armL,
      armR,
      bendL: 1,
      bendR,
      pointer,
      pointerAngle: pAngle,
      lookX: -visualLook[0],
      lookY: visualLook[1],
      brow,
      browAsym,
      smile,
      mouth: mouthOf(t),
      wide,
      blink: blinkAt(t, 5),
      tilt,
      headDx: -3,
    };
  }

  /* ------------------------------------------------------------------ ACT II · FOLLOW THE MONEY */
  const moneyT = {
    start: TL.start("money1"),
    t2: TL.start("money2"),
    t3: TL.start("money3"),
    end: TL.end("money3"),
    replay: w("money1", "replay"),
    chrono: w("money1", "Chronologically"),
    oldest: w("money1", "Oldest"),
    paise: w("money1", "paise"),
    eleven: w("money2", "Eleven"),
    fifteen: w("money2", "Fifteen"),
    four: w("money2", "Four"),
    clean: w("money2", "Clean"),
    traced: w("money2", "traced"),
    mixed: w("money2", "Mixed"),
    loops: w("money2", "Loops"),
    cash: w("money2", "Cash"),
    gone: w("money2", "Gone"),
    accounted: w("money3", "accounted"),
    two: w("money3", "Two"),
    one: w("money3", "one", 1),
    seventy: w("money3", "Seventy"),
    oneOut: w("money3", "One"),
    conserved: w("money3", "conserved"),
    explained: w("money3", "explained"),
    clickable: w("money3", "clickable"),
  };
  function money(t) {
    const X = 1708;
    const Y = 952;
    const S = 0.9;
    const inP = inv(moneyT.start + 1.1, moneyT.start + 1.72, t);
    const x = lerp(2020, X, E.outCubic(inP));
    const moving = inP > 0 && inP < 1;
    const up = step(t, moneyT.replay - 0.55, moneyT.replay - 0.18);
    const down = step(t, moneyT.end - 0.42, moneyT.end - 0.12, E.inOutCubic);
    const mag = clamp(up * (1 - down), 0, 1);

    // zones: high, mid, low (rig local)
    const hi = [396, 256], mid = [398, 292], lo = [396, 322];
    let armR = lo, ang = -10;
    let hop = 0, brow = -0.02, browAsym = 0.34, smile = 0.82, wide = 0.18, tilt = Math.sin(t * 1.4) * 1.3;
    let vlook = [-0.58, 0.04];

    const z = (a, b, p) => mixA(a, b, p);
    if (t < moneyT.t2) {
      // money 1: headline, rules, timeline
      armR = z(lo, mid, step(t, moneyT.chrono - 0.25, moneyT.chrono + 0.1));
      armR = z(armR, hi, step(t, moneyT.oldest - 0.25, moneyT.oldest + 0.1));
      armR = z(armR, [396, 300], step(t, moneyT.paise - 0.25, moneyT.paise + 0.1));
      ang = lerp(-8, -24, step(t, moneyT.oldest - 0.2, moneyT.oldest + 0.1)) - step(t, moneyT.paise - 0.2, moneyT.paise + 0.1) * 8;
      ang += Math.sin(t * 6.4) * 2.2 + Math.sin((t - moneyT.paise) * 9) * 3.2 * bump(t, moneyT.paise - 0.1, moneyT.paise + 0.7, 0.2);
      hop = bump(t, moneyT.chrono - 0.1, moneyT.chrono + 0.4, 0.15) * 0.3;
      brow = lerp(0.05, 0.22, step(t, moneyT.oldest - 0.2, moneyT.oldest + 0.2));
      smile = 0.86;
      vlook = [-0.55, lerp(-0.02, 0.1, step(t, moneyT.chrono, moneyT.oldest))];
    } else if (t < moneyT.t3) {
      // money 2: graph then rules
      const graphPhase = 1 - step(t, 54.85, 55.1);
      armR = z(mid, hi, step(t, moneyT.eleven - 0.3, moneyT.eleven + 0.05));
      // taps on counters
      armR = [armR[0], armR[1] + 8 * bump(t, moneyT.eleven - 0.04, moneyT.eleven + 0.35, 0.08) + 8 * bump(t, moneyT.fifteen - 0.04, moneyT.fifteen + 0.35, 0.08) + 8 * bump(t, moneyT.four - 0.04, moneyT.four + 0.35, 0.08)];
      armR = z(armR, [396, 300], step(t, moneyT.clean - 0.25, moneyT.clean + 0.1) * graphPhase);
      armR = z(armR, mid, step(t, moneyT.traced - 0.2, moneyT.traced + 0.1) * graphPhase);
      // rules: sweep down across panels
      const rA = step(t, moneyT.mixed - 0.25, moneyT.mixed + 0.1);
      armR = z(armR, [396, 270], rA);
      armR = z(armR, [396, 286], step(t, moneyT.loops - 0.25, moneyT.loops + 0.1));
      armR = z(armR, [396, 322], step(t, moneyT.cash - 0.2, moneyT.cash + 0.15));
      ang = lerp(-30, -14, rA) + Math.sin(t * 6.2) * 2.2;
      hop = bump(t, moneyT.eleven - 0.06, moneyT.eleven + 0.4, 0.12) * 0.28 + bump(t, moneyT.loops - 0.06, moneyT.loops + 0.42, 0.12) * 0.34 + bump(t, moneyT.gone - 0.05, moneyT.gone + 0.48, 0.15) * 0.42;
      brow = lerp(-0.05, 0.2, step(t, moneyT.loops - 0.2, moneyT.loops + 0.15));
      browAsym = 0.3;
      smile = lerp(0.82, 0.55, step(t, moneyT.clean - 0.1, moneyT.clean + 0.1) * graphPhase);
      if (t > 55.1) smile = 0.85;
      vlook = [-0.56, lerp(-0.04, 0.12, step(t, moneyT.mixed - 0.2, moneyT.mixed + 0.1))];
    } else {
      // money 3: conservation
      armR = z(hi, [396, 282], step(t, moneyT.two - 0.3, moneyT.two + 0.05));
      armR = [armR[0], armR[1] + 9 * bump(t, moneyT.two - 0.04, moneyT.two + 0.4, 0.08) + 9 * bump(t, moneyT.seventy - 0.04, moneyT.seventy + 0.4, 0.08) + 9 * bump(t, moneyT.oneOut - 0.04, moneyT.oneOut + 0.4, 0.08)];
      armR = z(armR, [398, 252], step(t, moneyT.conserved - 0.25, moneyT.conserved + 0.08));
      armR = z(armR, [400, 286], step(t, moneyT.clickable - 0.2, moneyT.clickable + 0.08));
      ang = lerp(-22, -30, step(t, moneyT.conserved - 0.2, moneyT.conserved + 0.05)) + Math.sin(t * 6) * 2.2;
      hop = bump(t, moneyT.two - 0.05, moneyT.two + 0.42, 0.1) * 0.25 + bump(t, moneyT.seventy - 0.05, moneyT.seventy + 0.42, 0.1) * 0.25 + bump(t, moneyT.conserved - 0.06, moneyT.conserved + 0.55, 0.18) * 0.62 + bump(t, moneyT.clickable - 0.04, moneyT.clickable + 0.4, 0.1) * 0.3;
      brow = lerp(0.0, 0.42, step(t, moneyT.conserved - 0.2, moneyT.conserved + 0.1));
      browAsym = lerp(0.3, 0.1, step(t, moneyT.conserved - 0.2, moneyT.conserved + 0.1));
      smile = lerp(0.8, 1.0, step(t, moneyT.conserved - 0.2, moneyT.conserved + 0.1));
      wide = lerp(0.16, 0.36, step(t, moneyT.conserved - 0.2, moneyT.conserved + 0.1));
      vlook = [-0.56, lerp(0.02, -0.06, step(t, moneyT.conserved - 0.2, moneyT.conserved + 0.1))];
    }
    ang += Math.sin(t * 6.6) * 1.6;

    return {
      visible: true,
      x,
      y: Y,
      scale: S,
      flip: true,
      walk: moving ? 1 : 0,
      walkPhase: (t - moneyT.start - 1.1) * 15,
      hop,
      bob: Math.sin(t * 2.2) * 2.2,
      armL: [lerp(106, 118, mag * 0.5), lerp(452, 446, mag * 0.5)],
      armR: mag > 0.02 ? armR : [354, 452],
      bendL: 1,
      bendR: mag > 0.35 ? 1 : -1,
      pointer: 0,
      magnifier: mag,
      pointerAngle: ang,
      lookX: -vlook[0],
      lookY: vlook[1],
      brow,
      browAsym,
      smile,
      mouth: mouthOf(t),
      wide,
      blink: blinkAt(t, 9),
      tilt,
      headDx: -3,
    };
  }

  /* ------------------------------------------------------------------ ACT III · PROOF, NOT GUILT */
  const proofT = {
    start: TL.start("proof1"),
    t2: TL.start("proof2"),
    t3: TL.start("proof3"),
    t4: TL.start("proof4"),
    end: TL.end("proof4"),
    proving: w("proof1", "proving"),
    invoice: w("proof1", "invoice"),
    delivery: w("proof1", "delivery"),
    chat: w("proof1", "chat"),
    statement: w("proof1", "statement"),
    phone: w("proof1", "phone"),
    each: w("proof2", "Each"),
    amount: w("proof2", "amount"),
    date: w("proof2", "date"),
    whats: w("proof2", "what's"),
    original: w("proof2", "original"),
    it: w("proof2", "it"),
    evidence: w("proof3", "evidence"),
    never: w("proof3", "never"),
    sneaky: w("proof3", "sneaky"),
    flagged: w("proof3", "flagged"),
    obeyed: w("proof3", "obeyed"),
    no: w("proof4", "No"),
    person: w("proof4", "person"),
    decides: w("proof4", "decides"),
    reads: w("proof4", "reads"),
    english: w("proof4", "English"),
    hindi: w("proof4", "Hindi"),
    marathi: w("proof4", "Marathi"),
    one: w("proof4", "one"),
    step: w("proof4", "step"),
  };
  function proof(t) {
    const X = 1674;
    const Y = 952;
    const S = 0.92;
    const inP = inv(proofT.start + 1.05, proofT.start + 1.7, t);
    const x = lerp(2010, X, E.outCubic(inP));
    const moving = inP > 0 && inP < 1;

    // pointer periods: proof1+2, off during proof3, off during 4a, back on for 4b
    const ptUp1 = step(t, proofT.start + 1.7, proofT.start + 2.05);
    const ptDown1 = step(t, proofT.t3 - 0.5, proofT.t3 - 0.22, E.inOutCubic);
    const ptUp2 = step(t, proofT.reads - 0.25, proofT.reads + 0.05);
    const ptDown2 = 0;
    const pointer = clamp(ptUp1 * (1 - ptDown1) + ptUp2 * (1 - ptDown2), 0, 1);

    let armR = [398, 270];
    let armL = [110, 444];
    let bendR = 1, bendL = 1;
    let pAngle = -24;
    let brow = 0.05, browAsym = 0.3, smile = 0.9, wide = 0.2, hop = 0;
    let tilt = Math.sin(t * 1.4) * 1.4;
    let vlook = [-0.58, -0.04];
    let headDx = -3;

    if (t < proofT.t2) {
      // proof 1: phone + four upload tiles
      const base = step(t, proofT.proving - 0.2, proofT.proving + 0.1);
      armR = [lerp(398, 396, base), lerp(282, 266, base)];
      pAngle = lerp(-20, -26, base) + Math.sin(t * 6.2) * 2.0;
      const taps = [proofT.invoice, proofT.delivery, proofT.chat, proofT.statement];
      taps.forEach((tt) => {
        armR = [armR[0], armR[1] + 7 * bump(t, tt - 0.05, tt + 0.34, 0.06)];
        pAngle += bump(t, tt - 0.05, tt + 0.34, 0.08) * 4;
      });
      hop = bump(t, proofT.phone - 0.04, proofT.phone + 0.45, 0.18) * 0.42;
      brow = 0.05;
      smile = 0.88;
      vlook = [-0.56, lerp(-0.12, 0.06, step(t, proofT.proving, proofT.invoice))];
    } else if (t < proofT.t3) {
      // proof 2: reading + original beside it
      armR = [398, 264];
      pAngle = -27 + Math.sin(t * 6.2) * 2.0;
      const taps = [proofT.amount, proofT.date, proofT.whats];
      taps.forEach((tt) => {
        armR = [armR[0], armR[1] + 7 * bump(t, tt - 0.05, tt + 0.36, 0.06)];
        pAngle += bump(t, tt - 0.05, tt + 0.36, 0.08) * 4;
      });
      const orig = step(t, proofT.original - 0.25, proofT.original + 0.15);
      pAngle = lerp(pAngle, -36 + Math.sin(t * 9) * 4 * Math.exp(-Math.max(0, t - proofT.original) * 1.2), orig);
      hop = bump(t, proofT.it - 0.05, proofT.it + 0.42, 0.15) * 0.34;
      brow = lerp(0.08, 0.3, orig);
      browAsym = 0.4;
      smile = 0.9;
      vlook = [-0.58, -0.1];
    } else if (t < proofT.t4) {
      // proof 3: evidence, never instructions
      const up = step(t, proofT.t3 + 0.55, proofT.t3 + 0.95);
      const settle = step(t, proofT.t4 - 0.42, proofT.t4 - 0.12, E.inOutCubic);
      const open = up * (1 - settle);
      armR = mixA([354, 452], [390, 282], open);
      armL = mixA([106, 452], [86, 318], open);
      bendR = open > 0.3 ? 1 : -1;
      const ev = bump(t, proofT.evidence - 0.05, proofT.evidence + 0.55, 0.15);
      armR = [armR[0] + ev * 3, armR[1] - ev * 14];
      // wagging "never"
      const wag = bump(t, proofT.never - 0.04, proofT.never + 0.62, 0.25);
      armL = [armL[0] + Math.sin((t - proofT.never) * 17) * 11 * wag, armL[1]];
      // lean toward the injected document
      const lean = Math.sin(Math.PI * clamp(inv(proofT.sneaky - 0.1, proofT.flagged + 0.6, t)));
      headDx = -3 - lean * 8;
      tilt = Math.sin(t * 1.4) * 1.2 + lean * 3.5;
      hop = bump(t, proofT.flagged + 0.2, proofT.flagged + 0.65, 0.12) * 0.22 + bump(t, proofT.obeyed - 0.04, proofT.obeyed + 0.48, 0.16) * 0.48;
      brow = lerp(0.05, -0.25, lean) + bump(t, proofT.evidence - 0.05, proofT.evidence + 0.5, 0.1) * 0.5;
      browAsym = 0.25;
      smile = lerp(lerp(0.9, 0.55, lean), 1.0, step(t, proofT.obeyed - 0.05, proofT.obeyed + 0.2));
      wide = 0.22 + ev * 0.15;
      vlook = [-0.55, 0.05];
    } else if (t < proofT.reads - 0.32) {
      // proof 4a: humans decide
      const up = step(t, proofT.no - 0.05, proofT.no + 0.35);
      const settle = step(t, proofT.reads - 0.62, proofT.reads - 0.36, E.inOutCubic);
      const open = up * (1 - settle);
      armR = mixA([354, 452], [385, 290], open);
      armL = mixA([106, 452], [88, 316], open);
      bendR = open > 0.3 ? 1 : -1;
      // head shake on "No robot"
      const shakeP = bump(t, proofT.no - 0.06, proofT.no + 0.6, 0.25);
      tilt = Math.sin(t * 1.4) * 1.2 + Math.sin((t - proofT.no) * 21) * 6 * shakeP;
      const p1 = bump(t, proofT.person - 0.05, proofT.person + 0.5, 0.18);
      const p2 = bump(t, proofT.decides - 0.05, proofT.decides + 0.52, 0.18);
      hop = p1 * 0.35 + p2 * 0.45;
      armR = [armR[0] + p1 * 6, armR[1] - p1 * 18 - p2 * 16];
      armL = [armL[0] + p1 * 4, armL[1] - p1 * 10 - p2 * 14];
      brow = 0.05 + p1 * 0.25 + p2 * 0.2;
      browAsym = 0.2;
      smile = lerp(0.72, 0.98, step(t, proofT.person - 0.05, proofT.person + 0.25));
      wide = 0.26;
      vlook = [-0.55, -0.06];
    } else {
      // proof 4b: three languages + next step (pointer back on)
      armR = [400, 276];
      const words = [proofT.english, proofT.hindi, proofT.marathi];
      let tap = 0;
      words.forEach((tt, i) => {
        tap += bump(t, tt - 0.05, tt + 0.38, 0.08);
        pAngle += bump(t, tt - 0.05, tt + 0.38, 0.1) * 5;
      });
      const one = step(t, proofT.one - 0.25, proofT.one + 0.1);
      armR = [lerp(400, 394, one), lerp(276, 240, one) + tap * 8];
      pAngle = lerp(-22, -32, one) + Math.sin(t * 6.2) * 2.0;
      hop = bump(t, proofT.english - 0.05, proofT.english + 0.38, 0.08) * 0.26 + bump(t, proofT.hindi - 0.05, proofT.hindi + 0.38, 0.08) * 0.26 + bump(t, proofT.marathi - 0.05, proofT.marathi + 0.38, 0.08) * 0.34 + bump(t, proofT.one - 0.05, proofT.one + 0.45, 0.14) * 0.4;
      brow = lerp(0.05, 0.35, one);
      browAsym = 0.25;
      smile = 0.96;
      wide = lerp(0.2, 0.34, one);
      vlook = [-0.56, lerp(0, -0.1, one)];
    }

    // During pointer phases, blend the pointing arm from / to the resting hip pose with the pointer amount.
    const pointerPhase = t < proofT.t3 - 0.5 || t > proofT.reads - 0.3;
    if (pointerPhase) armR = mixA([354, 452], armR, pointer);

    return {
      visible: true,
      x,
      y: Y,
      scale: S,
      flip: true,
      walk: moving ? 1 : 0,
      walkPhase: (t - proofT.start - 1.05) * 15,
      hop,
      bob: Math.sin(t * 2.2) * 2.2,
      armL,
      armR,
      bendL,
      bendR,
      pointer,
      pointerAngle: pAngle,
      lookX: -vlook[0],
      lookY: vlook[1],
      brow,
      browAsym,
      smile,
      mouth: mouthOf(t),
      wide,
      blink: blinkAt(t, 13),
      tilt,
      headDx,
    };
  }

  /* ------------------------------------------------------------------ ACT IV · TWO PAIRS OF EYES */
  const consT = {
    start: TL.start("console1"),
    t2: TL.start("console2"),
    t3: TL.start("console3"),
    end: TL.end("console3"),
    analyst: w("console1", "analyst"),
    recommends: w("console1", "recommends"),
    release: w("console1", "release"),
    partial: w("console1", "partial"),
    cont: w("console1", "continue", 0),
    escalate: w("console1", "escalate"),
    cant: w("console2", "can't"),
    approve: w("console2", "approve"),
    call: w("console2", "call"),
    different: w("console2", "different"),
    signs: w("console2", "signs"),
    sends: w("console2", "sends"),
    note: w("console2", "note"),
    police: w("console3", "Police"),
    shared: w("console3", "shared"),
    direct: w("console3", "direct"),
    cont3: w("console3", "continue", 0),
    every: w("console3", "Every"),
    timeline: w("console3", "timeline"),
    appendOnly: w("console3", "append-only"),
    hashChained: w("console3", "hash-chained"),
    audit: w("console3", "audit"),
    nobody: w("console3", "Nobody"),
    history: w("console3", "history"),
  };
  function console1(t) {
    const X = 1674, Y = 952, S = 0.92;
    const inP = inv(consT.start + 1.06, consT.start + 1.7, t);
    const x = lerp(2010, X, E.outCubic(inP));
    const moving = inP > 0 && inP < 1;
    const ptUp = step(t, consT.analyst + 0.35, consT.analyst + 0.75);
    const ptDown = step(t, consT.t2 - 0.55, consT.t2 - 0.22, E.inOutCubic);
    const pointer = clamp(ptUp * (1 - ptDown));
    let armR = [398, 268], pAngle = -26 + Math.sin(t * 6.2) * 2.0;
    let brow = 0.06, browAsym = 0.3, smile = 0.88, wide = 0.22, hop = 0, tilt = Math.sin(t * 1.4) * 1.4;
    [consT.release, consT.partial, consT.cont, consT.escalate].forEach((tt) => {
      armR = [armR[0], armR[1] + 7 * bump(t, tt - 0.05, tt + 0.34, 0.06)];
      pAngle += bump(t, tt - 0.05, tt + 0.34, 0.08) * 4;
    });
    hop = bump(t, consT.escalate - 0.05, consT.escalate + 0.42, 0.14) * 0.3;
    brow = lerp(0.2, -0.1, step(t, consT.escalate - 0.15, consT.escalate + 0.1));
    smile = lerp(0.9, 0.72, step(t, consT.escalate - 0.15, consT.escalate + 0.1));
    armR = mixA([354, 452], armR, pointer);
    return {
      visible: true, x, y: Y, scale: S, flip: true, walk: moving ? 1 : 0, walkPhase: (t - consT.start - 1.06) * 15,
      hop, bob: Math.sin(t * 2.2) * 2.2, armL: [106, 452], armR, bendL: 1, bendR: pointer > 0.35 ? 1 : -1,
      pointer, pointerAngle: pAngle, lookX: 0.58, lookY: -0.05, brow, browAsym, smile, mouth: mouthOf(t), wide,
      blink: blinkAt(t, 17), tilt, headDx: -3,
    };
  }
  function console2(t) {
    const X = 1674, Y = 952, S = 0.92;
    // "can't approve their own call" — wagging palm, head shake
    const open = step(t, consT.t2 + 0.25, consT.t2 + 0.62) * (1 - step(t, consT.note + 0.55, consT.note + 0.9, E.inOutCubic));
    let armR = mixA([354, 452], [382, 288], open);
    let armL = mixA([106, 452], [92, 330], open);
    let bendR = open > 0.3 ? 1 : -1;
    const shakeP = bump(t, consT.cant - 0.05, consT.call + 0.55, 0.3);
    let tilt = Math.sin(t * 1.4) * 1.3 + Math.sin((t - consT.cant) * 20) * 5.5 * shakeP;
    // points at the approver card on "different approver"
    const pointP = step(t, consT.different - 0.2, consT.different + 0.1) * (1 - step(t, consT.sends - 0.25, consT.sends + 0.05));
    armR = mixA(armR, [398, 276], pointP);
    bendR = pointP > 0.3 || open > 0.3 ? 1 : -1;
    // "sends it back" — sweep hand back toward the left (visual) with open palm
    const backP = bump(t, consT.sends - 0.05, consT.note + 0.45, 0.25);
    armL = [armL[0] - backP * 6, armL[1] - backP * 8];
    const hop = bump(t, consT.different - 0.05, consT.different + 0.42, 0.12) * 0.3 + bump(t, consT.signs - 0.05, consT.signs + 0.4, 0.12) * 0.28 + bump(t, consT.note - 0.05, consT.note + 0.38, 0.1) * 0.22;
    return {
      visible: true, x: X, y: Y, scale: S, flip: true, walk: 0, walkPhase: 0, hop, bob: Math.sin(t * 2.2) * 2.2,
      armL, armR, bendL: 1, bendR, pointer: 0, pointerAngle: -20, lookX: 0.56, lookY: -0.04,
      brow: 0.1 + shakeP * 0.35 + pointP * 0.15, browAsym: 0.2, smile: lerp(0.62, 0.95, step(t, consT.different - 0.05, consT.different + 0.2)),
      mouth: mouthOf(t), wide: 0.24, blink: blinkAt(t, 19), tilt, headDx: -3,
    };
  }
  function console3(t) {
    const X = 1674, Y = 952, S = 0.92;
    const ptUp = step(t, consT.t2 + 1.25, consT.t2 + 1.6);
    const pointer = clamp(ptUp);
    // 3A: police; 3B: timeline + audit — a small "step back" bounce on the layout switch
    const swap = Math.sin(Math.PI * clamp(inv(consT.every - 0.45, consT.every - 0.02, t)));
    let armR = [398, 274], pAngle = -25 + Math.sin(t * 6.2) * 2.0;
    let hop = 0, brow = 0.08, smile = 0.88, wide = 0.22, browAsym = 0.3;
    [consT.shared, consT.direct, consT.timeline, consT.appendOnly, consT.hashChained, consT.audit].forEach((tt) => {
      armR = [armR[0], armR[1] + 6 * bump(t, tt - 0.05, tt + 0.34, 0.06)];
      pAngle += bump(t, tt - 0.05, tt + 0.34, 0.08) * 4;
    });
    hop = bump(t, consT.cont3 - 0.05, consT.cont3 + 0.42, 0.14) * 0.3 + bump(t, consT.hashChained - 0.05, consT.hashChained + 0.42, 0.12) * 0.3 + bump(t, consT.nobody - 0.05, consT.nobody + 0.42, 0.12) * 0.3;
    brow = lerp(0.12, -0.1, step(t, consT.nobody - 0.15, consT.nobody + 0.1));
    armR = mixA([354, 452], armR, pointer);
    return {
      visible: true, x: X, y: Y, scale: S, flip: true, walk: 0, walkPhase: 0, hop: hop + swap * 0.0, bob: Math.sin(t * 2.2) * 2.2,
      armL: [106, 452], armR, bendL: 1, bendR: pointer > 0.35 ? 1 : -1, pointer, pointerAngle: pAngle,
      lookX: 0.58, lookY: -0.05, brow, browAsym, smile, mouth: mouthOf(t), wide, blink: blinkAt(t, 21), tilt: Math.sin(t * 1.4) * 1.3, headDx: -3,
    };
  }
  function consoleAct(t) {
    if (t < consT.t2 - 0.05) return console1(t);
    if (t < consT.t3 - 0.02) return console2(t);
    return console3(t);
  }

  /* ------------------------------------------------------------------ CLOSING */
  const closeT = {
    start: TL.start("close"),
    clear: w("close", "Clear"),
    replayable: w("close", "Replayable"),
    proof: w("close", "Proof"),
    lien: w("close", "Lien"),
    desk: w("close", "Desk"),
    open: w("close", "open"),
    now: w("close", "Now"),
    go: w("close", "go"),
    unfreeze: w("close", "unfreeze"),
    something: w("close", "something"),
  };
  function close(t) {
    const X = 1674, Y = 952, S = 0.92;
    const wave = step(t, closeT.now - 0.35, closeT.now - 0.05);
    const suck = step(t, closeT.go - 0.12, closeT.go + 0.72, E.inOutCubic);
    if (suck >= 1) return HIDDEN;
    let armR = mixA([354, 452], [366, 196], wave * (1 - suck));
    let armL = [106, 452];
    if (wave > 0) armR = [armR[0] + Math.sin(t * 11) * 15 * wave * (1 - suck), armR[1]];
    let hop = bump(t, closeT.clear - 0.05, closeT.clear + 0.4, 0.1) * 0.28 + bump(t, closeT.replayable - 0.05, closeT.replayable + 0.4, 0.1) * 0.28 + bump(t, closeT.proof - 0.05, closeT.proof + 0.42, 0.12) * 0.32 + bump(t, closeT.unfreeze - 0.05, closeT.unfreeze + 0.42, 0.14) * 0.4 * (1 - suck);
    let smile = 0.94, brow = 0.12, browAsym = 0.25, wide = 0.26, tilt = Math.sin(t * 1.4) * 1.3;
    const point = step(t, closeT.lien - 0.25, closeT.lien + 0.05) * (1 - wave);
    armR = mixA(armR, [396, 262], point * 0.0); // keep hands free; expression carries it
    // portal exit: float to the portal centre, spin & shrink
    const px = lerp(X, 1638, E.inOutCubic(suck));
    const py = lerp(Y, 548, E.inOutCubic(suck));
    const sc = lerp(S, 0.0, Math.pow(suck, 1.45));
    const spin = suck * 860;
    const flap = suck > 0.02 ? 1 : 0;
    if (flap) {
      armR = [380 + Math.sin(t * 22) * 30, 200];
      armL = [90 + Math.cos(t * 22) * 30, 210];
      hop = 0;
    }
    return {
      visible: true, x: px, y: py, scale: sc, flip: true, walk: flap, walkPhase: t * 26, hop, bob: flap ? 0 : Math.sin(t * 2.2) * 2.2,
      armL, armR, bendL: 1, bendR: -1, pointer: 0, pointerAngle: -20, lookX: 0.5, lookY: flap ? 0 : -0.08,
      brow, browAsym, smile, mouth: flap ? 0.6 : mouthOf(t), wide, blink: blinkAt(t, 23), tilt: flap ? Math.sin(t * 20) * 8 : tilt, headDx: -3, spin,
      opacity: 1,
    };
  }

  function at(t) {
    if (t < hostEnd) return hook(t);
    if (t < TL.end("trap3")) return trap(t);
    if (t < TL.end("money3")) return money(t);
    if (t < TL.end("proof4")) return proof(t);
    if (t < TL.end("console3")) return consoleAct(t);
    return close(t);
  }

  return { at };
}
