// Deterministic seeded PRNG (Mulberry32) so gameplay and showcase captures are reproducible.

export function createRng(seed = 1) {
  let state = (seed >>> 0) || 1;
  return {
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(min, maxInclusive) {
      return min + Math.floor(this.next() * (maxInclusive - min + 1));
    },
    pick(list) {
      return list[Math.floor(this.next() * list.length)];
    },
    range(min, max) {
      return min + this.next() * (max - min);
    },
    getState() {
      return state;
    },
  };
}
