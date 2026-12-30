import "./styles.css";
import "./scenes/scenes.css";
import { loadTimeline } from "./lib/timeline.js";
import { clamp, inv, lerp, E, rnd } from "./lib/anim.js";
import { createRick } from "./rick/rick.js";
import { createChoreo } from "./rick/choreo.js";
import { createHook } from "./scenes/hook.js";
import { createTrap } from "./scenes/trap.js";
import { createMoney } from "./scenes/money.js";
import { createProof } from "./scenes/proof.js";
import { createConsole } from "./scenes/console.js";
import { createClose } from "./scenes/close.js";

const CAPTURE = new URLSearchParams(location.search).has("capture");
const stage = document.getElementById("stage");
const scenesEl = document.getElementById("scenes");
const rickLayer = document.getElementById("rick-layer");
const chaptersEl = document.getElementById("chapters");
const captionsEl = document.getElementById("captions");
const chLeft = document.getElementById("ch-left");

const ACT_LABEL = {
  "cold-open": "Cold open",
  act1: "Act I · The trap",
  act2: "Act II · Follow the money",
  act3: "Act III · Proof, not guilt",
  act4: "Act IV · Two pairs of eyes",
  close: "Closing",
};

function makePortal() {
  const d = document.createElement("div");
  d.id = "portal-fx";
  d.innerHTML = `
  <svg viewBox="-230 -230 460 460">
    <defs>
      <radialGradient id="pg" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#0c1a12" stop-opacity="0.2"/>
        <stop offset="42%" stop-color="#1f7a3e" stop-opacity="0.55"/>
        <stop offset="78%" stop-color="#58dd73" stop-opacity="0.92"/>
        <stop offset="100%" stop-color="#b6ffc4" stop-opacity="0.95"/>
      </radialGradient>
      <filter id="pglow" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="14" result="b"/>
        <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
    </defs>
    <g id="portal-spin">
      <circle r="196" fill="url(#pg)" stroke="#15191D" stroke-width="14"/>
      <g fill="none" stroke-linecap="round">
        <path d="M -150 -60 C -70 -170 100 -160 150 -70 C 190 5 150 110 60 150 C -20 185 -120 140 -150 60 C -172 0 -130 -70 -70 -100" stroke="#d9ffe0" stroke-width="20" opacity="0.9"/>
        <path d="M 130 92 C 60 150 -50 150 -110 90 C -155 40 -150 -40 -104 -84 C -50 -130 50 -120 100 -68 C 130 -36 142 20 122 62" stroke="#2f9d52" stroke-width="26" opacity="0.85"/>
        <path d="M -84 -24 C -50 -74 30 -86 74 -50 C 110 -20 112 40 80 74 C 40 112 -40 104 -72 62" stroke="#b6ffc4" stroke-width="14" opacity="0.85"/>
        <path d="M 46 14 C 30 44 -18 50 -42 26 C -62 4 -58 -32 -28 -48 C 2 -62 36 -42 42 -12" stroke="#58dd73" stroke-width="18"/>
      </g>
      <circle r="196" fill="none" stroke="#15191D" stroke-width="13"/>
    </g>
  </svg>`;
  return d;
}

