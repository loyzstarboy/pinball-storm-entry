// Seeded RNG (mulberry32): seed yang sama = game yang sama, dua run byte identik.
export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pilih satu elemen dari array memakai RNG yang diberi.
export function pick(random, arr) {
  return arr[Math.floor(random() * arr.length)];
}

// Acak urutan (Fisher-Yates) memakai RNG yang diberi — deterministik per seed.
export function shuffle(random, arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}
