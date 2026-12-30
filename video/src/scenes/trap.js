// ACT I — THE TRAP (13.80 → 39.20)
import { clamp, inv, lerp, E } from "../lib/anim.js";
import { q, qa, setHL, lifecycle, slam, applyShake, setMoney } from "./common.js";
import { icon } from "./icons.js";

export function createTrap(ctx) {
  const { TL } = ctx;
  const w = (b, word, nth = 0, off = 0) => TL.w(b, word, nth, off);
  const t1 = TL.start("trap1");
  const t2 = TL.start("trap2");
  const t3 = TL.start("trap3");
  const tEnd = TL.end("trap3");
  const T = {
    trap: w("trap1", "trap"),
    fraud: w("trap1", "cyber-fraud"),
    complaint: w("trap1", "complaint"),
    traces: w("trap1", "traces"),
    stolen: w("trap1", "stolen"),
    innocent: w("trap1", "innocent"),
    account: w("trap1", "account"),
    bank: w("trap1", "bank"),
    cant: w("trap1", "can't"),
    vanish: w("trap1", "vanish"),
    holds: w("trap1", "holds"),
    traced: w("trap1", "traced"),
    part: w("trap1", "part"),
    not: w("trap2", "Not"),
    whole: w("trap2", "whole"),
    balance: w("trap2", "balance"),
    only: w("trap2", "Only"),
    one: w("trap2", "one"),
    lakh: w("trap2", "lakh"),
    traceable: w("trap2", "traceable"),
    out: w("trap2", "Out"),
    two: w("trap2", "two"),
    th1: w("trap2", "thousand"),
    fifty1: w("trap2", "fifty", 0),
    fifty2: w("trap2", "fifty", 1),
    sixtyTwo: w("trap2", "sixty-two"),
    stays: w("trap2", "stays"),
    usable: w("trap2", "usable"),
    and: w("trap3", "And"),
    line: w("trap3", "line"),
    most: w("trap3", "most"),
    hold: w("trap3", "hold"),
    not3: w("trap3", "not"),
    finding: w("trap3", "finding"),
    wrong: w("trap3", "wrong"),
  };

  const out2 = t2 - 0.12; // trap1 elements leave just before trap2
  const out3 = t3 - 0.2;

  const root = document.createElement("div");
  root.className = "scene";
  root.id = "sc-trap";
  root.innerHTML = `
  <div id="tr-shake" class="abs" style="inset:0">

    <!-- ============================== TRAP 1 ============================== -->
    <div id="tr1-kicker" class="abs" style="left:96px; top:94px"><span class="kicker">The setup · how a hold happens</span></div>

    <!-- card A : complaint -->
    <div id="tr1-cardA" class="sheet tr-doc" style="left:96px; top:162px; width:326px; height:412px">
      <div class="tape" style="left:-24px; top:-12px; transform:rotate(-8deg)"></div>
      <div style="background:var(--red); color:#fff6ee; padding:9px 18px; font:600 13px 'IBM Plex Mono',monospace; letter-spacing:.14em; text-transform:uppercase">Cyber-fraud complaint · FIR</div>
      <div class="pad" style="padding:18px 20px 16px">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px">
          <div class="serif" style="font-size:35px; font-weight:830; line-height:1.0; letter-spacing:-.022em">Stolen money<br/>leaves a trail.</div>
          <div style="width:56px;height:56px;border-radius:50%;background:var(--red-soft);border:2px solid var(--red);display:flex;align-items:center;justify-content:center;color:var(--red);flex:none">${icon("alert", 30)}</div>
        </div>
        <div class="rule" style="margin:14px 0 12px; opacity:.2"></div>
        <div class="k-lab">REPORTED LOSS</div>
        <div class="big-amount" style="font-size:42px; margin-top:2px">₹4,50,000</div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:14px">
          <span class="chip" style="font-size:13.5px; padding:6px 10px">11 accounts</span>
          <span class="chip" style="font-size:13.5px; padding:6px 10px">15 transfers</span>
          <span class="chip" style="font-size:13.5px; padding:6px 10px">UPI · IMPS</span>
        </div>
        <p style="font-size:17.5px; line-height:1.36; color:var(--muted); margin:14px 0 0">The complaint names the accounts the stolen money passed through.</p>
      </div>
    </div>

    <!-- arrow 1 + coins -->
    <svg id="tr1-arrow1" class="abs" style="left:428px; top:330px; overflow:visible" width="172" height="72" viewBox="0 0 172 72">
      <path id="tr1-arrow1-path" d="M 6 40 C 48 6, 108 66, 160 34" fill="none" stroke="#15191D" stroke-width="7" stroke-linecap="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>
      <path id="tr1-arrow1-head" d="M 144 18 L 164 33 L 142 50" fill="none" stroke="#15191D" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" opacity="0"/>
    </svg>
    <div id="tr1-coins"></div>

    <!-- card B : Rohan's account -->
    <div id="tr1-cardB" class="sheet tr-account" style="left:606px; top:154px; width:444px; height:424px">
      <div class="pad" style="padding:18px 22px 16px">
        <div style="display:flex; gap:12px; align-items:center">
          <div style="width:52px;height:52px;border-radius:10px;background:var(--blue-soft);border:1.6px solid var(--blue);display:flex;align-items:center;justify-content:center;color:var(--blue);flex:none">${icon("store", 27)}</div>
          <div style="min-width:0">
            <div class="k-lab">SAHYADRI COOPERATIVE BANK · A/C ••••7891</div>
            <div class="serif" style="font-size:29px; font-weight:820; line-height:1.06; letter-spacing:-.015em">Kulkarni Electricals</div>
          </div>
        </div>
        <div class="rule" style="margin:11px 0 9px; opacity:.2"></div>
        <div style="display:flex; align-items:flex-end; justify-content:space-between">
          <div>
            <div class="k-lab">BALANCE THAT MORNING</div>
            <div class="big-amount" style="font-size:54px; margin-top:2px">₹2,47,450</div>
          </div>
          <span class="chip yellow" style="margin-bottom:5px">Innocent</span>
        </div>
        <!-- mini balance bar -->
        <div style="position:relative; height:42px; margin-top:10px; border-radius:9px; overflow:hidden; border:2px solid var(--ink); background:#d8d1c1">
          <div style="position:absolute; left:0; top:0; bottom:0; width:25.24%; background:#cfc8b8"></div>
          <div style="position:absolute; left:25.24%; top:0; bottom:0; width:74.76%; background:var(--yellow); display:flex; align-items:center; justify-content:center; font:600 14.5px 'IBM Plex Mono',monospace; letter-spacing:.02em">₹1,85,000 traced</div>
          <div id="tr1-mini-hold" style="position:absolute; left:25.24%; top:0; bottom:0; width:74.76%; background:var(--blue); color:var(--cream); display:flex; align-items:center; justify-content:center; font:600 14.5px 'IBM Plex Mono',monospace; letter-spacing:.06em; transform-origin:0 50%; transform:scaleX(0)">ON HOLD · ₹1,85,000</div>
        </div>
        <ul style="list-style:none; margin:11px 0 0; padding:0; font-size:16.5px; line-height:1.3">
          <li style="display:flex; justify-content:space-between; gap:10px; padding:5px 0; border-bottom:1px dashed rgba(21,25,29,.18)"><span style="font-weight:600">+ ₹1,85,000</span><span style="color:var(--muted)">Nimbus Digital · flagged in complaint</span></li>
          <li style="display:flex; justify-content:space-between; gap:10px; padding:5px 0"><span style="font-weight:600">+ ₹62,450</span><span style="color:var(--muted)">card sales + counter · clean</span></li>
        </ul>
      </div>
      <div id="tr1-hold-stamp" class="abs" style="right:20px; bottom:8px; z-index:6; transform-origin:50% 50%">
        <div class="stamp blue" style="font-size:31px; padding:8px 16px 6px; border-width:4.5px; border-radius:9px">Hold placed</div>
      </div>
    </div>

    <!-- arrow 2 -->
    <svg id="tr1-arrow2" class="abs" style="left:1056px; top:336px; overflow:visible" width="102" height="60" viewBox="0 0 102 60">
      <path id="tr1-arrow2-path" d="M 4 30 L 88 30" fill="none" stroke="#15191D" stroke-width="6" stroke-linecap="round" stroke-dasharray="2 12" pathLength="1" stroke-dashoffset="1"/>
      <path d="M 76 17 L 92 30 L 76 43" fill="none" stroke="#15191D" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>

    <!-- bank card -->
    <div id="tr1-bank" class="sheet" style="left:1162px; top:160px; width:262px; height:412px; background:var(--blue); color:var(--cream); border-color:var(--ink)">
      <div class="tape" style="right:-22px; top:-10px; transform:rotate(7deg)"></div>
      <div class="pad" style="padding:20px 20px 16px">
        <div style="width:50px;height:50px;border-radius:10px;background:var(--yellow);border:1.8px solid var(--ink);display:flex;align-items:center;justify-content:center;color:var(--ink)">${icon("bank", 28)}</div>
        <div class="serif" style="font-size:26px; font-weight:780; line-height:1.06; margin-top:12px; letter-spacing:-.01em">Sahyadri Cooperative Bank</div>
        <div class="mono" style="font-size:12px; letter-spacing:.16em; opacity:.7; margin-top:4px; text-transform:uppercase">Fraud risk desk</div>
        <div style="height:1.5px; background:rgba(247,242,231,.35); margin:14px 0 12px"></div>
        <div id="tr1-bank-list" style="display:flex; flex-direction:column; gap:11px">
          <div class="tr1-bstep" data-i="0" style="display:flex; gap:9px; font-size:16.5px; font-weight:600; line-height:1.2"><span style="color:var(--yellow); flex:none">✓</span>Sees the fraud complaint</div>
          <div class="tr1-bstep" data-i="1" style="display:flex; gap:9px; font-size:16.5px; font-weight:600; line-height:1.2"><span style="color:var(--yellow); flex:none">✓</span>Can't let the money vanish</div>
          <div class="tr1-bstep" data-i="2" style="display:flex; gap:9px; font-size:16.5px; font-weight:600; line-height:1.2"><span style="color:var(--yellow); flex:none">✓</span>Holds the traced part</div>
        </div>
        <div id="tr1-bank-note" style="margin-top:16px; padding:10px 12px; border-radius:8px; background:rgba(255,225,77,.14); border:1.4px solid rgba(255,225,77,.6); font-size:15.5px; line-height:1.3; font-weight:500">Protect first. Check the proof. Then decide.</div>
      </div>
    </div>

    <!-- three step strip -->
    <div id="tr1-steps" class="abs" style="left:96px; top:618px; width:1328px; height:70px">
      <div id="tr1-step1" class="tr1-step" style="position:absolute; left:0; top:0; width:318px; height:64px; display:flex; align-items:center; gap:12px; padding:0 18px; background:var(--card); border:1.6px solid var(--ink); border-radius:9px; box-shadow:5px 6px 0 rgba(21,25,29,.9)">
        <span class="tr1-num" style="width:34px;height:34px;border-radius:50%;background:var(--red);color:#fff;display:flex;align-items:center;justify-content:center;font:700 18px 'IBM Plex Mono',monospace;flex:none">1</span>
        <span style="font-weight:600; font-size:21px">Complaint filed</span>
      </div>
      <div id="tr1-sep1" class="abs" style="left:330px; top:22px">${icon("arrow", 26)}</div>
      <div id="tr1-step2" class="tr1-step" style="position:absolute; left:380px; top:0; width:540px; height:64px; display:flex; align-items:center; gap:12px; padding:0 18px; background:var(--card); border:1.6px solid var(--ink); border-radius:9px; box-shadow:5px 6px 0 rgba(21,25,29,.9)">
        <span class="tr1-num" style="width:34px;height:34px;border-radius:50%;background:var(--yellow);border:1.6px solid var(--ink);color:var(--ink);display:flex;align-items:center;justify-content:center;font:700 18px 'IBM Plex Mono',monospace;flex:none">2</span>
        <span style="font-weight:600; font-size:21px">Traces stolen money into an innocent account</span>
      </div>
      <div id="tr1-sep2" class="abs" style="left:932px; top:22px">${icon("arrow", 26)}</div>
      <div id="tr1-step3" class="tr1-step" style="position:absolute; left:982px; top:0; width:342px; height:64px; display:flex; align-items:center; gap:12px; padding:0 18px; background:var(--blue); color:var(--cream); border:1.6px solid var(--ink); border-radius:9px; box-shadow:5px 6px 0 rgba(21,25,29,.9)">
        <span class="tr1-num" style="width:34px;height:34px;border-radius:50%;background:var(--yellow);color:var(--ink);display:flex;align-items:center;justify-content:center;font:700 18px 'IBM Plex Mono',monospace;flex:none">3</span>
        <span style="font-weight:600; font-size:21px">Holds the traced part</span>
      </div>
    </div>

    <!-- pull quote -->
    <div id="tr1-pull" class="abs serif" style="left:96px; top:742px; width:1330px; font-size:58px; font-weight:780; line-height:1.08; letter-spacing:-.022em">
      The bank can't let the money vanish.<br/>So it <span class="hl" id="tr1-hl"><span class="hl-fill"></span><span class="hl-text">holds the traced part</span></span>.
    </div>

    <!-- ============================== TRAP 2 ============================== -->
    <div id="tr2-kicker" class="abs" style="left:96px; top:94px"><span class="kicker">The number that matters · CASE-2026-0142</span></div>
    <div id="tr2-h1" class="abs serif" style="left:96px; top:128px; font-size:84px; font-weight:850; letter-spacing:-.03em; line-height:1.0; white-space:nowrap">Not the <span class="hl" id="tr2-hl0"><span class="hl-fill"></span><span class="hl-text">whole balance.</span></span></div>
    <div id="tr2-h2" class="abs serif" style="left:96px; top:234px; font-size:84px; font-weight:850; letter-spacing:-.03em; line-height:1.0; white-space:nowrap">Only <span class="hl blue" id="tr2-hl"><span class="hl-fill"></span><span class="hl-text" id="tr2-hold-count">₹1,85,000</span></span> is traceable.</div>

    <div id="tr2-sheet" class="sheet" style="left:96px; top:372px; width:1324px; height:520px; background:var(--card)">
      <div class="tape" style="left:44px; top:-15px; transform:rotate(-7deg)"></div>
      <div class="tape" style="right:52px; top:-15px; transform:rotate(5deg)"></div>
      <div class="pad" style="padding:36px 48px 30px">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:20px">
          <div>
            <div class="k-lab" style="font-size:13px">TOTAL BALANCE · KULKARNI ELECTRICALS · ••••7891</div>
            <div class="big-amount" id="tr2-total" style="font-size:108px; margin-top:4px">₹2,47,450</div>
          </div>
          <div style="text-align:right; padding-top:6px">
            <span class="chip" style="font-size:14px">Sahyadri Cooperative Bank</span>
            <div class="mono" style="font-size:13px; letter-spacing:.1em; color:var(--muted); margin-top:10px">ONE ACCOUNT · TWO KINDS OF MONEY</div>
          </div>
        </div>

        <!-- split bar -->
        <div class="tr-bar-track" style="left:48px; top:212px; width:1228px; height:112px; border-radius:15px">
          <div id="tr2-seg-hold" class="tr-bar-seg" style="width:914.9px; background:var(--blue); color:var(--cream); padding:14px 24px; display:flex; flex-direction:column; justify-content:center; border-radius:0">
            <span class="mono" style="font-size:13.5px; letter-spacing:.16em; opacity:.78">ON HOLD · TRACED FRAUD MONEY</span>
            <span class="serif tnum" style="font-size:56px; font-weight:820; line-height:1.0; letter-spacing:-.025em; margin-top:4px">₹1,85,000</span>
          </div>
          <div id="tr2-seg-usable" style="position:absolute; left:914.9px; top:0; bottom:0; width:0px; overflow:hidden; background:#cfe4db; color:var(--ink); border-left:2px solid var(--ink)">
            <div style="width:308px; height:100%; padding:14px 20px; display:flex; flex-direction:column; justify-content:center">
              <span class="mono" style="font-size:12.5px; letter-spacing:.13em; opacity:.75; white-space:nowrap">USABLE NOW</span>
              <span class="serif tnum" id="tr2-usable-amt" style="font-size:40px; font-weight:820; line-height:1.05; letter-spacing:-.02em; margin-top:3px; white-space:nowrap">₹62,450</span>
            </div>
          </div>
        </div>

        <!-- notes -->
        <div id="tr2-note-hold" class="abs" style="left:48px; top:338px; display:flex; gap:9px; align-items:flex-start; width:840px; font-size:19px; line-height:1.32; color:var(--muted)">
          <span style="width:12px;height:12px;border-radius:3px;background:var(--blue);margin-top:7px;flex:none"></span>
          <span><b style="color:var(--ink)">Held by the bank</b> while it checks Rohan's proof. Rohan can't spend this part — for now.</span>
        </div>
        <div id="tr2-note-usable" class="abs" style="left:966px; top:338px; display:flex; gap:9px; align-items:flex-start; width:310px; font-size:19px; line-height:1.32; color:var(--muted)">
          <span style="width:12px;height:12px;border-radius:3px;background:var(--teal);margin-top:7px;flex:none"></span>
          <span><b style="color:var(--ink)">Stays usable.</b> Suppliers, rent, staff — Rohan can still pay.</span>
        </div>
        <div id="tr2-math" class="abs" style="left:48px; top:436px">
          <span class="chip yellow" style="font-size:19px; padding:10px 18px; box-shadow:5px 6px 0 var(--ink); letter-spacing:.02em"><span style="color:var(--blue)">₹1,85,000 held</span>&nbsp;+&nbsp;<span style="color:var(--teal)">₹62,450 usable</span>&nbsp;=&nbsp;₹2,47,450 total</span>
        </div>
      </div>
    </div>

    <!-- ============================== TRAP 3 ============================== -->
    <div id="tr3-kicker" class="abs" style="left:96px; top:96px"><span class="kicker">The line that matters most</span></div>
    <div id="tr3-statement" class="abs serif" style="left:96px; top:166px; width:1330px; font-size:102px; font-weight:880; line-height:1.0; letter-spacing:-.036em">
      <div class="tr3-line" style="white-space:nowrap">A hold is</div>
      <div class="tr3-line" style="white-space:nowrap"><span class="hl" id="tr3-hl"><span class="hl-fill"></span><span class="hl-text"><em style="font-style:italic; font-weight:780; margin-right:.12em">not</em>a finding</span></span></div>
      <div class="tr3-line" style="white-space:nowrap">that you did anything wrong.</div>
    </div>
    <div id="tr3-rule" class="rule abs" style="left:96px; top:548px; width:1328px; transform-origin:0 50%"></div>
    <div id="tr3-def1" class="abs" style="left:96px; top:584px; width:580px; display:flex; gap:16px; align-items:flex-start">
      <span class="chip blue" style="flex:none; margin-top:2px">What it is</span>
      <div style="font-size:26px; line-height:1.28; font-weight:500">A temporary protection for the <b>traced money</b>, while a person checks Rohan's proof.</div>
    </div>
    <div id="tr3-def2" class="abs" style="left:96px; top:712px; width:580px; display:flex; gap:16px; align-items:flex-start">
      <span class="chip red" style="flex:none; margin-top:2px">What it is not</span>
      <div style="font-size:26px; line-height:1.28; font-weight:500">A finding that Rohan did anything wrong. <b>No proof, no decision.</b></div>
    </div>
    <div id="tr3-stamp" class="abs" style="left:716px; top:664px; z-index:12; transform-origin:50% 50%">
      <div class="stamp green" style="font-size:42px; padding:14px 26px 10px; border-width:6px; border-radius:13px">Not a finding of guilt</div>
    </div>
    <div id="tr3-foot" class="abs mono" style="left:96px; top:878px; font-size:16px; letter-spacing:.11em; text-transform:uppercase; color:var(--muted)">Shown to the account holder on every hold · plain language, three languages</div>
  </div>
  `;

  const r = {
    shake: q(root, "#tr-shake"),
    // trap1
    k1: q(root, "#tr1-kicker"), cardA: q(root, "#tr1-cardA"), arrow1: q(root, "#tr1-arrow1"), arrow1p: q(root, "#tr1-arrow1-path"), arrow1h: q(root, "#tr1-arrow1-head"),
    coinsWrap: q(root, "#tr1-coins"), cardB: q(root, "#tr1-cardB"), miniHold: q(root, "#tr1-mini-hold"), holdStamp: q(root, "#tr1-hold-stamp"),
    arrow2: q(root, "#tr1-arrow2"), arrow2p: q(root, "#tr1-arrow2-path"), bank: q(root, "#tr1-bank"), bsteps: qa(root, ".tr1-bstep"), bankNote: q(root, "#tr1-bank-note"),
    steps: q(root, "#tr1-steps"), step1: q(root, "#tr1-step1"), sep1: q(root, "#tr1-sep1"), step2: q(root, "#tr1-step2"), sep2: q(root, "#tr1-sep2"), step3: q(root, "#tr1-step3"),
    pull: q(root, "#tr1-pull"), hlPull: q(root, "#tr1-hl"),
    // trap2
    k2: q(root, "#tr2-kicker"), h1: q(root, "#tr2-h1"), h2: q(root, "#tr2-h2"), hl0: q(root, "#tr2-hl0"), hl2: q(root, "#tr2-hl"), holdCount: q(root, "#tr2-hold-count"),
    sheet: q(root, "#tr2-sheet"), total: q(root, "#tr2-total"), segHold: q(root, "#tr2-seg-hold"), segUsable: q(root, "#tr2-seg-usable"), usableAmt: q(root, "#tr2-usable-amt"),
    noteHold: q(root, "#tr2-note-hold"), noteUsable: q(root, "#tr2-note-usable"), math: q(root, "#tr2-math"),
    // trap3
    k3: q(root, "#tr3-kicker"), statement: q(root, "#tr3-statement"), lines: qa(root, ".tr3-line"), hl3: q(root, "#tr3-hl"), rule3: q(root, "#tr3-rule"),
    def1: q(root, "#tr3-def1"), def2: q(root, "#tr3-def2"), stamp3: q(root, "#tr3-stamp"), foot3: q(root, "#tr3-foot"),
  };

  // coins for arrow 1
  const coins = [];
  for (let i = 0; i < 3; i++) {
    const c = document.createElement("div");
    c.className = "tr-coin";
    c.style.cssText = "position:absolute; left:0; top:0; width:50px; height:50px; background:var(--yellow); border:3px solid var(--ink); font-size:25px; z-index:6;";
    c.textContent = "₹";
    r.coinsWrap.appendChild(c);
    coins.push(c);
  }
  const bez = (p0, p1, p2, p3, u) => {
    const m = 1 - u;
    return [m * m * m * p0[0] + 3 * m * m * u * p1[0] + 3 * m * u * u * p2[0] + u * u * u * p3[0], m * m * m * p0[1] + 3 * m * m * u * p1[1] + 3 * m * u * u * p2[1] + u * u * u * p3[1]];
  };

  function render(t) {
    applyShake(r.shake, t, [
      { t: T.holds + 0.02, amp: 9 },
      { t: T.not3 + 0.1, amp: 12 },
    ]);

    /* ============================== TRAP 1 ============================== */
    {
      lifecycle(r.k1, t, t1 + 0.02, out2, { dy: 22, dur: 0.45 });
      // card A
      {
        const pin = E.outCubic(inv(T.trap + 0.08, T.trap + 0.62, t));
        const o = E.inOutCubic(inv(out2, out2 + 0.32, t));
        r.cardA.style.visibility = pin > 0 && o < 1 ? "visible" : "hidden";
        r.cardA.style.opacity = String(Math.min(1, pin * 2) * (1 - o));
        r.cardA.style.transform = `translate3d(${((1 - pin) * -70).toFixed(2)}px, ${(-o * 46).toFixed(2)}px, 0) rotate(${lerp(-5, -1.4, pin).toFixed(2)}deg)`;
      }
      // arrow 1
      {
        const pin = E.outCubic(inv(T.traces - 0.05, T.traces + 0.4, t));
        const o = E.inOutCubic(inv(out2, out2 + 0.3, t));
        r.arrow1.style.opacity = String((1 - o) * (pin > 0 ? 1 : 0));
        r.arrow1p.setAttribute("stroke-dashoffset", String(1 - pin));
        r.arrow1h.setAttribute("opacity", String(inv(0.75, 1, pin)));
      }
      // coins travel
      coins.forEach((c, i) => {
        const active = t > T.traces - 0.05 && t < T.holds + 0.35 && out2 > t;
        const u = (((t - T.traces + 0.05) * 0.62 + i * 0.34) % 1 + 1) % 1;
        const [x, y] = bez([438, 364], [486, 326], [534, 394], [590, 360], E.inOutCubic(u));
        c.style.visibility = active ? "visible" : "hidden";
        c.style.opacity = active ? String(Math.min(1, Math.sin(Math.PI * u) * 2.2)) : "0";
        c.style.transform = `translate(${(x - 25).toFixed(1)}px, ${(y - 25 + Math.sin(u * 9 + i) * 5).toFixed(1)}px) rotate(${(u * 300 + i * 40).toFixed(1)}deg)`;
      });
      // card B
      {
        const pin = inv(T.innocent - 0.1, T.innocent + 0.42, t);
        const e = E.outBackSoft(pin);
        const o = E.inOutCubic(inv(out2, out2 + 0.32, t));
        r.cardB.style.visibility = pin > 0 && o < 1 ? "visible" : "hidden";
        r.cardB.style.opacity = String(clamp(pin * 2.4) * (1 - o));
        r.cardB.style.transform = `translate3d(0, ${((1 - e) * 70 - o * 50).toFixed(2)}px, 0) rotate(${lerp(4, 0.9, E.outCubic(pin)).toFixed(2)}deg) scale(${(0.9 + 0.1 * e).toFixed(4)})`;
      }
      // hold overlay inside mini bar
      {
        const p = E.outCubic(inv(T.holds - 0.02, T.holds + 0.45, t));
        r.miniHold.style.transform = `scaleX(${p.toFixed(4)})`;
      }
      slam(r.holdStamp, t, T.holds + 0.18, { rot: -5, from: 2.0, dur: 0.2, outAt: out2, fadeOut: 0.26 });
      // arrow 2
      {
        const pin = E.outCubic(inv(T.bank - 0.25, T.bank + 0.2, t));
        const o = E.inOutCubic(inv(out2, out2 + 0.3, t));
        r.arrow2.style.opacity = String((1 - o) * clamp(pin * 2));
        r.arrow2p.setAttribute("stroke-dashoffset", String(1 - pin));
      }
      // bank card
      {
        const pin = inv(T.bank - 0.1, T.bank + 0.45, t);
        const e = E.outCubic(pin);
        const o = E.inOutCubic(inv(out2, out2 + 0.32, t));
        r.bank.style.visibility = pin > 0 && o < 1 ? "visible" : "hidden";
        r.bank.style.opacity = String(clamp(pin * 2.2) * (1 - o));
        r.bank.style.transform = `translate3d(${((1 - e) * 70).toFixed(2)}px, ${(-o * 46).toFixed(2)}px, 0) rotate(${lerp(4, 1.2, e).toFixed(2)}deg)`;
      }
      const bT = [T.bank + 0.22, T.cant + 0.05, T.holds];
      r.bsteps.forEach((el, i) => {
        const p = E.outBackSoft(inv(bT[i], bT[i] + 0.32, t));
        el.style.opacity = String(clamp(inv(bT[i], bT[i] + 0.2, t)));
        el.style.transform = `translateX(${((1 - p) * -14).toFixed(2)}px) scale(${(0.9 + 0.1 * p).toFixed(3)})`;
        el.style.transformOrigin = "0 50%";
      });
      {
        const p = inv(T.holds + 0.4, T.holds + 0.8, t);
        r.bankNote.style.opacity = String(clamp(p));
        r.bankNote.style.transform = `translateY(${((1 - E.outCubic(p)) * 12).toFixed(1)}px)`;
      }
      // step strip
      const sT = [T.complaint - 0.05, T.traces - 0.05, T.holds - 0.05];
      [r.step1, r.step2, r.step3].forEach((el, i) => {
        const p = inv(sT[i], sT[i] + 0.4, t);
        const e = E.outBackSoft(p);
        const o = E.inOutCubic(inv(out2, out2 + 0.25, t));
        el.style.visibility = p > 0 && o < 1 ? "visible" : "hidden";
        el.style.opacity = String(clamp(p * 2.4) * (1 - o));
        el.style.transform = `translateY(${((1 - e) * 26).toFixed(2)}px) scale(${(0.9 + 0.1 * e).toFixed(3)})`;
      });
      [r.sep1, r.sep2].forEach((el, i) => {
        const p = inv(sT[i + 1] - 0.2, sT[i + 1], t);
        const o = E.inOutCubic(inv(out2, out2 + 0.25, t));
        el.style.opacity = String(clamp(p) * (1 - o));
      });
      lifecycle(r.pull, t, T.bank - 0.02, out2, { dy: 34, dur: 0.55 });
      setHL(r.hlPull, E.outCubic(inv(T.holds - 0.02, T.holds + 0.48, t)));
    }

    /* ============================== TRAP 2 ============================== */
    {
      lifecycle(r.k2, t, t2 + 0.04, out3, { dy: 22, dur: 0.45 });
      lifecycle(r.h1, t, T.not - 0.08, out3, { dy: 40, dur: 0.5 });
      setHL(r.hl0, E.outCubic(inv(T.whole - 0.04, T.whole + 0.52, t)));
      lifecycle(r.h2, t, T.only - 0.16, out3, { dy: 40, dur: 0.5 });
      setHL(r.hl2, E.outCubic(inv(T.one - 0.1, T.one + 0.4, t)));
      {
        const p = inv(T.one + 0.02, T.one + 1.35, t);
        setMoney(r.holdCount, Math.round(185000 * E.outCubic(p)));
      }
      // sheet
      {
        const pin = inv(T.out + 0.12, T.out + 0.72, t);
        const e = E.outCubic(pin);
        const o = E.inOutCubic(inv(out3, out3 + 0.3, t));
        r.sheet.style.visibility = pin > 0 && o < 1 ? "visible" : "hidden";
        r.sheet.style.opacity = String(clamp(pin * 2.2) * (1 - o));
        r.sheet.style.transform = `translate3d(0, ${((1 - e) * 80 - o * 50).toFixed(2)}px, 0) rotate(${lerp(1.2, -0.3, e).toFixed(3)}deg)`;
      }
      // total count
      {
        const p = inv(T.two, T.fifty1 + 0.3, t);
        setMoney(r.total, Math.round(247450 * E.outCubic(p)));
      }
      // hold segment pulse when it arrives / usable segment grows
      {
        const o = E.inOutCubic(inv(out3, out3 + 0.3, t));
        const pu = E.outCubic(inv(T.sixtyTwo - 0.05, T.stays + 0.05, t));
        r.segUsable.style.width = `${(309.1 * pu).toFixed(1)}px`;
        r.segUsable.style.opacity = String(1 - o);
        const pamt = inv(T.sixtyTwo, T.stays - 0.05, t);
        setMoney(r.usableAmt, Math.round(62450 * E.outCubic(pamt)));
      }
      {
        const p = inv(T.sixtyTwo + 0.1, T.stays + 0.15, t);
        const e = E.outBackSoft(p);
        const o = E.inOutCubic(inv(out3, out3 + 0.28, t));
        r.noteUsable.style.visibility = p > 0 && o < 1 ? "visible" : "hidden";
        r.noteUsable.style.opacity = String(clamp(p * 2.2) * (1 - o));
        r.noteUsable.style.transform = `translateY(${((1 - e) * 16).toFixed(2)}px)`;
      }
      {
        const p = inv(T.stays + 0.22, T.stays + 0.6, t);
        const e = E.outBackSoft(p);
        const o = E.inOutCubic(inv(out3, out3 + 0.28, t));
        r.math.style.visibility = p > 0 && o < 1 ? "visible" : "hidden";
        r.math.style.opacity = String(clamp(p * 2.3) * (1 - o));
        r.math.style.transform = `translateY(${((1 - e) * 18).toFixed(2)}px) scale(${(0.86 + 0.14 * e).toFixed(3)})`;
        r.math.style.transformOrigin = "0 50%";
      }
    }

    /* ============================== TRAP 3 ============================== */
    {
      lifecycle(r.k3, t, t3 + 0.22, Infinity, { dy: 22, dur: 0.45 });
      const lineIn = [T.hold - 0.55, T.hold - 0.34, T.hold - 0.14];
      r.lines.forEach((ln, i) => {
        const p = inv(lineIn[i], lineIn[i] + 0.46, t);
        const e = E.outCubic(p);
        ln.style.opacity = String(clamp(p * 2));
        ln.style.transform = `translateY(${((1 - e) * 52).toFixed(2)}px)`;
        ln.style.visibility = p > 0 ? "visible" : "hidden";
      });
      setHL(r.hl3, E.outCubic(inv(T.not3 - 0.04, T.not3 + 0.46, t)));
      {
        const p = E.inOutCubic(inv(T.finding + 0.12, T.finding + 0.55, t));
        r.rule3.style.transform = `scaleX(${p.toFixed(4)})`;
      }
      lifecycle(r.def1, t, T.finding + 0.4, Infinity, { dy: 26, dur: 0.45 });
      lifecycle(r.def2, t, T.wrong - 0.1, Infinity, { dy: 26, dur: 0.45 });
      slam(r.stamp3, t, T.finding + 0.22, { rot: -5, from: 2.1, dur: 0.2 });
      lifecycle(r.foot3, t, T.wrong + 0.2, Infinity, { dy: 14, dur: 0.5 });
    }
  }

  return { root, render };
}
