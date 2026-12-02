// Particles — ledakan, trail bola, teks melayang (+300, CHAIN x3, CLOSE CALL).
// Pool dialokasikan sekali; update murni angka (tanpa DOM), render menggambar.
export const PARTICLE_MAX = 320;

export function createParticles() {
  const parts = [];
  for (let i = 0; i < PARTICLE_MAX; i += 1) {
    parts.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 4, color: '#FFFFFF', grav: 0 });
  }
  const texts = [];
  for (let i = 0; i < 24; i += 1) {
    texts.push({ active: false, x: 0, y: 0, life: 0, maxLife: 1, text: '', color: '#FFFFFF', size: 22 });
  }
  return { parts, texts };
}

function freePart(pool) {
  for (const p of pool.parts) if (!p.active) return p;
  return null;
}

export function spawnBurst(pool, x, y, color, n, speed = 260, random = Math.random) {
  for (let i = 0; i < n; i += 1) {
    const p = freePart(pool);
    if (!p) return;
    const a = random() * Math.PI * 2;
    const s = speed * (0.4 + random() * 0.8);
    p.active = true;
    p.x = x; p.y = y;
    p.vx = Math.cos(a) * s;
    p.vy = Math.sin(a) * s;
    p.maxLife = 0.5 + random() * 0.5;
    p.life = p.maxLife;
    p.size = 3 + random() * 6;
    p.color = color;
    p.grav = 140;
  }
}

export function spawnRing(pool, x, y, color, n = 26) {
  for (let i = 0; i < n; i += 1) {
    const p = freePart(pool);
    if (!p) return;
    const a = (i / n) * Math.PI * 2;
    p.active = true;
    p.x = x; p.y = y;
    p.vx = Math.cos(a) * 320;
    p.vy = Math.sin(a) * 320;
    p.maxLife = 0.45;
    p.life = 0.45;
    p.size = 5;
    p.color = color;
    p.grav = 0;
  }
}

export function spawnText(pool, x, y, text, color, size = 24) {
  for (const t of pool.texts) {
    if (t.active) continue;
    t.active = true;
    t.x = x; t.y = y;
    t.maxLife = 1.1;
    t.life = 1.1;
    t.text = text;
    t.color = color;
    t.size = size;
    return;
  }
}

export function updateParticles(pool, dt) {
  for (const p of pool.parts) {
    if (!p.active) continue;
    p.life -= dt;
    if (p.life <= 0) { p.active = false; continue; }
    p.vy += p.grav * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - 1.4 * dt;
    p.vy *= 1 - 1.4 * dt;
  }
  for (const t of pool.texts) {
    if (!t.active) continue;
    t.life -= dt;
    if (t.life <= 0) { t.active = false; continue; }
    t.y -= 42 * dt;
  }
}

export function activeCount(pool) {
  let n = 0;
  for (const p of pool.parts) if (p.active) n += 1;
  return n;
}
