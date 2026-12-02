// Musuh — 8 tipe kanonik (state.js CANON_ENEMIES). Tiap tipe satu perilaku yang
// mengubah cara main; tiap kill = bola sebagai senjata (damage + pantulan).
import { CANON, CANON_ENEMIES } from './state.js';
import { ENEMY_SIZE, FIELD } from './config.js';
import { clampToEllipse } from './ball.js';

export const ENEMY_TYPES = Object.keys(CANON_ENEMIES);

export function createEnemy(type, x, y, random) {
  const def = CANON_ENEMIES[type];
  return {
    active: true, type, x, y,
    vx: 0, vy: 0,
    hp: def.hp, maxHp: def.hp,
    r: ENEMY_SIZE[type] / 2,
    flash: 0, burnT: 0, burnDps: 0,
    // Perilaku per tipe.
    dir: random() < 0.5 ? -1 : 1,
    phase: random() * Math.PI * 2,
    shieldUp: type === 'shield',
    score: def.score,
  };
}

// Gerakan per tipe (dipanggil tiap step). `ball` = bola (untuk Seeker/Magnet).
export function stepEnemy(e, dt, ball, wave, random) {
  if (!e.active) return;
  const speedScale = 0.8 + wave * 0.04;
  e.phase += dt * 2;
  switch (e.type) {
    case 'drone':
      e.x += e.dir * 70 * speedScale * dt;
      e.y += Math.sin(e.phase) * 12 * dt;
      if (e.x < 140 || e.x > 1140) e.dir *= -1;
      break;
    case 'hulk':
      e.x += e.dir * 26 * speedScale * dt;
      e.y += Math.sin(e.phase * 0.5) * 8 * dt;
      if (e.x < 180 || e.x > 1100) e.dir *= -1;
      break;
    case 'seeker':
      // Mengejar bola: arah ke bola, kecepatan sedang.
      {
        const dx = ball.x - e.x;
        const dy = ball.y - e.y;
        const d = Math.hypot(dx, dy) || 1;
        e.vx = (dx / d) * 95 * speedScale;
        e.vy = (dy / d) * 95 * speedScale;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
      }
      break;
    case 'splitter':
      e.x += e.dir * 55 * speedScale * dt;
      e.y += Math.cos(e.phase) * 20 * dt;
      if (e.x < 140 || e.x > 1140) e.dir *= -1;
      break;
    case 'mine':
      // Diam (ranjau). Berdenyut pelan.
      break;
    case 'ghost':
      // Melayang lambat ke bawah, menembus flipper (tidak berinteraksi dengan flipper).
      e.y += 34 * speedScale * dt;
      e.x += Math.sin(e.phase) * 22 * dt;
      if (e.y > FIELD.groundY + 40) e.active = false; // sampai drain: hilang tanpa penalti
      break;
    case 'bomber':
      // Jatuh dari atas; kalau sampai bawah tanpa dihancurkan -> meledak.
      e.y += 120 * speedScale * dt;
      e.x += Math.sin(e.phase * 1.4) * 18 * dt;
      break;
    case 'shield':
      e.x += e.dir * 40 * speedScale * dt;
      if (e.x < 160 || e.x > 1120) e.dir *= -1;
      break;
    default:
      break;
  }
  if (e.flash > 0) e.flash -= dt;
  // Jaga musuh di dalam elips arena (pantulkan arah horizontal kalau mentok).
  const clamped = clampToEllipse(e.x, e.y, e.r);
  if (clamped.outside) {
    e.x = clamped.x;
    e.y = clamped.y;
    if (e.type !== 'seeker') e.dir *= -1;
  }
  // Fire Ball: burn 10/detik selama 3 detik.
  if (e.burnT > 0) {
    e.burnT -= dt;
    e.hp -= e.burnDps * dt;
  }
}

// Damage ke musuh. Mengembalikan 'dead' | 'shield-broken' | 'hit' | 'burn-dead'.
// `dmg` = 1 base, 2 dengan Spiked Ball. Mine/Bomber yang mati memicu ledakan
// (ditangani world via onExplode callback).
export function damageEnemy(e, dmg) {
  if (!e.active) return 'none';
  if (e.type === 'shield' && e.shieldUp) {
    e.shieldUp = false;
    e.flash = 0.25;
    return 'shield-broken'; // hit pertama hanya memecahkan perisai
  }
  e.hp -= dmg;
  e.flash = 0.18;
  if (e.hp <= 0) {
    e.active = false;
    return 'dead';
  }
  return 'hit';
}

// Ledakan mine: semua musuh dalam radius kena 100 damage; mine lain dalam
// radius ikut meledak (chain). Mengembalikan daftar musuh yang kena ledakan.
export function explodeMine(enemies, mine, radius, dmg = CANON.mineDamage) {
  const hit = [];
  for (const e of enemies) {
    if (!e.active || e === mine) continue;
    const d = Math.hypot(e.x - mine.x, e.y - mine.y);
    if (d <= radius) hit.push(e);
  }
  for (const e of hit) {
    if (e.type === 'shield' && e.shieldUp) {
      e.shieldUp = false;
      e.flash = 0.25;
      continue;
    }
    e.hp -= dmg;
    e.flash = 0.25;
    if (e.hp <= 0) e.active = false;
  }
  return hit;
}

// Splitter pecah jadi 2 drone kecil saat kena hit (bukan saat mati).
export function splitEnemy(enemies, e, random) {
  const kids = [];
  for (let i = 0; i < 2; i += 1) {
    const kid = createEnemy('drone', e.x + (i === 0 ? -34 : 34), e.y, random);
    kid.r = 20;
    kid.score = 50;
    kids.push(kid);
  }
  return kids;
}
