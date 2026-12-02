// Semua angka tuning + geometri arena di satu tempat. Playfield logis 1280x720;
// renderer menskalakannya ke jendela, jadi tidak ada aturan yang bergantung ukuran layar.
// Angka ekonomi (skor/HP/damage) TIDAK di sini — itu di state.js (canon ledger).

export const FIELD = { width: 1280, height: 720, groundY: 664 };

/** Langkah simulasi tetap: 60 update/detik apa pun refresh rate layar. */
export const STEP = 1 / 60;

/** Arena pinball = ELIPS emas dari bg-arena.jpg (pusat 640,372 rx 420 ry 300).
    Bola memantul di dalam elips; drain adalah celah di bawah elips, dijaga flipper.
    Geometri ini DICocokkan ke lukisan background supaya bola tidak pernah
    terbang keluar ring emas. */
export const ARENA = {
  ellipse: { cx: 640, cy: 372, rx: 420, ry: 300 },
  // 3 bumper bundar di barisan atas (di dalam elips). y digeser +70 dari
  // posisi awal (200/168) supaya bumper atas UTUH di frame shot 1 & 3 —
  // kamera zoom 2.3 hanya melihat y>=176 di shot 1, dan sprite bumper
  // setengahnya ~48px di atas pusat (FIX-v2 minor 2).
  bumpers: [
    { x: 440, y: 270, r: 34 },
    { x: 580, y: 235, r: 34 }, // FIX-relayout (2 Des): (640,238) -> (580,235).
    // SOLVE GABUNGAN rev/fix-relayout/solve5*.py (bola 725,276; Shield 740,396 r38):
    // bumper-2 tak-berubah vs clean 1.000/1.000 (cakram/rim) — bola+aura 0 px
    // menyentuhnya (jarak pusat 150,7; butuh >=~116); 0 px ketutup Oni;
    // shot 1: busur bawah 39,7% terlihat di bawah panel headline (label +50 di
    // canvas y~330, utuh); shot 2: puncak 193,8 field (frame atas 177, margin
    // 16,8); jarak ke bumper-1 144,3 / bumper-3 262,3. Pindah -60x/-3y: simetri
    // 200/200 -> 140/260 (trade-off dicatat di laporan). Hulk KELUAR shot 3
    // (bukti solver: kantong Hulk yang wajahnya terlihat hx 588-596 menutup
    // bumper-2 min 31%; tanpa Hulk, bumper-2 di band ini 100% utuh).
    { x: 840, y: 270, r: 34 },
  ],
  // Flipper kiri/kanan: poros + panjang + sudut istirahat/aktif (radian dari horizontal).
  // Poros di luar-bawah, ujung menunjuk ke atas-tengah saat istirahat, naik saat aktif.
  flipperLen: 130,
  flipperY: 615,
  flipperLX: 455,
  flipperRX: 825,
  restAngle: 0.35,
  activeAngle: 1.05,
  flipperPower: 980,
  // Drain: celah di antara ujung flipper saat istirahat (566..714, lebar 148).
  drainX0: 566,
  drainX1: 714,
  drainY: 665,
  dangerY: 585, // zona bahaya near-miss: 80px di atas drain.
  // Gravitasi pinball (px/s^2) + gesekan udara ringan.
  gravity: 620,
  drag: 0.12,
  wallBounce: 0.86,
  maxSpeed: 1150,
};

export const BALL = {
  radius: 34, // FIX-pass7 (user 3 Des 00:47): dulu 58 — visual 232px (18%
  // lebar field) terlalu besar, di live Wave 2 + BIGGER jadi 280px (~1/4
  // meja). Sekarang visual 34*2*2.0 = 136px (~11% lebar field).
  bigRadius: 41, // Bigger Ball +20% (34 -> 41): visual 164px.
  launchX: 640,
  launchY: 240,
  launchSpeed: 420,
  trail: 10,
};

export const ENEMY_SIZE = {
  drone: 88,
  hulk: 140,
  seeker: 88,
  splitter: 96,
  mine: 92,
  ghost: 92,
  bomber: 88,
  shield: 118,
};

export const BOSS_SIZE = { river: 150, great: 180, demon: 200, oni: 210, greatwave: 240 };

/** Pool musuh dialokasikan sekali saat boot. */
export const POOL_SIZE = 64;

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Best score antar kunjungan (browser ini saja). */
export const BEST_KEY = 'pinball-storm.best';
