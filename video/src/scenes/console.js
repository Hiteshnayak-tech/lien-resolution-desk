// ACT IV — TWO PAIRS OF EYES (109.00 → 130.97) — light console spread
import { clamp, inv, lerp, E, bump } from "../lib/anim.js";
import { q, qa, setHL, lifecycle, slam, applyShake } from "./common.js";
import { icon } from "./icons.js";

export function createConsole(ctx) {
  const { TL } = ctx;
  const w = (b, word, nth = 0, off = 0) => TL.w(b, word, nth, off);
  const t1 = TL.start("console1");
  const t2 = TL.start("console2");
  const t3 = TL.start("console3");
  const tEnd = TL.end("console3");
  const T = {
    inC: w("console1", "In"), consoleW: w("console1", "console"), analyst: w("console1", "analyst"), recommends: w("console1", "recommends"),
    release: w("console1", "release"), partial: w("console1", "partial"), release2: w("console1", "release", 1), cont: w("console1", "continue", 0), hold1: w("console1", "hold", 2), or: w("console1", "or"), escalate: w("console1", "escalate"),
    but: w("console2", "But"), cant: w("console2", "can't"), approve: w("console2", "approve"), their: w("console2", "their"), own: w("console2", "own"), call: w("console2", "call"),
    a2: w("console2", "A", 1), different: w("console2", "different"), approver: w("console2", "approver"), signs: w("console2", "signs"), off: w("console2", "off"),
    or2: w("console2", "or", 2), sends: w("console2", "sends"), back: w("console2", "back"), note: w("console2", "note"),
    police: w("console3", "Police"), see: w("console3", "see"), only: w("console3", "only"), shared: w("console3", "shared"), cases: w("console3", "cases"),
    and3: w("console3", "and", 2), can3: w("console3", "can"), direct: w("console3", "direct"), hold3: w("console3", "hold"), cont3: w("console3", "continue", 0),
    every: w("console3", "Every"), move: w("console3", "move"), hits: w("console3", "hits"), shared2: w("console3", "shared", 1), timeline: w("console3", "timeline"),
    andB: w("console3", "and", 4), an: w("console3", "an"), appendOnly: w("console3", "append-only"), hashChained: w("console3", "hash-chained"), audit: w("console3", "audit"), log: w("console3", "log"),
    nobody: w("console3", "Nobody"), quietly: w("console3", "quietly"), edits: w("console3", "edits"), history: w("console3", "history"),
  };
  const o1 = t2 - 0.12;
  const o2 = t3 - 0.12;
  const o3a = T.every - 0.2; // police layout -> record layout inside console3

  const root = document.createElement("div");
  root.className = "scene";
  root.id = "sc-console";
  root.innerHTML = `
  <div id="cs-shake" class="abs" style="inset:0">

    <!-- ============================== CONSOLE 1 ============================== -->
    <div id="cs1-kicker" class="abs" style="left:96px; top:94px"><span class="kicker">Inside the console · analyst view</span></div>
    <div id="cs1-h" class="abs serif" style="left:94px; top:126px; width:1330px; font-size:80px; font-weight:860; letter-spacing:-.033em; line-height:1.0; white-space:nowrap">One analyst <span class="hl" id="cs1-hl"><span class="hl-fill"></span><span class="hl-text">recommends.</span></span></div>

    <div id="cs1-analyst" class="sheet cs-person" style="left:96px; top:268px; width:592px; height:204px; transform-origin:20% 60%">
      <div class="tape" style="left:-20px; top:-13px; transform:rotate(-8deg)"></div>
      <div class="pad" style="padding:22px 24px; display:flex; gap:18px; align-items:center">
        <div class="cs-avatar" style="width:88px;height:88px;font-size:34px;background:var(--blue-soft);color:var(--blue)">AS</div>
        <div style="min-width:0">
          <div class="mono" style="font-size:12.5px; font-weight:600; letter-spacing:.15em; opacity:.62">BANK ANALYST · FRAUD RISK</div>
          <div class="serif" style="font-size:40px; font-weight:840; letter-spacing:-.02em; line-height:1.05; margin-top:3px">Aditi Sen</div>
          <div style="font-size:19px; line-height:1.34; color:var(--muted); margin-top:6px">Reads the proof. Checks the money trail. Recommends an outcome — with a reason Rohan will read.</div>
        </div>
      </div>
    </div>

    <div id="cs1-shot" class="browser-frame" style="left:96px; top:500px; width:592px">
      <div class="bar"><i></i><i></i><i></i><span>Review queue · Sahyadri Cooperative Bank</span></div>
      <div style="position:relative; height:372px; overflow:hidden; background:#f2ede2">
        <img src="./shots/queue-aditi.png" style="position:absolute; left:0; top:-98px; width:100%; display:block" alt="Analyst review queue" />
      </div>
    </div>

    <!-- outcomes stack -->
    <div id="cs1-outcomes" class="abs" style="left:736px; top:262px; width:690px; height:640px">
      <div class="cs1-out" data-i="0" style="position:absolute; left:0; top:0; width:684px; height:126px; border-radius:12px; background:var(--card); border:1.6px solid rgba(21,25,29,.9); border-left:10px solid var(--green); box-shadow:7px 8px 0 rgba(21,25,29,.9); display:flex; align-items:center; gap:18px; padding:0 24px; transform-origin:0 50%">
        <span style="width:56px;height:56px;border-radius:50%;background:var(--green-soft);color:var(--green);display:flex;align-items:center;justify-content:center;flex:none">${icon("check", 30)}</span>
        <div style="flex:1"><div class="serif" style="font-size:40px; font-weight:840; letter-spacing:-.02em; line-height:1.05">Release in full</div><div style="font-size:18.5px; color:var(--muted); margin-top:4px">Proof answers the complaint → let Rohan use the whole amount.</div></div>
        <span class="mono" style="font-size:12.5px; font-weight:600; letter-spacing:.12em; opacity:.5">01</span>
      </div>
      <div class="cs1-out" data-i="1" style="position:absolute; left:0; top:148px; width:684px; height:126px; border-radius:12px; background:var(--card); border:1.6px solid rgba(21,25,29,.9); border-left:10px solid var(--teal); box-shadow:7px 8px 0 rgba(21,25,29,.9); display:flex; align-items:center; gap:18px; padding:0 24px; transform-origin:0 50%">
        <span style="width:56px;height:56px;border-radius:50%;background:#d4ece9;color:var(--teal);display:flex;align-items:center;justify-content:center;flex:none">${icon("scale", 30)}</span>
        <div style="flex:1"><div class="serif" style="font-size:40px; font-weight:840; letter-spacing:-.02em; line-height:1.05">Partial release</div><div style="font-size:18.5px; color:var(--muted); margin-top:4px">Part of the proof checks out → release that part, keep the rest held.</div></div>
        <span class="mono" style="font-size:12.5px; font-weight:600; letter-spacing:.12em; opacity:.5">02</span>
      </div>
      <div class="cs1-out" data-i="2" style="position:absolute; left:0; top:296px; width:684px; height:126px; border-radius:12px; background:var(--card); border:1.6px solid rgba(21,25,29,.9); border-left:10px solid var(--yellow-deep); box-shadow:7px 8px 0 rgba(21,25,29,.9); display:flex; align-items:center; gap:18px; padding:0 24px; transform-origin:0 50%">
        <span style="width:56px;height:56px;border-radius:50%;background:#fbeec4;color:#8a5a0b;display:flex;align-items:center;justify-content:center;flex:none">${icon("clock", 30)}</span>
        <div style="flex:1"><div class="serif" style="font-size:40px; font-weight:840; letter-spacing:-.02em; line-height:1.05">Continue hold</div><div style="font-size:18.5px; color:var(--muted); margin-top:4px">Proof is missing or unclear → keep the traced money held for now.</div></div>
        <span class="mono" style="font-size:12.5px; font-weight:600; letter-spacing:.12em; opacity:.5">03</span>
      </div>
      <div class="cs1-out" data-i="3" style="position:absolute; left:0; top:444px; width:684px; height:126px; border-radius:12px; background:var(--card); border:1.6px solid rgba(21,25,29,.9); border-left:10px solid var(--red); box-shadow:7px 8px 0 rgba(21,25,29,.9); display:flex; align-items:center; gap:18px; padding:0 24px; transform-origin:0 50%">
        <span style="width:56px;height:56px;border-radius:50%;background:var(--red-soft);color:var(--red);display:flex;align-items:center;justify-content:center;flex:none">${icon("shield", 30)}</span>
        <div style="flex:1"><div class="serif" style="font-size:40px; font-weight:840; letter-spacing:-.02em; line-height:1.05">Escalate to police</div><div style="font-size:18.5px; color:var(--muted); margin-top:4px">Signs of a wider fraud → keep the hold and flag the case for the police unit.</div></div>
        <span class="mono" style="font-size:12.5px; font-weight:600; letter-spacing:.12em; opacity:.5">04</span>
      </div>
      <div id="cs1-note" class="abs" style="left:2px; top:600px; display:flex; align-items:center; gap:10px; font-size:21px; color:var(--muted)">
        <span style="color:var(--blue)">${icon("info", 24)}</span><span>A <b style="color:var(--ink)">recommendation</b> — it changes nothing until an approver signs off.</span>
      </div>
    </div>

    <!-- ============================== CONSOLE 2 ============================== -->
    <div id="cs2-kicker" class="abs" style="left:96px; top:94px"><span class="kicker">The rule that stops a rubber stamp</span></div>
    <div id="cs2-h" class="abs serif" style="left:94px; top:124px; width:1330px; font-size:76px; font-weight:860; letter-spacing:-.032em; line-height:1.0; white-space:nowrap">They <span class="hl red" id="cs2-hl"><span class="hl-fill"></span><span class="hl-text">can't approve</span></span> their own call.</div>

    <div id="cs2-aditi" class="sheet cs-person" style="left:96px; top:372px; width:396px; height:262px; transform-origin:50% 60%">
      <div class="pad" style="padding:22px 24px; display:flex; flex-direction:column">
        <div style="display:flex; gap:14px; align-items:center">
          <div class="cs-avatar" style="background:var(--blue-soft); color:var(--blue)">AS</div>
          <div><div class="serif" style="font-size:35px; font-weight:840; letter-spacing:-.015em">Aditi Sen</div><div class="mono" style="font-size:12.5px; letter-spacing:.13em; opacity:.62; margin-top:2px">BANK ANALYST</div></div>
        </div>
        <div style="margin-top:18px; font-size:21px; line-height:1.36; color:var(--muted)">Reviews the file and submits the recommendation.</div>
        <div style="margin-top:auto; display:flex; gap:8px"><span class="chip blue" style="font-size:13.5px">Recommends</span><span class="chip" style="font-size:13.5px; border-style:dashed">may not approve</span></div>
      </div>
    </div>

    <div id="cs2-vikram" class="sheet cs-person" style="left:944px; top:372px; width:392px; height:262px; transform-origin:50% 60%">
      <div class="pad" style="padding:22px 24px; display:flex; flex-direction:column">
        <div style="display:flex; gap:14px; align-items:center">
          <div class="cs-avatar" style="background:#f9e3c8; color:#93470c">VI</div>
          <div><div class="serif" style="font-size:35px; font-weight:830; letter-spacing:-.015em">Vikram Iyer</div><div class="mono" style="font-size:12.5px; letter-spacing:.13em; opacity:.62; margin-top:2px">BANK APPROVER</div></div>
        </div>
        <div style="margin-top:18px; font-size:21px; line-height:1.36; color:var(--muted)">A different person. Approves — or returns it with a note.</div>
        <div style="margin-top:auto; display:flex; gap:8px"><span class="chip" style="font-size:13.5px; background:var(--green-soft); border-color:var(--green); color:#154c35">Approves / returns</span><span class="chip yellow" style="font-size:13.5px">≠ Aditi</span></div>
      </div>
    </div>

    <!-- self-approval block stamp -->
    <div id="cs2-block" class="abs" style="left:506px; top:292px; width:428px; text-align:center; transform-origin:50% 50%">
      <div class="stamp" style="font-size:46px; padding:13px 20px 9px; border-width:6px; border-radius:12px; white-space:normal; line-height:1.02; flex-direction:column; gap:2px; transform:rotate(-4deg)">Self-approval<br/><span style="font-size:46px">blocked</span></div>
    </div>

    <!-- flow arrows -->
    <svg id="cs2-flow" class="abs" style="left:0; top:0; overflow:visible" width="1920" height="1080" viewBox="0 0 1920 1080">
      <path id="cs2-pipe" d="M 498 502 L 936 502" fill="none" stroke="#15191D" stroke-width="6" stroke-linecap="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>
      <path id="cs2-pipe-head" d="M 916 486 L 940 502 L 916 518" fill="none" stroke="#15191D" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" opacity="0"/>
      <path id="cs2-selfloop" d="M 492 396 C 590 300, 300 286, 292 360" fill="none" stroke="#C33F29" stroke-width="5.5" stroke-linecap="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" opacity="0"/>
    </svg>
    <div id="cs2-diff" class="abs" style="left:530px; top:516px"><span class="chip yellow" style="font-size:18px; box-shadow:4px 5px 0 var(--ink)">Different person · signs off</span></div>
    <div id="cs2-ok" class="abs" style="left:1064px; top:634px; z-index:8; transform-origin:50% 50%">
      <div class="stamp green" style="font-size:42px; padding:10px 20px 7px; border-width:5px; border-radius:11px; background:rgba(251,248,241,.95)">Approved ✓</div>
    </div>

    <div id="cs2-note" class="sheet" style="left:452px; top:690px; width:588px; height:172px; background:var(--card); transform-origin:80% 50%">
      <div class="pad" style="padding:18px 22px">
        <div style="display:flex; justify-content:space-between; align-items:center">
          <span class="mono" style="font-size:12.5px; font-weight:600; letter-spacing:.14em; color:var(--red)">RETURNED TO ANALYST · NOT A DECISION</span>
          <span style="color:var(--red)">${icon("arrow", 22)}</span>
        </div>
        <div class="serif" style="font-size:29px; font-weight:800; letter-spacing:-.015em; margin-top:4px; white-space:nowrap">Vikram sends it back — with a note.</div>
        <div style="margin-top:10px; padding:10px 14px; border-radius:8px; background:var(--paper); border:1.4px dashed rgba(21,25,29,.4); font-size:19px; line-height:1.32; white-space:nowrap">“Cite the delivery date in the reason before I approve.”</div>
      </div>
    </div>
    <div id="cs2-foot" class="abs" style="left:96px; top:882px; display:flex; align-items:center; gap:10px; font-size:21px; color:var(--muted)">
      <span style="color:var(--blue)">${icon("users", 26)}</span><span>Two different people on every decision. The API enforces it, not just the screen.</span>
    </div>

    <!-- ============================== CONSOLE 3A: POLICE ============================== -->
    <div id="cs3a-kicker" class="abs" style="left:96px; top:94px"><span class="kicker">Police liaison · scoped by unit</span></div>
    <div id="cs3a-h" class="abs serif" style="left:94px; top:126px; width:720px; font-size:74px; font-weight:860; letter-spacing:-.032em; line-height:1.0">Police see only <span class="hl" id="cs3a-hl"><span class="hl-fill"></span><span class="hl-text">shared cases.</span></span></div>
    <div id="cs3a-sub" class="abs serif" style="left:96px; top:400px; width:690px; font-size:46px; font-weight:640; line-height:1.14; letter-spacing:-.02em; color:var(--ink)">…and can <span class="hl" id="cs3a-hl2"><span class="hl-fill"></span><span class="hl-text">direct a hold to continue</span></span>.</div>
    <div id="cs3a-list" class="abs" style="left:96px; top:606px; width:690px; display:flex; flex-direction:column; gap:12px">
      <div class="cs3a-item" data-i="0" style="display:flex; align-items:center; gap:12px; font-size:22px; font-weight:500; color:var(--muted)"><span style="width:30px;height:30px;border-radius:50%;background:var(--green-soft);color:var(--green);display:flex;align-items:center;justify-content:center;flex:none">${icon("check", 17, "currentColor", 3)}</span>Pune Cyber Crime Cell sees the 3 cases shared with it</div>
      <div class="cs3a-item" data-i="1" style="display:flex; align-items:center; gap:12px; font-size:22px; font-weight:500; color:var(--muted)"><span style="width:30px;height:30px;border-radius:50%;background:var(--red-soft);color:var(--red);display:flex;align-items:center;justify-content:center;flex:none">${icon("lock", 16)}</span>Cases from other units never appear — and fail closed</div>
      <div class="cs3a-item" data-i="2" style="display:flex; align-items:center; gap:12px; font-size:22px; font-weight:500; color:var(--muted)"><span style="width:30px;height:30px;border-radius:50%;background:var(--yellow);color:var(--ink);display:flex;align-items:center;justify-content:center;flex:none">${icon("gavel", 17)}</span>A direction never extends a hold past 365 days</div>
    </div>
    <div id="cs3a-shot" class="browser-frame" style="left:820px; top:156px; width:620px">
      <div class="bar"><i></i><i></i><i></i><span>Shared case · police direction</span></div>
      <div style="position:relative; height:432px; overflow:hidden; background:#f2ede2">
        <img src="./shots/police-panel.png" style="position:absolute; left:0; top:0; width:100%; display:block" alt="Police direction panel" />
      </div>
    </div>
    <div id="cs3a-cap" class="abs mono" style="left:820px; top:664px; width:580px; font-size:13.5px; line-height:1.45; letter-spacing:.09em; text-transform:uppercase; color:var(--muted)">Real console screenshot · Inspector Kavita Deshmukh · Pune Cyber Crime Cell</div>

    <!-- ============================== CONSOLE 3B: TIMELINE + AUDIT ============================== -->
    <div id="cs3b-kicker" class="abs" style="left:96px; top:92px"><span class="kicker">Every move is recorded</span></div>
    <div id="cs3b-h" class="abs serif" style="left:94px; top:122px; width:1330px; font-size:66px; font-weight:860; letter-spacing:-.03em; line-height:1.0; white-space:nowrap">Shared timeline. <span class="hl on-dark" id="cs3b-hl" style="color:var(--ink)"><span class="hl-fill"></span><span class="hl-text">Append-only</span></span> audit.</div>

    <div id="cs3b-tl" class="browser-frame" style="left:96px; top:226px; width:628px">
      <div class="bar"><i></i><i></i><i></i><span>Shared timeline · CASE-2026-0142</span></div>
      <div style="position:relative; height:368px; overflow:hidden; background:#f2ede2">
        <img src="./shots/case-timeline.png" style="position:absolute; left:0; top:-34px; width:100%; display:block" alt="Shared case timeline" />
      </div>
    </div>
    <div id="cs3b-audit" class="browser-frame" style="left:760px; top:226px; width:628px">
      <div class="bar"><i></i><i></i><i></i><span>Audit log · hash chain intact</span></div>
      <div style="position:relative; height:368px; overflow:hidden; background:#f2ede2">
        <img src="./shots/audit-global.png" style="position:absolute; left:0; top:-24px; width:100%; display:block" alt="Hash-chained audit log" />
      </div>
    </div>

    <div id="cs3b-chainlabel" class="abs mono" style="left:96px; top:662px; font-size:13.5px; font-weight:600; letter-spacing:.15em; text-transform:uppercase; color:var(--muted)">Every entry stores the previous entry's hash</div>
    <div id="cs3b-chain" class="abs" style="left:96px; top:704px; width:1140px; height:126px"></div>
    <div id="cs3b-stamp" class="abs" style="left:948px; top:838px; z-index:9; transform-origin:50% 50%">
      <div class="stamp blue" style="font-size:36px; padding:9px 18px 6px; border-width:5px; border-radius:10px; background:rgba(251,248,241,.92)">Nobody edits history</div>
    </div>
  </div>
  `;

  // build hash chain blocks
  const chainWrap = q(root, "#cs3b-chain");
  const CHAIN = [
    { label: "BLOCK 01 · GENESIS", hash: "a91c4f3e…07bd", icon: "lock" },
    { label: "BLOCK 02 · UPLOAD", hash: "4e0b77a2…c93f", icon: "file" },
    { label: "BLOCK 03 · RECOMMEND", hash: "b83d1e5c…2a10", icon: "gavel" },
    { label: "BLOCK 04 · DECISION", hash: "7f2a90d4…e6b8", icon: "check" },
  ];
  const blocks = CHAIN.map((b, i) => {
    const el = document.createElement("div");
    el.className = "cs-chain-block";
    el.style.left = `${i * 284}px`;
    el.style.top = "0px";
    el.innerHTML = `<div style="display:flex; justify-content:space-between; align-items:center; gap:6px; white-space:nowrap"><span style="font-size:11px; letter-spacing:.11em; color:rgba(247,242,231,.68)">${b.label}</span><span style="color:var(--yellow); display:flex; flex:none">${icon(b.icon, 16)}</span></div>
      <div class="hh" style="margin-top:10px; white-space:nowrap">${b.hash}</div>
      <div class="mono" style="font-size:10px; letter-spacing:.1em; color:rgba(247,242,231,.46); margin-top:9px; white-space:nowrap">HASH → NEXT BLOCK</div>`;
    chainWrap.appendChild(el);
    return el;
  });
  const links = [0, 1, 2].map((i) => {
    const el = document.createElement("div");
    el.className = "cs-chain-link";
    el.style.left = `${i * 284 + 251}px`;
    el.style.top = "54px";
    el.style.width = "30px";
    chainWrap.appendChild(el);
    return el;
  });

  const r = {
    shake: q(root, "#cs-shake"),
    // c1
    k1: q(root, "#cs1-kicker"), h1: q(root, "#cs1-h"), hl1: q(root, "#cs1-hl"), analyst: q(root, "#cs1-analyst"), shot1: q(root, "#cs1-shot"),
    outs: qa(root, ".cs1-out"), note1: q(root, "#cs1-note"),
    // c2
    k2: q(root, "#cs2-kicker"), h2: q(root, "#cs2-h"), hl2: q(root, "#cs2-hl"), aditi: q(root, "#cs2-aditi"), vikram: q(root, "#cs2-vikram"),
    block: q(root, "#cs2-block"), pipe: q(root, "#cs2-pipe"), pipeHead: q(root, "#cs2-pipe-head"), selfloop: q(root, "#cs2-selfloop"),
    diff: q(root, "#cs2-diff"), ok: q(root, "#cs2-ok"), note: q(root, "#cs2-note"), foot: q(root, "#cs2-foot"),
    // c3a
    k3a: q(root, "#cs3a-kicker"), h3a: q(root, "#cs3a-h"), hl3a: q(root, "#cs3a-hl"), sub3a: q(root, "#cs3a-sub"), hl3a2: q(root, "#cs3a-hl2"),
    list3a: qa(root, ".cs3a-item"), shot3a: q(root, "#cs3a-shot"), cap3a: q(root, "#cs3a-cap"),
    // c3b
    k3b: q(root, "#cs3b-kicker"), h3b: q(root, "#cs3b-h"), hl3b: q(root, "#cs3b-hl"), tl: q(root, "#cs3b-tl"), audit: q(root, "#cs3b-audit"),
    chainLabel: q(root, "#cs3b-chainlabel"), chainWrap, blocks, links, stamp: q(root, "#cs3b-stamp"),
  };

  function render(t) {
    applyShake(r.shake, t, [
      { t: T.cant + 0.08, amp: 11 },
      { t: T.signs + 0.1, amp: 7 },
      { t: T.nobody - 0.04, amp: 11 },
    ]);

    /* ============================== CONSOLE 1 ============================== */
    {
      const out = E.inOutCubic(inv(o1 - 0.24, o1, t));
      lifecycle(r.k1, t, t1 + 1.06, o1 - 0.24, { dy: 22, dur: 0.42 });
      lifecycle(r.h1, t, T.analyst - 0.22, o1 - 0.24, { dy: 38, dur: 0.5 });
      setHL(r.hl1, E.outCubic(inv(T.recommends - 0.06, T.recommends + 0.42, t)));
      // analyst card
      {
        const pin = inv(T.analyst - 0.1, T.analyst + 0.4, t);
        const e = E.outBackSoft(pin);
        r.analyst.style.visibility = pin > 0 && out < 1 ? "visible" : "hidden";
        r.analyst.style.opacity = String(clamp(pin * 2.2) * (1 - out));
        r.analyst.style.transform = `translate3d(${((1 - e) * -50).toFixed(2)}px, ${(-out * 30).toFixed(2)}px, 0) rotate(${lerp(-4, -1.2, e).toFixed(2)}deg)`;
      }
      // queue screenshot
      {
        const pin = inv(T.analyst + 0.25, T.analyst + 0.75, t);
        const e = E.outCubic(pin);
        r.shot1.style.visibility = pin > 0 && out < 1 ? "visible" : "hidden";
        r.shot1.style.opacity = String(clamp(pin * 2.2) * (1 - out));
        r.shot1.style.transform = `translate3d(0, ${((1 - e) * 70 - out * 34).toFixed(2)}px, 0) rotate(${lerp(2.5, 0.8, e).toFixed(2)}deg)`;
      }
      // outcomes
      const oT = [T.release - 0.06, T.partial - 0.06, T.cont - 0.06, T.escalate - 0.06];
      r.outs.forEach((el, i) => {
        const pin = inv(oT[i], oT[i] + 0.4, t);
        const e = E.outBackSoft(pin);
        el.style.visibility = pin > 0 && out < 1 ? "visible" : "hidden";
        el.style.opacity = String(clamp(pin * 2.3) * (1 - out));
        el.style.transform = `translate3d(${((1 - e) * 80).toFixed(2)}px, 0, 0) scale(${(0.92 + 0.08 * e).toFixed(4)})`;
      });
      lifecycle(r.note1, t, T.escalate + 0.32, o1 - 0.24, { dy: 16, dur: 0.42 });
    }

    /* ============================== CONSOLE 2 ============================== */
    {
      const out = E.inOutCubic(inv(o2 - 0.24, o2, t));
      lifecycle(r.k2, t, t2 + 0.26, o2 - 0.24, { dy: 22, dur: 0.42 });
      lifecycle(r.h2, t, t2 + 0.3, o2 - 0.24, { dy: 38, dur: 0.5 });
      setHL(r.hl2, E.outCubic(inv(T.cant - 0.04, T.cant + 0.42, t)));
      const card = (el, at, fromX) => {
        const pin = inv(at, at + 0.45, t);
        const e = E.outBackSoft(pin);
        el.style.visibility = pin > 0 && out < 1 ? "visible" : "hidden";
        el.style.opacity = String(clamp(pin * 2.2) * (1 - out));
        el.style.transform = `translate3d(${((1 - e) * fromX).toFixed(2)}px, ${(-out * 30).toFixed(2)}px, 0) scale(${(0.93 + 0.07 * e).toFixed(4)})`;
      };
      card(r.aditi, t2 + 0.34, -40);
      card(r.vikram, T.different - 0.08, 60);
      // self-approval block stamp
      slam(r.block, t, T.cant + 0.06, { rot: -4, from: 2.1, dur: 0.2, outAt: o2 - 0.24, fadeOut: 0.22 });
      // blocked self loop (dashed red arc under the stamp)
      {
        const p = E.outCubic(inv(T.own - 0.22, T.own + 0.22, t));
        r.selfloop.setAttribute("stroke-dashoffset", String(1 - p));
        r.selfloop.style.opacity = String(clamp(p * 2) * (1 - out));
      }
      // main pipe Aditi → Vikram
      {
        const p = E.outCubic(inv(T.different + 0.05, T.signs - 0.05, t));
        r.pipe.setAttribute("stroke-dashoffset", String(1 - p));
        r.pipe.style.opacity = String(clamp(inv(T.different - 0.05, T.different + 0.1, t)) * (1 - out));
        r.pipeHead.setAttribute("opacity", String(clamp(inv(0.82, 1, p)) * (1 - out)));
      }
      {
        const pin = inv(T.different - 0.02, T.different + 0.34, t);
        const e = E.outBackSoft(pin);
        r.diff.style.opacity = String(clamp(pin * 2.3) * (1 - out));
        r.diff.style.transform = `translateY(${((1 - e) * 14).toFixed(2)}px) scale(${(0.8 + 0.2 * e).toFixed(3)})`;
        r.diff.style.transformOrigin = "0 50%";
      }
      slam(r.ok, t, T.signs + 0.08, { rot: -5, from: 2.0, dur: 0.2, outAt: o2 - 0.24, fadeOut: 0.22 });
      // returned note slides from Vikram toward analyst
      {
        const pin = inv(T.sends - 0.08, T.sends + 0.46, t);
        const e = E.outBackSoft(pin);
        r.note.style.visibility = pin > 0 && out < 1 ? "visible" : "hidden";
        r.note.style.opacity = String(clamp(pin * 2.2) * (1 - out));
        r.note.style.transform = `translate3d(${((1 - e) * 150).toFixed(2)}px, ${(-out * 30).toFixed(2)}px, 0) rotate(${lerp(3, -1, e).toFixed(2)}deg)`;
      }
      lifecycle(r.foot, t, T.note + 0.25, o2 - 0.24, { dy: 16, dur: 0.42 });
    }

    /* ============================== CONSOLE 3A ============================== */
    {
      const out = E.inOutCubic(inv(o3a - 0.22, o3a, t));
      lifecycle(r.k3a, t, t3 + 0.26, o3a - 0.22, { dy: 22, dur: 0.42 });
      lifecycle(r.h3a, t, t3 + 0.32, o3a - 0.22, { dy: 36, dur: 0.5 });
      setHL(r.hl3a, E.outCubic(inv(T.shared - 0.06, T.shared + 0.42, t)));
      lifecycle(r.sub3a, t, T.and3 - 0.1, o3a - 0.22, { dy: 30, dur: 0.45 });
      setHL(r.hl3a2, E.outCubic(inv(T.direct - 0.06, T.cont3 + 0.2, t)));
      const lT = [T.see + 0.35, T.cases + 0.2, T.cont3 + 0.15];
      r.list3a.forEach((el, i) => {
        const pin = inv(lT[i], lT[i] + 0.4, t);
        const e = E.outBackSoft(pin);
        el.style.visibility = pin > 0 && out < 1 ? "visible" : "hidden";
        el.style.opacity = String(clamp(pin * 2.3) * (1 - out));
        el.style.transform = `translate3d(${((1 - e) * -24).toFixed(2)}px, 0, 0)`;
      });
      {
        const pin = inv(t3 + 0.42, t3 + 1.0, t);
        const e = E.outCubic(pin);
        r.shot3a.style.visibility = pin > 0 && out < 1 ? "visible" : "hidden";
        r.shot3a.style.opacity = String(clamp(pin * 2.2) * (1 - out));
        r.shot3a.style.transform = `translate3d(0, ${((1 - e) * 70 - out * 34).toFixed(2)}px, 0) rotate(${lerp(3, 1.2, e).toFixed(2)}deg)`;
      }
      lifecycle(r.cap3a, t, t3 + 0.75, o3a - 0.22, { dy: 12, dur: 0.42 });
    }

    /* ============================== CONSOLE 3B ============================== */
    {
      const inAt = o3a - 0.04;
      lifecycle(r.k3b, t, inAt, Infinity, { dy: 22, dur: 0.42 });
      lifecycle(r.h3b, t, inAt + 0.04, Infinity, { dy: 36, dur: 0.5 });
      setHL(r.hl3b, E.outCubic(inv(T.appendOnly - 0.2, T.appendOnly + 0.32, t)));
      // timeline shot
      {
        const pin = inv(T.every - 0.02, T.every + 0.48, t);
        const e = E.outCubic(pin);
        r.tl.style.visibility = pin > 0 ? "visible" : "hidden";
        r.tl.style.opacity = String(clamp(pin * 2.2));
        r.tl.style.transform = `translate3d(0, ${((1 - e) * 60).toFixed(2)}px, 0) rotate(${lerp(-2.4, -0.9, e).toFixed(2)}deg)`;
      }
      // audit shot
      {
        const pin = inv(T.audit - 0.1, T.audit + 0.44, t);
        const e = E.outCubic(pin);
        r.audit.style.visibility = pin > 0 ? "visible" : "hidden";
        r.audit.style.opacity = String(clamp(pin * 2.2));
        r.audit.style.transform = `translate3d(0, ${((1 - e) * 60).toFixed(2)}px, 0) rotate(${lerp(2.4, 0.9, e).toFixed(2)}deg)`;
      }
      lifecycle(r.chainLabel, t, T.appendOnly - 0.14, Infinity, { dy: 12, dur: 0.4 });
      // blocks appear as the narration says append-only / hash-chained
      const bT = [T.appendOnly - 0.06, T.appendOnly + 0.28, T.hashChained - 0.02, T.log - 0.02];
      r.blocks.forEach((el, i) => {
        const pin = inv(bT[i], bT[i] + 0.36, t);
        const e = E.outBackSoft(pin);
        el.style.visibility = pin > 0 ? "visible" : "hidden";
        el.style.opacity = String(clamp(pin * 2.3));
        el.style.transform = `translate3d(0, ${((1 - e) * 30).toFixed(2)}px, 0) scale(${(0.86 + 0.14 * e).toFixed(4)})`;
      });
      r.links.forEach((el, i) => {
        const at = bT[i + 1] - 0.06;
        const p = E.outCubic(inv(at, at + 0.3, t));
        el.style.transform = `scaleX(${p.toFixed(4)})`;
      });
      slam(r.stamp, t, T.nobody + 0.06, { rot: -4, from: 2.0, dur: 0.2 });
    }
  }

  return { root, render };
}
