// Deterministic frame renderer: drives the web stage frame-by-frame over CDP and pipes PNGs into ffmpeg.
// usage: node scripts/render.mjs [--workers 4] [--url http://127.0.0.1:5183/?capture=1] [--out out/lrd-explainer.mp4]
//                                [--audio audio/mix_master.wav] [--crf 15] [--preset slow] [--keep]
// Requires: ffmpeg on PATH (or FFMPEG env), Chrome (CHROME env or default install path), vite dev/preview server running.
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, rmSync, existsSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const arg = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : def;
};
const flag = (name) => args.includes(`--${name}`);

const URL = arg("url", "http://127.0.0.1:5183/?capture=1");
const OUT = path.resolve(ROOT, arg("out", "out/lrd-explainer.mp4"));
const AUDIO = path.resolve(ROOT, arg("audio", "audio/mix_master.wav"));
const CRF = arg("crf", "15");
const PRESET = arg("preset", "slow");
// lossless PNG screenshots are ~5x slower to encode in Chrome (≈770 ms/frame vs ≈150 ms/frame for JPEG q98)
const FORMAT = arg("format", "jpeg");
const QUALITY = parseInt(arg("quality", "98"), 10);
const WORKERS = Math.max(1, parseInt(arg("workers", "5"), 10));
const FFMPEG = process.env.FFMPEG || "ffmpeg";
const FFPROBE = process.env.FFPROBE || "ffprobe";
const CHROME =
  process.env.CHROME ||
  ["C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe"].find((p) => existsSync(p)) ||
  "chrome";

const TL = JSON.parse(readFileSync(path.join(ROOT, "public/timeline.json"), "utf8"));
const FPS = TL.fps || 30;
const WIDTH = TL.width || 1920;
const HEIGHT = TL.height || 1080;
const TOTAL = Number(process.env.RENDER_TEST_FRAMES) || Math.round((TL.total ?? 0) * FPS) || TL.totalFrames;
const START_FRAME = Number(process.env.RENDER_TEST_START) || 0;
if (!TOTAL) throw new Error("timeline.json has no total/totalFrames");

const WORK = path.join(ROOT, "out", ".render");
mkdirSync(WORK, { recursive: true });
mkdirSync(path.dirname(OUT), { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

async function openChrome(port, profileDir) {
  const proc = spawn(
    CHROME,
    [
      "--headless=new",
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profileDir}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-gpu",
      "--hide-scrollbars",
      "--disable-extensions",
      "--disable-background-networking",
      "--disable-sync",
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
      "--disable-backgrounding-occluded-windows",
      "--force-device-scale-factor=1",
      `--window-size=${WIDTH},${HEIGHT}`,
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  let page;
  for (let i = 0; i < 100; i++) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      page = targets.find((t) => t.type === "page");
      if (page) break;
    } catch {}
    await sleep(200);
  }
  if (!page) throw new Error("Chrome did not start for " + port);

  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.onopen = res;
    ws.onerror = () => rej(new Error("ws error"));
  });
  let nextId = 1;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (!msg.id) return;
    const p = pending.get(msg.id);
    if (!p) return;
    pending.delete(msg.id);
    if (msg.error) p.reject(new Error(msg.error.message));
    else p.resolve(msg.result);
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  await send("Page.enable");
  await send("Runtime.enable");
  const evaluate = async (expression) => {
    const res = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
    return res.result?.value;
  };
  return {
    send,
    evaluate,
    async close() {
      try {
        ws.close();
      } catch {}
      try {
        proc.kill();
      } catch {}
    },
  };
}

