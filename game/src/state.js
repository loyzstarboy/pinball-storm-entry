// game/src/state.js — PINBALL STORM canon ledger (aturan 1: SATU source of truth)
// SEMUA angka ekonomi/HUD diturunkan dari LEDGER + konstanta kanon di file ini.
// Tidak ada angka skor/HP/damage yang di-hardcode di file lain: tiap angka HUD
// = turunan dari LEDGER atau dari tabel kanon di bawah (dengan rumus di komentar).
//
// LEDGER = rincian skor lari kanonik kemenangan (clear wave 10, "BREAK THE GREAT WAVE").
// Aritmetika HARUS menutup: sum(LEDGER) === LEDGER_FINAL (dicek ledgerOk() saat boot
// dan oleh tests/canon.test.mjs). Jumlah kill musuh = jumlah spawn kanonik di
// CANON_SPAWNS (waves.js memakai tabel ini, jadi ledger dan spawn tidak bisa beda).

export const LEDGER = [
  // 42 drone x 100
  { key: 'drones', label: 'Drones smashed', value: 4200 },
  // 12 hulk x 300
  { key: 'hulks', label: 'Hulks smashed', value: 3600 },
  // 18 seeker x 150
  { key: 'seekers', label: 'Seekers smashed', value: 2700 },
  // 10 splitter x 150
  { key: 'splitters', label: 'Splitters smashed', value: 1500 },
  // 14 mine x 200
  { key: 'mines', label: 'Mines detonated', value: 2800 },
  // 12 ghost x 150
  { key: 'ghosts', label: 'Ghosts smashed', value: 1800 },
  // 8 bomber x 200
  { key: 'bombers', label: 'Bombers smashed', value: 1600 },
  // 9 shield x 250
  { key: 'shields', label: 'Shields broken', value: 2250 },
  // boss: 500 + 1000 + 1500 + 2000 + 3000
  { key: 'bosses', label: 'Bosses beaten', value: 8000 },
  // near-miss: 3 x 300 + 2 x 500 + 1 x 1000
  { key: 'nearMiss', label: 'Near-miss saves', value: 2900 },
  // chain: 3 chain x3+ x 500
  { key: 'chain', label: 'Chain explosions', value: 1500 },
  // bumper: 40 x 50
  { key: 'bumpers', label: 'Bumper hits', value: 2000 },
];

// 4200 + 3600 + 2700 + 1500 + 2800 + 1800 + 1600 + 2250 + 8000 + 2900 + 1500 + 2000 = 34850
export const LEDGER_FINAL = 34850;

export function ledgerSum() {
  return LEDGER.reduce((a, r) => a + r.value, 0);
}

export function ledgerOk() {
  return ledgerSum() === LEDGER_FINAL;
}

// Skor kumulatif sampai baris `key` (dipakai HUD tally / shot 4).
export function goldAfter(key) {
  let total = 0;
  for (const r of LEDGER) {
    total += r.value;
    if (r.key === key) return total;
  }
  return total;
}

// ---------------------------------------------------------------------------
// Tabel kanon — semua angka depth game. waves.js / enemies.js / upgrades.js
// meng-import tabel ini; jangan duplikasi angka di file lain.
// ---------------------------------------------------------------------------

