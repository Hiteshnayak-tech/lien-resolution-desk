// ACT II — FOLLOW THE MONEY (39.20 → 77.73) — dark data slate
import { clamp, inv, lerp, E, bump } from "../lib/anim.js";
import { q, qa, setHL, lifecycle, slam, applyShake, setMoney } from "./common.js";
import { icon } from "./icons.js";

/* ---------------------------------------------------------------- trail graph model */
const NODES = [
  { id: "V", x: 206, y: 330, name: "Meera Deshmukh", sub: "Fraud victim", kind: "victim" },
  { id: "CK", x: 206, y: 492, name: "Kaveri trade receipts", sub: "Clean source", kind: "clean" },
  { id: "CN", x: 206, y: 654, name: "Nimbus client receipts", sub: "Clean source", kind: "clean" },
  { id: "CARD", x: 582, y: 330, name: "Card settlement receipts", sub: "Clean source", kind: "clean" },
  { id: "KAV", x: 582, y: 492, name: "Kaveri Trading Co.", sub: "Pass-through account", kind: "pass" },
  { id: "NIM", x: 582, y: 654, name: "Nimbus Digital Services", sub: "Pass-through account", kind: "pass" },
  { id: "ROH", x: 958, y: 330, name: "Rohan Kulkarni", sub: "Receiving account", kind: "hold" },
  { id: "ORB", x: 958, y: 460, name: "Orbit Payments", sub: "Payment aggregator", kind: "ext" },
  { id: "RAW", x: 958, y: 576, name: "Raw material supplier", sub: "Supplier", kind: "ext" },
  { id: "CASH", x: 958, y: 706, name: "Cash withdrawal", sub: "ATM · leaves the banks", kind: "cash" },
  { id: "VID", x: 1334, y: 330, name: "Vidyut Components", sub: "Supplier of Rohan", kind: "ext" },
];
const NODE_BY = Object.fromEntries(NODES.map((n) => [n.id, n]));
const NW = 240;
const NH = 86;

// tone: hot | mixed | clean ; label {text, x, y, cls} optional; loop bulge for same-column edges
const EDGES = [
  { id: "T01", f: "V", t: "KAV", tone: "hot", label: { text: "₹2,50,000", x: 394, y: 400, cls: "hot" } },
  { id: "T02", f: "V", t: "NIM", tone: "hot", label: { text: "₹2,00,000", x: 366, y: 556, cls: "hot" } },
  { id: "T03", f: "CARD", t: "ROH", tone: "clean", label: { text: "₹52,450 clean", x: 770, y: 302, cls: "clean" } },
  { id: "T04", f: "CK", t: "KAV", tone: "clean", label: { text: "₹1,00,000 clean", x: 394, y: 462, cls: "clean" } },
  { id: "T05", f: "CN", t: "NIM", tone: "clean", label: { text: "₹60,000 clean", x: 394, y: 662, cls: "clean" } },
  { id: "T06", f: "ROH", t: "VID", tone: "clean" },
  { id: "T07", f: "NIM", t: "CASH", tone: "hot" },
  { id: "T08", f: "NIM", t: "KAV", tone: "hot", loop: 46 },
  { id: "T09", f: "KAV", t: "CASH", tone: "hot" },
  { id: "T10", f: "KAV", t: "NIM", tone: "hot", loop: 72 },
  { id: "T11", f: "KAV", t: "ROH", tone: "hot", label: { text: "₹1,20,000", x: 770, y: 404, cls: "hot" } },
  { id: "T12", f: "NIM", t: "ROH", tone: "mixed", label: { text: "₹65,000 traced<br/>of ₹1,25,000", x: 770, y: 560, cls: "blue" } },
  { id: "T13", f: "KAV", t: "NIM", tone: "mixed", loop: 98 },
  { id: "T14", f: "NIM", t: "ORB", tone: "hot" },
  { id: "T15", f: "KAV", t: "RAW", tone: "hot" },
];

function edgeGeom(e) {
  const a = NODE_BY[e.f];
  const b = NODE_BY[e.t];
  if (e.loop) {
    const sx = a.x + NW / 2;
    const sy = a.y + (a.y < b.y ? -18 : 18);
    const tx = b.x + NW / 2;
    const ty = b.y + (a.y < b.y ? 18 : 18) * 1;
    const ty2 = b.y + 22;
    const B = e.loop;
    return { d: `M ${sx} ${sy} C ${sx + B} ${sy}, ${tx + B} ${ty2}, ${tx} ${ty2}`, marker: "arrY" };
  }
  const sx = a.x + NW / 2;
  const sy = a.y;
  const tx = b.x - NW / 2;
  const ty = b.y;
  const dx = tx - sx;
  const c1 = sx + dx * 0.5;
  const c2 = tx - dx * 0.5;
  return { d: `M ${sx} ${sy} C ${c1} ${sy}, ${c2} ${ty}, ${tx} ${ty}`, marker: e.tone === "hot" ? "arrY" : e.tone === "mixed" ? "arrB" : "arrC" };
}

