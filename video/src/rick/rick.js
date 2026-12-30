// "Rick" — a 2D ink-outlined cartoon host drawn entirely in SVG and animated as a pure function of pose.
// Dark ink outline, round head, orange shirt + white lab coat, icy spiky hair, noodle limbs, lip-sync mouth.
import { clamp, lerp, smooth, E, rnd, blinkAt } from "../lib/anim.js";

const INK = "#15191D";
const SKIN = "#F6D5A4";
const SHIRT = "#F6862B";
const SHIRT_D = "#D96B17";
const HAIR = "#BFE7F5";
const COAT = "#F8F4EB";

const TEMPLATE = `
<svg viewBox="0 0 460 690" width="460" height="690" xmlns="http://www.w3.org/2000/svg" style="overflow:visible">
  <defs>
    <filter id="r-grain" x="-10%" y="-10%" width="120%" height="120%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="n"/>
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.08 0"/>
      <feComposite in2="SourceGraphic" operator="in"/>
    </filter>
    <clipPath id="r-mouth-clip"><path id="r-mouth-clip-path" d=""/></clipPath>
  </defs>

  <!-- ground shadow -->
  <ellipse id="r-shadow" cx="230" cy="628" rx="128" ry="21" fill="#0B1016" opacity="0.2"/>

  <!-- legs (behind the body) -->
  <g id="r-legs" fill="none" stroke="${INK}" stroke-width="14" stroke-linecap="round">
    <path id="r-legL" d="M 198 486 L 180 612"/>
    <path id="r-legR" d="M 262 486 L 285 612"/>
    <g id="r-footL"><path d="M 180 618 L 132 618" stroke-width="20"/></g>
    <g id="r-footR"><path d="M 285 618 L 338 618" stroke-width="20"/></g>
  </g>

  <!-- body group (bobs when hopping) -->
  <g id="r-body">
    <!-- lab coat back panel -->
    <path d="M 150 306 Q 118 330 122 392 L 128 540 Q 230 560 332 540 L 338 392 Q 342 330 310 306 Z" fill="${COAT}" stroke="${INK}" stroke-width="12" stroke-linejoin="round"/>
    <!-- pocket + pen on the coat -->
    <path d="M 138 448 L 158 448 L 156 480 Q 147 486 139 480 Z" fill="none" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
    <path d="M 147 448 L 147 430" stroke="#123B6D" stroke-width="7" stroke-linecap="round"/>
    <!-- neck -->
    <rect x="208" y="268" width="44" height="52" rx="12" fill="${SKIN}" stroke="${INK}" stroke-width="12"/>
    <!-- orange shirt -->
    <path d="M 168 316 Q 230 296 292 316 L 304 478 Q 230 506 156 478 Z" fill="${SHIRT}" stroke="${INK}" stroke-width="12" stroke-linejoin="round"/>
    <path d="M 168 316 Q 230 296 292 316" fill="none" stroke="${SHIRT_D}" stroke-width="0"/>
    <path d="M 204 314 Q 230 338 256 314" fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round"/>
    <rect x="248" y="392" width="36" height="40" rx="6" fill="none" stroke="${INK}" stroke-width="7"/>
    <!-- coat lapels -->
    <path d="M 168 308 L 206 350 L 178 384 L 150 330 Z" fill="${COAT}" stroke="${INK}" stroke-width="10" stroke-linejoin="round"/>
    <path d="M 292 308 L 254 350 L 282 384 L 310 330 Z" fill="${COAT}" stroke="${INK}" stroke-width="10" stroke-linejoin="round"/>
    <!-- coat front line -->
    <path d="M 178 384 L 170 540 M 282 384 L 290 540" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round" opacity="0.55"/>

    <!-- head -->
    <g id="r-head">
      <!-- icy spiky hair (behind head) -->
      <path d="M -108 -22 L -162 -74 L -94 -62 L -124 -136 L -56 -100 L -54 -174 L -8 -112 L 30 -182 L 48 -106 L 100 -144 L 88 -80 L 140 -88 L 110 -34 L 86 -52 L 40 -92 L -20 -96 L -74 -64 Z" fill="${HAIR}" stroke="${INK}" stroke-width="12" stroke-linejoin="round"/>
      <!-- head -->
      <circle cx="0" cy="0" r="112" fill="${SKIN}" stroke="${INK}" stroke-width="12"/>
      <!-- forehead hair tuft -->
      <path d="M -70 -86 L -38 -114 L -44 -82 L -10 -110 L -6 -76" fill="none" stroke="${INK}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
      <!-- brows -->
      <g id="r-browL-g"><path d="M -88 -32 Q -58 -46 -24 -28" fill="none" stroke="${INK}" stroke-width="16" stroke-linecap="round"/></g>
      <g id="r-browR-g"><path d="M 24 -28 Q 58 -46 88 -32" fill="none" stroke="${INK}" stroke-width="16" stroke-linecap="round"/></g>
      <!-- eyes -->
      <g id="r-eyeL-g">
        <ellipse cx="-40" cy="-2" rx="31" ry="37" fill="#FFFFFF" stroke="${INK}" stroke-width="10"/>
        <g id="r-pupilL-g"><circle cx="-40" cy="-2" r="11.5" fill="${INK}"/><circle cx="-44" cy="-6" r="3.6" fill="#FFFFFF"/></g>
      </g>
      <g id="r-eyeR-g">
        <ellipse cx="40" cy="-2" rx="31" ry="37" fill="#FFFFFF" stroke="${INK}" stroke-width="10"/>
        <g id="r-pupilR-g"><circle cx="40" cy="-2" r="11.5" fill="${INK}"/><circle cx="36" cy="-6" r="3.6" fill="#FFFFFF"/></g>
      </g>
      <!-- nose -->
      <path d="M 4 4 Q 22 8 16 26 Q 9 37 -7 33" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
      <!-- mouth -->
      <g id="r-mouth-g" transform="translate(0 60)">
        <path id="r-mouth-outer" d="" fill="#31130F" stroke="${INK}" stroke-width="11" stroke-linejoin="round"/>
        <g clip-path="url(#r-mouth-clip)">
          <ellipse id="r-tongue" cx="0" cy="60" rx="0" ry="0" fill="#D9685C"/>
          <path id="r-teeth" d="" fill="#FFFDF6"/>
          <path id="r-teeth-line" d="" fill="none" stroke="${INK}" stroke-width="4" opacity="0.35"/>
        </g>
        <path id="r-mouth-outer-line" d="" fill="none" stroke="${INK}" stroke-width="11" stroke-linejoin="round"/>
      </g>
    </g>
  </g>

  <!-- front arms (viewer's left then right) with props -->
  <g id="r-armL-g" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path id="r-armL" d="" stroke="${INK}" stroke-width="14"/>
    <circle id="r-handL" r="18" fill="${SKIN}" stroke="${INK}" stroke-width="10"/>
  </g>
  <g id="r-armR-g" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <g id="r-magnifier" style="display:none">
      <g transform="translate(0 0)">
        <rect x="-8" y="-11" width="96" height="22" rx="11" fill="#B35B2A" stroke="${INK}" stroke-width="10"/>
        <circle cx="128" cy="0" r="44" fill="rgba(176,224,241,0.66)" stroke="${INK}" stroke-width="13"/>
        <path d="M 106 -19 Q 116 -31 133 -31" fill="none" stroke="#FFFFFF" stroke-width="9" stroke-linecap="round" opacity="0.9"/>
      </g>
    </g>
    <g id="r-pointer" style="display:none">
      <rect x="0" y="-8" width="184" height="16" rx="8" fill="#FFE14D" stroke="${INK}" stroke-width="8"/>
      <circle cx="190" cy="0" r="11" fill="#FFE14D" stroke="${INK}" stroke-width="7"/>
    </g>
    <path id="r-armR" d="" stroke="${INK}" stroke-width="14"/>
    <circle id="r-handR-grip" r="17" fill="${SKIN}" stroke="${INK}" stroke-width="10"/>
    <circle id="r-handR" r="18" fill="${SKIN}" stroke="${INK}" stroke-width="10"/>
  </g>
</svg>`;

