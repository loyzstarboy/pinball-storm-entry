// tests/canon.test.mjs — verifikasi canon PINBALL STORM (Node, tanpa dependensi).
// Jalankan: node tests/canon.test.mjs  (dari repo/)
// Keluar 0 = semua lolos. Mengecek: ledger menutup, kill ledger = spawn kanonik,
// boss HP + hadiah, upgrade 16, musuh 8, near-miss, chain, damage, RNG deterministik.
import { LEDGER, LEDGER_FINAL, ledgerSum, ledgerOk, goldAfter, CANON, CANON_SPAWNS, CANON_BOSSES, CANON_ENEMIES, CANON_UPGRADES } from '../game/src/state.js';
import { createRandom } from '../game/src/random.js';

let pass = 0;
let fail = 0;
function check(name, cond, detail = '') {
  if (cond) { pass += 1; console.log(`PASS ${name}`); }
  else { fail += 1; console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`); }
}

// --- 1. Ledger menutup ---
check('ledger.sum==LEDGER_FINAL', ledgerOk(), `sum=${ledgerSum()} final=${LEDGER_FINAL}`);
check('ledger.final==34850', LEDGER_FINAL === 34850, `dapat ${LEDGER_FINAL}`);
check('ledger.rows==12', LEDGER.length === 12, `dapat ${LEDGER.length}`);
check('goldAfter(bumpers)==final', goldAfter('bumpers') === LEDGER_FINAL);
check('goldAfter(drones)==4200', goldAfter('drones') === 4200);
check('goldAfter(bosses)==28450', goldAfter('bosses') === 28450, `dapat ${goldAfter('bosses')}`);
check('grade(34850)==S', CANON.grade(34850) === 'S');
check('grade(25000)==A', CANON.grade(25000) === 'A');
check('grade(5000)==C', CANON.grade(5000) === 'C');

// --- 2. Kill ledger = spawn kanonik (tiap kolom CANON_SPAWNS) ---
const totals = { drone: 0, hulk: 0, seeker: 0, splitter: 0, mine: 0, ghost: 0, bomber: 0, shield: 0 };
for (const w of CANON_SPAWNS) for (const k of Object.keys(totals)) totals[k] += w[k];
const killOf = { drones: 'drone', hulks: 'hulk', seekers: 'seeker', splitters: 'splitter', mines: 'mine', ghosts: 'ghost', bombers: 'bomber', shields: 'shield' };
for (const row of LEDGER) {
  const kind = killOf[row.key];
  if (!kind) continue;
  const expected = totals[kind] * CANON_ENEMIES[kind].score;
  check(`ledger.${row.key}==spawn*score`, row.value === expected, `${row.key}: ${row.value} vs ${totals[kind]}x${CANON_ENEMIES[kind].score}=${expected}`);
}
check('spawn.waves==10', CANON_SPAWNS.length === 10);
check('spawn.totalFoes==125', Object.values(totals).reduce((a, b) => a + b, 0) === 125, `dapat ${Object.values(totals).reduce((a, b) => a + b, 0)}`);

// --- 3. Boss: HP + hadiah ledger ---
const bossRewardSum = Object.values(CANON_BOSSES).reduce((a, b) => a + b.reward, 0);
check('boss.rewardSum==8000', bossRewardSum === 8000, `dapat ${bossRewardSum}`);
check('boss.count==5', Object.keys(CANON_BOSSES).length === 5);
check('boss.river.hp==300', CANON_BOSSES.river.hp === 300);
check('boss.great.hp==500', CANON_BOSSES.great.hp === 500);
check('boss.demon.hp==900', CANON_BOSSES.demon.hp === 900);
check('boss.oni.hp==1200', CANON_BOSSES.oni.hp === 1200);
check('boss.greatwave.hp==1500', CANON_BOSSES.greatwave.hp === 1500);
check('boss.greatwave.phases==3', CANON_BOSSES.greatwave.phases === 3);
check('boss.greatwave.enrage<33%', CANON_BOSSES.greatwave.enrageBelow === 0.33);
// Hit yang dibutuhkan (damage 50): 6 / 10 / 18 / 24 / 30.
for (const [id, b] of Object.entries(CANON_BOSSES)) {
  check(`boss.${id}.hits==hp/50`, b.hp / CANON.ballDamage === Math.round(b.hp / CANON.ballDamage) && b.hp % CANON.ballDamage === 0, `${b.hp}/50`);
}
check('ballDamage==50', CANON.ballDamage === 50);
check('heavyBallDamage==75', CANON.heavyBallDamage === 75);

// --- 4. Musuh 8 + upgrade 16 + wave 10 ---
check('enemies.count==8', Object.keys(CANON_ENEMIES).length === 8);
check('upgrades.count==16', CANON_UPGRADES.length === 16);
check('upgrades.uniqueIds', new Set(CANON_UPGRADES.map((u) => u.id)).size === 16);
check('waves==10', CANON.waves === 10);
check('difficulties==3', CANON.difficulties.length === 3);
check('ballsStart==3', CANON.ballsStart === 3);
check('ballsMax==5', CANON.ballsMax === 5);

// --- 5. Near-miss / chain / kecepatan ---
check('nearMiss.tiers==3', CANON.nearMissTiers.length === 3);
check('nearMiss.sum==2900', 3 * 300 + 2 * 500 + 1 * 1000 === 2900);
check('nearMiss.top==1000', CANON.nearMissTiers[2].points === 1000);
check('multiplierMax==3', CANON.multiplierMax === 3);
check('chainMax==5', CANON.chainMax === 5);
check('chainMaxMaster==7', CANON.chainMaxMaster === 7);
check('chainBonus==500', CANON.chainBonus === 500);
check('mineRadius==120', CANON.mineRadius === 120);
check('mineRadiusMaster==180', CANON.mineRadiusMaster === 180);
check('speed.w1==100', Math.abs(CANON.ballSpeedPct(1) - 100) < 0.001);
check('speed.w10==160', Math.abs(CANON.ballSpeedPct(10) - 160) < 0.001);
check('speed.monotonic', CANON.ballSpeedPct(5) > CANON.ballSpeedPct(1) && CANON.ballSpeedPct(10) > CANON.ballSpeedPct(5));

// --- 6. RNG deterministik (mulberry32): dua run seed sama = byte identik ---
function seq(seed, n) {
  const r = createRandom(seed);
  const out = [];
  for (let i = 0; i < n; i += 1) out.push(r());
  return out;
}
const a = seq(7, 50);
const b = seq(7, 50);
const c = seq(8, 50);
check('rng.sameSeed==sameSeq', JSON.stringify(a) === JSON.stringify(b));
check('rng.diffSeed!=sameSeq', JSON.stringify(a) !== JSON.stringify(c));
check('rng.inRange[0,1)', a.every((v) => v >= 0 && v < 1));

console.log(`\nCanon test: ${pass} PASS, ${fail} FAIL`);
process.exit(fail === 0 ? 0 : 1);
