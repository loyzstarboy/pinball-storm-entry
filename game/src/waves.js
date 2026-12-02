// Wave — 10 wave kanonik dari CANON_SPAWNS (state.js). Spawn deterministik per
// seed; boss muncul di wave 2/4/7/8/10. Endless: wave 11+ memakai tabel wave 10
// dengan jumlah musuh naik 10% per wave tambahan.
import { CANON, CANON_BOSSES, CANON_SPAWNS } from './state.js';
import { createEnemy } from './enemies.js';
import { clampToEllipse } from './ball.js';
import { BOSS_SIZE, FIELD } from './config.js';

export function waveDef(wave) {
  if (wave <= CANON.waves) return CANON_SPAWNS[wave - 1];
  // Endless: tabel wave 10, jumlah naik.
  const base = CANON_SPAWNS[9];
  const extra = Math.floor((wave - CANON.waves) * 0.5);
  return {
    wave, drone: base.drone + extra, hulk: base.hulk, seeker: base.seeker + extra,
    splitter: base.splitter, mine: base.mine, ghost: base.ghost, bomber: base.bomber,
    shield: base.shield, boss: wave % 5 === 0 ? 'greatwave' : null,
  };
}

// Spawn semua musuh wave ke pool (posisi acak di tengah arena, tidak dekat drain).
export function spawnWave(enemies, wave, random) {
  const def = waveDef(wave);
  const types = ['drone', 'hulk', 'seeker', 'splitter', 'mine', 'ghost', 'bomber', 'shield'];
  let placed = 0;
  for (const type of types) {
    const count = def[type] ?? 0;
    for (let i = 0; i < count; i += 1) {
      const slot = enemies.find((e) => !e.active);
      if (!slot) break;
      const e = createEnemy(type, 0, 0, random);
      // Baris spawn: titik acak DI DALAM elips arena (rejection sampling),
      // tidak dekat drain (y <= 400).
      let px = 640;
      let py = 240;
      for (let tries = 0; tries < 24; tries += 1) {
        px = 260 + random() * 760;
        py = 140 + random() * 260;
        if (!clampToEllipse(px, py, 60).outside) break;
      }
      const c = clampToEllipse(px, py, 60);
      e.x = c.x;
      e.y = c.y;
      Object.assign(slot, e);
      placed += 1;
    }
  }
  return placed;
}

// Boss wave ini (null kalau bukan wave boss). Mengembalikan state boss baru.
export function spawnBoss(wave) {
  const def = waveDef(wave);
  if (!def.boss) return null;
  const b = CANON_BOSSES[def.boss];
  return {
    active: true, id: def.boss, name: b.name,
    x: FIELD.width / 2, y: 190,
    hp: b.hp, maxHp: b.hp,
    r: BOSS_SIZE[def.boss] / 2,
    phase: 1, phases: b.phases,
    attackT: 2.5, summonT: 8, vortexT: 12,
    flash: 0, dir: 1,
    enrage: false,
  };
}

// Fase boss dari HP: fase 1 (100-66% / 100-50%), fase 2 (<50% / 66-33%),
// fase 3 ENRAGE (<33%, hanya Great Wave).
export function bossPhaseOf(boss) {
  const frac = boss.hp / boss.maxHp;
  if (boss.phases >= 3) {
    if (frac < 0.33) return 3;
    if (frac < 0.66) return 2;
    return 1;
  }
  if (boss.phases === 2) return frac < 0.5 ? 2 : 1;
  return 1;
}

// Interval serangan boss (detik) per fase — fase 2 dua kali lebih cepat.
export function bossAttackInterval(boss) {
  const base = { river: 3, great: 2, demon: 3, oni: 2.5, greatwave: 2 }[boss.id] ?? 2.5;
  if (boss.phase === 3) return base / 2; // ENRAGE: 2x lebih cepat
  if (boss.phase === 2) return base / 2;
  return base;
}
