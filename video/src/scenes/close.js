// CLOSING (130.97 → 143.00) — three promises → end card + Rick's exit through the portal
import { clamp, inv, lerp, E, bump } from "../lib/anim.js";
import { q, qa, setHL, lifecycle, slam, applyShake } from "./common.js";
import { icon } from "./icons.js";

export function createClose(ctx) {
  const { TL } = ctx;
  const w = (b, word, nth = 0, off = 0) => TL.w(b, word, nth, off);
  const t0 = TL.start("close");
  const total = TL.total;
  const T = {
    protect: w("close", "Protect"), investigation: w("close", "investigation"), without: w("close", "without"), punishing: w("close", "punishing"), the: w("close", "the"), innocent: w("close", "innocent"),
    clear: w("close", "Clear"), amounts: w("close", "amounts"), replayable: w("close", "Replayable"), rules: w("close", "rules"),
    proof: w("close", "Proof"), handled: w("close", "handled"), dignity: w("close", "dignity"),
    lien: w("close", "Lien"), resolution: w("close", "Resolution"), desk: w("close", "Desk"), inOpen: w("close", "in"), open: w("close", "open"),
    now: w("close", "Now"), go: w("close", "go"), unfreeze: w("close", "unfreeze"), something: w("close", "something"),
  };
  const wordIn = T.lien - 0.42;

  const root = document.createElement("div");
  root.className = "scene";
  root.id = "sc-close";
  root.innerHTML = `
  <div id="cl-shake" class="abs" style="inset:0">

    <!-- ===== promises phase ===== -->
    <div id="cl-kicker" class="abs" style="left:96px; top:94px"><span class="kicker">Why this exists</span></div>
    <div id="cl-statement" class="abs serif" style="left:94px; top:126px; width:1340px; font-size:82px; font-weight:860; letter-spacing:-.034em; line-height:1.0">
      <div class="cl-sline" style="white-space:nowrap">Protect the investigation,</div>
      <div class="cl-sline" style="white-space:nowrap"><span class="hl" id="cl-hl"><span class="hl-fill"></span><span class="hl-text">without punishing the innocent.</span></span></div>
    </div>

    <div id="cl-p1" class="cl-promise" style="left:96px; top:380px">
      <div class="tape" style="left:148px; top:-15px; transform:rotate(-3deg)"></div>
      <div class="no">01 · CLEAR AMOUNTS</div>
      <div class="ttl">Clear amounts</div>
      <div style="margin-top:16px; padding:14px 16px; border-radius:9px; background:var(--paper); border:1.4px solid rgba(21,25,29,.22)">
        <div style="display:flex; justify-content:space-between; align-items:baseline"><span class="serif tnum" style="font-size:40px; font-weight:840; letter-spacing:-.02em">₹1,85,000</span><span class="mono" style="font-size:11.5px; letter-spacing:.1em; opacity:.6">ON HOLD</span></div>
        <div style="height:9px; border-radius:5px; background:#e4ddcd; margin:9px 0 9px; overflow:hidden"><div style="width:74.76%; height:100%; background:var(--blue)"></div></div>
        <div style="display:flex; justify-content:space-between; align-items:baseline"><span class="serif tnum" style="font-size:29px; font-weight:800; letter-spacing:-.015em">₹62,450</span><span class="mono" style="font-size:11.5px; letter-spacing:.1em; opacity:.6">USABLE NOW</span></div>
      </div>
      <div class="dsc">The two numbers that matter most, in the biggest type on the page.</div>
    </div>

    <div id="cl-p2" class="cl-promise" style="left:538px; top:380px">
      <div class="tape" style="left:148px; top:-15px; transform:rotate(2deg)"></div>
      <div class="no">02 · REPLAYABLE RULES</div>
      <div class="ttl">Replayable rules</div>
      <div style="margin-top:16px; padding:14px 16px; border-radius:9px; background:var(--paper); border:1.4px solid rgba(21,25,29,.22); display:flex; flex-wrap:wrap; gap:8px; min-height:118px; align-content:flex-start">
        <span class="chip" style="font-size:13.5px">Oldest first</span>
        <span class="chip" style="font-size:13.5px">FIFO</span>
        <span class="chip" style="font-size:13.5px">Exact paise</span>
        <span class="chip yellow" style="font-size:13.5px">Clean money spends first</span>
        <span class="chip" style="font-size:13.5px">Loops counted once</span>
      </div>
      <div class="dsc">Every traced rupee can be replayed and checked by anyone. No black box. No AI guessing.</div>
    </div>

    <div id="cl-p3" class="cl-promise" style="left:980px; top:380px">
      <div class="tape" style="left:148px; top:-15px; transform:rotate(-2deg)"></div>
      <div class="no">03 · PROOF WITH DIGNITY</div>
      <div class="ttl">Proof with dignity</div>
      <div style="margin-top:16px; padding:14px 16px; border-radius:9px; background:var(--paper); border:1.4px solid rgba(21,25,29,.22); min-height:118px">
        <div class="serif" style="font-size:25px; font-weight:700; line-height:1.18; letter-spacing:-.01em">A hold is not a finding that you did anything wrong.</div>
        <div class="dev" style="font-size:17px; font-weight:600; margin-top:9px; opacity:.78">होल्ड का अर्थ यह नहीं है कि आपने कुछ गलत किया है।</div>
      </div>
      <div class="dsc">Plain-language reasons in English, हिंदी and मराठी. A person reads the original and decides.</div>
    </div>

    <!-- ===== end card phase ===== -->
    <div id="cl-endkicker" class="abs" style="left:96px; top:92px"><span class="kicker">Lien Resolution Desk · Field Guide № 01</span></div>
    <div id="cl-wordmark" class="abs" style="left:88px; top:142px; width:1360px">
      <div class="serif" style="font-size:158px; font-weight:900; line-height:.86; letter-spacing:-.048em; white-space:nowrap">Lien Resolution</div>
      <div style="display:flex; align-items:baseline; gap:30px; margin-top:10px; white-space:nowrap">
        <span class="serif" style="font-size:158px; font-weight:900; line-height:.88; letter-spacing:-.048em"><span class="hl" id="cl-hl-desk"><span class="hl-fill"></span><span class="hl-text">Desk.</span></span></span>
        <span class="serif" id="cl-open" style="font-size:62px; font-weight:640; font-style:italic; color:var(--blue); letter-spacing:-.02em">in the open.</span>
      </div>
    </div>

    <div id="cl-rule" class="rule abs" style="left:96px; top:486px; width:1320px; transform-origin:0 50%"></div>
    <div id="cl-tagline" class="abs" style="left:96px; top:512px; width:880px; font-size:29px; line-height:1.4; color:var(--muted); font-weight:500">
      A prototype field guide to unfreezing innocent money — with receipts, rules you can replay, and a human making the call.
    </div>
    <div id="cl-chips" class="abs" style="left:96px; top:628px; display:flex; flex-wrap:wrap; gap:12px; width:920px">
      <span class="chip chip-pop">Prototype · 100% synthetic data</span>
      <span class="chip chip-pop">6 demo roles</span>
      <span class="chip chip-pop">English · हिंदी · मराठी</span>
      <span class="chip chip-pop">Mobile-first holder page</span>
      <span class="chip chip-pop ghost" style="border-style:dashed">React · FastAPI · SQLite</span>
    </div>
    <div id="cl-cta" class="abs" style="left:96px; top:752px; z-index:12; transform-origin:0 50%">
      <div style="display:inline-flex; align-items:center; gap:14px; background:var(--ink); color:var(--cream); border-radius:12px; padding:18px 26px 17px; box-shadow:9px 10px 0 var(--yellow); transform:rotate(-2deg); font-family:'Fraunces Variable',Georgia,serif; font-weight:820; font-size:40px; letter-spacing:-.02em; white-space:nowrap">Now go unfreeze something <span style="color:var(--yellow); display:inline-flex">${icon("arrow", 36)}</span></div>
    </div>
    <div id="cl-foot" class="abs mono" style="left:96px; top:892px; font-size:13.5px; letter-spacing:.12em; text-transform:uppercase; color:var(--muted)">A working prototype · the money trail · the proof · the decision</div>

    <!-- sparkles -->
    <svg id="cl-spark1" class="abs" style="left:1402px; top:170px" width="54" height="54" viewBox="0 0 54 54"><path d="M27 2 C29 18 36 25 52 27 C36 29 29 36 27 52 C25 36 18 29 2 27 C18 25 25 18 27 2Z" fill="#FFE14D" stroke="#15191D" stroke-width="3"/></svg>
    <svg id="cl-spark2" class="abs" style="left:128px; top:118px" width="34" height="34" viewBox="0 0 54 54"><path d="M27 2 C29 18 36 25 52 27 C36 29 29 36 27 52 C25 36 18 29 2 27 C18 25 25 18 27 2Z" fill="#F6862B" stroke="#15191D" stroke-width="4"/></svg>
    <svg id="cl-spark3" class="abs" style="left:1320px; top:640px" width="40" height="40" viewBox="0 0 54 54"><path d="M27 2 C29 18 36 25 52 27 C36 29 29 36 27 52 C25 36 18 29 2 27 C18 25 25 18 27 2Z" fill="#2D5C94" stroke="#15191D" stroke-width="4"/></svg>
  </div>
  `;

  const r = {
    shake: q(root, "#cl-shake"),
    kicker: q(root, "#cl-kicker"), statement: q(root, "#cl-statement"), slines: qa(root, ".cl-sline"), hl: q(root, "#cl-hl"),
    cards: [q(root, "#cl-p1"), q(root, "#cl-p2"), q(root, "#cl-p3")],
    endKicker: q(root, "#cl-endkicker"), wordmark: q(root, "#cl-wordmark"), hlDesk: q(root, "#cl-hl-desk"), open: q(root, "#cl-open"),
    rule: q(root, "#cl-rule"), tagline: q(root, "#cl-tagline"), chips: qa(root, "#cl-chips .chip-pop"), chipsWrap: q(root, "#cl-chips"),
    cta: q(root, "#cl-cta"), foot: q(root, "#cl-foot"),
    sparks: [q(root, "#cl-spark1"), q(root, "#cl-spark2"), q(root, "#cl-spark3")],
  };

  function render(t) {
    applyShake(r.shake, t, [{ t: T.something + 0.55, amp: 8 }, { t: T.desk + 0.05, amp: 5 }]);

    /* -------- promises -------- */
    {
      const out = E.inOutCubic(inv(wordIn - 0.26, wordIn + 0.02, t));
      lifecycle(r.kicker, t, t0 + 0.14, wordIn - 0.26, { dy: 20, dur: 0.42 });
      // statement
      {
        const pin = inv(T.protect - 0.14, T.protect + 0.36, t);
        const e = E.outCubic(pin);
        r.statement.style.visibility = pin > 0 && out < 1 ? "visible" : "hidden";
        r.statement.style.opacity = String(clamp(pin * 2) * (1 - out));
        r.statement.style.transform = `translate3d(0, ${((1 - e) * 40 - out * 44).toFixed(2)}px, 0)`;
        r.slines.forEach((ln, i) => {
          const p = inv(T.protect - 0.14 + i * 0.1, T.protect + 0.36 + i * 0.1, t);
          ln.style.opacity = String(clamp(p * 2.2) * (i === 1 ? clamp(inv(T.without - 0.55, T.without - 0.2, t)) : 1));
          ln.style.transform = `translateY(${((1 - E.outCubic(p)) * 34).toFixed(2)}px)`;
        });
      }
      setHL(r.hl, E.outCubic(inv(T.without - 0.06, T.without + 0.62, t)));
      // promise cards
      const cT = [T.clear - 0.06, T.replayable - 0.06, T.proof - 0.06];
      r.cards.forEach((el, i) => {
        const pin = inv(cT[i], cT[i] + 0.46, t);
        const e = E.outBackSoft(pin);
        el.style.visibility = pin > 0 && out < 1 ? "visible" : "hidden";
        el.style.opacity = String(clamp(pin * 2.3) * (1 - out));
        el.style.transform = `translate3d(0, ${((1 - e) * 76 - out * 50).toFixed(2)}px, 0) rotate(${(i === 1 ? 1.1 : i === 2 ? -1.2 : 0.8) * (1 - 0.4 * e) + (1 - e) * (i === 0 ? -4 : i === 1 ? 3 : 4)}deg) scale(${(0.9 + 0.1 * e).toFixed(4)})`;
      });
    }

    /* -------- end card -------- */
    {
      const pin = inv(wordIn, wordIn + 0.6, t);
      const e = E.outCubic(pin);
      lifecycle(r.endKicker, t, wordIn + 0.05, Infinity, { dy: 18, dur: 0.42 });
      r.wordmark.style.visibility = pin > 0 ? "visible" : "hidden";
      r.wordmark.style.opacity = String(clamp(pin * 2.2));
      r.wordmark.style.transform = `translate3d(0, ${((1 - e) * 80).toFixed(2)}px, 0) scale(${(0.955 + 0.045 * e).toFixed(4)})`;
      r.wordmark.style.transformOrigin = "0 40%";
    }
    setHL(r.hlDesk, E.outCubic(inv(T.desk - 0.02, T.desk + 0.42, t)));
    {
      const pin = inv(T.desk + 0.22, T.desk + 0.64, t);
      const e = E.outBackSoft(pin);
      r.open.style.opacity = String(clamp(pin * 2.2));
      r.open.style.transform = `translateX(${((1 - e) * 30).toFixed(2)}px)`;
      r.open.style.display = "inline-block";
    }
    {
      const p = E.inOutCubic(inv(T.open + 0.05, T.open + 0.55, t));
      r.rule.style.transform = `scaleX(${p.toFixed(4)})`;
    }
    lifecycle(r.tagline, t, T.open + 0.12, Infinity, { dy: 22, dur: 0.45 });
    r.chips.forEach((chip, i) => {
      const at = T.open + 0.3 + i * 0.09;
      const pin = inv(at, at + 0.34, t);
      const e = E.outBackSoft(pin);
      chip.style.visibility = pin > 0 ? "visible" : "hidden";
      chip.style.opacity = String(clamp(pin * 2.4));
      chip.style.transform = `scale(${(0.6 + 0.4 * e).toFixed(3)}) translateY(${((1 - E.outCubic(pin)) * 12).toFixed(1)}px)`;
    });
    lifecycle(r.foot, t, T.open + 0.55, Infinity, { dy: 12, dur: 0.45 });
    slam(r.cta, t, T.something + 0.5, { rot: -2, from: 1.6, dur: 0.22, wobble: true });

    // sparkles twinkle
    const sT = [T.desk + 0.1, T.open + 0.2, T.something + 0.55];
    r.sparks.forEach((sp, i) => {
      const pin = inv(sT[i], sT[i] + 0.4, t);
      const tw = 0.82 + 0.18 * Math.sin(t * (4.2 + i) + i);
      sp.style.opacity = String(clamp(pin));
      sp.style.transform = `scale(${(pin > 0 ? (0.4 + 0.6 * E.outBackSoft(pin)) * tw : 0).toFixed(3)}) rotate(${(t * 14 + i * 40).toFixed(1)}deg)`;
    });
  }

  return { root, render };
}
