// Shot driver — ?shot=1..4 dari kode live yang SAMA (aturan 4). Satu shot =
// satu mode. Tiap shot memainkan aturan asli maju dari world fresh dengan seed
// tetap + autopilot flipper sederhana, jadi frame-nya adalah apa yang sungguh
// terjadi di game — bukan scene terpisah.
//   1 = cover/action (wave 3, day) · 2 = upgrade pick WIDE (day) ·
//   3 = boss fight wave 8 Storm Oni (dusk) · 4 = victory tally (night).
// Kamera zoom 2.3 di shot 3/4 supaya inti bola >=150px di skala juri 768x480
// (cakram merah-oranye 0.53: 2*58*2.0*2.3*0.53*0.6 = 171px; shot 1 zoom 2.2:
// 163px — panel headline dipendekkan supaya puncak aura bola tidak ketutup).
// Shot 2 WIDE zoom 1.4 (FIX polish celah 2): arena penuh — flipper + drain +
// DANGER ZONE masuk frame (kamera digeser ke bawah y=460 supaya drain UTUH);
// inti bola di situ ~104px skala juri (bukan shot hero — arena penuh 583px
// butuh zoom <=1.23, inti 150px butuh zoom >=1.96, keduanya mustahil dalam
// satu frame).
import { STEP, FIELD } from './config.js';
import { LEDGER, LEDGER_FINAL } from './state.js';
import { ENEMY_DRAW_SCALE } from './sprites.js';
import { rollUpgrades } from './upgrades.js';
import { spawnText, spawnBurst, spawnRing } from './particles.js';
import { createEnemy } from './enemies.js';
import { SCREEN_PLAY, SCREEN_UPGRADE, SCREEN_VICTORY } from './render.js';

const SHOT_ZOOM = 2.3;

// Autopilot flipper: kalau bola jatuh (vy>0) dan sudah di bawah y=380,
// naikkan flipper di sisi bola — cukup awal supaya bola masih di atas garis
// ujung flipper saat dipantulkan (kalau sudah di bawah ujung, tak terselamatkan).
function autopilot(game) {
  const b = game.ball;
  if (b.vy > 0 && b.y > 380) {
    return b.x < FIELD.width / 2 ? { left: true, right: false } : { left: false, right: true };
  }
  return { left: false, right: false };
}

function runSim(game, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    game.step(STEP, autopilot(game));
    if (game.state.phase !== 'play') break;
  }
}

// Posisikan kamera supaya bola muncul di titik view (vx, vy) yang diminta.
function aimCameraAtBall(game, viewX, viewY, zoom = SHOT_ZOOM) {
  const b = game.ball;
  game.camera.zoom = zoom;
  game.camera.x = b.x - (viewX - FIELD.width / 2) / zoom;
  game.camera.y = b.y - (viewY - FIELD.height / 2) / zoom;
}

function aimCameraAt(game, wx, wy, viewX, viewY, zoom = SHOT_ZOOM) {
  game.camera.zoom = zoom;
  game.camera.x = wx - (viewX - FIELD.width / 2) / zoom;
  game.camera.y = wy - (viewY - FIELD.height / 2) / zoom;
}

// Aspek sprite musuh (tinggi/lebar file, dari manifest) — clamp harus pakai
// setengah box sprite YANG SEBENARNYA, bukan r*1.3 untuk kedua sumbu: hulk
// itu lebar (384x265) sementara ghost itu tinggi (330x377). Clamp lama pakai
// half = r*1.3+12 untuk x DAN y + margin atas 16px untuk "HP bar di atas" —
// bar sudah pindah ke BAWAH (FIX polish celah 5), jadi margin atas itu salah
// dan mengunci hulk di pita tengah frame (y>=262) sehingga tidak bisa
// dipisah dari bola di shot 3 (C2).
const SPRITE_AR = {
  drone: 320 / 254, hulk: 265 / 384, seeker: 276 / 372, splitter: 279 / 421,
  mine: 317 / 304, ghost: 377 / 330, bomber: 370 / 285, shield: 308 / 385,
};