const SH_L = [150, 334];
const SH_R = [310, 334];
const ARM = 98;

function ik(sx, sy, tx, ty, bend) {
  let dx = tx - sx;
  let dy = ty - sy;
  let d = Math.hypot(dx, dy);
  const dmax = ARM * 2 - 2;
  if (d > dmax) {
    dx *= dmax / d;
    dy *= dmax / d;
    d = dmax;
    tx = sx + dx;
    ty = sy + dy;
  }
  d = Math.max(d, 8);
  const a = Math.atan2(dy, dx);
  const cosA = clamp((ARM * ARM + d * d - ARM * ARM) / (2 * ARM * d), -1, 1);
  const alpha = Math.acos(cosA);
  const ex = sx + ARM * Math.cos(a + bend * alpha);
  const ey = sy + ARM * Math.sin(a + bend * alpha);
  return { ex, ey, tx: sx + dx, ty: sy + dy };
}

export function createRick(mount) {
  mount.innerHTML = `<div id="rick" style="position:absolute;left:0;top:0;width:460px;height:690px;transform-origin:0 0;will-change:transform;pointer-events:none">${TEMPLATE}</div>`;
  const root = mount.querySelector("#rick");
  const q = (id) => root.querySelector("#" + id);
  const el = {
    shadow: q("r-shadow"), legL: q("r-legL"), legR: q("r-legR"), footL: q("r-footL"), footR: q("r-footR"),
    armL: q("r-armL"), handL: q("r-handL"), armR: q("r-armR"), handR: q("r-handR"), handGrip: q("r-handR-grip"),
    body: q("r-body"), head: q("r-head"), browL: q("r-browL-g"), browR: q("r-browR-g"),
    eyeL: q("r-eyeL-g"), eyeR: q("r-eyeR-g"), pupilL: q("r-pupilL-g"), pupilR: q("r-pupilR-g"),
    mouthG: q("r-mouth-g"), mouthOuter: q("r-mouth-outer"), mouthLine: q("r-mouth-outer-line"), teeth: q("r-teeth"),
    teethLine: q("r-teeth-line"), tongue: q("r-tongue"), clip: q("r-mouth-clip-path"),
    pointer: q("r-pointer"), magnifier: q("r-magnifier"),
  };

  function render(s) {
    // root placement
    const sc = s.scale ?? 1;
    const sx = (s.flip ? -sc : sc) * (s.squashX ?? 1);
    const sy = sc * (s.squashY ?? 1);
    const rot = s.spin ?? 0;
    root.style.transform = `translate(${(s.x ?? 0).toFixed(2)}px, ${(s.y ?? 0).toFixed(2)}px) rotate(${rot.toFixed(2)}deg) scale(${sx.toFixed(4)}, ${sy.toFixed(4)}) translate(-230px, -620px)`;
    root.style.opacity = String(clamp(s.opacity ?? 1));
    root.style.visibility = (s.visible ?? true) ? "visible" : "hidden";

    const bob = s.bob ?? 0;
    const hop = s.hop ?? 0;
    const walk = s.walk ?? 0;
    const phase = s.walkPhase ?? 0;
    const lift = hop * 46;
    const walkLiftL = walk * Math.max(0, Math.sin(phase)) * 16;
    const walkLiftR = walk * Math.max(0, Math.sin(phase + Math.PI)) * 16;
    const stepL = walk * Math.cos(phase) * 26;
    const stepR = walk * Math.cos(phase + Math.PI) * 26;

    // body bob & squash
    el.body.setAttribute("transform", `translate(0 ${(-bob - lift - walk * 5).toFixed(2)})`);
    // legs
    const hipY = 486 - bob - lift - walk * 5;
    el.legL.setAttribute("d", `M 198 ${hipY.toFixed(1)} L ${(178 + stepL).toFixed(1)} ${(614 - walkLiftL).toFixed(1)}`);
    el.legR.setAttribute("d", `M 262 ${hipY.toFixed(1)} L ${(284 + stepR).toFixed(1)} ${(614 - walkLiftR).toFixed(1)}`);
    el.footL.setAttribute("transform", `translate(${stepL.toFixed(1)} ${(-walkLiftL).toFixed(1)})`);
    el.footR.setAttribute("transform", `translate(${stepR.toFixed(1)} ${(-walkLiftR).toFixed(1)})`);
    // shadow shrinks while in the air
    const shScale = 1 - clamp(lift / 90) * 0.32;
    el.shadow.setAttribute("rx", (128 * shScale).toFixed(1));
    el.shadow.setAttribute("opacity", (0.2 - clamp(lift / 120) * 0.08).toFixed(3));

    // arms
    const bL = s.bendL ?? 1;
    const bR = s.bendR ?? -1;
    const aL = ik(SH_L[0], SH_L[1] - bob - lift - walk * 5, s.armL?.[0] ?? 106, (s.armL?.[1] ?? 452) - bob - lift - walk * 5, bL);
    const aR = ik(SH_R[0], SH_R[1] - bob - lift - walk * 5, s.armR?.[0] ?? 354, (s.armR?.[1] ?? 452) - bob - lift - walk * 5, bR);
    el.armL.setAttribute("d", `M ${SH_L[0]} ${(SH_L[1] - bob - lift - walk * 5).toFixed(1)} L ${aL.ex.toFixed(1)} ${aL.ey.toFixed(1)} L ${aL.tx.toFixed(1)} ${aL.ty.toFixed(1)}`);
    el.handL.setAttribute("cx", aL.tx.toFixed(1));
    el.handL.setAttribute("cy", aL.ty.toFixed(1));
    el.armR.setAttribute("d", `M ${SH_R[0]} ${(SH_R[1] - bob - lift - walk * 5).toFixed(1)} L ${aR.ex.toFixed(1)} ${aR.ey.toFixed(1)} L ${aR.tx.toFixed(1)} ${aR.ty.toFixed(1)}`);
    el.handR.setAttribute("cx", aR.tx.toFixed(1));
    el.handR.setAttribute("cy", aR.ty.toFixed(1));

    // props in the right hand (drawn under the hand, rotate around the grip)
    const pointerAmt = clamp(s.pointer ?? 0);
    el.pointer.style.display = pointerAmt > 0.02 ? "block" : "none";
    if (pointerAmt > 0.02) {
      el.pointer.setAttribute("transform", `translate(${aR.tx.toFixed(1)} ${aR.ty.toFixed(1)}) rotate(${(s.pointerAngle ?? -18).toFixed(1)}) scale(${(0.2 + 0.8 * pointerAmt).toFixed(3)})`);
    }
    const magAmt = clamp(s.magnifier ?? 0);
    el.magnifier.style.display = magAmt > 0.02 ? "block" : "none";
    if (magAmt > 0.02) {
      el.magnifier.setAttribute("transform", `translate(${aR.tx.toFixed(1)} ${aR.ty.toFixed(1)}) rotate(${(s.pointerAngle ?? -18).toFixed(1)}) scale(${(0.2 + 0.8 * magAmt).toFixed(3)})`);
    }
    // hand in front of the prop handle so the grip reads clearly
    const grip = Math.max(pointerAmt, magAmt);
    el.handGrip.setAttribute("cx", aR.tx.toFixed(1));
    el.handGrip.setAttribute("cy", aR.ty.toFixed(1));
    el.handGrip.setAttribute("opacity", grip > 0.3 ? "1" : "0");
    el.handR.setAttribute("opacity", grip > 0.3 ? "0" : "1");

    // head sits on the neck (pivot at the neck top)
    const tilt = s.tilt ?? 0;
    const lookX = s.lookX ?? 0;
    const lookY = s.lookY ?? 0;
    el.head.setAttribute("transform", `translate(${(230 + (s.headDx ?? 0)).toFixed(1)} ${(176 + (s.headDy ?? 0)).toFixed(1)}) rotate(${tilt.toFixed(2)}) scale(0.96)`);
    // brows: brow -1 = angry (V), +1 = raised
    const brow = clamp(s.brow ?? 0, -1.5, 1.5);
    const browAsym = s.browAsym ?? 0;
    const angL = -brow * 17 + browAsym * 10;
    const angR = brow * 17 - browAsym * 10;
    const raiseY = -Math.max(0, brow) * 16 + (s.browDrop ?? 0) * 8;
    el.browL.setAttribute("transform", `translate(0 ${raiseY.toFixed(1)}) rotate(${angL.toFixed(1)} -54 -36)`);
    el.browR.setAttribute("transform", `translate(0 ${raiseY.toFixed(1)}) rotate(${angR.toFixed(1)} 54 -36)`);

    // eyes
    const blink = clamp(s.blink ?? 0);
    const wide = 1 + (s.wide ?? 0) * 0.12;
    const eyeSY = (1 - blink * 0.94);
    el.eyeL.setAttribute("transform", `translate(-40 -2) scale(${(wide).toFixed(3)} ${(wide * eyeSY).toFixed(3)}) translate(40 2)`);
    el.eyeR.setAttribute("transform", `translate(40 -2) scale(${(wide).toFixed(3)} ${(wide * eyeSY).toFixed(3)}) translate(-40 2)`);
    // pupils sit inside the eye whites and shift together with the gaze (pure function of lookX/lookY)
    const lookDX = clamp(lookX, -1.1, 1.1) * 13;
    const lookDY = clamp(lookY, -1.1, 1.1) * 15;
    const pt = `translate(${lookDX.toFixed(2)} ${lookDY.toFixed(2)})`;
    el.pupilL.setAttribute("transform", pt);
    el.pupilR.setAttribute("transform", pt);

    // mouth
    const open = clamp(s.mouth ?? 0, 0, 1.2);
    const smile = s.smile ?? 1;
    const mw = 56 + 6 * smile + (s.mouthWide ?? 0) * 8;
    const corner = 2 - 8 * smile;
    const topCtrl = corner - 15 - 8 * open;
    const bottomOuter = corner + 30 + 62 * open + 10 * smile * (1 - Math.min(1, open * 1.5));
    const outer = `M ${-mw} ${corner} Q 0 ${topCtrl} ${mw} ${corner} Q 0 ${bottomOuter} ${-mw} ${corner} Z`;
    el.mouthOuter.setAttribute("d", outer);
    el.mouthLine.setAttribute("d", outer);
    el.clip.setAttribute("d", outer);
    const bottomTeeth = lerp(bottomOuter - 6, corner + 26, smooth(clamp(open * 2.0)));
    const teeth = `M ${-mw + 9} ${corner + 1} Q 0 ${topCtrl + 8} ${mw - 9} ${corner + 1} Q 0 ${bottomTeeth} ${-mw + 9} ${corner + 1} Z`;
    el.teeth.setAttribute("d", teeth);
    el.teethLine.setAttribute("d", `M 10 ${corner - 2} L 10 ${Math.min(bottomTeeth - 2, corner + 8 + 16 * (1 - open))}`);
    const tongueAmt = clamp((open - 0.28) * 2.4);
    el.tongue.setAttribute("rx", (27 * tongueAmt).toFixed(1));
    el.tongue.setAttribute("ry", (13 * tongueAmt).toFixed(1));
    el.tongue.setAttribute("cy", (corner + 32 + 36 * open).toFixed(1));
    // slight mouth offset when smirking
    el.mouthG.setAttribute("transform", `translate(${(s.mouthDx ?? 0).toFixed(1)} 62)`);
  }

  return { el: root, render };
}
