// COLD OPEN + HOST — 0.00 → 13.80s
import { clamp, inv, lerp, E, setStyle } from "../lib/anim.js";
import { q, qa, setHL, lifecycle, slam, applyShake } from "./common.js";

export function createHook(ctx) {
  const { TL } = ctx;
  const w = (beat, word, nth = 0, off = 0) => TL.w(beat, word, nth, off);
  const T = {
    frozen: w("hook", "Frozen"),
    not: w("hook", "Not"),
    stolen: w("hook", "stolen"),
    frozen2: w("hook", "frozen", 1),
    rohan: w("hook", "Rohan"),
    didnt: w("hook", "didn't"),
    so: w("hook", "So"),
    prove: w("hook", "prove"),
    own: w("hook", "own"),
    is: w("hook", "is", 2),
    rick: w("host", "Rick"),
    desk: w("host", "desk"),
    unfreezes: w("host", "unfreezes"),
  };
  const titleIn = T.desk - 0.14;
  const rowOut = titleIn - 0.3;

  const root = document.createElement("div");
  root.className = "scene";
  root.id = "sc-hook";
  root.innerHTML = `
    <div id="hk-shake" class="abs" style="inset:0">
      <div id="hk-flash" class="abs" style="inset:0; background:#b9d8f2; opacity:0; z-index:60; pointer-events:none"></div>

      <!-- ROW 1 -->
      <div id="hk-kicker" class="abs" style="left:100px; top:98px"><span class="kicker">Case file · CASE-2026-0142 · Pune</span></div>
      <div id="hk-amount" class="abs" style="left:92px; top:122px; transform-origin: 20% 60%">
        <div class="big-amount" style="font-size:196px; white-space:nowrap; letter-spacing:-0.02em">₹1,85,000</div>
        <div class="mono" style="font-size:16.5px; letter-spacing:.13em; margin-top:12px; opacity:.72">ONE LAKH EIGHTY-FIVE THOUSAND RUPEES · ON HOLD</div>
      </div>
      <div id="hk-stamp" class="abs" style="left:938px; top:176px; z-index:8; transform-origin: 50% 50%">
        <div class="stamp blue" style="font-size:116px; padding:18px 36px 10px; border-width:9px; border-radius:16px">Frozen</div>
      </div>
      <div id="hk-notline" class="abs serif" style="left:100px; top:388px; font-size:62px; font-weight:650; white-space:nowrap; letter-spacing:-.012em">
        Not <span class="strike">stolen<span class="strike-line" id="hk-strike"></span></span> — <span class="hl" id="hk-hl-frozen"><span class="hl-fill"></span><span class="hl-text">frozen</span></span>.
      </div>

      <!-- ROW 2 -->
      <div id="hk-id" class="sheet" style="left:96px; top:492px; width:630px; height:262px; transform-origin: 40% 90%">
        <div class="tape" style="left:-30px; top:-12px; transform:rotate(-9deg)"></div>
        <div class="pad" style="padding:24px 28px">
          <div style="display:flex; gap:20px; align-items:center">
            <div class="avatar">RK</div>
            <div>
              <div class="mono" style="font-size:12.5px; letter-spacing:.16em; opacity:.68">ACCOUNT HOLDER · CASE-2026-0142</div>
              <div class="serif" style="font-size:38px; font-weight:820; line-height:1.05; margin-top:3px">Rohan Kulkarni</div>
              <div style="font-size:19px; color:#5b6470; margin-top:3px">Kulkarni Electricals · Pune</div>
            </div>
          </div>
          <div class="rule" style="margin:15px 0 11px; opacity:.22"></div>
          <div style="display:flex; justify-content:space-between; gap:14px">
            <div><div class="k-lab">WHO HE IS</div><div class="k-val">Innocent shopkeeper</div></div>
            <div><div class="k-lab">WHAT LANDED</div><div class="k-val">A fraud-tainted transfer</div></div>
            <div><div class="k-lab">WHAT HIS BANK DID</div><div class="k-val">Placed a hold</div></div>
          </div>
        </div>
      </div>

      <div id="hk-row2" class="abs" style="left:790px; top:478px; width:560px">
        <div id="hk-no-scam" class="serif" style="font-size:42px; font-weight:720; letter-spacing:-.012em">Rohan didn't scam anyone.</div>
        <div id="hk-q" class="serif" style="font-size:61px; font-weight:840; line-height:1.03; letter-spacing:-.026em; margin-top:22px">
          So why is the bank making him <span class="hl" id="hk-hl-prove"><span class="hl-fill"></span><span class="hl-text">prove his own money</span></span> is his?
        </div>
      </div>

      <!-- HOST TITLE SHEET -->
      <div id="hk-title" class="sheet" style="left:92px; top:140px; width:1246px; height:740px; transform-origin: 50% 60%">
        <div class="tape" style="left:540px; top:-16px; transform:rotate(2deg); width:156px"></div>
        <div class="pad" style="padding:44px 56px 38px; display:flex; flex-direction:column; justify-content:space-between">
          <div>
            <span class="kicker">A prototype field guide · 2 minutes 23 seconds</span>
            <div class="serif" style="font-size:126px; font-weight:900; line-height:.9; letter-spacing:-.04em; margin-top:20px">Lien<br/>Resolution <span class="hl" id="hk-hl-desk"><span class="hl-fill"></span><span class="hl-text">Desk</span></span></div>
            <p id="hk-lead" style="font-size:29px; line-height:1.36; max-width:820px; margin:30px 0 0; color:var(--muted); font-weight:500">How an innocent shopkeeper's <b style="color:var(--ink)">₹1,85,000</b> gets unfrozen — with receipts, rules you can replay, and a human making the call.</p>
          </div>
          <div>
            <div class="rule" style="opacity:.22; margin-bottom:22px"></div>
            <div style="display:flex; gap:14px; flex-wrap:wrap; align-items:center">
              <span class="chip chip-pop blue">Trace every rupee</span>
              <span class="chip chip-pop">Proof, not guilt</span>
              <span class="chip chip-pop">English · हिंदी · मराठी</span>
              <span class="chip chip-pop ghost" style="border-style:dashed">6 demo roles</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div id="hk-nametag" class="abs" style="right:52px; top:902px; z-index:36; transform-origin: 80% 50%">
      <div class="chip yellow" style="font-size:20px; padding:10px 18px; box-shadow: 7px 8px 0 var(--ink); letter-spacing:.05em"><b>RICK</b> · your host, professional skeptic</div>
    </div>
  `;

  const r = {
    shake: q(root, "#hk-shake"), flash: q(root, "#hk-flash"),
    kicker: q(root, "#hk-kicker"), amount: q(root, "#hk-amount"), stamp: q(root, "#hk-stamp"),
    notline: q(root, "#hk-notline"), strike: q(root, "#hk-strike"), hlFrozen: q(root, "#hk-hl-frozen"),
    id: q(root, "#hk-id"), noScam: q(root, "#hk-no-scam"), question: q(root, "#hk-q"), hlProve: q(root, "#hk-hl-prove"),
    title: q(root, "#hk-title"), hlDesk: q(root, "#hk-hl-desk"), chips: qa(root, ".chip-pop"), nametag: q(root, "#hk-nametag"), lead: q(root, "#hk-lead"),
  };

  function render(t) {
    applyShake(r.shake, t, [
      { t: T.frozen, amp: 15 },
      { t: titleIn + 0.1, amp: 6 },
    ]);

    // Row 1 fade-out
    const out1 = E.inOutCubic(inv(rowOut, rowOut + 0.3, t));

    // kicker
    lifecycle(r.kicker, t, 0.04, rowOut, { dy: 22, dur: 0.5 });

    // amount
    {
      const p = E.outCubic(inv(0.1, 0.68, t));
      const vis = t > 0.1 && out1 < 1;
      r.amount.style.visibility = vis ? "visible" : "hidden";
      r.amount.style.opacity = String(clamp(inv(0.1, 0.35, t)) * (1 - out1));
      r.amount.style.transform = `translateY(${((1 - p) * 46 - out1 * 60).toFixed(2)}px) scale(${(0.93 + 0.07 * p).toFixed(4)})`;
    }

    // FROZEN stamp
    slam(r.stamp, t, T.frozen, { rot: -7, from: 2.4, dur: 0.2, outAt: rowOut, fadeOut: 0.28 });
    // flash tint
    r.flash.style.opacity = t >= T.frozen ? String(0.62 * (1 - E.outCubic(inv(T.frozen, T.frozen + 0.55, t)))) : "0";

    // Not stolen — frozen.
    lifecycle(r.notline, t, T.not - 0.08, rowOut, { dy: 34, dur: 0.45 });
    r.strike.style.transform = `scaleX(${E.outCubic(inv(T.stolen, T.stolen + 0.24, t)).toFixed(4)})`;
    setHL(r.hlFrozen, E.outCubic(inv(T.frozen2 + 0.02, T.frozen2 + 0.4, t)));

    // ID card
    {
      const pin = inv(T.rohan - 0.08, T.rohan + 0.48, t);
      const e = E.outBackSoft(pin);
      r.id.style.visibility = pin > 0 && out1 < 1 ? "visible" : "hidden";
      r.id.style.opacity = String(clamp(pin * 2.2) * (1 - out1));
      r.id.style.transform = `translate3d(${((1 - e) * -40).toFixed(2)}px, ${((1 - e) * 110 - out1 * 50).toFixed(2)}px, 0) rotate(${lerp(-5.5, -1.6, E.outCubic(pin)).toFixed(2)}deg)`;
    }
    lifecycle(r.noScam, t, T.rohan + 0.12, rowOut, { dy: 26, dur: 0.45 });
    lifecycle(r.question, t, T.so - 0.06, rowOut, { dy: 36, dur: 0.55 });
    setHL(r.hlProve, E.outCubic(inv(T.prove - 0.04, T.prove + 0.55, t)));

    // Name tag
    {
      const pin = inv(T.rick + 0.04, T.rick + 0.36, t);
      const out = E.inOutCubic(inv(titleIn + 0.15, titleIn + 0.4, t));
      const e = E.outBack(pin);
      r.nametag.style.visibility = pin > 0 && out < 1 ? "visible" : "hidden";
      r.nametag.style.opacity = String(clamp(pin * 2.5) * (1 - out));
      r.nametag.style.transform = `scale(${(0.55 + 0.45 * e).toFixed(3)}) translateY(${(-out * 16).toFixed(1)}px)`;
    }

    // Title sheet
    {
      const pin = inv(titleIn, titleIn + 0.58, t);
      const e = E.outCubic(pin);
      r.title.style.visibility = pin > 0 ? "visible" : "hidden";
      r.title.style.opacity = String(clamp(pin * 2.2));
      r.title.style.transform = `translate3d(0, ${((1 - e) * 96).toFixed(2)}px, 0) scale(${(0.965 + 0.035 * e).toFixed(4)})`;
    }
    setHL(r.hlDesk, t >= T.desk + 0.02 ? E.outCubic(inv(T.desk + 0.02, T.desk + 0.42, t)) : 0);
    {
      const pin = inv(T.desk + 0.16, T.desk + 0.56, t);
      r.lead.style.opacity = String(clamp(pin) * 1.0);
      r.lead.style.transform = `translateY(${((1 - E.outCubic(pin)) * 16).toFixed(2)}px)`;
    }
    r.chips.forEach((chip, i) => {
      const at = T.desk + 0.3 + i * 0.14;
      const pin = inv(at, at + 0.34, t);
      const e = E.outBackSoft(pin);
      chip.style.opacity = String(clamp(pin * 2.4));
      chip.style.transform = `scale(${(0.6 + 0.4 * e).toFixed(3)}) translateY(${((1 - E.outCubic(pin)) * 14).toFixed(1)}px)`;
      chip.style.visibility = pin > 0 ? "visible" : "hidden";
    });
  }

  return { root, render };
}
