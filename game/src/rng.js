// rng.js — a tiny seeded random source (mulberry32). Combat rolls and the
// screenshot staging both draw from it, so a seed always replays the same
// battle. Nothing in the game calls Math.random directly.

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  const next = () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    chance: (percent) => next() * 100 < percent,
    // A percentile roll that reports itself, so a miss can say exactly how
    // close it was ("rolled 91 vs 85") instead of just blaming the fog.
    roll: (percent) => {
      const value = Math.floor(next() * 100) + 1;
      return { hit: value <= percent, value, percent };
    },
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    // A named sub-stream: same seed + same label always replays the same
    // sequence, independent of how many rolls the main stream has spent.
    fork: (label) => {
      let h = seed >>> 0;
      for (const ch of String(label)) h = (Math.imul(h, 31) + ch.charCodeAt(0)) | 0;
      return makeRng(h);
    },
  };
}