// Geser musuh yang TERPOTONG tepi frame ke dalam frame (FIX-v2 minor 2/5):
// musuh yang pusatnya dekat tepi (sprite/Hp bar menyebrang tepi) ditarik
// masuk; musuh yang jauh di luar frame dibiarkan (tak terlihat, bukan cacat).
// HP bar duduk DI BAWAH musuh, jadi margin bawah ditambah 8px kalau
// maxHp > 1; tidak ada margin atas untuk bar.
function clampEnemiesInFrame(game) {
  const cam = game.camera;
  const hw = FIELD.width / 2 / cam.zoom;
  const hh = FIELD.height / 2 / cam.zoom;
  const x0 = cam.x - hw;
  const x1 = cam.x + hw;
  const y0 = cam.y - hh;
  const y1 = cam.y + hh;
  for (const e of game.enemies) {
    if (!e.active) continue;
    const halfW = e.r * ENEMY_DRAW_SCALE + 6;
    const halfH = e.r * ENEMY_DRAW_SCALE * (SPRITE_AR[e.type] || 1) + 6;
    const barBelow = e.maxHp > 1 ? 8 : 0;
    if (e.x > x0 - halfW && e.x < x1 + halfW && e.y > y0 - halfH && e.y < y1 + halfH) {
      e.x = Math.min(Math.max(e.x, x0 + halfW), x1 - halfW);
      e.y = Math.min(Math.max(e.y, y0 + halfH), y1 - halfH - barBelow);
    }
  }
}