export const CANON = {
  waves: 10,
  difficulties: ['CALM', 'NORMAL', 'STORM'],
  ballsStart: 3,
  ballsMax: 5,
  // Damage bola ke boss: 1 hit = 50 base, Heavy Ball = 75.
  ballDamage: 50,
  heavyBallDamage: 75,
  // Kecepatan bola naik per wave: wave 1 = 100%, wave 5 = 130%, wave 10 = 160%.
  // speedPct(wave) = 100 + (wave - 1) * 60 / 9  -> w1 100, w5 126.7, w10 160.
  ballSpeedPct: (wave) => 100 + ((wave - 1) * 60) / 9,
  // Near-miss: jarak bola ke drain saat diselamatkan flipper.
  // 80-50px: +300 | 50-20px: +500 | <20px: +1000 + "CLOSE CALL".
  nearMissTiers: [
    { min: 50, max: 80, points: 300, label: 'NEAR MISS +300' },
    { min: 20, max: 50, points: 500, label: 'NEAR MISS +500' },
    { min: 0, max: 20, points: 1000, label: 'CLOSE CALL +1000' },
  ],
  // Multiplier near-miss berurutan: x1 -> x2 -> x3 (max x3); reset saat bola hilang.
  multiplierMax: 3,
  // Chain ledakan mine: x2..x5, x7 dengan Chain Master. Bonus chain x3+ = +500.
  chainMax: 5,
  chainMaxMaster: 7,
  chainBonus: 500,
  mineRadius: 120,
  mineRadiusMaster: 180,
  mineDamage: 100,
  bumperPoints: 50,
  // Grade akhir dari skor: S >= 30000 (lari kanonik 34850 = GRADE S).
  grade: (score) => (score >= 30000 ? 'S' : score >= 20000 ? 'A' : score >= 10000 ? 'B' : 'C'),
};

// Spawn kanonik per wave. Jumlah kolom HARUS sama dengan jumlah kill di LEDGER
// (dicek tests/canon.test.mjs): drone 42, hulk 12, seeker 18, splitter 10,
// mine 14, ghost 12, bomber 8, shield 9.
export const CANON_SPAWNS = [
  { wave: 1, drone: 6, hulk: 0, seeker: 0, splitter: 0, mine: 0, ghost: 0, bomber: 0, shield: 0, boss: null },
  { wave: 2, drone: 4, hulk: 1, seeker: 0, splitter: 0, mine: 0, ghost: 0, bomber: 0, shield: 0, boss: 'river' },
  { wave: 3, drone: 5, hulk: 1, seeker: 2, splitter: 1, mine: 2, ghost: 0, bomber: 0, shield: 0, boss: null },
  { wave: 4, drone: 4, hulk: 2, seeker: 2, splitter: 1, mine: 1, ghost: 2, bomber: 0, shield: 0, boss: 'great' },
  { wave: 5, drone: 5, hulk: 1, seeker: 2, splitter: 1, mine: 4, ghost: 1, bomber: 2, shield: 0, boss: null },
  { wave: 6, drone: 4, hulk: 2, seeker: 2, splitter: 1, mine: 1, ghost: 2, bomber: 1, shield: 2, boss: null },
  { wave: 7, drone: 4, hulk: 1, seeker: 3, splitter: 2, mine: 2, ghost: 1, bomber: 1, shield: 1, boss: 'demon' },
  { wave: 8, drone: 4, hulk: 2, seeker: 2, splitter: 1, mine: 1, ghost: 2, bomber: 1, shield: 2, boss: 'oni' },
  { wave: 9, drone: 3, hulk: 1, seeker: 2, splitter: 1, mine: 1, ghost: 2, bomber: 1, shield: 2, boss: null },
  { wave: 10, drone: 3, hulk: 1, seeker: 3, splitter: 2, mine: 2, ghost: 2, bomber: 2, shield: 2, boss: 'greatwave' },
];

// Boss kanonik: nama, wave, HP, hadiah skor. Damage bola 50/hit (75 Heavy Ball):
// River Spirit 300 = 6 hit, Great Spirit 500 = 10 hit, Wave Demon 900 = 18 hit,
// Storm Oni 1200 = 24 hit, The Great Wave 1500 = 30 hit.
export const CANON_BOSSES = {
  river: { name: 'RIVER SPIRIT', wave: 2, hp: 300, reward: 500, phases: 1, mini: true },
  great: { name: 'GREAT SPIRIT', wave: 4, hp: 500, reward: 1000, phases: 2 },
  demon: { name: 'WAVE DEMON', wave: 7, hp: 900, reward: 1500, phases: 2 },
  oni: { name: 'STORM ONI', wave: 8, hp: 1200, reward: 2000, phases: 2 },
  greatwave: { name: 'THE GREAT WAVE', wave: 10, hp: 1500, reward: 3000, phases: 3, enrageBelow: 0.33 },
};

