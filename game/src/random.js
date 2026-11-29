// Seeded random number generator (mulberry32). The sandbox uses it for
// material grain, particle jitter and the deterministic screenshot scenes,
// so a scene built for a screenshot renders the same way every time.

export function makeRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randRange(rng, low, high) {
  return low + (high - low) * rng();
}

export function randPick(rng, list) {
  return list[Math.floor(rng() * list.length) % list.length];
}