export function createMoney(ctx) {
  const { TL } = ctx;
  const w = (b, word, nth = 0, off = 0) => TL.w(b, word, nth, off);
  const t1 = TL.start("money1");
  const t2 = TL.start("money2");
  const t3 = TL.start("money3");
  const T = {
    so: w("money1", "So"), know: w("money1", "know"),
    replay: w("money1", "replay"), money: w("money1", "money", 0),
    chrono: w("money1", "Chronologically"), oldest: w("money1", "Oldest"), first: w("money1", "first"), exact: w("money1", "In"), paise: w("money1", "paise"),
    eleven: w("money2", "Eleven"), fifteen: w("money2", "Fifteen"), four: w("money2", "Four"), layers: w("money2", "layers"),
    clean: w("money2", "Clean"), spends: w("money2", "spends"), traced: w("money2", "traced"), stays: w("money2", "stays"), put: w("money2", "put"),
    mixed: w("money2", "Mixed"), split: w("money2", "split"), loops: w("money2", "Loops"), doubleCount: w("money2", "double-count"),
    cash: w("money2", "Cash"), gone: w("money2", "Gone"), held: w("money2", "held"),
    every: w("money3", "Every"), accounted: w("money3", "accounted"),
    two: w("money3", "Two"), inAccounts: w("money3", "accounts"), one: w("money3", "one"), onHold: w("money3", "hold"),
    seventy: w("money3", "Seventy"), asCash: w("money3", "cash"),
    oneOut: w("money3", "One"), outside: w("money3", "outside"),
    fourM: w("money3", "Four"), conserved: w("money3", "conserved"), explained: w("money3", "explained"), clickable: w("money3", "clickable"),
  };
  const rulesCut = 54.95; // graph → three rules

  const root = document.createElement("div");
  root.className = "scene mn-root";
  root.id = "sc-money";

  const nodeHtml = NODES.map((n) => {
    const cls = n.kind === "hold" ? " hold" : n.kind === "cash" ? " cash" : "";
    return `<div class="mn-node${cls}" data-node="${n.id}" style="left:${n.x - NW / 2}px; top:${n.y - NH / 2}px; width:${NW}px; height:${NH}px">
      <div class="nm">${n.name}</div><div class="sub">${n.sub}</div>
      ${n.kind === "hold" ? `<div style="position:absolute; right:8px; top:8px; color:var(--yellow); display:flex">${icon("lock", 17, "currentColor", 2.6)}</div>` : ""}
    </div>`;
  }).join("");
  const edgeHtml = EDGES.map((e) => {
    const g = edgeGeom(e);
    const color = e.tone === "hot" ? "#FFE14D" : e.tone === "mixed" ? "#8FBDF0" : "rgba(247,242,231,.42)";
    const wd = e.tone === "hot" ? (e.id === "T11" || e.id === "T01" || e.id === "T02" ? 3.6 : 2.4) : e.tone === "mixed" ? 3 : 2;
    return `<path class="mn-edge" data-edge="${e.id}" d="${g.d}" stroke="${color}" stroke-width="${wd}" opacity="0"/>`;
  }).join("");
  const labelHtml = EDGES.filter((e) => e.label)
    .map((e) => `<div class="mn-amount ${e.label.cls}" data-label="${e.id}" style="left:${e.label.x}px; top:${e.label.y}px; transform:translate(-50%,-50%); opacity:0">${e.label.text}</div>`)
    .join("");

  root.innerHTML = `
  <div id="mn-shake" class="abs" style="inset:0">

    <!-- ============================== MONEY 1 ============================== -->
    <div id="mn1-kicker" class="abs" style="left:96px; top:92px"><span class="kicker" style="color:rgba(247,242,231,.78)">The method · how the number is rebuilt</span></div>
    <div id="mn1-q" class="abs mn-big" style="left:96px; top:128px; width:1320px; font-size:68px; font-weight:700; color:rgba(247,242,231,.72); letter-spacing:-.02em">How do you know <span style="color:var(--yellow)">₹1,85,000</span> is right?</div>
    <div id="mn1-h" class="abs mn-big" style="left:92px; top:226px; font-size:148px; font-weight:860; white-space:nowrap"><span class="hl on-dark" id="mn1-hl"><span class="hl-fill"></span><span class="hl-text">Replay</span></span> the money.</div>

    <div id="mn1-cards" class="abs" style="left:96px; top:444px; width:1326px; height:240px">
      <div id="mn1-c1" class="mn-card" style="position:absolute; left:0; top:0; width:420px; height:232px; padding:22px 24px; border-radius:12px; background:rgba(23,35,49,.9); border:1.5px solid rgba(247,242,231,.2)">
        <div style="display:flex; justify-content:space-between; align-items:center"><span class="mn-lab">Rule 01</span><span style="width:46px;height:46px;border-radius:9px;background:var(--yellow);color:var(--ink);display:flex;align-items:center;justify-content:center">${icon("clock", 26)}</span></div>
        <div class="serif" style="font-size:38px; font-weight:800; letter-spacing:-.02em; margin-top:12px; color:var(--cream)">Chronologically</div>
        <p style="font-size:19px; line-height:1.4; color:rgba(247,242,231,.66); margin:8px 0 0">Every transfer is replayed in the order it happened. No hindsight, no cherry-picking.</p>
      </div>
      <div id="mn1-c2" class="mn-card" style="position:absolute; left:453px; top:0; width:420px; height:232px; padding:22px 24px; border-radius:12px; background:rgba(23,35,49,.9); border:1.5px solid rgba(247,242,231,.2)">
        <div style="display:flex; justify-content:space-between; align-items:center"><span class="mn-lab">Rule 02</span><span style="width:46px;height:46px;border-radius:9px;background:var(--yellow);color:var(--ink);display:flex;align-items:center;justify-content:center">${icon("arrow", 26)}</span></div>
        <div class="serif" style="font-size:38px; font-weight:800; letter-spacing:-.02em; margin-top:12px; color:var(--cream)">Oldest transfer first</div>
        <p style="font-size:19px; line-height:1.4; color:rgba(247,242,231,.66); margin:8px 0 0">Money leaves in the order it arrived. First in, first out — FIFO. Clean money goes first.</p>
      </div>
      <div id="mn1-c3" class="mn-card" style="position:absolute; left:906px; top:0; width:420px; height:232px; padding:22px 24px; border-radius:12px; background:rgba(23,35,49,.9); border:1.5px solid rgba(247,242,231,.2)">
        <div style="display:flex; justify-content:space-between; align-items:center"><span class="mn-lab">Rule 03</span><span class="chip yellow" style="font-size:17px; padding:7px 12px">₹1 = 100 paise</span></div>
        <div class="serif" style="font-size:38px; font-weight:800; letter-spacing:-.02em; margin-top:12px; color:var(--cream)">Exact paise</div>
        <p style="font-size:19px; line-height:1.4; color:rgba(247,242,231,.66); margin:8px 0 0">Whole-number arithmetic only. No rounding, no floating-point drift — every paisa lands somewhere.</p>
      </div>
    </div>

    <!-- timeline strip -->
    <div id="mn1-tl" class="abs" style="left:96px; top:730px; width:1326px; height:170px">
      <div style="display:flex; justify-content:space-between; align-items:baseline">
        <span class="mn-lab">The replay · oldest transfer → newest</span>
        <span class="mn-lab" id="mn1-tlcount">0 of 15 transfers placed</span>
      </div>
      <div id="mn1-axis" style="position:absolute; left:0; right:0; top:92px; height:3px; background:rgba(247,242,231,.25); border-radius:2px"></div>
      <div id="mn1-ticks"></div>
      <div id="mn1-playhead" style="position:absolute; top:56px; left:0; width:44px; height:44px; margin-left:-22px"></div>
    </div>

    <!-- ============================== MONEY 2A: GRAPH ============================== -->
    <div id="mn2-kicker" class="abs" style="left:96px; top:90px"><span class="kicker" style="color:rgba(247,242,231,.78)">Follow the money · case 0142</span></div>
    <div id="mn2-counters" class="abs" style="left:770px; top:82px; display:flex; gap:44px; align-items:flex-end">
      <div class="mn-counter" data-i="0"><div class="mn-big" style="font-size:66px; color:var(--yellow); line-height:.9">0</div><div class="mn-lab" style="margin-top:5px">accounts</div></div>
      <div class="mn-counter" data-i="1"><div class="mn-big" style="font-size:66px; color:var(--yellow); line-height:.9">0</div><div class="mn-lab" style="margin-top:5px">transfers</div></div>
      <div class="mn-counter" data-i="2"><div class="mn-big" style="font-size:66px; color:var(--yellow); line-height:.9">0</div><div class="mn-lab" style="margin-top:5px">layers</div></div>
    </div>

    <div id="mn2-graph" class="abs" style="inset:0">
      <svg class="abs" style="left:0; top:0" width="1920" height="1080" viewBox="0 0 1920 1080">
        <defs>
          <marker id="arrY" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#FFE14D"/></marker>
          <marker id="arrB" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#8FBDF0"/></marker>
          <marker id="arrC" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="rgba(247,242,231,.6)"/></marker>
        </defs>
        <g id="mn2-edges">${edgeHtml}</g>
      </svg>
      <div id="mn2-nodes">${nodeHtml}</div>
      <div id="mn2-labels">${labelHtml}</div>
      <div id="mn2-legend" class="mn-legend abs" style="left:96px; top:822px">
        <span><i></i>traced fraud money</span><span><i class="mix"></i>mixed: traced + clean</span><span><i class="clean"></i>clean money</span>
      </div>
      <div id="mn2-note" class="abs" style="left:96px; top:872px; width:1320px; font-size:22px; line-height:1.35; color:rgba(247,242,231,.78)">
        Rohan's traced balance arrives as <b style="color:var(--yellow)">two packets</b>: <b style="color:var(--yellow)">₹1,20,000</b> through Kaveri Trading and <b style="color:var(--yellow)">₹65,000</b> of a mixed transfer through Nimbus Digital.
      </div>
    </div>

    <!-- ============================== MONEY 2B: THREE RULES ============================== -->
    <div id="mn2b-kicker" class="abs" style="left:96px; top:92px"><span class="kicker" style="color:rgba(247,242,231,.78)">Three rules that keep it honest</span></div>

    <!-- panel A: mixed -->
    <div id="mn2b-a" class="mn-panel" style="left:96px; top:148px; width:424px; height:740px">
      <div class="pad" style="padding:24px 24px 20px">
        <div style="display:flex; justify-content:space-between; align-items:center"><span class="mn-lab">Rule 01 · Mixed funds</span><span style="width:42px;height:42px;border-radius:9px;background:rgba(143,189,240,.16);color:#8FBDF0;display:flex;align-items:center;justify-content:center">${icon("scale", 24)}</span></div>
        <div class="serif" style="font-size:36px; font-weight:800; letter-spacing:-.02em; color:var(--cream); margin-top:8px; line-height:1.04; white-space:nowrap">Mixed money splits</div>
        <div class="mono" style="font-size:12.5px; letter-spacing:.07em; color:rgba(247,242,231,.55); margin-top:8px; white-space:nowrap">T12 · NIMBUS → ROHAN · ₹1,25,000</div>
        <div style="position:relative; height:356px; margin-top:14px" id="mn2b-a-stage">
          <div id="mn2b-a-combined" style="position:absolute; left:0; top:44px; width:376px; height:82px; display:flex; border-radius:10px; overflow:hidden; border:2px solid rgba(247,242,231,.6)">
            <div style="width:52%; background:var(--yellow); color:var(--ink); display:flex; flex-direction:column; justify-content:center; padding-left:14px"><span class="mono" style="font-size:11.5px; font-weight:600">TAINTED</span><span class="serif tnum" style="font-size:29px; font-weight:820; line-height:1">₹65,000</span></div>
            <div style="width:48%; background:#cfd8e2; color:var(--ink); display:flex; flex-direction:column; justify-content:center; padding-left:14px"><span class="mono" style="font-size:11.5px; font-weight:600">CLEAN</span><span class="serif tnum" style="font-size:29px; font-weight:820; line-height:1">₹60,000</span></div>
          </div>
          <div id="mn2b-a-row1" style="position:absolute; left:0; top:118px; width:376px">
            <div style="height:66px; border-radius:10px; background:var(--yellow); color:var(--ink); display:flex; align-items:center; justify-content:space-between; padding:0 16px; border:2px solid rgba(21,25,29,.85)"><span class="mono" style="font-size:13px; font-weight:600; letter-spacing:.06em">TRACED SLICE</span><span class="serif tnum" style="font-size:31px; font-weight:830">₹65,000</span></div>
            <div style="font-size:17px; line-height:1.3; color:rgba(247,242,231,.74); margin-top:8px">Follows the fraud claim → <b style="color:var(--yellow)">part of the hold</b>.</div>
          </div>
          <div id="mn2b-a-row2" style="position:absolute; left:0; top:244px; width:376px">
            <div style="height:66px; border-radius:10px; background:#cfd8e2; color:var(--ink); display:flex; align-items:center; justify-content:space-between; padding:0 16px; border:2px solid rgba(21,25,29,.85)"><span class="mono" style="font-size:13px; font-weight:600; letter-spacing:.06em">CLEAN SLICE</span><span class="serif tnum" style="font-size:31px; font-weight:830">₹60,000</span></div>
            <div style="font-size:17px; line-height:1.3; color:rgba(247,242,231,.74); margin-top:8px">Rohan's own money → <b style="color:#dfe9f4">stays usable</b>.</div>
          </div>
        </div>
        <p style="font-size:18.5px; line-height:1.4; color:rgba(247,242,231,.64); margin:12px 0 0">One transfer, two natures. The replay follows each slice separately and never mixes them.</p>
      </div>
    </div>

    <!-- panel B: loops -->
    <div id="mn2b-b" class="mn-panel" style="left:548px; top:148px; width:424px; height:740px">
      <div class="pad" style="padding:24px 24px 20px">
        <div style="display:flex; justify-content:space-between; align-items:center"><span class="mn-lab">Rule 02 · Loops</span><span style="width:42px;height:42px;border-radius:9px;background:rgba(255,225,77,.14);color:var(--yellow);display:flex;align-items:center;justify-content:center">${icon("link", 24)}</span></div>
        <div class="serif" style="font-size:36px; font-weight:800; letter-spacing:-.02em; color:var(--cream); margin-top:8px; line-height:1.04; white-space:nowrap">No double-counting</div>
        <div class="mono" style="font-size:12.5px; letter-spacing:.07em; color:rgba(247,242,231,.55); margin-top:8px; white-space:nowrap">T08 · T10 · T13 · SAME MONEY, ROUND TRIP</div>
        <div id="mn2b-b-stage" style="position:relative; height:356px; margin-top:14px">
          <svg class="abs" style="left:0; top:0" width="376" height="330" viewBox="0 0 376 330">
            <path id="mn2b-b-p1" d="M 196 68 C 352 92, 352 238, 196 262" fill="none" stroke="#FFE14D" stroke-width="4.5" stroke-linecap="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>
            <path id="mn2b-b-p2" d="M 196 262 C 66 236, 66 94, 196 68" fill="none" stroke="#8FBDF0" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="7 7" pathLength="1" stroke-dashoffset="1"/>
          </svg>
          <div style="position:absolute; left:0; top:30px; width:198px; padding:12px 14px; border-radius:9px; background:#172331; border:1.6px solid rgba(247,242,231,.4)"><div style="font-weight:600; font-size:18px; color:var(--cream); white-space:nowrap">Nimbus Digital</div><div class="mono" style="font-size:10.5px; letter-spacing:.08em; color:rgba(247,242,231,.55); margin-top:2px">→ KAVERI · ₹95,000</div></div>
          <div style="position:absolute; left:0; top:240px; width:198px; padding:12px 14px; border-radius:9px; background:#172331; border:1.6px solid rgba(247,242,231,.4)"><div style="font-weight:600; font-size:18px; color:var(--cream); white-space:nowrap">Kaveri Trading</div><div class="mono" style="font-size:10.5px; letter-spacing:.08em; color:rgba(247,242,231,.55); margin-top:2px">→ NIMBUS · ₹80,000</div></div>
          <div id="mn2b-b-once" style="position:absolute; left:186px; top:132px; display:flex; align-items:center; gap:9px; background:var(--yellow); color:var(--ink); border:2px solid var(--ink); border-radius:8px; padding:8px 12px; font-weight:700; font-size:19px; box-shadow:5px 6px 0 rgba(0,0,0,.35); white-space:nowrap">Counted once <span class="mono" style="font-size:23px">1×</span></div>
        </div>
        <p style="font-size:18.5px; line-height:1.4; color:rgba(247,242,231,.64); margin:12px 0 0">Money that comes back is the same money, not new money. The replay tracks its place in the queue — once.</p>
      </div>
    </div>

    <!-- panel C: cash -->
    <div id="mn2b-c" class="mn-panel" style="left:1000px; top:148px; width:424px; height:740px">
      <div class="pad" style="padding:24px 24px 20px">
        <div style="display:flex; justify-content:space-between; align-items:center"><span class="mn-lab">Rule 03 · Cash</span><span style="width:42px;height:42px;border-radius:9px;background:rgba(232,106,74,.16);color:#F08A6F;display:flex;align-items:center;justify-content:center">${icon("rupee", 24)}</span></div>
        <div class="serif" style="font-size:36px; font-weight:800; letter-spacing:-.02em; color:var(--cream); margin-top:8px; line-height:1.04; white-space:nowrap">Cash is never held</div>
        <div class="mono" style="font-size:12.5px; letter-spacing:.07em; color:rgba(247,242,231,.55); margin-top:8px; white-space:nowrap">T07 + T09 · ATM WITHDRAWALS · ₹70,000</div>
        <div id="mn2b-c-stage" style="position:relative; height:356px; margin-top:14px">
          <div style="position:absolute; left:0; top:26px; width:376px; height:86px; border-radius:10px; border:1.6px dashed rgba(247,242,231,.32); background:rgba(247,242,231,.04); display:flex; align-items:center; justify-content:center; color:rgba(247,242,231,.55); font-family:'IBM Plex Mono',monospace; font-size:12.5px; letter-spacing:.12em; text-transform:uppercase">Inside the traced accounts</div>
          <svg class="abs" style="left:0; top:108px" width="376" height="170" viewBox="0 0 376 170">
            <path id="mn2b-c-path" d="M 84 8 C 190 4, 208 92, 322 130" fill="none" stroke="#F08A6F" stroke-width="4" stroke-linecap="round" stroke-dasharray="3 10" pathLength="1" stroke-dashoffset="1"/>
            <path d="M 306 118 L 326 131 L 304 142" fill="none" stroke="#F08A6F" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <div id="mn2b-c-coin" style="position:absolute; left:0; top:0; width:82px; height:82px; border-radius:50%; background:var(--yellow); border:3px solid var(--ink); display:flex; align-items:center; justify-content:center; font-family:'Fraunces Variable',Georgia,serif; font-weight:850; font-size:20px; color:var(--ink); box-shadow:0 12px 22px -10px rgba(0,0,0,.7)">₹40,000</div>
          <div id="mn2b-c-cash" style="position:absolute; left:214px; top:268px; width:162px; height:62px; border-radius:10px; border:2px solid rgba(247,242,231,.35); background:#172331; display:flex; align-items:center; justify-content:center; gap:8px; color:rgba(247,242,231,.8); font-family:'IBM Plex Mono',monospace; font-size:12.5px; letter-spacing:.1em; text-transform:uppercase; white-space:nowrap">${icon("rupee", 18)} Cash · gone</div>
          <div id="mn2b-c-stamp" style="position:absolute; left:10px; top:252px"><div class="stamp" style="font-size:25px; padding:7px 13px 5px; border-width:4px; border-radius:8px; color:#F08A6F; background:rgba(13,19,26,.7)">Never held</div></div>
        </div>
        <p style="font-size:18.5px; line-height:1.4; color:rgba(247,242,231,.64); margin:12px 0 0">Withdrawn at an ATM, cash leaves the bank's books. It still counts as traced money — it just can't be held.</p>
      </div>
    </div>

    <!-- ============================== MONEY 3: CONSERVATION ============================== -->
    <div id="mn3-kicker" class="abs" style="left:96px; top:90px"><span class="kicker" style="color:rgba(247,242,231,.78)">Conservation check · traced total</span></div>
    <div id="mn3-title" class="abs mn-big" style="left:94px; top:122px; font-size:76px; font-weight:850; white-space:nowrap">Every rupee is <span class="hl on-dark" id="mn3-hl"><span class="hl-fill"></span><span class="hl-text">accounted for.</span></span></div>

    <div id="mn3-panel" class="mn-panel" style="left:96px; top:244px; width:1356px; height:356px">
      <div class="pad" style="padding:26px 34px">
        <div style="position:absolute; left:34px; top:24px; width:350px">
          <div class="mn-lab">Traced fraud money</div>
          <div class="mn-big" style="font-size:74px; margin-top:8px; white-space:nowrap">₹4,50,000</div>
          <div class="mono" style="font-size:13.5px; letter-spacing:.04em; color:rgba(247,242,231,.6); margin-top:12px; line-height:1.5">Every paisa of the reported credits that entered these accounts.</div>
          <div class="chip yellow" style="font-size:13.5px; margin-top:14px; box-shadow:4px 5px 0 rgba(0,0,0,.35)">Nothing counted twice</div>
        </div>
        <div style="position:absolute; left:420px; top:26px; bottom:26px; width:1.5px; background:rgba(247,242,231,.16)"></div>

        <!-- row 1 -->
        <div id="mn3-r1" class="abs" style="left:452px; top:20px; width:846px">
          <div style="display:flex; justify-content:space-between; align-items:baseline">
            <span style="display:inline-flex; align-items:center; gap:10px; font-size:23px; font-weight:600; color:var(--cream)"><i style="width:14px;height:14px;border-radius:4px;background:var(--yellow);display:inline-block"></i>Still in traced accounts</span>
            <span class="mn-big" id="mn3-r1-amt" style="font-size:46px">₹2,75,000</span>
          </div>
          <div style="position:relative; height:12px; border-radius:6px; background:rgba(247,242,231,.12); margin-top:9px; overflow:hidden"><div id="mn3-r1-bar" style="position:absolute; left:0; top:0; bottom:0; width:61.1%; background:var(--yellow); border-radius:6px; transform-origin:0 50%; transform:scaleX(0)"></div></div>
          <div id="mn3-r1-sub" style="display:flex; gap:10px; align-items:center; margin-top:8px; font-size:16px; color:rgba(247,242,231,.74); white-space:nowrap"><span class="chip yellow" style="font-size:12.5px; padding:4px 9px">held at Rohan · ₹1,85,000</span><span>plus ₹90,000 traced elsewhere in the graph</span></div>
        </div>
        <!-- row 2 -->
        <div id="mn3-r2" class="abs" style="left:452px; top:130px; width:846px">
          <div style="display:flex; justify-content:space-between; align-items:baseline">
            <span style="display:inline-flex; align-items:center; gap:10px; font-size:23px; font-weight:600; color:var(--cream)"><i style="width:14px;height:14px;border-radius:4px;background:#E86A4A;display:inline-block"></i>Withdrawn as cash</span>
            <span class="mn-big" id="mn3-r2-amt" style="font-size:46px">₹70,000</span>
          </div>
          <div style="position:relative; height:12px; border-radius:6px; background:rgba(247,242,231,.12); margin-top:9px; overflow:hidden"><div id="mn3-r2-bar" style="position:absolute; left:0; top:0; bottom:0; width:15.6%; background:#E86A4A; border-radius:6px; transform-origin:0 50%; transform:scaleX(0)"></div></div>
          <div style="margin-top:8px; font-size:16px; color:rgba(247,242,231,.66)">ATM withdrawals · leaves the banking trail · never held</div>
        </div>
        <!-- row 3 -->
        <div id="mn3-r3" class="abs" style="left:452px; top:238px; width:846px">
          <div style="display:flex; justify-content:space-between; align-items:baseline">
            <span style="display:inline-flex; align-items:center; gap:10px; font-size:23px; font-weight:600; color:var(--cream)"><i style="width:14px;height:14px;border-radius:4px;background:#8FBDF0;display:inline-block"></i>Sent to outside accounts</span>
            <span class="mn-big" id="mn3-r3-amt" style="font-size:46px">₹1,05,000</span>
          </div>
          <div style="position:relative; height:12px; border-radius:6px; background:rgba(247,242,231,.12); margin-top:9px; overflow:hidden"><div id="mn3-r3-bar" style="position:absolute; left:0; top:0; bottom:0; width:23.3%; background:#8FBDF0; border-radius:6px; transform-origin:0 50%; transform:scaleX(0)"></div></div>
          <div style="margin-top:8px; font-size:16px; color:rgba(247,242,231,.66)">Left the traced books · spent outside the accounts</div>
        </div>
      </div>
    </div>

    <div id="mn3-eq" class="abs mono" style="left:96px; top:622px">
      <span style="display:inline-flex; align-items:center; gap:14px; padding:12px 20px; border-radius:9px; background:rgba(23,35,49,.9); border:1.5px solid rgba(247,242,231,.22); font-size:23px; font-weight:600; color:var(--cream); letter-spacing:.01em">₹2,75,000&nbsp;+&nbsp;₹70,000&nbsp;+&nbsp;₹1,05,000&nbsp;= <span style="color:var(--yellow)">₹4,50,000</span></span>
    </div>
    <div id="mn3-stamp" class="abs" style="left:96px; top:722px; z-index:9; transform-origin:50% 50%">
      <div class="stamp green" style="font-size:48px; padding:13px 24px 9px; border-width:5.5px; border-radius:12px; color:#8fe0ad; background:rgba(13,19,26,.55); box-shadow:inset 0 0 0 2.5px rgba(13,19,26,.4)">Conserved ✓</div>
    </div>
    <div id="mn3-chips" class="abs" style="left:96px; top:856px; display:flex; gap:12px">
      <span class="chip" id="mn3-chip1" style="background:rgba(23,35,49,.9); color:var(--cream); border-color:rgba(247,242,231,.3); font-size:15px">Explained</span>
      <span class="chip yellow" id="mn3-chip2" style="font-size:15px">Clickable in the console →</span>
    </div>

    <!-- real product shot -->
    <div id="mn3-shot" class="browser-frame mn-shot" style="left:820px; top:604px; width:632px; z-index:14">
      <div class="bar"><i></i><i></i><i></i><span>Money trail · CASE-2026-0142 · live product</span></div>
      <div style="position:relative; height:292px; overflow:hidden; background:#0e141b">
        <img src="./shots/trail-graph-kaveri.png" style="position:absolute; left:0; top:-118px; width:100%; display:block" alt="Money trail graph in the product" />
      </div>
      <div id="mn3-cursor" style="position:absolute; left:360px; top:150px; width:32px; height:36px; filter:drop-shadow(0 3px 3px rgba(0,0,0,.5))">
        <svg viewBox="0 0 24 28" width="32" height="36"><path d="M3 2 L3 22 L8.5 17 L12.5 25.5 L15.8 24 L11.8 15.8 L19 15.8 Z" fill="#FFE14D" stroke="#15191D" stroke-width="2.2" stroke-linejoin="round"/></svg>
      </div>
      <div id="mn3-click" class="abs" style="left:382px; top:170px; width:0; height:0; border-radius:50%; border:3px solid var(--yellow); opacity:0"></div>
    </div>

    <div id="mn3-shot-cap" class="abs mono" style="left:820px; top:940px; font-size:13px; letter-spacing:.09em; text-transform:uppercase; color:rgba(247,242,231,.6)">Real console screenshot · tap any account to see its packets</div>
  </div>
  `;

  const r = {
    shake: q(root, "#mn-shake"),
    // m1
    k1: q(root, "#mn1-kicker"), q1: q(root, "#mn1-q"), h1: q(root, "#mn1-h"), hl1: q(root, "#mn1-hl"),
    cards: [q(root, "#mn1-c1"), q(root, "#mn1-c2"), q(root, "#mn1-c3")],
    tl: q(root, "#mn1-tl"), ticksWrap: q(root, "#mn1-ticks"), playhead: q(root, "#mn1-playhead"), tlCount: q(root, "#mn1-tlcount"),
    // m2
    k2: q(root, "#mn2-kicker"), counters: qa(root, ".mn-counter"), graph: q(root, "#mn2-graph"), nodesWrap: q(root, "#mn2-nodes"),
    edges: qa(root, ".mn-edge"), labels: qa(root, ".mn-amount"), legend: q(root, "#mn2-legend"), note: q(root, "#mn2-note"),
    // m2b
    k2b: q(root, "#mn2b-kicker"), pa: q(root, "#mn2b-a"), pb: q(root, "#mn2b-b"), pc: q(root, "#mn2b-c"),
    aCombined: q(root, "#mn2b-a-combined"), aRow1: q(root, "#mn2b-a-row1"), aRow2: q(root, "#mn2b-a-row2"),
    bP1: q(root, "#mn2b-b-p1"), bP2: q(root, "#mn2b-b-p2"), bOnce: q(root, "#mn2b-b-once"),
    cPath: q(root, "#mn2b-c-path"), cCoin: q(root, "#mn2b-c-coin"), cCash: q(root, "#mn2b-c-cash"), cStamp: q(root, "#mn2b-c-stamp"),
    // m3
    k3: q(root, "#mn3-kicker"), title3: q(root, "#mn3-title"), hl3: q(root, "#mn3-hl"), panel3: q(root, "#mn3-panel"),
    r1: q(root, "#mn3-r1"), r2: q(root, "#mn3-r2"), r3: q(root, "#mn3-r3"), r1amt: q(root, "#mn3-r1-amt"), r2amt: q(root, "#mn3-r2-amt"), r3amt: q(root, "#mn3-r3-amt"),
    r1bar: q(root, "#mn3-r1-bar"), r2bar: q(root, "#mn3-r2-bar"), r3bar: q(root, "#mn3-r3-bar"), r1sub: q(root, "#mn3-r1-sub"),
    eq: q(root, "#mn3-eq"), stamp3: q(root, "#mn3-stamp"), chips: q(root, "#mn3-chips"), chip1: q(root, "#mn3-chip1"), chip2: q(root, "#mn3-chip2"),
    shot: q(root, "#mn3-shot"), cursor: q(root, "#mn3-cursor"), click: q(root, "#mn3-click"), shotCap: q(root, "#mn3-shot-cap"),
  };
  const nodeEls = {}; r.nodesWrap.querySelectorAll(".mn-node").forEach((el) => (nodeEls[el.dataset.node] = el));
  const edgeEls = {}, labelEls = {};
  r.edges.forEach((el) => (edgeEls[el.dataset.edge] = el));
  r.labels.forEach((el) => (labelEls[el.dataset.label] = el));

  // build timeline ticks
  const N_TICKS = 15;
  const ticks = [];
  for (let i = 0; i < N_TICKS; i++) {
    const tk = document.createElement("div");
    tk.style.cssText = "position:absolute; top:82px; width:3px; height:22px; background:rgba(247,242,231,.45); border-radius:2px; transform-origin:50% 0;";
    tk.innerHTML = `<span class="mono" style="position:absolute; top:30px; left:50%; transform:translateX(-50%); font-size:12px; color:rgba(247,242,231,.55); letter-spacing:.04em">${["09:41", "09:52", "10:04", "10:16", "10:27", "10:39", "10:50", "11:02", "11:13", "11:25", "11:36", "11:48", "12:05", "12:19", "12:40"][i]}</span>`;
    r.ticksWrap.appendChild(tk);
    ticks.push(tk);
  }
  const coin = document.createElement("div");
  coin.style.cssText = "width:44px;height:44px;border-radius:50%;background:var(--yellow);border:3px solid var(--ink);display:flex;align-items:center;justify-content:center;font:800 23px 'Fraunces Variable',Georgia,serif;color:var(--ink)";
  coin.textContent = "₹";
  r.playhead.appendChild(coin);

  const rulesIn = rulesCut + 0.05;

  function render(t) {
    applyShake(r.shake, t, [{ t: T.gone + 0.02, amp: 6 }, { t: T.conserved, amp: 9 }]);

    /* ============================== MONEY 1 ============================== */
    {
      const out = E.inOutCubic(inv(t2 - 0.34, t2 - 0.06, t)); // leave before graph
      lifecycle(r.k1, t, t1 + 0.42, t2 - 0.34, { dy: 20, dur: 0.45 });
      // question line
      {
        const pin = E.outCubic(inv(T.so - 0.05, T.so + 0.5, t));
        r.q1.style.visibility = pin > 0 && out < 1 ? "visible" : "hidden";
        r.q1.style.opacity = String(clamp(pin * 1.8) * (1 - out));
        r.q1.style.transform = `translateY(${((1 - pin) * 26).toFixed(2)}px)`;
      }
      // replay the money
      {
        const pin = inv(T.replay - 0.06, T.replay + 0.52, t);
        const e = E.outCubic(pin);
        r.h1.style.visibility = pin > 0 && out < 1 ? "visible" : "hidden";
        r.h1.style.opacity = String(clamp(pin * 2.2) * (1 - out));
        r.h1.style.transform = `translateY(${((1 - e) * 40).toFixed(2)}px) scale(${(0.94 + 0.06 * e).toFixed(4)})`;
        r.h1.style.transformOrigin = "0 60%";
      }
      setHL(r.hl1, E.outCubic(inv(T.replay + 0.02, T.replay + 0.42, t)));
      // rule cards
      const cIn = [T.chrono - 0.08, T.oldest - 0.08, T.exact - 0.1];
      r.cards.forEach((c, i) => {
        const pin = inv(cIn[i], cIn[i] + 0.46, t);
        const e = E.outBackSoft(pin);
        c.style.visibility = pin > 0 && out < 1 ? "visible" : "hidden";
        c.style.opacity = String(clamp(pin * 2.3) * (1 - out));
        c.style.transform = `translateY(${((1 - e) * 46).toFixed(2)}px) scale(${(0.93 + 0.07 * e).toFixed(4)})`;
      });
      // timeline strip
      {
        const pin = inv(T.chrono - 0.1, T.chrono + 0.4, t);
        const e = E.outCubic(pin);
        r.tl.style.visibility = pin > 0 && out < 1 ? "visible" : "hidden";
        r.tl.style.opacity = String(clamp(pin * 2) * (1 - out));
        r.tl.style.transform = `translateY(${((1 - e) * 24).toFixed(2)}px)`;
        const start = T.oldest - 0.05;
        const per = 0.105;
        let active = 0;
        ticks.forEach((tk, i) => {
          const at = start + i * per;
          const p = inv(at, at + 0.2, t);
          tk.style.left = `${2 + (i / (N_TICKS - 1)) * 98}%`;
          tk.style.opacity = String(clamp(p));
          tk.style.transform = `scaleY(${(0.3 + 0.7 * E.outBackSoft(p)).toFixed(3)})`;
          if (p > 0) active = i + 1;
        });
        r.tlCount.textContent = `${active} of 15 transfers placed`;
        const ph = inv(start, start + N_TICKS * per + 0.05, t);
        r.playhead.style.left = `${2 + ph * 98}%`;
        r.playhead.style.opacity = String(clamp(inv(start - 0.15, start, t)) * (1 - out));
        r.playhead.style.top = `${54 - Math.abs(Math.sin(ph * N_TICKS * Math.PI)) * 10}px`;
      }
    }

    /* ============================== MONEY 2A: GRAPH ============================== */
    {
      const graphIn = inv(T.eleven - 0.34, T.eleven + 0.05, t);
      const graphOut = E.inOutCubic(inv(rulesCut - 0.28, rulesCut, t));
      const gShow = graphIn > 0 && graphOut < 1;
      lifecycle(r.k2, t, t2 + 0.22, rulesCut - 0.28, { dy: 20, dur: 0.45 });
      r.graph.style.visibility = gShow ? "visible" : "hidden";
      r.graph.style.opacity = String(1 - graphOut);
      r.counters.forEach((c) => (c.style.opacity = String((gShow ? 1 : 0) * (1 - graphOut))));
      // counters
      const cTargets = [11, 15, 4];
      const cTimes = [T.eleven, T.fifteen, T.four];
      r.counters.forEach((c, i) => {
        const p = inv(cTimes[i], cTimes[i] + 0.45, t);
        const num = c.querySelector(".mn-big");
        num.textContent = String(Math.round(cTargets[i] * E.outCubic(p)));
        const s = 1 + 0.16 * Math.exp(-Math.max(0, t - cTimes[i]) * 7) * (p > 0 ? 1 : 0);
        c.style.transform = `scale(${s.toFixed(3)})`;
        c.style.transformOrigin = "0 100%";
        c.style.opacity = String(clamp(inv(cTimes[i] - 0.1, cTimes[i] + 0.15, t)) * (gShow ? 1 : 0));
      });
      // nodes appear
      const order = ["V", "CK", "CN", "CARD", "KAV", "NIM", "ROH", "ORB", "RAW", "CASH", "VID"];
      order.forEach((id, i) => {
        const at = T.eleven - 0.08 + i * 0.052;
        const p = inv(at, at + 0.34, t);
        const e = E.outBackSoft(p);
        const el = nodeEls[id];
        el.style.opacity = String(clamp(p * 2.2));
        el.style.transform = `translateY(${((1 - e) * 22).toFixed(2)}px) scale(${(0.82 + 0.18 * e).toFixed(4)})`;
        el.style.visibility = p > 0 ? "visible" : "hidden";
      });
      // edges draw
      const eStart = T.fifteen - 0.02;
      EDGES.forEach((e, i) => {
        const at = eStart + i * 0.062;
        const p = E.outCubic(inv(at, at + 0.42, t));
        const el = edgeEls[e.id];
        if (p <= 0) {
          el.style.opacity = "0";
          el.removeAttribute("marker-end");
          return;
        }
        if (p < 1) {
          el.setAttribute("pathLength", "1");
          el.style.strokeDasharray = "1";
          el.style.strokeDashoffset = String(1 - p);
          el.style.opacity = String(0.25 + 0.75 * p);
          el.removeAttribute("marker-end");
        } else {
          el.style.strokeDasharray = e.tone === "mixed" ? "7 6" : e.tone === "clean" ? "2 6" : "none";
          el.style.strokeDashoffset = "0";
          el.style.opacity = e.tone === "clean" ? "0.62" : "0.96";
          el.setAttribute("marker-end", `url(#${e.tone === "hot" ? "arrY" : e.tone === "mixed" ? "arrB" : "arrC"})`);
        }
      });
      // labels
      EDGES.filter((e) => e.label).forEach((e, i) => {
        const el = labelEls[e.id];
        const at = eStart + EDGES.indexOf(e) * 0.062 + 0.34;
        const pin = inv(at, at + 0.32, t);
        const e2 = E.outBackSoft(pin);
        // emphasis phases
        const cleanPulse = e.tone === "clean" ? Math.sin(Math.PI * clamp(inv(T.clean - 0.05, T.stays + 0.2, t))) : 0;
        const tracedPulse = e.tone !== "clean" ? Math.sin(Math.PI * clamp(inv(T.traced - 0.05, T.put + 0.45, t))) : 0;
        const holdPulse = e.id === "T11" || e.id === "T12" ? Math.sin(Math.PI * clamp(inv(T.four - 0.05, T.layers + 0.7, t))) : 0;
        el.style.opacity = String(clamp(pin * 2.2) * (1 - graphOut * 0.0));
        const sc = 0.72 + 0.28 * e2 + 0.12 * Math.max(cleanPulse, tracedPulse, holdPulse);
        el.style.transform = `translate(-50%,-50%) scale(${sc.toFixed(3)})`;
        el.style.visibility = pin > 0 ? "visible" : "hidden";
      });
      lifecycle(r.legend, t, T.fifteen + 0.45, rulesCut - 0.28, { dy: 14, dur: 0.4 });
      lifecycle(r.note, t, T.four + 0.25, rulesCut - 0.28, { dy: 18, dur: 0.45 });
    }

    /* ============================== MONEY 2B: THREE RULES ============================== */
    {
      const ruleOut = E.inOutCubic(inv(t3 - 0.34, t3 - 0.06, t));
      lifecycle(r.k2b, t, rulesIn, t3 - 0.34, { dy: 20, dur: 0.42 });
      const panelIn = (el, at) => {
        const pin = inv(at, at + 0.5, t);
        const e = E.outBackSoft(pin);
        el.style.visibility = pin > 0 && ruleOut < 1 ? "visible" : "hidden";
        el.style.opacity = String(clamp(pin * 2.2) * (1 - ruleOut));
        el.style.transform = `translateY(${((1 - e) * 60).toFixed(2)}px) scale(${(0.95 + 0.05 * e).toFixed(4)})`;
      };
      panelIn(r.pa, T.mixed - 0.12);
      panelIn(r.pb, T.loops - 0.12);
      panelIn(r.pc, T.cash - 0.1);

      // A: combined bar splits into two stacked rows
      {
        const splitAt = T.split - 0.05;
        const sp = E.inOutCubic(inv(splitAt, splitAt + 0.5, t));
        const pin = inv(T.mixed + 0.05, T.mixed + 0.45, t);
        r.aCombined.style.opacity = String(clamp(pin * 2) * (1 - sp));
        r.aCombined.style.transform = `translateY(${(-sp * 26).toFixed(1)}px) scale(${(1 - 0.06 * sp).toFixed(3)})`;
        const r1p = inv(splitAt + 0.08, splitAt + 0.5, t);
        const r2p = inv(splitAt + 0.2, splitAt + 0.62, t);
        r.aRow1.style.opacity = String(clamp(r1p * 2));
        r.aRow1.style.transform = `translateY(${((1 - E.outBackSoft(r1p)) * 26).toFixed(1)}px)`;
        r.aRow2.style.opacity = String(clamp(r2p * 2));
        r.aRow2.style.transform = `translateY(${((1 - E.outBackSoft(r2p)) * 26).toFixed(1)}px)`;
        r.aRow1.style.visibility = r1p > 0 ? "visible" : "hidden";
        r.aRow2.style.visibility = r2p > 0 ? "visible" : "hidden";
      }
      // B: loop paths & "counted once"
      {
        const p1 = E.outCubic(inv(T.loops + 0.05, T.loops + 0.55, t));
        const p2 = E.outCubic(inv(T.loops + 0.3, T.loops + 0.8, t));
        r.bP1.setAttribute("stroke-dashoffset", String(1 - p1));
        r.bP2.setAttribute("stroke-dashoffset", String(1 - p2));
        const once = inv(T.doubleCount - 0.15, T.doubleCount + 0.15, t);
        const e = E.outBackSoft(once);
        r.bOnce.style.opacity = String(clamp(once * 2.2));
        r.bOnce.style.transform = `scale(${(0.6 + 0.4 * e).toFixed(3)}) rotate(-3deg)`;
        r.bOnce.style.visibility = once > 0 ? "visible" : "hidden";
      }
      // C: coin rolls out, cash bucket, stamp
      {
        const p = E.inOutCubic(inv(T.cash + 0.2, T.gone + 0.12, t));
        const x = lerp(86, 300, p);
        const y = lerp(62, 244, p) - Math.sin(Math.PI * p) * 30;
        r.cCoin.style.transform = `translate(${(x - 41).toFixed(1)}px, ${(y - 41).toFixed(1)}px) rotate(${(p * 260).toFixed(1)}deg)`;
        r.cCoin.style.opacity = String(clamp(inv(T.cash + 0.12, T.cash + 0.35, t)));
        r.cPath.setAttribute("stroke-dashoffset", String(1 - E.outCubic(inv(T.cash + 0.15, T.gone + 0.1, t))));
        const landed = inv(T.gone + 0.02, T.gone + 0.3, t);
        r.cCash.style.borderColor = landed > 0 ? "rgba(240,138,111,.85)" : "rgba(247,242,231,.35)";
        r.cCash.style.background = landed > 0 ? "rgba(232,106,74,.16)" : "#172331";
        slam(r.cStamp, t, T.held - 0.05, { rot: -5, from: 1.9, dur: 0.2 });
      }
    }

    /* ============================== MONEY 3: CONSERVATION ============================== */
    {
      lifecycle(r.k3, t, t3 + 0.12, Infinity, { dy: 20, dur: 0.42 });
      lifecycle(r.title3, t, t3 + 0.2, Infinity, { dy: 34, dur: 0.5 });
      setHL(r.hl3, E.outCubic(inv(T.accounted - 0.04, T.accounted + 0.48, t)));
      {
        const pin = inv(T.two - 0.4, T.two + 0.12, t);
        const e = E.outCubic(pin);
        r.panel3.style.visibility = pin > 0 ? "visible" : "hidden";
        r.panel3.style.opacity = String(clamp(pin * 2.2));
        r.panel3.style.transform = `translateY(${((1 - e) * 54).toFixed(2)}px)`;
      }
      // rows
      const rows = [
        { el: r.r1, amt: r.r1amt, bar: r.r1bar, t0: T.two - 0.02, t1: T.inAccounts + 0.45, val: 275000, barT: T.two + 0.2 },
        { el: r.r2, amt: r.r2amt, bar: r.r2bar, t0: T.seventy - 0.02, t1: T.asCash + 0.35, val: 70000, barT: T.seventy + 0.2 },
        { el: r.r3, amt: r.r3amt, bar: r.r3bar, t0: T.oneOut - 0.02, t1: T.outside + 0.5, val: 105000, barT: T.oneOut + 0.2 },
      ];
      rows.forEach((row) => {
        const pin = inv(row.t0, row.t0 + 0.42, t);
        const e = E.outBackSoft(pin);
        row.el.style.opacity = String(clamp(pin * 2.3));
        row.el.style.transform = `translateX(${((1 - e) * -26).toFixed(2)}px)`;
        row.el.style.visibility = pin > 0 ? "visible" : "hidden";
        setMoney(row.amt, Math.round(row.val * E.outCubic(inv(row.t0 + 0.04, row.t1, t))));
        row.bar.style.transform = `scaleX(${E.outCubic(inv(row.barT, row.barT + 0.75, t)).toFixed(4)})`;
      });
      {
        const pin = E.outBackSoft(inv(T.one + 0.05, T.one + 0.4, t));
        r.r1sub.style.opacity = String(clamp(inv(T.one, T.one + 0.25, t)));
        r.r1sub.style.transform = `translateY(${((1 - pin) * 12).toFixed(1)}px)`;
      }
      // equation, stamp, chips
      {
        const pin = inv(T.fourM - 0.08, T.fourM + 0.42, t);
        const e = E.outBackSoft(pin);
        r.eq.style.opacity = String(clamp(pin * 2.2));
        r.eq.style.transform = `translateY(${((1 - e) * 22).toFixed(2)}px) scale(${(0.9 + 0.1 * e).toFixed(3)})`;
        r.eq.style.transformOrigin = "0 50%";
        r.eq.style.visibility = pin > 0 ? "visible" : "hidden";
      }
      slam(r.stamp3, t, T.conserved - 0.02, { rot: -4, from: 2.0, dur: 0.2 });
      {
        const pin = inv(T.explained - 0.05, T.explained + 0.3, t);
        const e = E.outBackSoft(pin);
        r.chips.style.visibility = pin > 0 ? "visible" : "hidden";
        r.chip1.style.opacity = String(clamp(pin * 2.4));
        r.chip1.style.display = "inline-flex";
        r.chip1.style.transform = `scale(${(0.6 + 0.4 * e).toFixed(3)})`;
        const p2 = inv(T.clickable - 0.05, T.clickable + 0.3, t);
        r.chip2.style.opacity = String(clamp(p2 * 2.4));
        r.chip2.style.transform = `scale(${(0.6 + 0.4 * E.outBackSoft(p2)).toFixed(3)})`;
      }
      // product screenshot
      {
        const pin = inv(T.clickable - 0.02, T.clickable + 0.5, t);
        const e = E.outBackSoft(pin);
        r.shot.style.visibility = pin > 0 ? "visible" : "hidden";
        r.shot.style.opacity = String(clamp(pin * 2.2));
        r.shot.style.transform = `translateY(${((1 - e) * 90).toFixed(2)}px) scale(${(0.82 + 0.18 * e).toFixed(4)}) rotate(${lerp(4, 1.2, e).toFixed(2)}deg)`;
        r.shot.style.transformOrigin = "40% 30%";
        const cp = inv(T.clickable + 0.12, T.clickable + 0.5, t);
        r.cursor.style.opacity = String(clamp(cp));
        r.cursor.style.transform = `translate(${((1 - E.outCubic(cp)) * 40).toFixed(1)}px, ${((1 - E.outCubic(cp)) * 26).toFixed(1)}px)`;
        const cl = bump(t, T.clickable + 0.32, T.clickable + 0.78, 0.16);
        r.click.style.opacity = String(cl * 0.9);
        const sz = 10 + 58 * inv(T.clickable + 0.32, T.clickable + 0.62, t);
        r.click.style.width = `${sz.toFixed(1)}px`;
        r.click.style.height = `${sz.toFixed(1)}px`;
        r.click.style.left = `${384 - sz / 2}px`;
        r.click.style.top = `${172 - sz / 2}px`;
        lifecycle(r.shotCap, t, T.clickable + 0.3, Infinity, { dy: 12, dur: 0.4 });
      }
    }
  }

  return { root, render };
}