async function renderSegment(idx, f0, f1) {
  // f0 inclusive, f1 exclusive
  const port = 9400 + idx;
  const profile = path.join(WORK, `chrome-prof-${port}`);
  rmSync(profile, { recursive: true, force: true });
  const segFile = path.join(WORK, `seg-${String(idx).padStart(2, "0")}.mp4`);
  const b = await openChrome(port, profile);
  const ff = spawn(
    FFMPEG,
    [
      "-hide_banner", "-loglevel", "error", "-y",
      "-f", "image2pipe", "-framerate", String(FPS), "-c:v", FORMAT === "jpeg" ? "mjpeg" : "png", "-i", "-",
      "-an",
      "-c:v", "libx264", "-preset", PRESET, "-crf", CRF,
      "-pix_fmt", "yuv420p", "-r", String(FPS),
      "-g", String(FPS * 2), "-keyint_min", String(FPS * 2), "-sc_threshold", "0",
      "-threads", "2",
      "-movflags", "+faststart",
      segFile,
    ],
    { stdio: ["pipe", "ignore", "inherit"] },
  );
  const ffDone = new Promise((resolve, reject) => {
    ff.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg seg ${idx} exited ${code}`))));
    ff.on("error", reject);
  });
  try {
    await b.send("Emulation.setDeviceMetricsOverride", { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false });
    await b.send("Page.navigate", { url: URL });
    const start = Date.now();
    while (Date.now() - start < 60000) {
      try {
        if (await b.evaluate("window.__READY === true && document.fonts.status === 'loaded'")) break;
      } catch {}
      await sleep(200);
    }
    if (!(await b.evaluate("window.__READY === true"))) throw new Error("stage did not become READY");
    // warm-up: draw a frame and make sure the page has painted once
    await b.evaluate(`window.DirectorTimeline.setTime(0); new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))`);

    const t0 = Date.now();
    for (let f = f0; f < f1; f++) {
      const t = f / FPS;
      // every scene render(t) is a synchronous pure function of t; captureScreenshot forces a fresh compositor frame
      await b.evaluate(`(window.DirectorTimeline.setTime(${t.toFixed(5)}), true)`);
      const shot = await b.send("Page.captureScreenshot", {
        format: FORMAT,
        ...(FORMAT === "jpeg" ? { quality: QUALITY } : {}),
        fromSurface: true,
        captureBeyondViewport: false,
      });
      const buf = Buffer.from(shot.data, "base64");
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
      const done = f - f0 + 1;
      if (done % 120 === 0 || f === f1 - 1) {
        const el = (Date.now() - t0) / 1000;
        const rate = done / el;
        const eta = (f1 - f - 1) / rate;
        log(`worker ${idx}: ${done}/${f1 - f0} frames  ${rate.toFixed(2)} fps  eta ${Math.round(eta)}s`);
      }
    }
    ff.stdin.end();
    await ffDone;
  } finally {
    try {
      ff.stdin.end();
    } catch {}
    await b.close();
  }
  return segFile;
}

const tStart = Date.now();
log(`rendering ${TOTAL} frames @ ${FPS}fps = ${(TOTAL / FPS).toFixed(2)}s  ${WIDTH}x${HEIGHT}  workers=${WORKERS}`);
log(`url=${URL}`);

// split frames evenly
const per = Math.ceil(TOTAL / WORKERS);
const ranges = [];
for (let i = 0; i < WORKERS; i++) {
  const f0 = START_FRAME + i * per;
  const f1 = Math.min(START_FRAME + TOTAL, START_FRAME + (i + 1) * per);
  if (f0 < f1) ranges.push([i, f0, f1]);
}
const segFiles = await Promise.all(ranges.map(([i, a, b]) => renderSegment(i, a, b)));
log("segments done in", Math.round((Date.now() - tStart) / 1000) + "s");

// verify every segment got the expected frame count
for (let i = 0; i < ranges.length; i++) {
  const [idx, f0, f1] = ranges[i];
  const probe = spawnSync(
    FFPROBE,
    ["-v", "error", "-count_frames", "-select_streams", "v:0", "-show_entries", "stream=nb_read_frames", "-of", "default=nw=1:nk=1", segFiles[i]],
    { encoding: "utf8" },
  );
  const n = parseInt((probe.stdout || "").trim(), 10);
  if (n !== f1 - f0) throw new Error(`segment ${idx}: expected ${f1 - f0} frames, got ${n}`);
}
log("all segments verified");

const listFile = path.join(WORK, "concat.txt");
writeFileSync(listFile, segFiles.map((f) => `file '${f.replace(/\\/g, "/")}'`).join("\n") + "\n");
const rawFile = path.join(WORK, "video.mp4");
const r1 = spawnSync(
  FFMPEG,
  ["-hide_banner", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", listFile, "-c", "copy", rawFile],
  { stdio: "inherit" },
);
if (r1.status !== 0) throw new Error("concat failed");

// mux with audio, two-pass loudness check is already baked into mix_master.wav (mix.py loudnorm)
const r2 = spawnSync(
  FFMPEG,
  [
    "-hide_banner", "-loglevel", "error", "-y",
    "-i", rawFile, "-i", AUDIO,
    "-map", "0:v:0", "-map", "1:a:0",
    "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-ac", "2",
    "-shortest", "-movflags", "+faststart",
    OUT,
  ],
  { stdio: "inherit" },
);
if (r2.status !== 0) throw new Error("mux failed");

if (!flag("keep")) {
  const tryRm = (p) => {
    for (let i = 0; i < 4; i++) {
      try {
        rmSync(p, { recursive: true, force: true });
        return;
      } catch {
        spawnSync(process.platform === "win32" ? "cmd" : "sleep", process.platform === "win32" ? ["/c", "ping -n 2 127.0.0.1 >nul"] : ["1"]);
      }
    }
  };
  for (const f of segFiles) tryRm(f);
  tryRm(listFile);
  tryRm(rawFile);
  for (const [i] of ranges) tryRm(path.join(WORK, `chrome-prof-${9400 + i}`));
}
log("wrote", OUT, "in", Math.round((Date.now() - tStart) / 1000) + "s");