async function boot() {
  const TL = await loadTimeline();
  const portal = makePortal();
  rickLayer.appendChild(portal);
  const rickMount = document.createElement("div");
  rickMount.style.cssText = "position:absolute;inset:0;z-index:1";
  rickLayer.appendChild(rickMount);
  const rick = createRick(rickMount);
  const choreo = createChoreo(TL);

  // ---- scenes
  const ctx = { TL, fps: TL.fps, W: TL.width, H: TL.height, base: "." };
  const makers = { hook: createHook, trap: createTrap, money: createMoney, proof: createProof, console: createConsole, close: createClose };
  const sceneNames = ["hook", "trap", "money", "proof", "console", "close"];
  const ranges = {};
  for (const name of sceneNames) {
    const bs = TL.beats.filter((b) => b.scene === name);
    ranges[name] = { start: Math.min(...bs.map((b) => b.start)), end: Math.max(...bs.map((b) => b.end)) };
  }
  const sceneObjs = [];
  for (const name of sceneNames) {
    const sc = makers[name](ctx);
    sc.root.classList.add("scene");
    sc.root.style.display = "none";
    scenesEl.appendChild(sc.root);
    sceneObjs.push({ name, ...sc, ...ranges[name] });
  }

  // ---- chapters
  const chapters = [
    { at: TL.start("trap1"), num: "Act I", title: "The Trap", sub: "An innocent account · a traceable hold", theme: "cream", hl: "Trap" },
    { at: TL.start("money1"), num: "Act II", title: "Follow the Money", sub: "Chronological replay · FIFO · exact paise", theme: "dark", hl: "Money" },
    { at: TL.start("proof1"), num: "Act III", title: "Proof, Not Guilt", sub: "Receipts in · a human reads · three languages", theme: "cream", hl: "Guilt" },
    { at: TL.start("console1"), num: "Act IV", title: "Two Pairs of Eyes", sub: "Analyst recommends · approver decides · police direct", theme: "cream", hl: "Eyes" },
  ];
  const CH_DUR = 1.16;
  const chapterObjs = chapters.map((c) => {
    const el = document.createElement("div");
    el.className = `chapter ${c.theme}`;
    const inner = c.title.replace(c.hl, `<span class="hl ch-hl${c.theme === "dark" ? " on-dark" : ""}"><span class="hl-fill"></span><span class="hl-text">${c.hl}</span></span>`);
    el.innerHTML = `
      <div class="ch-inner">
        <span class="ch-marker">Lien Resolution Desk · The Hold</span>
        <span class="ch-marker r">Field Guide № 01</span>
        <div class="ch-num">${c.num} · ${fmtClock(c.at)}</div>
        <div class="ch-title">${inner}</div>
        <div class="ch-sub">${c.sub}</div>
      </div>`;
    chaptersEl.appendChild(el);
    return { ...c, el, fill: el.querySelector(".ch-hl .hl-fill") };
  });

  // ---- captions chunking per beat
  const beatChunks = {};
  for (const b of TL.beats) {
    const chunks = [];
    let cur = [];
    const len = (arr) => arr.reduce((n, w) => n + w.w.length + 1, 0);
    for (const wd of b.words) {
      cur.push(wd);
      if (len(cur) > 30 || cur.length >= 5) {
        chunks.push(cur);
        cur = [];
      }
    }
    if (cur.length) chunks.push(cur);
    beatChunks[b.id] = chunks.length ? chunks : [[]];
  }
  let lastCapKey = "";
  function renderCaptions(t, beat) {
    const chunks = beatChunks[beat.id];
    const words = beat.words;
    // active global word index
    let gi = -1;
    for (let i = 0; i < words.length; i++) if (t >= words[i].start) gi = i;
    // map global index -> chunk
    let acc = 0;
    let ci = 0;
    let localActive = -1;
    for (let c = 0; c < chunks.length; c++) {
      const n = chunks[c].length;
      if (gi < acc + n) {
        ci = c;
        localActive = gi - acc;
        break;
      }
      acc += n;
      ci = c;
    }
    if (gi < 0) {
      ci = 0;
      localActive = -1;
    } else if (gi >= words.length) {
      ci = chunks.length - 1;
      localActive = chunks[ci].length - 1;
    }
    const key = beat.id + ":" + ci;
    if (key !== lastCapKey) {
      lastCapKey = key;
      captionsEl.innerHTML = `<span class="cap-who"><i></i>RICK</span><span class="cap-words">${chunks[ci]
        .map((w) => `<span class="cw">${escapeHtml(w.w)}</span>`)
        .join("")}</span>`;
    }
    const spans = captionsEl.querySelectorAll(".cw");
    spans.forEach((sp, i) => {
      sp.className = "cw" + (i < localActive ? " said" : "") + (i === localActive ? " on" : "");
    });
  }

  let lastChrome = "";
  function renderChrome(t, beat) {
    const label = ACT_LABEL[beat.act] || "";
    const key = beat.act + "|" + beat.id;
    if (key !== lastChrome) {
      lastChrome = key;
      chLeft.textContent = label;
    }
  }

  let lastDark = null;
  function setTime(t) {
    t = clamp(t, 0, TL.total);
    const beat = TL.beatAt(t);

    // dark stage during Act II
    const dark = beat.act === "act2";
    if (dark !== lastDark) {
      lastDark = dark;
      stage.classList.toggle("dark", dark);
    }

    // scenes
    for (const sc of sceneObjs) {
      const active = t >= sc.start - 0.001 && t < sc.end - 0.0001;
      const vis = active && !(t >= TL.total - 0.0001);
      sc.root.style.display = vis ? "block" : "none";
      sc.root.style.visibility = vis ? "visible" : "hidden";
      sc.root.style.opacity = vis ? "1" : "0";
      if (vis) sc.render(t);
    }

    // rick
    const rs = choreo.at(t);
    rick.render(rs);
    rickMount.style.display = rs.visible ? "block" : "none";

    // portal
    {
      const hostStart = TL.start("host");
      const nowClose = TL.w("close", "Now");
      const total = TL.total;
      let p = 0;
      let cx = 1638;
      let cy = 548;
      let spin = t * 2.4;
      // host portal
      if (t > hostStart - 0.1 && t < hostStart + 2.1) {
        const open = inv(hostStart - 0.08, hostStart + 0.26, t);
        const close = inv(hostStart + 1.55, hostStart + 2.0, t);
        const eo = E.outBack(open);
        p = eo * (1 - E.inCubic(close));
        spin = t * 3.2 + close * 6;
      }
      // closing portal: opens for Rick's exit, then settles into a small open ring beside the end card
      if (t > nowClose - 0.45) {
        const open = inv(nowClose - 0.42, nowClose - 0.04, t);
        const settle = E.inOutCubic(inv(nowClose + 0.3, nowClose + 1.12, t));
        p = Math.max(p, E.outBack(open) * lerp(1, 0.46, settle));
        cx = 1638;
        cy = 548;
        spin = t * 2.8 + settle * 2;
      }
      if (p > 0.001) {
        portal.style.display = "block";
        portal.style.left = cx + "px";
        portal.style.top = cy + "px";
        portal.style.transform = `scale(${(p * (1 + 0.025 * Math.sin(t * 5))).toFixed(4)}) rotate(${(Math.sin(t * 1.3) * 4).toFixed(2)}deg)`;
        portal.style.opacity = String(clamp(p * 3));
        const g = portal.querySelector("#portal-spin");
        g.setAttribute("transform", `rotate(${(spin * 57.3).toFixed(1)})`);
        portal.style.filter = "drop-shadow(0 0 34px rgba(88,221,115,0.55))";
      } else {
        portal.style.display = "none";
      }
    }

    // chapters
    for (const c of chapterObjs) {
      const lt = t - c.at;
      if (lt >= -0.02 && lt < CH_DUR + 0.04) {
        const pin = inv(-0.02, 0.2, lt);
        const pout = inv(CH_DUR - 0.3, CH_DUR, lt);
        const yIn = (1 - E.outCubic(pin)) * 100;
        const yOut = -E.inOutCubic(pout) * 102;
        c.el.style.visibility = "visible";
        c.el.style.transform = `translate3d(0, ${(yIn + yOut).toFixed(2)}%, 0)`;
        const hp = E.outCubic(inv(0.08, 0.5, lt));
        if (c.fill) c.fill.style.transform = `scaleX(${hp.toFixed(4)}) skewX(-9deg)`;
      } else {
        c.el.style.visibility = "hidden";
      }
    }

    // captions & chrome
    renderCaptions(t, beat);
    renderChrome(t, beat);
  }

  // ---- preload images & fonts before declaring ready
  async function preload() {
    try { await document.fonts.ready; } catch {}
    const imgs = Array.from(document.images);
    await Promise.all(
      imgs.map((im) => (im.complete && im.naturalWidth ? Promise.resolve() : new Promise((res) => { im.onload = res; im.onerror = res; }))),
    );
    // extra images referenced via CSS backgrounds
    const urls = Array.from(new Set(Array.from(document.querySelectorAll("img")).map((i) => i.src)));
    await Promise.all(urls.map((u) => new Promise((res) => { const im = new Image(); im.onload = res; im.onerror = res; im.src = u; })));
  }
  await preload();

  // preview / HUD
  const fit = () => {
    const s = Math.min(window.innerWidth / TL.width, window.innerHeight / TL.height);
    stage.style.transform = `scale(${s})`;
  };
  window.addEventListener("resize", fit);
  fit();

  let audio = null;
  let playing = false;
  let curT = 0;
  let raf = 0;
  let t0 = 0;
  const playBtn = document.getElementById("playbtn");
  const scrub = document.getElementById("scrub");
  const clock = document.getElementById("clock");
  scrub.max = String(TL.total);
  if (!CAPTURE) {
    document.body.classList.add("preview");
    audio = new Audio("/audio/mix_master.wav");
    audio.preload = "auto";
    const tick = () => {
      if (!playing) return;
      const t = audio && !audio.paused ? audio.currentTime : (performance.now() - t0) / 1000;
      curT = Math.min(t, TL.total);
      setTime(curT);
      scrub.value = String(curT);
      clock.textContent = `${curT.toFixed(2)} / ${TL.total.toFixed(2)}`;
      if (curT >= TL.total) {
        playing = false;
        playBtn.textContent = "▶ Play";
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    const start = async () => {
      playing = true;
      playBtn.textContent = "❚❚ Pause";
      t0 = performance.now() - curT * 1000;
      if (audio) {
        audio.currentTime = curT;
        try { await audio.play(); } catch {}
      }
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      playing = false;
      playBtn.textContent = "▶ Play";
      cancelAnimationFrame(raf);
      if (audio) audio.pause();
    };
    playBtn.addEventListener("click", () => (playing ? stop() : start()));
    scrub.addEventListener("input", () => {
      curT = +scrub.value;
      if (audio) audio.currentTime = curT;
      t0 = performance.now() - curT * 1000;
      setTime(curT);
      clock.textContent = `${curT.toFixed(2)} / ${TL.total.toFixed(2)}`;
    });
    window.addEventListener("keydown", (e) => {
      if (e.code === "Space") {
        e.preventDefault();
        playing ? stop() : start();
      }
    });
    const qt = new URLSearchParams(location.search).get("t");
    if (qt !== null) {
      curT = clamp(parseFloat(qt), 0, TL.total);
      setTime(curT);
      scrub.value = String(curT);
      clock.textContent = `${curT.toFixed(2)} / ${TL.total.toFixed(2)}`;
    } else {
      setTime(0);
    }
  } else {
    setTime(0);
  }

  window.DirectorTimeline = {
    fps: TL.fps,
    total: TL.total,
    totalFrames: TL.totalFrames,
    ready: true,
    setTime,
    renderFrame(i) {
      setTime(i / TL.fps);
    },
    snapshot() {
      // compact deterministic state signature for seek checks
      const parts = [];
      parts.push(captionsEl.innerHTML);
      for (const sc of sceneObjs) {
        if (sc.root.style.display === "none") { parts.push(sc.name + ":off"); continue; }
        sc.root.querySelectorAll("[style]").forEach((el, i) => {
          if (i % 7 === 0) parts.push(el.style.transform + "|" + el.style.opacity);
        });
      }
      const rk = rickMount.querySelector("#rick");
      parts.push(rk ? rk.style.transform : "");
      parts.push(chLeft.textContent, stage.className);
      return parts.join("¦");
    },
  };

  if (document.fonts) await document.fonts.ready;
  window.__READY = true;
}

function fmtClock(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
function escapeHtml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

boot().catch((err) => {
  console.error(err);
  document.body.insertAdjacentHTML("beforeend", `<pre style="position:fixed;left:20px;top:20px;z-index:9999;background:#fff;color:#900;padding:16px;font:14px monospace;max-width:1400px;white-space:pre-wrap">BOOT ERROR: ${err.stack || err}</pre>`);
});