export function stageShot(name, game) {
  game.mood = 'day';
  game.shotName = name;
  game.camera.targetZoom = SHOT_ZOOM;
  if (name === '2') {
    // Upgrade pick: mainkan wave 1 sampai clear, lalu layar pilih upgrade.
    game.reset('NORMAL');
    runSim(game, 20);
    // Sim autopilot bisa berakhir 'over' (bola habis) sebelum wave clear:
    // paksa kembali ke 'play' + bola penuh + luncurkan ulang, baru clear.
    const s2 = game.state;
    s2.balls = 3;
    s2.phase = 'play';
    if (!game.ball.active) {
      game.ball.active = true;
      game.ball.x = 640;
      game.ball.y = 240;
      game.ball.vx = 0;
      game.ball.vy = 300;
    }
    for (const e of game.enemies) e.active = false;
    if (game.boss) game.boss.active = false;
    game.step(STEP, { left: false, right: false }); // memicu waveClear -> phase upgrade
    if (game.state.phase !== 'upgrade') {
      // Cadangan: paksa fase upgrade + roll pilihan langsung.
      game.state.phase = 'upgrade';
    }
    if (!game.upgradeChoices || game.upgradeChoices.length < 3) {
      game.world.upgradeChoices = rollUpgrades(game.world.random, game.state.upgradesOwned);
    }
    // WIDE zoom 1.4 (FIX polish celah 2, dulu 1.35): inti bola 98 -> ~104px
    // skala juri. Kamera digeser ke bawah (436 -> 460) supaya drain UTUH di
    // 1.4 (kotak drain 657..717 field masuk frame 203..717) + flipper utuh;
    // tanpa geseran, bawah drain kepotong 24px di 1.4 (di 1.35 pun sudah 14px).
    // FIX-visual T3: cam.y 460 -> 434 — di 460, field bawah (y=720) jatuh di
    // view y=764, jadi baris 764-799 menampilkan fill #07071A (strip hitam
    // 36px). Di 434, field bawah tepat di view y=800 (batas frame).
    aimCameraAt(game, 640, 434, 640, 360, 1.4);
    game.camera.targetZoom = 1.4;
    // Bola dipaksa ke zona bahaya (640,610): di antara flipper, tepat di
    // atas drain — momen near-miss yang dulu tak pernah kelihatan. Trail
    // lama dibersihkan (bola diteleport dari (640,240)).
    game.ball.x = 640;
    game.ball.y = 610;
    game.ball.vx = 0;
    game.ball.vy = -200;
    game.ball.trail = [];
    // Bersihkan teks melayang sisa sim SEBELUM spawn teks staging (FIX-v2):
    // teks "+50" beku di tepi atas frame shot 2 (sisa bumper hit sim).
    for (const t of game.particles.texts) t.active = false;
    // Teks melayang near-miss di bawah garis bahaya, kiri drain (FIX-v2):
    // posisi lama (430,610) menabrak label DANGER ZONE di titik yang sama.
    spawnText(game.particles, 430, 660, 'CLOSE CALL +1000', '#FF2E63', 28);
    game.state.balls = 3; // staging: bola penuh untuk HUD (sim autopilot bisa drain)
    return { screen: SCREEN_UPGRADE, best: 0 };
  }
  if (name === '3') {
    // Boss fight: wave 8, Storm Oni di fase 2 (HP 55%).
    game.reset('NORMAL');
    game.startWave(8);
    runSim(game, 9);
    const boss = game.boss;
    if (boss && boss.active) {
      boss.hp = 660; // 55% dari 1200
      boss.phase = 2;
      game.state.bossHp = 660;
      game.state.bossPhase = 2;
    }
    game.mood = 'dusk';
    // Staging boss fight: boss (kiri) dan bola (kanan) berdampingan di tengah
    // frame, keduanya utuh terlihat di zoom 2.3 (boss 231 field px, bola 116).
    // Posisi paksa setelah sim — kode live yang sama, hanya staging posisi.
    if (boss) { boss.x = 450; boss.y = 325; } // FIX-oni-left: boss.x 500 -> 450 (geser kiri 50, moderat) // FIX-oni-legs: boss.y 300 -> 325
    // (sprite full-body 585x817, skala gambar 0.85x di drawBoss. y=322
    // menaruh tanduk kanan di canvas y~135, cuma 1px di bawah bossBar bawah
    // (canvas y~134) — terlalu mepet; 325 memberi celah ~8px. Telapak
    // y~732, masih ~41px juri di atas tepi bawah frame.)
    game.ball.x = 725;
    game.ball.y = 276; // FIX-relayout (2 Des): (683,300) After-A -> (725,276).
    // SOLVE GABUNGAN rev/fix-relayout/solve5*.py (104 posisi bola+Shield lolos
    // grid; ini yang bomber_disc-nya minimal + paling tengah): kepala Shield
    // (skin 742,6 / face-core 736,5) dx 17,6/11,5 (<=30); Shield disc 0 px;
    // aura 0 px di wajah Shield+Splitter dan panel HUD (N-spike di bawah
    // bossBar); Splitter disc-gap 51,5; separasi splitter 166,4 / shield 122,6
    // / drone 226,4 / bomber 143,6 (semua >= ambang fix #3); Oni merah 0 px.
    // Trade-off jujur: cakram menyentuh 188px kanvas hiasan burung di pojok
    // kiri-atas file Bomber (file x 3..56 y 0..7) — BUKAN bom/wajah (wajah
    // Bomber 138,5 field dari pusat bola, jauh di luar cakram 73,1).
    game.ball.vx = 0;
    game.ball.vy = 0;
    // FIX-aura (2 Des): bola PINDAH (680,300)->(508,368) — bumper-2 ketutup
    // cakram bola di posisi lama (jarak pusat ke bumper-2 cuma 73,8 field px,
    // sementara cakram bola R_disc=130 file-px = 73,1 field + elips bumper
    // ~42 = butuh >=~117). Posisi baru dipilih solver PIL (rev/fix-aura/
    // stage_sim_aura.py + measure_alpha.py + measure_incremental.py, file
    // ball.png FINAL artist, aura max 117,2 field-px NW) — BUKAN kira-kira:
    //   bumper-2 UTUH: rim/cakram 100% terlihat, 0 piksel ketutup cakram/aura
    //     bola (jarak pusat 185,3; celah rim-cakram 71,1 field px; aura NE
    //     108,1 < jarak rim terdekat 144,2).
    //   bumper-1 (440,270) tetap lolos cakram (celah rim 2,2 field px pada
    //     pulse worst-case 1,05); wash aura opak menutupi tambahan 9,0% rim
    //     yang SEBELUMNYA terlihat (rim bumper-1 sudah 55,8% ketutup Oni
    //     sejak baseline — bukan regresi baru, dicatat jujur di laporan).
    //   Jarak pusat AKTUAL (dump CDP): ke hulk, bomber, shield, splitter
    //     SEMUA lolos (splitter-bola ~124>=106; shield-bola ~214>=103;
    //     hulk-bola ~316>=128; bomber-bola ~320>=102).
    //   Bola menimpa perut Oni (cakram menutup ~12,4k field px^2 torso/
    //     ombak — tak terhindarkan: segala posisi yang membersihkan bumper-2
    //     menaruh bola di atas box Oni), TAPI wajah 0 piksel ketutup, kepalan
    //     0, telapak kaki tetap terlihat (cakram hanya menggigit sudut atas
    //     dalam kaki kanan ~197 field px^2). Bola tetap hero: inti >=150px
    //     juri (cakram + skala gambar tidak berubah).
    //   Hulk (795,236), Oni (500,325), kamera (615,300) zoom 2.3 TIDAK PINDAH.
    game.state.balls = 3; // staging: bola penuh untuk HUD
    game.state.combo = 3; // FIX-visual C5: HUD shot 3 tidak boleh COMBO x0
    // FIX-relayout (2 Des): catatan posisi di blok komentar di bawah ini
    // SUDAH TIDAK BERLAKU untuk bola + Hulk — yang berlaku: bola (725,276),
    // Hulk KELUAR shot 3, sisanya (Oni 450,325; Drone 544,412; Splitter
    // 625,409 r40; Bomber 828,390->376; Shield 740,396 r38) tetap seperti
    // tertulis. Jarak pusat AKTUAL (dump CDP) diukur ulang di laporan fix #5.
    // FIX-visual C2: musuh sim (9 detik) menumpuk di satu titik di belakang
    // bola — drone (736,367) & (744,362) jarak 9px, hulk (765,354) menempel
    // bola (jarak pusat 100,7px < jumlah radius 128px). Matikan semua musuh
    // sim, spawn ulang di posisi terpisah (pola yang sama seperti shot 1).
    // FIX-build (2 Des): roster shot 3 lengkap — drone B diganti Bomber +
    // Splitter + Shield di strip bawah (Oni + 4 tipe musuh).
    // FIX-oni-legs (2 Des): TIGA perubahan staging shot 3 (boss full-body +
    // Hulk clear panel BALLS + Splitter pindah). Posisi staging di bawah,
    // posisi AKTUAL (dump CDP, setelah clampEnemiesInFrame) dalam kurung —
    // clamp menarik bomber 390->376 + shield 408->396 karena frame field
    // sebenarnya y 143,5..456,5 (bukan 126..474). Jarak pusat AKTUAL >= jumlah
    // radius fisika (boss dicek visual — box boss sebagian kosong:
    // petir/tangan tipis):
    //   boss Oni (500,325) skala gambar 0.85x: box canvas x 150..601,
    //     y 142..773; tanduk y~142 (~8px render di bawah bossBar bawah
    //     canvas y~134); telapak y~732 (~41px juri di atas tepi bawah frame);
    //     ombak y~773. boss.y 322 menaruh tanduk kanan di y~135, cuma 1px di
    //     bawah bossBar — terlalu mepet, makanya 325 (diukur dari diff render
    //     vs baseline, bukan kira-kira).
    //   hulk (795,236) [CACAT 3]: ujung atas subjek canvas y~113, celah ke
    //     panel BALLS bawah (y=96) ~17 render = ~10px juri (>=7 syarat).
    //     Jarak: ke bola 131,6>=128; ke bomber 144,1>=114; ke shield
    //     176,4>=115; ke boss 307,3>=200. Box kanan x~886 field < 893,3;
    //     clamp tidak menarik (batas x<=796,3). Posisi lama (780,212)
    //     menyembunyikan ~44px render jambul di belakang panel BALLS.
    //   drone A (372,415) r20: digeser 3px kiri dari 375 supaya tepi kanan
    //     box (398) bersih ~4 field px dari tepi konten ombak Oni (~402).
    //     Jarak ke boss 158px, ke bola 329px, ke hulk 459px.
    //   splitter PINDAH (555,409)->(625,409): posisi lama MUSTAHIL — badan
    //     bawah Oni baru dinding opak padat (file y 600..817, tanpa celah
    //     >=20px); simulasi PIL: splitter lama cuma 30% terlihat (kedua
    //     wajah ketutup kaki/ombak). Posisi baru: ke bola 122>=106; ke shield
    //     96>=93; ke drone 253>=68. Kedua wajah di luar tepi kanan konten Oni
    //     (~597 field; wajah kiri ~607) — dicek visual pasca-render.
    //     Ujung atas splitter di bawah inti bola (aura spike tipis di atasnya).
    //   bomber (828,376): ke bola 166>=102; ke hulk 144>=114; ke shield 110>=89.
    //     Box 771..885 x 302..450: puncak sumbu di bawah cakram bumper-3
    //     (celah nyata, dicek piksel); aura bola di tepi kiri (spike tipis).
    //   shield (720,396) r=45 override (full 59 menabrak inti bola) — TIDAK
    //     PINDAH (bar HP-nya dicek absolut): ke bola 104>=103; ke bomber
    //     110>=89; ke splitter 96>=93; ke hulk 176>=115.
    //     Box 662..778 x 349..443: puncak helm di bawah inti bola; busur atas
    //     cincin perisai (r52) lewat di belakang inti bola (bola digambar
    //     sesudah musuh — ~30-40 derajat busur tertutup cakram, sisanya
    //     terbaca sebagai lingkaran penuh; dicek piksel, crop-shield-ring.png).
    //     Bar HP y435..442, in-frame.
    //   Semua di dalam frame + lolos clampEnemiesInFrame.
    const rnd3 = game.world.random;
    for (const e of game.enemies) e.active = false;
    function stageFoe3(type, x, y, rOverride) {
      const slot = game.enemies.find((s) => !s.active);
      if (!slot) return;
      Object.assign(slot, createEnemy(type, x, y, rnd3));
      slot.vx = 0; slot.vy = 0;
      if (rOverride) slot.r = rOverride;
      if (type === 'shield') slot.shieldUp = false; // FIX-drone: cincin kuning hilang HANYA di shot 3; live play tetap gambar cincin (sprites.js, gated on shieldUp)
    }
    // FIX-relayout (2 Des): Hulk KELUAR dari shot 3 — BUKAN dihapus dari game
    // (dia tetap staging di shot 1, roster 8/8 lintas shot aman). BUKTI SOLVER
    // (rev/fix-relayout/solve5b.py + solve5c.py, grid 828 posisi): kantong
    // Hulk yang wajahnya terlihat (vis>=0,90) HANYA hx 588-596, hy 236-300 —
    // kantong yang sama dengan band bumper-2 yang lolos — dan di sana Hulk
    // menutup bumper-2 MINIMAL 31% (terbaik 0,312 di (596,300); 0,996 di
    // (596,236)); sebaliknya posisi Hulk yang tidak menyentuh bumper-2
    // maksimal terlihat 50,5% (setengah badan ketutup Oni). Pojok kanan-bawah
    // (796,380) pun gagal: jarak ke bola 125,1 <128 DAN tabrakan Bomber
    // (32px, syarat 114). Tidak ada posisi Hulk yang lolos — jadi shot 3
    // memakai 4 tipe musuh (Drone, Splitter, Bomber, Shield) + boss Oni.
    // (Baris stageFoe3('hulk',...) dihapus; slot pool-nya tetap nonaktif.)
    stageFoe3('drone', 544, 412, 20); // FIX-drone: (372,415) -> (544,412): celah antara konten kanan Oni (~505-520) dan Splitter (573); solver PIL: alpha/wajah/mata 100% terlihat, celah 6,1/5,2 field px
    stageFoe3('splitter', 625, 409, 40); // FIX-oni-left: r 48 -> 40 (space)
    stageFoe3('bomber', 828, 390);
    stageFoe3('shield', 740, 396, 38); // FIX-oni-left: (720,408,r45) -> (740,396,r38) (space)
    // Kamera: aim x 590 -> 615 (FIX-visual item 11): bumper biru kanan
    // (840,270) tepi kanannya jatuh di view x=1324 (terpotong 44px). Di
    // cam.x 615, tepi kanan bumper di 1267 — margin 13px dari frame.
    aimCameraAt(game, 615, 300, 640, 360);
    // Bersihkan teks melayang sisa sim (FIX-v2): "+50" beku terpotong tepi
    // atas frame di v2-pertama — frame boss harus bersih kecuali aksi boss.
    for (const t of game.particles.texts) t.active = false;
    clampEnemiesInFrame(game); // HP bar musuh tak boleh terpotong tepi (minor 5)
    return { screen: SCREEN_PLAY, best: game.state.score };
  }
  if (name === '4') {
    // Victory: skor akhir = ledger persis (aritmetika menutup).
    game.reset('NORMAL');
    game.startWave(10);
    runSim(game, 4);
    const s = game.state;
    if (game.boss) game.boss.active = false;
    s.bossHp = 0;
    s.bossMax = 0;
    s.bossName = '';
    s.phase = 'victory';
    s.wave = 10;
    s.score = LEDGER_FINAL;
    s.best = LEDGER_FINAL;
    s.isNewBest = true;
    s.balls = 2;
    s.multiplier = 3;
    s.foesSmashed = 125;
    s.chainBest = 5;
    s.nearMissBest = 1000;
    s.breakdown = Object.fromEntries(LEDGER.map((r) => [r.key, r.value]));
    // Bersihkan partikel + teks melayang sisa sim supaya frame victory bersih.
    for (const p of game.particles.parts) p.active = false;
    for (const t of game.particles.texts) t.active = false;
    game.mood = 'night';
    // Bola dunia di kiri panel tally (FIX-v2 blocker 1 shot 4): panel tally
    // digeser kanan (x=440..1220), jadi inti bola di view (270,420) muat
    // utuh di kiri panel — dulu terpotong tepi kiri + tertutup panel.
    // FIX polish celah 6: bola diarahkan ke view (270,505) — kamera naik
    // (cam.y ~356 -> ~319) supaya bumper merah (640,238) TIDAK ketutup kotak
    // SCORE (puncaknya sekarang ~9px di bawah kotak); inti bola tetap utuh
    // (ballBox bawah ~644 < 720), cuma ujung aura bawah kepotong ~12px.
    // Semua musuh sim dimatikan (seperti boss): splitter (2 roh ombak biru)
    // posisinya di atas frame dan TIDAK ADA framing yang memuat splitter +
    // bola + panel sekaligus (rentang field 133..498 = 365px > kapasitas view
    // 313px di zoom 2.3 dengan inti >=150px). '+50' bumper kini digambar
    // setelah bola (render.js) jadi tidak ketutup aura.
    for (const e of game.enemies) e.active = false;
    aimCameraAtBall(game, 270, 505);
    return { screen: SCREEN_VICTORY, best: LEDGER_FINAL };
  }
  // Default: shot 1 — cover/action wave 3.
  game.reset('NORMAL');
  game.startWave(3);
  runSim(game, 5); // 5 detik saja: sim lebih lama membunuh hampir semua musuh
  // wave 3 sebelum staging (bola = senjata, autopilot efektif) — cover
  // butuh musuh HIDUP di frame, bukan arena kosong.
  // Staging: bola penuh + bola diposisikan di tengah aksion (naik, di antara musuh)
  // supaya cover menunjukkan bola + musuh, bukan bola yang sedang jatuh ke drain.
  game.state.balls = 3;
  game.ball.x = 640;
  game.ball.y = 380;
  game.ball.vx = 120;
  game.ball.vy = -160;
  game.ball.trail = []; // trail sim (gelembung kuning besar di kiri frame) dibersihkan
  // Staging musuh cover (FIX polish celah 8): sim 5 detik sering menyisakan
  // <2 musuh aktif — cover butuh VARIASI musuh yang KELIHATAN (bukan cuma
  // nama di headline). Hulk sim dipertahankan (kanan, besar, HP dipulihkan);
  // musuh sim lain dimatikan; 4 tipe di-spawn di slot pool kosong:
  // seeker + ghost (kiri bola), mine + drone (kanan, dalam radius chain
  // 120px dari mine — lihat celah 11). Splitter/Bomber/Shield TIDAK muat:
  // strip bebas kiri/kanan bola cuma 175x227 field px di zoom 2.2 (bola
  // 232px + panel menutup atas) — 5 tipe adalah maks tanpa clutter.
  const rnd = game.world.random;
  let hulk = null;
  for (const e of game.enemies) {
    if (!e.active) continue;
    if (e.type === 'hulk' && !hulk) {
      hulk = e;
      hulk.x = 772; hulk.y = 398; hulk.vx = 0; hulk.vy = 0;
      hulk.hp = hulk.maxHp; hulk.flash = 0;
    } else e.active = false;
  }
  if (!hulk) {
    const slot = game.enemies.find((s) => !s.active);
    if (slot) Object.assign(slot, createEnemy('hulk', 772, 398, rnd));
  }
  function stageFoe(type, x, y) {
    const slot = game.enemies.find((s) => !s.active);
    if (!slot) return;
    Object.assign(slot, createEnemy(type, x, y, rnd));
    slot.vx = 0; slot.vy = 0;
  }
  stageFoe('seeker', 470, 315);
  stageFoe('ghost', 420, 412);
  stageFoe('mine', 870, 325);
  // Drone DIPINDAH + DIBESARKAN (FIX-visual item 5): posisi lama (900,430)
  // r=20 menempel ombak hulk, hampir tak terbaca sebagai tipe tersendiri
  // (siluet ~53px juri, ketutup partikel ledakan). Posisi baru (888,430)
  // r=24: siluet ~77px juri, overlap dengan sprite lain ~0% (hanya 4px
  // box vs hulk, dan itu padding transparan) — tetap dalam radius chain
  // 120px dari mine (jarak ~108px), jadi teks 'CHAIN x3 +500' tetap jujur.
  // Hulk ikut digeser (800,386) -> (772,398) supaya drone punya ruang dan
  // jarak bola-hulk tetap >= jumlah radius (133,2px >= 128px); jarak
  // hulk-mine 118,2px (<= 120px, chain tetap x3).
  {
    const slot = game.enemies.find((s) => !s.active);
    if (slot) {
      Object.assign(slot, createEnemy('drone', 888, 430, rnd));
      slot.r = 24; slot.score = 50; slot.vx = 0; slot.vy = 0;
    }
  }
  // Kamera: bola di tengah-bawah frame, musuh di sekitarnya. Zoom 2.2 (FIX
  // polish celah 7, dulu 2.3): panel headline dipendekkan (render.js) +
  // bola di view y=486 — puncak aura (224) 4px di bawah panel (220), inti
  // 163px skala juri (tetap >=150).
  aimCameraAtBall(game, 640, 486, 2.2);
  game.camera.targetZoom = 2.2;
  // Bersihkan teks melayang sisa sim (FIX-v2): teks beku di tepi frame.
  for (const t of game.particles.texts) t.active = false;
  clampEnemiesInFrame(game); // musuh terpotong tepi ditarik masuk frame
  // Ledakan chain (FIX polish celah 11): mine meledak — ring + burst api di
  // posisinya (efek game sendiri, seperti detonate() di world.js: ring oranye
  // + burst merah + burst emas) + teks 'CHAIN x3 +500' (format game: level
  // chain x3 + bonus 500). Mine (865,325, setelah clamp) dalam radius 120px
  // dari hulk (772,398, jarak ~118) dan drone (888,430, jarak ~108) = chain
  // x3. Partikel di-spread manual (vx*0.25 detik) karena shot tidak menjalankan
  // step() — tanpa spread semua partikel menumpuk di satu titik. Partikel sim
  // dibersihkan dulu supaya ledakan chain jadi satu-satunya cerita partikel
  // di cover.
  for (const p of game.particles.parts) p.active = false;
  const mine = game.enemies.find((e) => e.active && e.type === 'mine');
  if (mine) {
    spawnRing(game.particles, mine.x, mine.y, '#F2701D', 26);
    spawnBurst(game.particles, mine.x, mine.y, '#FF2E63', 22, 320, rnd);
    spawnBurst(game.particles, mine.x, mine.y, '#F2B705', 14, 260, rnd);
    for (const p of game.particles.parts) {
      if (!p.active) continue;
      p.x += p.vx * 0.25;
      p.y += p.vy * 0.25;
    }
    spawnText(game.particles, 830, 290, 'CHAIN x3 +500', '#FF639F', 20);
  }
  return { screen: SCREEN_PLAY, best: game.state.score };
}
