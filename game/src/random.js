// A tiny seeded random-number helper.
// The screenshot scenes use this so a given seed always stages the
// exact same crowd, the same bounce and the same loose balls.

export function makeRng(seed) {
  // Keep the internal state as an unsigned 32-bit integer.
  let state = (seed >>> 0) || 0x9e3779b9;

  function nextInt() {
    // A small integer hash: scramble, shift, scramble again.
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  return {
    // A float in [0, 1).
    next() {
      return nextInt();
    },
    // A float in [min, max).
    range(min, max) {
      return min + nextInt() * (max - min);
    },
    // An integer in [min, max] inclusive.
    int(min, max) {
      return min + Math.floor(nextInt() * (max - min + 1));
    },
    // Pick one element of an array.
    pick(list) {
      return list[Math.floor(nextInt() * list.length)];
    },
    // True with the given probability.
    chance(p) {
      return nextInt() < p;
    },
    // A fresh sub-stream so two systems can draw independently.
    fork(salt) {
      return makeRng((state ^ Math.imul(salt + 1, 2654435761)) >>> 0);
    },
  };
}

// Shuffle a copy of an array without touching the original.
export function shuffled(rng, list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng.next() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}
