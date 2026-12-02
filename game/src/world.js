// World — aturan game, tanpa drawing dan tanpa browser. step() maju satu langkah
// tetap dan mengembalikan bit event, supaya pemanggil bisa bereaksi (suara,
// partikel, layar) tanpa world tahu soal layar atau suara.
// Semua angka skor/HP/damage turun dari state.js (canon ledger), bukan hardcode.
import { ARENA, BALL, FIELD, POOL_SIZE, STEP } from './config.js';
import { CANON, CANON_BOSSES, freshState, ledgerOk } from './state.js';
import { createRandom } from './random.js';
import { createBall, launchBall, stepBall, flipperHit, isDrained } from './ball.js';
import { createEnemy, stepEnemy, damageEnemy, explodeMine, splitEnemy } from './enemies.js';
import { spawnWave, spawnBoss, bossPhaseOf, bossAttackInterval, waveDef } from './waves.js';
import { rollUpgrades, applyUpgrade, hasUpgrade, ballDamageToBoss, ballDamageToEnemy, mineRadius, chainMax } from './upgrades.js';
import { createParticles, spawnBurst, spawnRing, spawnText, updateParticles } from './particles.js';
import { createFeel, addShake, addHitstop, addFlash, addZoomPunch, triggerSlowMo, stepFeel, isFrozen } from './feel.js';

export const EVENT_HIT = 1;
export const EVENT_DRAIN = 2;
export const EVENT_OVER = 4;
export const EVENT_WIN = 8;
export const EVENT_WAVE_CLEAR = 16;
export const EVENT_BOSS_DOWN = 32;
export const EVENT_NEAR_MISS = 64;
export const EVENT_UPGRADE = 128;

const COMBO_WINDOW = 2.5; // detik tanpa kill sebelum combo reset (kecuali Combo Keeper)
const COMBO_BONUS_EVERY = 10; // tiap 10 combo: +500

