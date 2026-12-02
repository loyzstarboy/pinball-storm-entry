// Upgrade — 16 kanonik (state.js CANON_UPGRADES), pick-1-of-3 antar wave.
// Roll deterministik per seed; tidak ada upgrade yang diulang dalam satu run
// (kecuali semua sudah dimiliki — lalu boleh pilih lagi yang stackable).
import { CANON_UPGRADES } from './state.js';
import { BALL } from './config.js';
import { shuffle } from './random.js';

// 3 pilihan acak dari upgrade yang belum dimiliki.
export function rollUpgrades(random, owned) {
  const ownedSet = new Set(owned);
  let pool = CANON_UPGRADES.filter((u) => !ownedSet.has(u.id));
  if (pool.length < 3) pool = CANON_UPGRADES.slice(); // semua dimiliki: tawarkan lagi
  return shuffle(random, pool).slice(0, 3);
}

// Terapkan upgrade ke state + bola. Mengembalikan teks efek untuk HUD.
export function applyUpgrade(state, ball, id) {
  state.upgradesOwned.push(id);
  switch (id) {
    case 'bigger':
      ball.r = BALL.bigRadius; // +20% (34 -> 41); dulu hardcode 70
      return 'BALL +20% BIGGER';
    case 'heavy':
      return 'BOSS DMG 50 -> 75';
    case 'spiked':
      return 'ENEMY DMG +1';
    case 'flippers':
      return 'FLIPPER POWER +35%';
    case 'magnet':
      return 'BALL PULLED TO FOES';
    case 'shield':
      state.shieldCharges += 1;
      return 'SHIELD +1 (SURVIVE 1 DRAIN)';
    case 'extra':
      state.balls = Math.min(5, state.balls + 1);
      return '+1 BALL (MAX 5)';
    case 'mult':
      return 'MULTIPLIER LEVELS IN 1 SAVE';
    case 'bumper':
      return 'BUMPER POINTS +50%';
    case 'waveshield':
      state.shieldCharges += 1;
      return 'FREE SHIELD EACH WAVE';
    case 'combo':
      return 'COMBO NEVER RESETS';
    case 'lucky':
      return '10% MEGA BOUNCE';
    case 'fire':
      return 'FIRE BALL: BURN 10/S FOR 3S';
    case 'slow':
      return 'SLOW-MO 3S IN DANGER ZONE';
    case 'double':
      state.doubleWave = state.wave + 1;
      return 'ALL POINTS x2 NEXT WAVE';
    case 'chain':
      return 'MINE RADIUS 180, CHAIN MAX x7';
    default:
      return '';
  }
}

// Apakah upgrade aktif untuk run ini.
export function hasUpgrade(state, id) {
  return state.upgradesOwned.includes(id);
}

// Damage bola ke boss: 50 base, 75 Heavy Ball.
export function ballDamageToBoss(state) {
  return hasUpgrade(state, 'heavy') ? 75 : 50;
}

// Damage bola ke musuh: 1 base, 2 Spiked Ball.
export function ballDamageToEnemy(state) {
  return hasUpgrade(state, 'spiked') ? 2 : 1;
}

// Radius ledakan mine: 120 base, 180 Chain Master.
export function mineRadius(state) {
  return hasUpgrade(state, 'chain') ? 180 : 120;
}

// Chain max: x5 base, x7 Chain Master.
export function chainMax(state) {
  return hasUpgrade(state, 'chain') ? 7 : 5;
}
