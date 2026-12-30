// Timeline access helpers shared by every scene.
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9'-]/g, "");

export async function loadTimeline() {
  const res = await fetch("./timeline.json");
  const tl = await res.json();
  const byId = {};
  for (const b of tl.beats) {
    b.wordList = b.words || [];
    byId[b.id] = b;
  }
  const TL = {
    ...tl,
    beats: tl.beats,
    byId,
    beat(id) {
      const b = byId[id];
      if (!b) throw new Error("unknown beat " + id);
      return b;
    },
    start(id) {
      return byId[id].start;
    },
    end(id) {
      return byId[id].end;
    },
    /** Global start time of the nth occurrence of a word (default first) in a beat. */
    w(id, word, nth = 0, offset = 0) {
      const b = byId[id];
      const target = norm(word);
      let seen = 0;
      for (const it of b.wordList) {
        if (norm(it.w) === target) {
          if (seen === nth) return it.start + offset;
          seen++;
        }
      }
      // fall back to substring match
      seen = 0;
      for (const it of b.wordList) {
        if (norm(it.w).includes(target)) {
          if (seen === nth) return it.start + offset;
          seen++;
        }
      }
      return b.start + offset;
    },
    beatAt(t) {
      for (const b of tl.beats) if (t >= b.start && t < b.end) return b;
      return tl.beats[tl.beats.length - 1];
    },
    local(id, t) {
      return t - byId[id].start;
    },
    envAt(t) {
      const b = TL.beatAt(t);
      const f = Math.round((t - b.start) * tl.fps);
      const env = b.env || [];
      return env[Math.max(0, Math.min(env.length - 1, f))] || 0;
    },
  };
  return TL;
}