export function createWorld(random) {
  const state = freshState();
  const ball = createBall();
  const enemies = [];
  for (let i = 0; i < POOL_SIZE; i += 1) enemies.push({ active: false, type: 'drone', x: 0, y: 0, vx: 0, vy: 0, hp: 1, maxHp: 1, r: 20, flash: 0, burnT: 0, burnDps: 0, dir: 1, phase: 0, shieldUp: false, score: 100 });
  const projectiles = [];
  for (let i = 0; i < 32; i += 1) projectiles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, r: 10 });
  const particles = createParticles();
  const feel = createFeel();
  const camera = { x: FIELD.width / 2, y: FIELD.height / 2, zoom: 1, targetZoom: 1 };
  const world = {
    state, ball, enemies, projectiles, particles, feel, camera,
    layout: {}, mood: 'day', random,
    boss: null, upgradeChoices: [], upgradeEffect: '',
    comboTimer: 0, dangerSlowUsed: false,
    diff: { enemy: 1, score: 1 },
    time: 0,
  };

  function setDifficulty(name) {
    state.difficulty = name;
    world.diff = name === 'CALM' ? { enemy: 0.85, score: 1 } : name === 'STORM' ? { enemy: 1.15, score: 1.25 } : { enemy: 1, score: 1 };
  }

  function startWave(wave) {
    state.wave = wave;
    state.phase = 'play';
    world.boss = spawnBoss(wave);
    if (world.boss) {
      state.bossHp = world.boss.hp;
      state.bossMax = world.boss.maxHp;
      state.bossName = world.boss.name;
      state.bossPhase = 1;
    } else {
      state.bossHp = 0; state.bossMax = 0; state.bossName = '';
    }
    if (hasUpgrade(state, 'waveshield')) state.shieldCharges += 1;
    spawnWave(enemies, wave, random);
    if (!ball.launched || !ball.active) launchBall(ball, random);
    world.dangerSlowUsed = false;
  }

  function reset(difficulty = 'NORMAL') {
    Object.assign(state, freshState());
    // Rincian skor lari ini per kategori ledger (untuk layar tally).
    state.breakdown = { drones: 0, hulks: 0, seekers: 0, splitters: 0, mines: 0, ghosts: 0, bombers: 0, shields: 0, bosses: 0, nearMiss: 0, chain: 0, bumpers: 0, combo: 0, waveBonus: 0 };
    setDifficulty(difficulty);
    for (const e of enemies) e.active = false;
    for (const p of projectiles) p.active = false;
    for (const p of particles.parts) p.active = false;
    for (const t of particles.texts) t.active = false;
    feel.trauma = 0; feel.hitstop = 0; feel.flash = 0; feel.zoomPunch = 0; feel.slowT = 0;
    state.phase = 'play';
    state.multiplier = 1;
    world.comboTimer = 0;
    ball.r = BALL.radius;
    launchBall(ball, random);
    startWave(1);
  }

  // Skor dengan multiplier + Double Score + difficulty. Mengembalikan poin akhir.
  function addScore(base) {
    let pts = Math.round(base * state.multiplier * world.diff.score);
    if (state.doubleWave === state.wave) pts *= 2;
    state.score += pts;
    return pts;
  }

  function awardNearMiss() {
    const gap = ball.minDrainGap;
    const tier = CANON.nearMissTiers.find((t) => gap >= t.min && gap < t.max) || CANON.nearMissTiers[0];
    state.nearMissStreak += 1;
    const boost = hasUpgrade(state, 'mult') ? 1 : 2; // Multiplier Boost: naik tiap save
    state.multiplier = Math.min(CANON.multiplierMax, 1 + Math.floor(state.nearMissStreak / boost));
    const pts = addScore(tier.points);
    state.breakdown.nearMiss += pts;
    state.nearMissBest = Math.max(state.nearMissBest, tier.points);
    spawnText(particles, ball.x, ball.y - 70, tier.label, '#FFC400', tier.points >= 1000 ? 34 : 26);
    spawnBurst(particles, ball.x, ball.y, '#FFC400', 14, 200, random);
    addShake(feel, 0.25);
    return pts;
  }

  function killEnemy(e, chainLevel = 1) {
    const base = e.score * chainLevel;
    const pts = addScore(base);
    const plural = { drone: 'drones', hulk: 'hulks', seeker: 'seekers', splitter: 'splitters', mine: 'mines', ghost: 'ghosts', bomber: 'bombers', shield: 'shields' }[e.type];
    if (plural) state.breakdown[plural] += pts;
    state.foesSmashed += 1;
    state.combo += 1;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    world.comboTimer = COMBO_WINDOW;
    if (state.combo > 0 && state.combo % COMBO_BONUS_EVERY === 0) {
      const cb = addScore(500);
      state.breakdown.combo += cb;
      spawnText(particles, e.x, e.y - 40, 'COMBO x' + state.combo + ' +500', '#FF639F', 26);
    }
    spawnBurst(particles, e.x, e.y, '#F2B705', 16, 260, random);
    spawnText(particles, e.x, e.y - 30, '+' + pts, '#F4EFE3', 20);
    addHitstop(feel, 0.03);
    addShake(feel, 0.18);
    if (e.type === 'splitter') {
      const kids = splitEnemy(enemies, e, random);
      for (const kid of kids) {
        const slot = enemies.find((s) => !s.active);
        if (slot) Object.assign(slot, kid);
      }
    }
    return pts;
  }

  // Ledakan mine/bomber + chain. chainLevel naik tiap mine yang ikut meledak.
  function detonate(source, chainLevel) {
    const radius = mineRadius(state);
    const maxChain = chainMax(state);
    const hit = explodeMine(enemies, source, radius);
    state.chainBest = Math.max(state.chainBest, chainLevel);
    spawnRing(particles, source.x, source.y, '#F2701D', 26);
    spawnBurst(particles, source.x, source.y, '#FF2E63', 22, 320, random);
    addShake(feel, 0.45);
    addZoomPunch(feel, 0.35);
    let chainBonus = 0;
    for (const e of hit) {
      if (!e.active) {
        // Mati karena ledakan: skor x chain.
        killEnemy(e, Math.min(chainLevel, maxChain));
        if (e.type === 'mine' && chainLevel < maxChain) {
          chainBonus += detonate(e, chainLevel + 1);
        }
      }
    }
    if (chainLevel >= 3) {
      const bonus = addScore(CANON.chainBonus);
      state.breakdown.chain += bonus;
      spawnText(particles, source.x, source.y - 60, 'CHAIN x' + Math.min(chainLevel, maxChain) + ' +' + bonus, '#FF639F', 30);
      chainBonus += bonus;
    }
    return chainBonus;
  }

  function ballHitsEnemy(e) {
    const dmg = ballDamageToEnemy(state);
    if (hasUpgrade(state, 'fire')) { e.burnT = 3; e.burnDps = 10; }
    const res = damageEnemy(e, dmg);
    if (res === 'shield-broken') {
      spawnText(particles, e.x, e.y - 30, 'SHIELD DOWN', '#F2B705', 20);
      return;
    }
    if (res === 'dead') {
      if (e.type === 'mine' || e.type === 'bomber') {
        addScore(e.score);
        state.foesSmashed += 1;
        detonate(e, 2);
      } else {
        killEnemy(e, 1);
      }
    }
  }

  function ballHitsBoss() {
    const boss = world.boss;
    if (!boss || !boss.active) return;
    const dmg = ballDamageToBoss(state);
    boss.hp -= dmg;
    boss.flash = 0.15;
    state.bossHp = Math.max(0, boss.hp);
    const pts = addScore(10); // tiap hit boss: +10 (bukan hadiah boss)
    void pts;
    spawnText(particles, ball.x, boss.y + boss.r + 20, '-' + dmg, '#FFC400', 26);
    spawnBurst(particles, ball.x, ball.y, '#FF639F', 10, 220, random);
    addShake(feel, 0.22);
    addHitstop(feel, 0.04);
    const newPhase = bossPhaseOf(boss);
    if (newPhase !== boss.phase) {
      boss.phase = newPhase;
      state.bossPhase = newPhase;
      spawnText(particles, boss.x, boss.y - boss.r - 30, newPhase === 3 ? 'ENRAGE!' : 'PHASE ' + newPhase, '#FF2E63', 30);
      addFlash(feel, 0.4);
    }
    if (boss.hp <= 0) {
      boss.active = false;
      const reward = addScore(CANON_BOSSES[boss.id].reward);
      state.breakdown.bosses += reward;
      state.balls = Math.min(5, state.balls + (boss.id === 'river' ? 0 : 1));
      spawnRing(particles, boss.x, boss.y, '#F2B705', 40);
      spawnBurst(particles, boss.x, boss.y, '#FFC400', 40, 380, random);
      spawnText(particles, boss.x, boss.y, boss.name + ' DOWN +' + reward, '#F2B705', 30);
      addFlash(feel, 0.7);
      addShake(feel, 0.8);
      state.bossHp = 0;
    }
  }

  function drainBall() {
    if (state.shieldCharges > 0) {
      state.shieldCharges -= 1;
      spawnText(particles, FIELD.width / 2, 560, 'SHIELD SAVED THE BALL', '#7FC4E8', 28);
      launchBall(ball, random);
      return EVENT_DRAIN;
    }
    state.balls -= 1;
    state.multiplier = 1;
    state.nearMissStreak = 0;
    if (!hasUpgrade(state, 'combo')) { state.combo = 0; world.comboTimer = 0; }
    if (state.balls <= 0) {
      state.phase = 'over';
      state.deathReason = 'BALL DRAINED — WAVE ' + state.wave;
      if (state.score > state.best) { state.best = state.score; state.isNewBest = true; }
      return EVENT_DRAIN | EVENT_OVER;
    }
    launchBall(ball, random);
    return EVENT_DRAIN;
  }

  function waveClear() {
    const wave = state.wave;
    const wb = addScore(200 * wave); // bonus clear wave: 200 x nomor wave
    state.breakdown.waveBonus += wb;
    if (wave >= CANON.waves && !state.endless) {
      state.phase = 'victory';
      if (state.score > state.best) { state.best = state.score; state.isNewBest = true; }
      return EVENT_WIN;
    }
    if (wave >= CANON.waves && state.endless) {
      state.phase = 'upgrade';
      world.upgradeChoices = rollUpgrades(random, state.upgradesOwned);
      return EVENT_WAVE_CLEAR;
    }
    state.phase = 'upgrade';
    world.upgradeChoices = rollUpgrades(random, state.upgradesOwned);
    return EVENT_WAVE_CLEAR;
  }

  function chooseUpgrade(index) {
    const choice = world.upgradeChoices[index];
    if (!choice || state.phase !== 'upgrade') return null;
    world.upgradeEffect = applyUpgrade(state, ball, choice.id);
    state.phase = 'play';
    startWave(state.wave + 1);
    return choice;
  }

  function bossAttack(boss, dt) {
    boss.attackT -= dt;
    boss.summonT -= dt;
    if (boss.id === 'greatwave') boss.vortexT -= dt;
    // Gerakan boss: melayang horizontal.
    boss.x += boss.dir * 46 * dt;
    if (boss.x < 300 || boss.x > 980) boss.dir *= -1;
    if (boss.flash > 0) boss.flash -= dt;
    // Vortex Great Wave: tarik bola ke tengah tiap 12 detik.
    if (boss.id === 'greatwave' && boss.vortexT <= 0) {
      boss.vortexT = 12;
      const dx = boss.x - ball.x;
      const dy = boss.y - ball.y;
      const d = Math.hypot(dx, dy) || 1;
      ball.vx += (dx / d) * 420;
      ball.vy += (dy / d) * 420;
      spawnText(particles, boss.x, boss.y + boss.r + 30, 'VORTEX!', '#7FC4E8', 28);
    }
    // Serangan proyektil.
    if (boss.attackT <= 0) {
      boss.attackT = bossAttackInterval(boss);
      const dirs = boss.id === 'greatwave' ? [-0.6, -0.3, 0, 0.3, 0.6] : boss.id === 'great' ? [-0.4, 0, 0.4] : [0];
      const count = boss.phase >= 2 && boss.id !== 'greatwave' ? dirs.length * 2 : dirs.length;
      for (let i = 0; i < count; i += 1) {
        const p = projectiles.find((q) => !q.active);
        if (!p) break;
        const ang = dirs[i % dirs.length] + (i >= dirs.length ? 0.15 : 0);
        p.active = true;
        p.x = boss.x;
        p.y = boss.y + boss.r * 0.5;
        p.vx = Math.sin(ang) * 260;
        p.vy = Math.cos(ang) * 260;
        p.r = 12;
      }
    }
    // Summon minion.
    if (boss.summonT <= 0) {
      const interval = boss.phase >= 2 ? 5 : boss.id === 'great' ? 10 : 8;
      boss.summonT = interval;
      const kind = boss.id === 'demon' || boss.id === 'oni' ? 'seeker' : 'drone';
      const n = boss.phase >= 2 ? (boss.id === 'great' ? 4 : 3) : 2;
      for (let i = 0; i < n; i += 1) {
        const slot = enemies.find((e) => !e.active);
        if (!slot) break;
        Object.assign(slot, createEnemy(kind, boss.x + (i - 1) * 70, boss.y + 60, random));
      }
    }
  }

  function step(dt, input) {
    let events = 0;
    world.time += dt;
    state.elapsed += dt;
    stepFeel(feel, dt);
    // H1 fix: gate world-update SETELAH stepFeel — stepFeel HARUS jalan tiap
    // fixed step apapun kondisi frozen, supaya hitstop (0,03–0,04 dtk) selalu
    // turun dan tidak pernah deadlock. Selama hitstop masih > 0, world beku
    // (tidak ada gerak/score baru), tapi langkah berikutnya hitstop sudah
    // berkurang dan game lanjut lagi.
    if (isFrozen(feel)) return events;
    if (state.phase !== 'play') {
      updateParticles(particles, dt);
      return events;
    }
    // Slow-motion di zona bahaya (upgrade Slow Motion, sekali per kunjungan).
    if (hasUpgrade(state, 'slow') && ball.y > ARENA.dangerY && !world.dangerSlowUsed) {
      world.dangerSlowUsed = true;
      triggerSlowMo(feel, 3);
    }
    if (ball.y <= ARENA.dangerY) world.dangerSlowUsed = false;
    const sdt = dt * feel.timeScale;

    // Magnet Core: tarik bola ke musuh terdekat.
    if (hasUpgrade(state, 'magnet')) {
      let best = null;
      let bestD = Infinity;
      for (const e of enemies) {
        if (!e.active) continue;
        const d = Math.hypot(e.x - ball.x, e.y - ball.y);
        if (d < bestD) { bestD = d; best = e; }
      }
      if (best && bestD < 420) {
        ball.vx += ((best.x - ball.x) / bestD) * 90 * sdt;
        ball.vy += ((best.y - ball.y) / bestD) * 90 * sdt;
      }
    }

    // Flipper (respons frame yang sama): cek pantulan + near-miss save.
    const wasInDanger = ball.inDanger;
    const savedL = flipperHit(ball, 'left', input.left, new Set(state.upgradesOwned));
    const savedR = flipperHit(ball, 'right', input.right, new Set(state.upgradesOwned));
    if ((savedL || savedR) && wasInDanger && ball.minDrainGap !== Infinity) {
      awardNearMiss();
      events |= EVENT_NEAR_MISS;
      ball.inDanger = false;
      ball.minDrainGap = Infinity;
    }

    // Fisika bola.
    const speedPct = CANON.ballSpeedPct(state.wave) / 100;
    const res = stepBall(ball, sdt, new Set(state.upgradesOwned), {
      onBumper: (b) => {
        let pts = CANON.bumperPoints;
        if (hasUpgrade(state, 'bumper')) pts = Math.round(pts * 1.5);
        pts = addScore(pts);
        state.breakdown.bumpers += pts;
        spawnText(particles, b.x, b.y - 44, '+' + pts, '#F2B705', 20);
        spawnBurst(particles, b.x, b.y, '#F2B705', 8, 160, random);
      },
    }, random);
    // Kecepatan bola naik per wave: skala kecepatan ke target.
    const cur = Math.hypot(ball.vx, ball.vy);
    const target = 520 * speedPct;
    if (cur > 0 && cur < target * 0.55) {
      ball.vx = (ball.vx / cur) * target * 0.55;
      ball.vy = (ball.vy / cur) * target * 0.55;
    }

    // Musuh: gerak + tabrakan dengan bola.
    for (const e of enemies) {
      if (!e.active) continue;
      stepEnemy(e, sdt * world.diff.enemy, ball, state.wave, random);
      if (e.burnT > 0 && e.hp <= 0) {
        e.active = false;
        killEnemy(e, 1);
        continue;
      }
      if (!e.active) continue; // ghost sampai drain / bomber jatuh
      if (e.type === 'bomber' && e.y > ARENA.drainY) {
        e.active = false;
        // Meledak di bawah: shockwave mendorong bola ke arah drain.
        ball.vx += (ball.x < FIELD.width / 2 ? -1 : 1) * 180;
        ball.vy += 240;
        spawnRing(particles, e.x, e.y, '#F2701D', 22);
        addShake(feel, 0.5);
        continue;
      }
      const d = Math.hypot(e.x - ball.x, e.y - ball.y);
      if (d < e.r + ball.r) {
        // Pantulkan bola menjauhi musuh.
        const nx = (ball.x - e.x) / (d || 1);
        const ny = (ball.y - e.y) / (d || 1);
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.vx *= 1.06;
          ball.vy *= 1.06;
        }
        ball.x = e.x + nx * (e.r + ball.r + 1);
        ball.y = e.y + ny * (e.r + ball.r + 1);
        ballHitsEnemy(e);
        events |= EVENT_HIT;
      }
    }

    // Boss: gerak + serangan + tabrakan dengan bola.
    if (world.boss && world.boss.active) {
      bossAttack(world.boss, sdt);
      const boss = world.boss;
      const d = Math.hypot(boss.x - ball.x, boss.y - ball.y);
      if (d < boss.r + ball.r) {
        const nx = (ball.x - boss.x) / (d || 1);
        const ny = (ball.y - boss.y) / (d || 1);
        ball.vx = nx * 520;
        ball.vy = ny * 520 - 120;
        ball.x = boss.x + nx * (boss.r + ball.r + 1);
        ball.y = boss.y + ny * (boss.r + ball.r + 1);
        ballHitsBoss();
        events |= EVENT_HIT;
        if (!boss.active) events |= EVENT_BOSS_DOWN;
      }
    }

    // Proyektil boss: gerak + kena bola (dorong keras ke bawah, bukan nyawa).
    for (const p of projectiles) {
      if (!p.active) continue;
      p.x += p.vx * sdt;
      p.y += p.vy * sdt;
      if (p.y > FIELD.height || p.x < 0 || p.x > FIELD.width) { p.active = false; continue; }
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (d < p.r + ball.r) {
        p.active = false;
        ball.vy = Math.abs(ball.vy) + 320;
        ball.vx += (ball.x < p.x ? -1 : 1) * 200;
        addShake(feel, 0.35);
        spawnBurst(particles, ball.x, ball.y, '#FF2E63', 10, 200, random);
      }
    }

    // Combo reset.
    if (world.comboTimer > 0) {
      world.comboTimer -= sdt;
      if (world.comboTimer <= 0 && !hasUpgrade(state, 'combo')) state.combo = 0;
    }

    // Drain?
    if (ball.active && isDrained(ball)) {
      events |= drainBall();
      if (state.phase === 'over') {
        updateParticles(particles, dt);
        return events | EVENT_OVER;
      }
    }

    // Wave clear: tidak ada musuh aktif dan boss (kalau ada) mati.
    const anyEnemy = enemies.some((e) => e.active);
    const bossAlive = world.boss && world.boss.active;
    if (!anyEnemy && !bossAlive && state.phase === 'play') {
      events |= waveClear();
    }

    updateParticles(particles, dt);
    return events;
  }

  if (!ledgerOk()) throw new Error('canon ledger tidak menutup — cek state.js');
  reset();
  return { state, ball, enemies, projectiles, particles, feel, camera, world, reset, step, startWave, chooseUpgrade, setDifficulty, layout: world.layout, get boss() { return world.boss; }, get upgradeChoices() { return world.upgradeChoices; }, get upgradeEffect() { return world.upgradeEffect; }, get mood() { return world.mood; }, set mood(m) { world.mood = m; }, get time() { return world.time; } };
}
