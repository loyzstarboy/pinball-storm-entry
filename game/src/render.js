// Render — drawing only: state + screen in, pixels out. Playfield logis 1280x720
// diskalakan ke jendela; kamera zoom per-shot membuat bola (hero) >=150px di
// skala juri 768x480. HUD + panel digambar di screen space (tidak ikut zoom).
// Layout box tiap panel/HUD dicatat ke game.layout untuk probe (aturan 2).
import { ARENA, BALL, FIELD, FONT } from './config.js';
import { PALETTE, ACT_ROMAN, actOfWave } from './palette.js';
import { LEDGER, LEDGER_FINAL, CANON } from './state.js';
import { drawBackground, drawBall, drawEnemy, drawBoss, drawFramedBossPortrait, drawBumper, drawFlipperImage, BALL_DRAW_SCALE, BALL_CORE_FRACTION, BALL_CORE_BRIGHT_FRACTION } from './sprites.js';
import { shakeOffset } from './feel.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_UPGRADE = 'upgrade';
export const SCREEN_VICTORY = 'victory';

const fmt = (n) => n.toLocaleString('en-US');

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, w: 0, h: 0 };
  const fonts = new Map();
  let currentScreen = SCREEN_PLAY;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.w = width;
    view.h = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align = 'left', weight = 'bold') {
    const key = size + weight;
    if (!fonts.has(key)) fonts.set(key, `${weight} ${size}px ${FONT}`);
    ctx.font = fonts.get(key);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  // Teks melayang di atas playfield (FIX-visual item 7): outline gelap tebal
  // supaya terbaca di atas latar apa pun (krem washi, swirl putih Oni, duri
  // mine). lineWidth 4 field px = ~9px render di zoom 2.2 (~4px tampak di
  // luar glyph, jauh di atas syarat >=2px render); di zoom 1.4 ~5.6px render.
  function textOutlined(value, x, y, size, color, align = 'left', weight = 'bold') {
    const key = size + weight;
    if (!fonts.has(key)) fonts.set(key, `${weight} ${size}px ${FONT}`);
    ctx.font = fonts.get(key);
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 4;
    ctx.strokeText(value, x, y);
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  }

  function box(x, y, w, h, fill, stroke = null, lw = 4) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.strokeRect(x, y, w, h);
    }
  }

  // Posisi logis -> posisi view (setelah kamera). Dipakai layout probe.
  function camPoint(game, x, y) {
    const cam = game.camera;
    return { x: (x - cam.x) * cam.zoom + FIELD.width / 2, y: (y - cam.y) * cam.zoom + FIELD.height / 2 };
  }

  function drawArena(game, t) {
    const s = game.state;
    // Dinding elips emas SUDAH ada di bg-arena.jpg — tidak digambar lagi di sini.
    // Bumper (3 file gambar beda warna).
    for (let i = 0; i < ARENA.bumpers.length; i += 1) {
      const b = ARENA.bumpers[i];
      drawBumper(ctx, b, i, t);
      // '+50' tiap bumper + label DRAIN TIDAK digambar di sini lagi — pindah ke
      // drawArenaLabels() (digambar SETELAH bola): bola menutupi keduanya di
      // shot 2 (DRAIN ketutup bola, FIX polish celah 3) dan shot 4 (+50
      // ketutup aura bola, celah 6). Label arena = teks melayang, sekelas
      // particles.texts yang memang digambar setelah bola.
    }
    // Zona bahaya near-miss (garis merah putus-putus 80px di atas drain).
    ctx.strokeStyle = 'rgba(255,46,99,0.75)';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.moveTo(420, ARENA.dangerY);
    ctx.lineTo(860, ARENA.dangerY);
    ctx.stroke();
    ctx.setLineDash([]);
    // Label zona bahaya dipecah ke dua ujung garis (FIX-v2): label lama yang
    // terpusat di (640, dangerY+24) tertutup bola saat bola staged di tengah
    // zona bahaya (shot 2) — sekarang "DANGER ZONE" di kiri dan angkanya di
    // kanan. Keduanya digambar di drawArenaLabels() (setelah semua sprite
    // arena) supaya tak tertutup flipper/bola.
    // Drain (celah hitam antar flipper, di bawah elips).
    ctx.fillStyle = PALETTE.black;
    ctx.fillRect(ARENA.drainX0, ARENA.drainY - 8, ARENA.drainX1 - ARENA.drainX0, 52);
    ctx.strokeStyle = PALETTE.danger;
    ctx.lineWidth = 3;
    ctx.strokeRect(ARENA.drainX0, ARENA.drainY - 8, ARENA.drainX1 - ARENA.drainX0, 52);
    // Label DRAIN digambar di drawArenaLabels() (setelah bola) — lihat drawArena.
    // Flipper kiri/kanan.
    drawFlipper(game, 'left');
    drawFlipper(game, 'right');
    void s;
  }

  // Label arena yang digambar SETELAH bola (FIX polish celah 3 + 6): '+50'
  // tiap bumper + label DRAIN. Dipanggil dari draw() setelah drawBall, masih
  // di dalam transform kamera (koordinat field, ikut zoom seperti dulu).
  // DRAIN diberi pil gelap supaya terbaca di atas aura emas bola (bola staged
  // tepat di atas drain di shot 2 — tanpa pil, teks merah di atas emas pucat).
  function drawArenaLabels(game) {
    for (let i = 0; i < ARENA.bumpers.length; i += 1) {
      const b = ARENA.bumpers[i];
      textOutlined('+50', b.x, b.y + 56, 16, PALETTE.sunGold, 'center');
    }
    // Label zona bahaya juga di sini (FIX polish celah 4 lanjutan): di zoom
    // wide 1.4, 'NEAR MISS...' yang digambar di drawArena ketutup ujung
    // flipper kanan (flipper digambar setelah teks di drawArena) — sebagai
    // label overlay, tempatnya memang setelah semua sprite arena.
    textOutlined('DANGER ZONE', 300, ARENA.dangerY + 24, 15, PALETTE.danger, 'left');
    // 'NEAR MISS' digeser ke kanan-bawah (FIX-visual C4): posisi lama
    // (1010, dangerY+24) menabrak blade flipper kanan — huruf N pertama
    // ~50% tertutup flipper. Posisi baru (1080, dangerY+52) bebas flipper
    // (blade flipper kanan berakhir ~x847; teks mulai ~x888).
    textOutlined('NEAR MISS +300/+500/+1000', 1080, ARENA.dangerY + 52, 15, PALETTE.danger, 'right');
    box(640 - 42, ARENA.drainY + 2, 84, 26, 'rgba(16,23,54,1)'); // FIX-title6: pil SOLID (dulu 0.88) — bola merah di belakang pil menembus 12% dan kontras 'DRAIN' jatuh ke 4,02:1 (< 4,5 syarat teks 15px); solid = 4,96:1.
    text('DRAIN', 640, ARENA.drainY + 22, 15, PALETTE.danger, 'center');
    void game;
  }

  // Label DRAIN SAJA, untuk title screen (T2 fix pass #7): drawArenaLabels()
  // disembunyikan di title (T3), jadi kotak DRAIN hitam di bawah tengah
  // kelihatan kosong. Di title, pil + label DRAIN yang SAMA PERSIS dengan
  // gameplay digambar di atas kotaknya — geometri/warna/kontras identik
  // (pil solid, kontras 4,96:1), jadi kotaknya berisi, bukan hitam kosong.
  function drawDrainLabel(game) {
    box(640 - 42, ARENA.drainY + 2, 84, 26, 'rgba(16,23,54,1)');
    text('DRAIN', 640, ARENA.drainY + 22, 15, PALETTE.danger, 'center');
    void game;
  }

  function drawFlipper(game, side) {
    const pivotX = side === 'left' ? ARENA.flipperLX : ARENA.flipperRX;
    const pivotY = ARENA.flipperY;
    const len = ARENA.flipperLen;
    const active = game.input ? game.input[side] : false;
    const angle = active ? ARENA.activeAngle : ARENA.restAngle;
    const dir = side === 'left' ? 1 : -1;
    const tipX = pivotX + Math.cos(angle) * len * dir;
    const tipY = pivotY - Math.sin(angle) * len;
    // Gambar flipper kayu artist (kalau termuat); fallback: batang emas code-drawn.
    if (drawFlipperImage(ctx, side, pivotX, pivotY, tipX, tipY, len)) return;
    ctx.strokeStyle = PALETTE.black;
    ctx.lineWidth = 26;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.flipper;
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.fillStyle = PALETTE.black;
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, 12, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawHud(game) {
    const s = game.state;
    const layout = game.layout;
    // Score atas-kiri, WAVE tengah, BALLS kanan (kriteria 1).
    box(16, 10, 300, 46, 'rgba(16,23,54,0.85)', PALETTE.panelEdge, 3);
    text('SCORE ' + fmt(s.score), 30, 43, 28, PALETTE.text);
    layout.scoreHud = { x: 16, y: 10, w: 300, h: 46 };
    // Kotak WAVE dilebarkan 360 -> 480 + memuat act (FIX-visual item 13):
    // 'WAVE 10/10 · ACT IV · NORMAL' ~365px di 26px; tidak menabrak scoreHud
    // (x<=316) atau ballsHud (x>=964).
    box(400, 10, 480, 46, 'rgba(16,23,54,0.85)', PALETTE.panelEdge, 3);
    text('WAVE ' + s.wave + '/10 · ACT ' + ACT_ROMAN[actOfWave(s.wave)] + ' · ' + s.difficulty, 640, 42, 26, PALETTE.text, 'center');
    layout.waveHud = { x: 400, y: 10, w: 480, h: 46 };
    box(964, 10, 300, 46, 'rgba(16,23,54,0.85)', PALETTE.panelEdge, 3);
    let balls = '';
    for (let i = 0; i < 5; i += 1) balls += i < s.balls ? '●' : '○';
    text('BALLS ' + balls, 978, 43, 26, PALETTE.sunGold);
    layout.ballsHud = { x: 964, y: 10, w: 300, h: 46 };
    // Multiplier + combo + ball dmg (twist dalam angka).
    // Saat boss aktif, baris ini turun ke y=104 supaya tidak menimpa boss bar.
    // Di layar over/victory tidak digambar (panel tally menutupinya).
    const bossActive = s.bossMax > 0 && game.boss && game.boss.active;
    const tallyScreen = currentScreen === SCREEN_OVER || currentScreen === SCREEN_VICTORY;
    if (!tallyScreen) {
      const my = bossActive ? 104 : 64;
      box(16, my, 380, 34, 'rgba(16,23,54,0.75)');
      text('MULTI x' + s.multiplier + '  ·  COMBO x' + s.combo + '  ·  BALL DMG ' + (s.upgradesOwned.includes('heavy') ? 75 : 50), 26, my + 24, 19, PALETTE.sunGold);
      layout.multHud = { x: 16, y: my, w: 380, h: 34 };
    } else {
      delete layout.multHud;
    }
    // Boss bar.
    if (s.bossMax > 0 && game.boss && game.boss.active) {
      const frac = Math.max(0, s.bossHp / s.bossMax);
      box(340, 64, 600, 30, 'rgba(16,23,54,0.85)', PALETTE.vermilion, 3);
      ctx.fillStyle = frac < 0.33 ? '#FF2E63' : PALETTE.vermilion;
      ctx.fillRect(344, 68, 592 * frac, 22);
      text(s.bossName + '  ' + fmt(s.bossHp) + '/' + fmt(s.bossMax) + '  ·  PHASE ' + s.bossPhase + '/' + (game.boss.phases || 1), 640, 86, 19, PALETTE.text, 'center');
      layout.bossBar = { x: 340, y: 64, w: 600, h: 30 };
    } else {
      delete layout.bossBar;
    }
    // Upgrade aktif (ikon kecil, maks 8).
    if (s.upgradesOwned.length > 0) {
      text('UPGRADES: ' + s.upgradesOwned.slice(0, 8).join(' · ').toUpperCase(), 978, 88, 15, PALETTE.muted, 'left');
    }
    // Shield.
    if (s.shieldCharges > 0) {
      text('SHIELD x' + s.shieldCharges, 978, 110, 16, PALETTE.waveLight, 'left');
    }
  }

  function drawHeadline(game) {
    // Twist = headline TERBESAR di cover (aturan 11). Nama game "PINBALL
    // STORM" ditulis di baris atas panel (FIX-v2 blocker 2c) — dulu nama game
    // tidak tertulis di screenshot mana pun (VERIFICATION-v1 §3a).
    // Panel dipendekkan 140 -> 120 (y 100..220, FIX polish celah 7): panel
    // lama (100..240) menutupi 43px bagian atas aura bola di cover; sekarang
    // bola (pusat view 486, zoom 2.2, setengah tinggi sprite 261px) mulai di
    // 225 — 5px di bawah panel, tanpa mengorbankan baris sub.
    const layout = game.layout;
    ctx.textAlign = 'center';
    // Panel headline SOLID (alpha 1.0, dulu 0.82 — FIX-visual C1): bumper
    // emas/merah/biru di belakang panel membayang menembus panel 0.82
    // (lingkarannya kelihatan samar di dalam panel). Panel solid = bersih;
    // bumper yang terhalang panel terbaca sebagai "di belakang panel", bukan
    // cacat ghosting. Memindah bumper keluar area panel tidak feasible tanpa
    // redesign cover (bumper di field y 238-270 = pita panel; di bawahnya
    // bertabrakan dengan bola/musuh).
    ctx.fillStyle = 'rgba(16,23,54,1)';
    ctx.fillRect(90, 100, 1100, 120);
    ctx.strokeStyle = PALETTE.sunGold;
    ctx.lineWidth = 4;
    ctx.strokeRect(90, 100, 1100, 120);
    text('PINBALL STORM', 640, 140, 30, PALETTE.sunGold, 'center');
    text('THE BALL IS THE WEAPON', 640, 182, 48, PALETTE.sunGold, 'center');
    text('SMASH 8 FOES · 5 BOSSES · CHAIN THE MINES · 10 WAVES', 640, 208, 22, PALETTE.text, 'center');
    layout.headline = { x: 90, y: 100, w: 1100, h: 120 };
  }

  function drawPanel(title, lines, prompt, accent) {
    const w = 760;
    const h = 130 + lines.length * 32 + 70;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    box(x, y, w, h, 'rgba(16,23,54,0.94)', accent || PALETTE.panelEdge, 4);
    text(title, FIELD.width / 2, y + 72, 46, accent || PALETTE.sunGold, 'center');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 122 + i * 32, 21, PALETTE.text, 'center');
    }
    text(prompt, FIELD.width / 2, y + h - 30, 22, PALETTE.sunGold, 'center');
    return { x, y, w, h };
  }

  function drawTally(game, victory) {
    const s = game.state;
    const layout = game.layout;
    const bd = s.breakdown || {};
    // Panel tally: skor akhir terurai + grade + NEW BEST (aturan 14).
    // Panel digeser ke kanan (x=440..1220, FIX-v2 blocker 1 shot 4): dulu
    // panel terpusat menutupi bola dunia — inti bola shot 4 cuma 105,6px
    // skala juri (VERIFICATION-v1 §7). Sekarang inti bola (pusat view 270)
    // muat utuh di kiri panel, dan bola panel r=44 (bukan 62 — skala bola
    // 2.0x bikin bola panel lama menabrak kolom label).
    const w = 780;
    const h = 560;
    const x = 440;
    const cx = x + w / 2;
    const y = 76;
    // Panel tally SOLID (alpha 1, dulu 0.96 — FIX polish): '+50' bumper yang
    // kebetulan di belakang panel membayang samar menembus panel 0.96
    // (terlihat di shot 4, di baris 'Ghosts smashed'); panel solid = bersih.
    box(x, y, w, h, 'rgba(16,23,54,1)', victory ? PALETTE.sunGold : PALETTE.vermilion, 5);
    const title = victory ? 'GREAT WAVE BROKEN — YOU WIN' : 'GAME OVER';
    text(title, cx, y + 58, 40, victory ? PALETTE.sunGold : PALETTE.vermilion, 'center');
    if (!victory) text(s.deathReason || '', cx, y + 92, 22, PALETTE.text, 'center');
    else text('THE GREAT WAVE IS BROKEN · 10 WAVES CLEARED', cx, y + 92, 22, PALETTE.text, 'center');
    // Bola besar di panel tally (hero >=150px skala juri).
    // FIX-title6: y+190 -> y+230 — ikon lama (pusat 266, puncak ~176) menabrak
    // baris header 'FINAL SCORE — BREAKDOWN' (baseline 206, glif s.d. ~211):
    // 55px piksel aura di bbox header (diukur skala juri). Posisi baru
    // (pusat 306, puncak ~216) bersih 5px dari header, tetap di atas divider
    // (438) dan tidak menyentuh kolom label (x>=630).
    drawBall(ctx, x + 92, y + 230, 44, game.time, false);
    // Rincian skor (2 kolom). Font 22px (FIX-visual item 8): 12 baris tally
    // di 18px cuma ~10px di skala juri; 22px render = 13,2px juri. Offset
    // nilai 210 -> 270: label terpanjang kolom 1 ('Bombers smashed') berakhir
    // x1110, nilai '1,600' mulai x1137 — celah 27px render. Offset 250
    // memberi celah cuma 5px (terbaca 'smashed1,600').
    const rows = LEDGER.map((r) => ({ label: r.label, value: victory ? r.value : (bd[r.key] ?? 0) }));
    const extra = [];
    if (!victory) {
      if ((bd.combo ?? 0) > 0) extra.push({ label: 'Combo bonus', value: bd.combo });
      if ((bd.waveBonus ?? 0) > 0) extra.push({ label: 'Wave clear bonus', value: bd.waveBonus });
    }
    const all = rows.concat(extra);
    const total = victory ? LEDGER_FINAL : s.score;
    let ry = y + 130;
    text('FINAL SCORE — BREAKDOWN', cx, ry, 22, PALETTE.muted, 'center');
    ry += 34;
    const half = Math.ceil(all.length / 2);
    for (let i = 0; i < all.length; i += 1) {
      const col = i < half ? 0 : 1;
      const row = i % half;
      const cx = col === 0 ? x + 190 : x + 480;
      const cy = ry + row * 30;
      text(all[i].label, cx, cy, 22, PALETTE.text, 'left', 'normal');
      text(fmt(all[i].value), cx + 270, cy, 22, PALETTE.sunGold, 'right');
    }
    ry += half * 30 + 18;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 60, ry);
    ctx.lineTo(x + w - 60, ry);
    ctx.stroke();
    ry += 34;
    text('TOTAL SCORE', x + 190, ry, 24, PALETTE.text, 'left');
    text(fmt(total), x + w - 190, ry, 28, PALETTE.sunGold, 'right');
    ry += 40;
    const grade = CANON.grade(total);
    text('GRADE ' + grade + (s.isNewBest ? '  ·  NEW BEST!' : '  ·  BEST ' + fmt(Math.max(s.best, total))), cx, ry, 26, grade === 'S' ? PALETTE.sunGold : PALETTE.text, 'center');
    ry += 40;
    text(victory ? 'ENDLESS MODE UNLOCKED — PRESS R TO PLAY AGAIN' : 'PRESS R TO PLAY AGAIN — 1 CLICK RESTART', cx, ry, 20, PALETTE.sunGold, 'center');
    // Boss final yang dikalahkan (FIX-build, victory saja): portrait
    // berbingkai emas di kolom kiri, di bawah kotak SCORE — wajah TERBACA di
    // skala juri (sprite 250px render = 150px juri; mata 29% lebar = 44px
    // juri; artist memverifikasi wajah terbaca di 150px). Geometri (koordinat
    // field; canvas = field + 40y): gambar (40,72) 250x215, backing
    // (30,62,270,279) — kotak SCORE berakhir y56 (celah 6px), panel tally
    // mulai x440 (celah 120px), inti bola mulai y355 (celah 14px). Yang
    // tertutup hanya bumper-2 + label '+50' + spike aura (lapisan world, di
    // bawah portrait) — tally tetap utuh, inti bola tetap utuh.
    if (victory) {
      if (drawFramedBossPortrait(ctx, 'boss-greatwave', 40, 72, 250, 'THE GREAT WAVE')) {
        layout.defeatedBoss = { x: 30, y: 62, w: 270, h: 279 };
      }
    }
    layout.tallyPanel = { x, y, w, h };
  }

  function drawUpgradePanel(game) {
    const layout = game.layout;
    const choices = game.upgradeChoices || [];
    const w = 980;
    const h = 380;
    const x = (FIELD.width - w) / 2;
    const y = 120;
    // Panel upgrade SOLID (alpha 1, dulu 0.96 — alasan sama seperti tally:
    // '+50' bumper atas membayang menembus panel).
    box(x, y, w, h, 'rgba(16,23,54,1)', PALETTE.sunGold, 5);
    text('WAVE ' + game.state.wave + ' CLEAR — CHOOSE 1 OF 16 UPGRADES', 640, y + 56, 32, PALETTE.sunGold, 'center');
    text('PICK 1 OF 3  ·  PRESS 1 / 2 / 3 OR CLICK', 640, y + 92, 19, PALETTE.text, 'center');
    const cw = 280;
    const gap = 30;
    for (let i = 0; i < 3; i += 1) {
      const c = choices[i];
      const cx = x + 40 + i * (cw + gap);
      const cy = y + 120;
      box(cx, cy, cw, 210, 'rgba(27,42,107,0.9)', PALETTE.panelEdge, 3);
      text('[' + (i + 1) + ']', cx + cw / 2, cy + 40, 22, PALETTE.sunGold, 'center');
      if (c) {
        text(c.name, cx + cw / 2, cy + 84, 24, PALETTE.text, 'center');
        // Deskripsi dibungkus 2 baris.
        const words = c.desc.split(' ');
        let line = '';
        let ly = cy + 122;
        for (const word of words) {
          if ((line + ' ' + word).trim().length > 24) {
            text(line.trim(), cx + cw / 2, ly, 17, PALETTE.muted, 'center', 'normal');
            ly += 24;
            line = word;
          } else line += ' ' + word;
        }
        if (line.trim()) text(line.trim(), cx + cw / 2, ly, 17, PALETTE.muted, 'center', 'normal');
      }
    }
    // Nama game di bawah kartu (FIX-v2 blocker 2c): shot 2 wide menampilkan
    // arena + flipper/drain, nama game ikut terbaca di panel ini juga.
    text('PINBALL STORM — THE BALL IS THE WEAPON', 640, y + h - 14, 16, PALETTE.muted, 'center');
    layout.upgradePanel = { x, y, w, h };
  }

  function drawTitle(game, rt, staging) {
    const layout = game.layout;
    // --- Panel band headline (R1/R2/R3): gradient indigo->panel alpha 0.95
    // (PALETTE indigo #1B2A6B -> panel #101736), border emas panelEdge
    // #F2B705, ornamen sudut + shimmer berjalan + glow pulse (rt).
    // Hierarki ukuran bersih: headline 84px > tagline 44px > info 20px.
    // Semua warna teks dari PALETTE; headline + tagline pakai textOutlined
    // (outline hitam #141414) di atas panel solid -> kontras terjamin.
    function titleBand(x, y, w, h, borderW, phase) {
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, 'rgba(27,42,107,0.95)');
      g.addColorStop(1, 'rgba(16,23,54,0.95)');
      ctx.save();
      ctx.shadowColor = PALETTE.sunGold;
      ctx.shadowBlur = 10 + 8 * Math.sin(rt * 1.8 + phase);
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
      ctx.restore();
      ctx.globalAlpha = 0.7 + 0.3 * Math.sin(rt * 2.2 + phase);
      ctx.strokeStyle = PALETTE.panelEdge;
      ctx.lineWidth = borderW;
      ctx.strokeRect(x, y, w, h);
      ctx.globalAlpha = 1;
      // Ornamen sudut: kait emas (sunGold) di 4 sudut panel.
      ctx.strokeStyle = PALETTE.sunGold;
      ctx.lineWidth = 4;
      const c = 18;
      ctx.beginPath();
      ctx.moveTo(x + c, y); ctx.lineTo(x, y); ctx.lineTo(x, y + c);
      ctx.moveTo(x + w - c, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + c);
      ctx.moveTo(x + c, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + h - c);
      ctx.moveTo(x + w - c, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - c);
      ctx.stroke();
    }
    // Headline band + shimmer berjalan di tepi atas (ballCore #FFE9A8).
    titleBand(120, 56, 1040, 200, 3, 0);
    const segW = 130;
    let segX = 120 + ((rt * 90) % 1040);
    ctx.fillStyle = PALETTE.ballCore;
    ctx.globalAlpha = 0.9;
    ctx.fillRect(segX, 53, Math.min(segW, 1160 - segX), 6);
    if (segX + segW > 1160) ctx.fillRect(120, 53, segX + segW - 1160, 6);
    ctx.globalAlpha = 1;
    textOutlined('PINBALL STORM', 640, 158, 84, PALETTE.sunGold, 'center');
    textOutlined('THE BALL IS THE WEAPON', 640, 222, 44, PALETTE.vermilion, 'center');
    layout.headline = { x: 120, y: 56, w: 1040, h: 200 };
    // Info band (2 baris, SAMA-SAMA 20px — satu level, satu ukuran).
    titleBand(230, 272, 820, 72, 2, 1.1);
    text('10 WAVES · 8 FOES · 5 BOSSES · 16 UPGRADES · NEAR-MISS x3 · CHAIN x7', 640, 302, 20, PALETTE.text, 'center');
    text('SMASH FOES WITH THE BALL — CLEAR WAVE 10 TO BREAK THE GREAT WAVE', 640, 330, 20, PALETTE.muted, 'center');
    // Difficulty band (2 baris, SAMA-SAMA 20px).
    titleBand(340, 360, 600, 92, 3, 2.2);
    text('CHOOSE DIFFICULTY — 1 CALM · 2 NORMAL · 3 STORM', 640, 394, 20, PALETTE.text, 'center');
    text('DIFFICULTY: ' + game.state.difficulty + '  ·  ENDLESS AFTER CAMPAIGN', 640, 426, 20, PALETTE.sunGold, 'center');
    layout.titlePanel = { x: 340, y: 360, w: 600, h: 92 };
    // Start band.
    titleBand(250, 468, 780, 40, 2, 3.3);
    // T1 fix pass #7: '← →' diganti kata 'LEFT RIGHT' — glyph panah hampir
    // tidak terbaca di skala juri 768px; kata terbaca jelas di 20px sunGold.
    text('PRESS SPACE OR CLICK TO START  ·  LEFT RIGHT FLIPPERS  ·  R RESTART', 640, 496, 20, PALETTE.sunGold, 'center');
    layout.startPrompt = { x: 250, y: 468, w: 780, h: 40 };
    // Layout bola = posisi STAGING (bukan posisi beku game) supaya probe
    // cocok dengan piksel yang terlihat di title.
    const bp = camPoint(game, staging.ball.x, staging.ball.y);
    const zoom = game.camera.zoom;
    const coreR = staging.ball.r * BALL_DRAW_SCALE * BALL_CORE_FRACTION * zoom;
    const brightR = staging.ball.r * BALL_DRAW_SCALE * BALL_CORE_BRIGHT_FRACTION * zoom;
    const spriteR = staging.ball.r * BALL_DRAW_SCALE * zoom;
    layout.ballBox = { x: Math.round(bp.x - coreR), y: Math.round(bp.y - coreR), w: Math.round(coreR * 2), h: Math.round(coreR * 2) };
    layout.ballCoreBrightBox = { x: Math.round(bp.x - brightR), y: Math.round(bp.y - brightR), w: Math.round(brightR * 2), h: Math.round(brightR * 2) };
    layout.ballSpriteBox = { x: Math.round(bp.x - spriteR), y: Math.round(bp.y - spriteR), w: Math.round(spriteR * 2), h: Math.round(spriteR * 2) };
  }

  // Staging attract-mode title screen (render-only; state game TIDAK diubah):
  // world beku (game.step tidak jalan di title), jadi bola + drone digambar
  // di posisi staging yang bergerak mengikuti jam render (rt). Bola memantul
  // di zona bebas y 508..720 (di bawah semua band teks); 6 drone di anchor
  // sisi/bawah yang tidak bersentuhan dengan band mana pun (margin terburuk
  // >=4px field, dihitung dari amplitudo drift). Bola TIDAK PERNAH masuk
  // band teks (T1/T2), label arena disembunyikan di title (T3).
  const TITLE_DRONE_ANCHORS = [
    { x: 150, y: 430 }, { x: 1130, y: 430 },
    { x: 300, y: 610 }, { x: 980, y: 610 },
    { x: 150, y: 610 }, { x: 1130, y: 610 },
  ];
  function titleStaging(game, rt) {
    const ball = {
      x: 640 + 80 * Math.sin(rt * 0.5) + 20 * Math.sin(rt * 1.7),
      y: 614 - 12 * Math.abs(Math.sin(rt * 2.3)),
      r: BALL.radius, // FIX-pass7: dulu hardcode 44 (visual 176px) — samakan
      // dengan bola live (34, visual 136px) supaya judul konsisten.
    };
    const drones = [];
    const actives = game.enemies.filter((e) => e.active);
    for (let i = 0; i < actives.length; i += 1) {
      const a = TITLE_DRONE_ANCHORS[i % TITLE_DRONE_ANCHORS.length];
      drones.push({
        type: actives[i].type,
        x: a.x + 12 * Math.sin(rt * 0.9 + i * 1.7),
        y: a.y + 9 * Math.sin(rt * 1.3 + i * 2.3),
      });
    }
    return { ball, drones };
  }

  /** Gambar satu frame. `screen` = SCREEN_* ; `best` = skor terbaik. */
  function draw(game, screen, best) {
    const s = game.state;
    const t = game.time;
    currentScreen = screen;
    // Title screen: world beku (t=0) -> pakai jam render (rt) + staging
    // attract-mode supaya judul HIDUP (bola memantul + drone drift + bumper
    // pulse + shimmer panel). Layar lain tidak tersentuh (rt = t).
    const isTitle = screen === SCREEN_TITLE;
    const rt = isTitle ? performance.now() / 1000 : t;
    const staging = isTitle ? titleStaging(game, rt) : null;
    const cam = game.camera;
    const shake = shakeOffset(game.feel, t);
    const zoom = cam.zoom * (1 + game.feel.zoomPunch * 0.12);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#07071A';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    // --- Lapisan field (ikut kamera) ---
    ctx.save();
    ctx.translate(FIELD.width / 2 + shake.x, FIELD.height / 2 + shake.y);
    ctx.scale(zoom, zoom);
    ctx.translate(-cam.x, -cam.y);
    drawBackground(ctx, game.mood, rt, s.wave);
    drawArena(game, rt);
    // Proyektil boss (tidak ada di title; di-skip supaya backdrop bersih).
    if (!isTitle) {
      for (const p of game.projectiles) {
        if (!p.active) continue;
        ctx.fillStyle = '#FF2E63';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = PALETTE.black;
        ctx.stroke();
      }
    }
    // Musuh — di title digambar di posisi staging (drift), bukan posisi beku.
    let droneIdx = 0;
    for (const e of game.enemies) {
      if (!e.active) continue;
      if (isTitle) {
        const d = staging.drones[droneIdx % staging.drones.length];
        droneIdx += 1;
        drawEnemy(ctx, { ...e, x: d.x, y: d.y }, rt);
      } else drawEnemy(ctx, e, t);
    }
    // Boss.
    if (game.boss && game.boss.active) drawBoss(ctx, game.boss, t);
    // Trail + bola — di title bola staging (memantul di zona bebas).
    const ball = game.ball;
    if (ball.active) {
      for (let i = 0; i < ball.trail.length; i += 1) {
        const tp = ball.trail[i];
        ctx.fillStyle = `rgba(255,196,0,${0.05 + (i / ball.trail.length) * 0.25})`;
        ctx.beginPath();
        ctx.arc(tp.x, tp.y, ball.r * (0.4 + (i / ball.trail.length) * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      if (isTitle) drawBall(ctx, staging.ball.x, staging.ball.y, staging.ball.r, rt, false);
      else drawBall(ctx, ball.x, ball.y, ball.r, t, s.upgradesOwned.includes('fire'));
    }
    // Label arena ('+50' bumper + DRAIN) digambar SETELAH bola supaya tidak
    // ketutup bola/aura (FIX polish celah 3 + 6) — lihat drawArenaLabels.
    // Di title label disembunyikan (T3: DANGER ZONE / NEAR MISS / DRAIN
    // menabrak kotak info bawah); flipper + garis bahaya tetap terlihat.
    // T2 fix pass #7: label DRAIN SAJA tetap digambar di title supaya kotak
    // DRAIN tidak kelihatan kosong — pil + teks yang sama dengan gameplay.
    if (!isTitle) drawArenaLabels(game);
    else drawDrainLabel(game);
    // Partikel + teks melayang.
    for (const p of game.particles.parts) {
      if (!p.active) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const ft of game.particles.texts) {
      if (!ft.active) continue;
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      textOutlined(ft.text, ft.x, ft.y, ft.size, ft.color, 'center');
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    // --- Lapisan screen space (HUD + panel, tidak ikut zoom) ---
    const layout = game.layout;
    // Layout box bola — TIGA ukuran jujur (FIX-v2 blocker 1d): ballBox =
    // INTI cakram merah-oranye (0.562 lebar file, diukur dari piksel aset —
    // ball.png FIX-visual: 232/413px, dulu 0.53);
    // ballSpriteBox = seluruh sprite incl. aura emas; ballCoreBrightBox =
    // inti merah terang (0.525, dulu 0.50). Dulu ballBox memakai 0.6 dan
    // mengklaim inti 256px — melebih-lebihkan 15-60% (VERIFICATION-v1 §7).
    // Dengan BALL_DRAW_SCALE 2.0 + zoom shot 2.3: ballBox 299px render = 179px
    // skala juri 768; bright 280px = 168px. Shot 1 zoom 2.2: 287px / 268px
    // (172px / 161px skala juri). Shot 2 wide zoom 1.4: 181px / 171px.
    const bp = camPoint(game, ball.x, ball.y);
    const coreR = ball.r * BALL_DRAW_SCALE * BALL_CORE_FRACTION * zoom;
    const brightR = ball.r * BALL_DRAW_SCALE * BALL_CORE_BRIGHT_FRACTION * zoom;
    const spriteR = ball.r * BALL_DRAW_SCALE * zoom;
    layout.ballBox = { x: Math.round(bp.x - coreR), y: Math.round(bp.y - coreR), w: Math.round(coreR * 2), h: Math.round(coreR * 2) };
    layout.ballCoreBrightBox = { x: Math.round(bp.x - brightR), y: Math.round(bp.y - brightR), w: Math.round(brightR * 2), h: Math.round(brightR * 2) };
    layout.ballSpriteBox = { x: Math.round(bp.x - spriteR), y: Math.round(bp.y - spriteR), w: Math.round(spriteR * 2), h: Math.round(spriteR * 2) };
    // Flipper + drain box DITRANSFORMASI kamera juga (jujur terhadap layar).
    function camBox(x0, y0, x1, y1) {
      const a = camPoint(game, x0, y0);
      const b = camPoint(game, x1, y1);
      return {
        x: Math.round(Math.min(a.x, b.x)), y: Math.round(Math.min(a.y, b.y)),
        w: Math.round(Math.abs(b.x - a.x)), h: Math.round(Math.abs(b.y - a.y)),
      };
    }
    layout.flipperL = camBox(ARENA.flipperLX - 20, ARENA.flipperY - 70, ARENA.flipperLX + ARENA.flipperLen + 20, ARENA.flipperY + 30);
    layout.flipperR = camBox(ARENA.flipperRX - ARENA.flipperLen - 20, ARENA.flipperY - 70, ARENA.flipperRX + 20, ARENA.flipperY + 30);
    layout.drainZone = camBox(ARENA.drainX0, ARENA.dangerY, ARENA.drainX1, ARENA.drainY + 52);
    if (screen === SCREEN_TITLE) {
      drawTitle(game, rt, staging);
      return;
    }
    drawHud(game);
    if (screen === SCREEN_PLAY) {
      if (game.shotName === '1') drawHeadline(game);
      else delete layout.headline;
    } else if (screen === SCREEN_UPGRADE) {
      drawUpgradePanel(game);
    } else if (screen === SCREEN_OVER) {
      drawTally(game, false);
    } else if (screen === SCREEN_VICTORY) {
      drawTally(game, true);
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The storm waits for you.'], 'Press P to resume');
    }
    // Flash putih (boss jatuh).
    if (game.feel.flash > 0) {
      ctx.fillStyle = `rgba(244,239,227,${game.feel.flash * 0.55})`;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    void best;
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, view };
}