// Musuh kanonik: HP, skor, mulai wave, mekanik kunci.
export const CANON_ENEMIES = {
  drone: { name: 'DRONE', hp: 1, score: 100, fromWave: 1, mechanic: 'Flies straight' },
  hulk: { name: 'HULK', hp: 3, score: 300, fromWave: 2, mechanic: 'Big, 3 HP' },
  seeker: { name: 'SEEKER', hp: 1, score: 150, fromWave: 3, mechanic: 'Chases the ball' },
  splitter: { name: 'SPLITTER', hp: 1, score: 150, fromWave: 3, mechanic: 'Splits into 2' },
  mine: { name: 'MINE', hp: 1, score: 200, fromWave: 3, mechanic: 'Explodes, chains x2-x7' },
  ghost: { name: 'GHOST', hp: 1, score: 150, fromWave: 4, mechanic: 'Passes through flippers' },
  bomber: { name: 'BOMBER', hp: 1, score: 200, fromWave: 5, mechanic: 'Falls, explodes at drain' },
  shield: { name: 'SHIELD', hp: 2, score: 250, fromWave: 6, mechanic: 'Needs 2 hits' },
};

// 16 upgrade kanonik (pick-1-of-3 antar wave).
export const CANON_UPGRADES = [
  { id: 'bigger', name: 'BIGGER BALL', desc: 'Ball 20% bigger — easier hits' },
  { id: 'heavy', name: 'HEAVY BALL', desc: 'Boss damage 50 -> 75' },
  { id: 'spiked', name: 'SPIKED BALL', desc: 'Enemy damage +1 (Hulk 3->2 hits)' },
  { id: 'flippers', name: 'STRONGER FLIPPERS', desc: 'Flipper bounce much further' },
  { id: 'magnet', name: 'MAGNET CORE', desc: 'Pulls ball toward nearest foe' },
  { id: 'shield', name: 'SHIELD', desc: 'Survive 1 drain' },
  { id: 'extra', name: 'EXTRA BALL', desc: '+1 ball (max 5)' },
  { id: 'mult', name: 'MULTIPLIER BOOST', desc: 'Near-miss levels up in 1 save' },
  { id: 'bumper', name: 'BUMPER BOOST', desc: 'Bumpers give +50% points' },
  { id: 'waveshield', name: 'WAVE SHIELD', desc: '1 free shield each wave' },
  { id: 'combo', name: 'COMBO KEEPER', desc: 'Combo never resets on a miss' },
  { id: 'lucky', name: 'LUCKY BOUNCE', desc: '10% chance ball bounces 2x far' },
  { id: 'fire', name: 'FIRE BALL', desc: 'Burns foes on touch: 10/sec, 3 sec' },
  { id: 'slow', name: 'SLOW MOTION', desc: 'Time 50% slower 3s in danger zone' },
  { id: 'double', name: 'DOUBLE SCORE', desc: 'All points x2 for 1 wave' },
  { id: 'chain', name: 'CHAIN MASTER', desc: 'Mine radius 120->180, chain max x5->x7' },
];

// State awal satu run (dipakai world.js + shots.js).
export function freshState() {
  return {
    phase: 'title', // title | play | upgrade | over | victory
    score: 0,
    balls: CANON.ballsStart,
    wave: 1,
    difficulty: 'NORMAL',
    endless: false,
    multiplier: 1,
    nearMissStreak: 0,
    combo: 0,
    bestCombo: 0,
    foesSmashed: 0,
    chainBest: 0,
    nearMissBest: 0,
    upgradesOwned: [],
    bossHp: 0,
    bossMax: 0,
    bossName: '',
    bossPhase: 1,
    shieldCharges: 0,
    best: 0,
    isNewBest: false,
    deathReason: '',
    elapsed: 0,
  };
}
