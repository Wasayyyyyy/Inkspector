// Seeded random number generator (mulberry32). All randomness in src/sim goes through here
// so that the same seed + params reproduce identical results (ARCHITECTURE §13).

/** FNV-1a 32-bit string hash, optionally continuing from a previous hash value. */
function hashString(str, h = 0x811c9dc5) {
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Turns any seed (number or string) into a well-mixed unsigned 32-bit integer. */
function normalizeSeed(seed) {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    // Mix so that neighbouring seeds (42, 43) start far apart in state space.
    return hashString('seed:' + Math.floor(seed));
  }
  return hashString('seed:' + String(seed));
}

/**
 * Creates a seeded RNG.
 * `fork(label)` derives a child RNG from this RNG's *seed* and the label, not from its current
 * state: forking never consumes numbers from the parent, and the same label always yields the
 * same stream. The model relies on this to give every document its own stream (common random
 * numbers across parameter values) and to keep calibration independent of the test batch.
 * @param {number|string} seed
 */
export function createRng(seed) {
  const seed32 = normalizeSeed(seed);
  let state = seed32;

  function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  return {
    seed: seed32,
    random,
    /** Integer in [lo, hi] inclusive. */
    int(lo, hi) {
      return lo + Math.floor(random() * (hi - lo + 1));
    },
    /** Normal deviate via Box–Muller (no cached spare, keeps the stream simple). */
    normal(mu = 0, sd = 1) {
      const u1 = 1 - random(); // (0,1], avoids log(0)
      const u2 = random();
      return mu + sd * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    },
    chance(p) {
      return random() < p;
    },
    pick(array) {
      return array[Math.floor(random() * array.length)];
    },
    /** Fisher–Yates, in place. */
    shuffle(array) {
      for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
      }
      return array;
    },
    fork(label) {
      return createRng(hashString(String(label), seed32 ^ 0x9e3779b9));
    },
  };
}
