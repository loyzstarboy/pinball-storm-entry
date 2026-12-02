// Sprites — SEMUA gambar game. Lapisan 1: gambar code-drawn ukiyo-e detail
// (background lukis + sprite bold outline) — selalu tersedia, tanpa network.
// Lapisan 2: kalau artist sudah menaruh game/assets/manifest.json, sprite gambar
// dari manifest dipakai sebagai ganti code-drawn (cek berkala, jangan blokir).
// Manifest format artist: { assets: { key: { file, kind, halo_pct, ... } } }
// (lihat loadManifest di bawah). Kalau manifest belum ada, fallback code-drawn.
import { PALETTE, ENEMY_COLORS, BOSS_COLORS, ACT_TINTS, actOfWave } from './palette.js';
import { FIELD } from './config.js';

const images = new Map();
let manifestPromise = null;

export function loadManifest() {
  // Kembalikan promise in-flight yang SAMA ke semua pemanggil (jangan
  // Promise.resolve(manifestOk) — nilainya masih false saat gambar loading).
  if (manifestPromise) return manifestPromise;
  manifestPromise = fetch('./assets/manifest.json')
    .then((r) => {
      if (!r.ok) return false;
      return r.json();
    })
    .then((man) => {
      // Format manifest artist: { assets: { key: { file, kind, ... } } }.
      // bg-arena -> background · ball -> bola · enemy-* / boss-* -> sprite
      // boss-spirit (kind sprite-panel) -> portrait berbingkai, bukan cutout
      // bumper-1/2/3 -> bumper · flipper-left/right -> dayung kayu
      // wave-edge -> strip dekor (tidak dipakai: bg sudah berisi border ombak).
      const assets = (man && man.assets) || {};
      const jobs = [];
      for (const [key, s] of Object.entries(assets)) {
        if (!s || !s.file) continue;
        const storeKey = key === 'bg-arena' ? '__bg' : key === 'wave-edge' ? '__waveEdge' : key;
        jobs.push(new Promise((resolve) => {
          const img = new Image();
          img.onload = () => { images.set(storeKey, img); resolve(); };
          img.onerror = () => resolve();
          img.src = `./assets/${s.file}`;
        }));
      }
      return Promise.all(jobs).then(() => images.size > 0);
    })
    .catch(() => false);
}

export function hasImage(key) {
  return images.has(key);
}

// --- Background lukis ukiyo-e: langit gradasi + matahari + Great Wave + Fuji ---
export function drawBackground(ctx, moodName, t, wave = 1) {
  const mood = PALETTE.moods[moodName] || PALETTE.moods.day;
  const bgImg = images.get('__bg');
  if (bgImg) {
    ctx.drawImage(bgImg, 0, 0, FIELD.width, FIELD.height);
    // Tint suasana DI ATAS background lukis (FIX-v2 minor 1): bg-arena.jpg
    // menutupi gradasi langit mood, jadi shot 3 (dusk) & shot 4 (night)
    // dulu satu palet krem dengan shot 1 (VERIFICATION-v1 §3e). Tint ini
    // hanya di lapisan background — sprite/HUD digambar sesudahnya, tak kena.
    if (moodName === 'dusk') {
      const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
      g.addColorStop(0, 'rgba(61,14,46,0.48)');
      g.addColorStop(1, 'rgba(242,112,29,0.36)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    } else if (moodName === 'night') {
      ctx.fillStyle = 'rgba(7,7,26,0.50)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
      g.addColorStop(0, 'rgba(7,7,26,0.30)');
      g.addColorStop(1, 'rgba(7,7,26,0.05)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    } else {
      ctx.fillStyle = 'rgba(47,127,194,0.05)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    // Tint langit per act (FIX-visual item 13): overlay tipis di atas tint
    // mood — 4 act = 4 tint berbeda yang terukur di piksel langit.
    const actTint = ACT_TINTS[actOfWave(wave)] || null;
    if (actTint) {
      ctx.fillStyle = actTint;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    return;
  }
  // Langit.
  const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  sky.addColorStop(0, mood.skyTop);
  sky.addColorStop(0.45, mood.skyMid);
  sky.addColorStop(0.75, mood.skyBot);
  sky.addColorStop(1, PALETTE.deepIndigo);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Matahari / bulan besar (cakra emas).
  const sunX = 1010;
  const sunY = 150;
  ctx.fillStyle = mood.horizon;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 64, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(244,239,227,0.55)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 78, 0, Math.PI * 2);
  ctx.stroke();
  // Awan woodblock (pita horizontal).
  ctx.fillStyle = 'rgba(244,239,227,0.85)';
  for (const [cx, cy, w] of [[220, 110, 260], [520, 70, 200], [760, 120, 180]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, w / 2, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Gunung Fuji di horizon.
  ctx.fillStyle = PALETTE.deepIndigo;
  ctx.beginPath();
  ctx.moveTo(60, 470);
  ctx.lineTo(230, 330);
  ctx.lineTo(400, 470);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.foam;
  ctx.beginPath();
  ctx.moveTo(196, 362);
  ctx.lineTo(230, 330);
  ctx.lineTo(264, 362);
  ctx.lineTo(244, 372);
  ctx.lineTo(230, 360);
  ctx.lineTo(216, 372);
  ctx.closePath();
  ctx.fill();
  // Great Wave: busur ombak konsentris di tepi arena (kiri + kanan + bawah).
  drawWaveArcs(ctx, t);
  // Laut bawah (pita biru gelap).
  ctx.fillStyle = 'rgba(14,23,64,0.55)';
  ctx.fillRect(0, 470, FIELD.width, FIELD.height - 470);
}

function drawWaveArcs(ctx, t) {
  const sway = Math.sin(t * 0.7) * 6;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  // Ombak kiri.
  for (let i = 0; i < 3; i += 1) {
    ctx.strokeStyle = i === 0 ? PALETTE.foam : PALETTE.waveLight;
    ctx.beginPath();
    ctx.arc(60 + i * 26, 480 + sway, 150 + i * 34, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }
  // Ombak kanan.
  for (let i = 0; i < 3; i += 1) {
    ctx.strokeStyle = i === 0 ? PALETTE.foam : PALETTE.waveLight;
    ctx.beginPath();
    ctx.arc(1220 - i * 26, 480 - sway, 150 + i * 34, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }
  // Cakar ombak (claw) di atas arena.
  ctx.fillStyle = PALETTE.foam;
  for (const [cx, cy, s] of [[150, 130, 1], [1130, 130, -1]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 26 * Math.abs(s), Math.PI * 0.9, Math.PI * 2.1);
    ctx.arc(cx + 30 * s, cy + 10, 14, Math.PI, Math.PI * 2);
    ctx.fill();
  }
}

// --- Bola: ball.png digambar 2.0x radius fisika (aura emas termasuk file).
// FRAKSI INTI DIUKUR DARI PIKSEL ball.png (413x423), bukan tebakan artist:
//   - cakram merah-oranye (R>100, R-G>30, R-B>30): run terpanjang 232px = 0.562
//     (ball.png FIX-visual 2 Des 2026: cakram di-scale 1.05x + tepi diterangkan;
//     dulu 220px = 0.53)
//   - inti merah terang (R>150, R-G>60, R-B>60): run terpanjang 217px = 0.525
//     (dulu 207px = 0.50)
//   - pusat geometris cakram (bbox cincin outline): (209.0,207.5), offset
//     (+2.5,-4.0) dari pusat file — DALAM +-5px, jadi cakram TIDAK digeser
//     (klaim audit "pusat cakram ~20px di bawah pusat file" salah ukur:
//     yang 27px di atas pusat adalah centroid INTI TERANG, bukan cakram —
//     itu gradasi cahaya, bukan salah letak).
//   - 2 fragmen asing navy di tepi bawah (1.4% + 1.3%, slicing bleed dari
//     sprite sheet) DIBUANG via connected-component cleanup.
// Klaim lama 0.6 SALAH (VERIFICATION-v1 §7) — probe dulu melebih-lebihkan
// inti 15-60%. BALL_CORE_FRACTION = 0.562 adalah cakram merah-oranye yang
// dibaca mata sebagai "bola"; 0.525 adalah inti merah terang di dalamnya.
// Aturan 13 (zoom shot 2.3): inti di skala juri =
//   2*34*2.0*2.3*0.562*0.6 = 105px (cakram) / 99px (merah terang).
// Shot 1 zoom 2.2: 101px / 94px. Shot 2 wide zoom 1.4: 64px / 60px.
// (FIX-pass7: radius 58 -> 34; dulu 180px / 168px di zoom 2.3.)
export const BALL_DRAW_SCALE = 2.0;
export const BALL_CORE_FRACTION = 0.562;
export const BALL_CORE_BRIGHT_FRACTION = 0.525;

export function drawBall(ctx, x, y, r, t, burning) {
  const img = images.get('ball');
  if (img) {
    const w = r * 2 * BALL_DRAW_SCALE;
    const h = w * (img.naturalHeight / img.naturalWidth);
    ctx.drawImage(img, x - w / 2, y - h / 2, w, h);
    if (burning) {
      ctx.strokeStyle = '#FF7A00';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(x, y, w / 2 + 4 + Math.sin(t * 9) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }
    return;
  }
  // Pusaran.
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  g.addColorStop(0, '#FFF3C4');
  g.addColorStop(0.55, PALETTE.sunGold);
  g.addColorStop(0.85, PALETTE.vermilion);
  g.addColorStop(1, '#8F1D12');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = PALETTE.black;
  ctx.stroke();
  // Pusaran ombak (3 busur putih berputar pelan).
  ctx.strokeStyle = 'rgba(244,239,227,0.9)';
  ctx.lineWidth = 5;
  for (let i = 0; i < 3; i += 1) {
    const a0 = t * 1.2 + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(x, y, r * (0.45 + i * 0.14), a0, a0 + Math.PI * 0.9);
    ctx.stroke();
  }
  // Matahari kecil di tengah.
  ctx.fillStyle = PALETTE.foam;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.18, 0, Math.PI * 2);
  ctx.fill();
  if (burning) {
    ctx.strokeStyle = '#FF7A00';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(x, y, r + 8 + Math.sin(t * 9) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// --- Musuh: tiap tipe siluet + warna beda, outline hitam tebal ---
// Skala gambar musuh vs radius fisika (file sprite punya padding transparan;
// subjek ~65-70% lebar file, jadi digambar 1.3x supaya subjek ≈ hitbox).
export const ENEMY_DRAW_SCALE = 1.3;

// Bar HP musuh — JAJAR GENJANG (keputusan user 2 Des 14:24 WIB). POSISI BEKU:
// rumus e.y + h/2 - 8 (jalur image) / (-r, r) (jalur code-drawn), lebar 2r,
// tinggi 7 field px — TIDAK berubah. Yang berubah: BENTUK (jajar genjang
// miring, bukan persegi panjang) + WARNA isi (PALETTE.bloodRed #A61E1E,
// bukan vermilion). Slant 4 field px: tepi atas bergeser +4 field px vs
// tepi bawah (~9px render di zoom 2.3, ~5,5px skala juri — di atas syarat
// koordinator >=4px juri). Backing hitam + isi merah SAMA-SAMA jajar
// genjang dengan slant yang sama; isi = jajar genjang yang sama dipendekkan
// (slant kiri sama, tepi kanan ikut miring searah).
export const HP_BAR_SLANT = 4;
export function drawHpBar(ctx, x, y, w, h, frac) {
  const s = HP_BAR_SLANT;
  ctx.fillStyle = PALETTE.black;
  ctx.beginPath();
  ctx.moveTo(x + s, y);
  ctx.lineTo(x + w + s, y);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fill();
  if (frac > 0) {
    const fw = Math.max(0, w * frac);
    ctx.fillStyle = PALETTE.bloodRed;
    ctx.beginPath();
    ctx.moveTo(x + s, y);
    ctx.lineTo(x + fw + s, y);
    ctx.lineTo(x + fw, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawEnemy(ctx, e, t) {
  const key = `enemy-${e.type}`;
  const img = images.get(key);
  if (img) {
    const w = e.r * 2 * ENEMY_DRAW_SCALE;
    const h = w * (img.naturalHeight / img.naturalWidth);
    ctx.save();
    ctx.translate(e.x, e.y);
    // Ghost pucat di atas washi krem (FIX-visual item 12): bayangan gelap
    // di belakang siluet + alpha penuh (dulu 0.85) supaya wajah terbaca di
    // skala juri — tanpa ini ghost nyaris hilang di atas krem.
    if (e.type === 'ghost') {
      ctx.shadowColor = 'rgba(16,23,54,0.85)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 3;
    }
    if (e.flash > 0) {
      try { ctx.filter = 'brightness(1.9) saturate(0.4)'; } catch { /* abaikan */ }
    }
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    try { ctx.filter = 'none'; } catch { /* abaikan */ }
    ctx.restore();
    if (e.type === 'shield' && e.shieldUp) {
      ctx.strokeStyle = PALETTE.sunGold;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r + 7, 0, Math.PI * 2);
      ctx.stroke();
    }
    // HP bar MENEMPEL di tepi bawah box sprite (FIX-visual item 6): bar lama
    // di e.y + e.r + 7 melayang ~14px di bawah sprite hulk (box sprite lebih
    // pendek dari r) — bar merah mengambang tanpa pemilik di shot 1 & 3.
    // Tepi atas bar = e.y + h/2 - 8: 8px field masuk ke dalam box supaya bar
    // menyentuh MASSA visual sprite (bukan cuma box-nya) — ujung ombak hulk
    // tipis/transparan di ~8px terbawah box, jadi bar di tepi box persis
    // masih kelihatan mengambang ~18px render di bawah ombak padat.
    // Bentuk + warna: jajar genjang miring + merah darah (drawHpBar) —
    // posisi/rumus di atas BEKU (keputusan user 2 Des 14:24 WIB).
    if (e.maxHp > 1) {
      drawHpBar(ctx, e.x - e.r, e.y + h / 2 - 8, e.r * 2, 7, e.hp / e.maxHp);
    }
    return;
  }
  const c = ENEMY_COLORS[e.type];
  const flash = e.flash > 0;
  ctx.save();
  ctx.translate(e.x, e.y);
  if (e.type === 'ghost') ctx.globalAlpha = 0.72;
  ctx.fillStyle = flash ? '#FFFFFF' : c.body;
  ctx.strokeStyle = c.edge;
  ctx.lineWidth = 5;
  const r = e.r;
  switch (e.type) {
    case 'drone':
      // Layang-layang segitiga.
      ctx.beginPath();
      ctx.moveTo(0, -r); ctx.lineTo(r, r * 0.7); ctx.lineTo(-r, r * 0.7);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    case 'hulk':
      // Oni bertanduk, besar.
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, -r * 0.7); ctx.lineTo(-r * 0.9, -r * 1.35); ctx.lineTo(-r * 0.2, -r * 0.9);
      ctx.moveTo(r * 0.6, -r * 0.7); ctx.lineTo(r * 0.9, -r * 1.35); ctx.lineTo(r * 0.2, -r * 0.9);
      ctx.fill(); ctx.stroke();
      break;
    case 'seeker':
      // Mata ungu dengan ekor.
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * 0.7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r, 0); ctx.lineTo(-r * 1.5, -r * 0.4); ctx.lineTo(-r * 1.5, r * 0.4);
      ctx.closePath(); ctx.fill();
      break;
    case 'splitter':
      // Dua lingkaran menempel.
      ctx.beginPath(); ctx.arc(-r * 0.45, 0, r * 0.62, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(r * 0.45, 0, r * 0.62, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      break;
    case 'mine':
      // Ranjau berduri emas.
      ctx.beginPath(); ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = c.edge;
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2 + t * 0.4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7);
        ctx.lineTo(Math.cos(a) * r * 1.15, Math.sin(a) * r * 1.15);
        ctx.stroke();
      }
      break;
    case 'ghost':
      // Roh: kubah + ekor bergelombang.
      ctx.beginPath();
      ctx.arc(0, -r * 0.2, r * 0.8, Math.PI, 0);
      ctx.lineTo(r * 0.8, r * 0.6);
      ctx.quadraticCurveTo(r * 0.4, r * 0.9 + Math.sin(t * 3) * 4, 0, r * 0.6);
      ctx.quadraticCurveTo(-r * 0.4, r * 0.9 - Math.sin(t * 3) * 4, -r * 0.8, r * 0.6);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    case 'bomber':
      // Bom bundar + sumbu menyala.
      ctx.beginPath(); ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = PALETTE.sunGold;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.8);
      ctx.quadraticCurveTo(r * 0.3, -r * 1.3, r * 0.1, -r * 1.5);
      ctx.stroke();
      ctx.fillStyle = '#FFE45E';
      ctx.beginPath(); ctx.arc(r * 0.1, -r * 1.5, 6 + Math.sin(t * 12) * 2, 0, Math.PI * 2); ctx.fill();
      break;
    case 'shield':
      // Perisai bundar + inti.
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = PALETTE.sunGold;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2); ctx.stroke();
      break;
    default:
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  // Mata.
  ctx.fillStyle = c.eye;
  ctx.beginPath(); ctx.arc(-r * 0.28, -r * 0.15, r * 0.13, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(r * 0.28, -r * 0.15, r * 0.13, 0, Math.PI * 2); ctx.fill();
  // Perisai aktif: cincin emas.
  if (e.type === 'shield' && e.shieldUp) {
    ctx.strokeStyle = PALETTE.sunGold;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, r + 7, 0, Math.PI * 2); ctx.stroke();
  }
  // HP hulk: bar kecil MENEMPEL di tepi bawah (gap 0, lihat jalur image di atas).
  // Jajar genjang miring + merah darah (drawHpBar) — posisi/rumus BEKU.
  if (e.maxHp > 1) {
    drawHpBar(ctx, -r, r, r * 2, 7, e.hp / e.maxHp);
  }
  ctx.restore();
}

// --- Boss: siluet besar + mahkota/tanduk + bar HP digambar di HUD ---
export function drawBoss(ctx, boss, t) {
  // Kunci manifest boss-spirit (bukan boss-great): file boss-spirit.png.
  const img = images.get(boss.id === 'great' ? 'boss-spirit' : `boss-${boss.id}`);
  if (img) {
    const bob = Math.sin(t * 1.4) * 6;
    const flash = boss.flash > 0;
    const enrage = boss.phase === 3;
    if (boss.id === 'great') {
      // boss-spirit.png = PANEL (kind sprite-panel, transparan cuma 4,9%):
      // sunburst emas memenuhi frame -> render sebagai portrait BERBINGKAI EMAS,
      // JANGAN sebagai sprite melayang. Bingkai + papan nama di bawahnya.
      const w = boss.r * 2;
      const h = w * (img.naturalHeight / img.naturalWidth);
      const x = boss.x - w / 2;
      const y = boss.y - h / 2 + bob;
      ctx.fillStyle = '#141414';
      ctx.fillRect(x - 10, y - 10, w + 20, h + 44);
      ctx.drawImage(img, x, y, w, h);
      ctx.strokeStyle = PALETTE.sunGold;
      ctx.lineWidth = 6;
      ctx.strokeRect(x - 10, y - 10, w + 20, h + 44);
      ctx.fillStyle = PALETTE.sunGold;
      ctx.font = `bold 22px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('GREAT SPIRIT', boss.x, y + h + 26);
    } else {
      // Sprite cutout bebas: digambar 1.1x diameter (padding transparan ~20%).
      // Storm Oni KHUSUS 0.85x: sprite full-body baru 585x817 — pada 1.1x
      // tingginya 323 field px = ~742px render di zoom 2.3, LEBIH TINGGI dari
      // frame (720px): kaki ATAU tanduk pasti keluar frame. Pada 0.85x tinggi
      // 274 field px = ~631px render; dengan boss.y=325 (staging shot 3)
      // tanduk di canvas y~142 (~8px di bawah bossBar bawah canvas y~134)
      // dan telapak di canvas y~732 (~41px skala juri di atas tepi bawah
      // frame). Ini skala GAMBAR saja — BOSS_SIZE/radius tabrakan TIDAK berubah.
      const drawScale = boss.id === 'oni' ? 0.85 : 1;
      const w = boss.r * 2 * 1.1 * drawScale;
      const h = w * (img.naturalHeight / img.naturalWidth);
      ctx.save();
      if (enrage) { ctx.shadowColor = '#FF2E63'; ctx.shadowBlur = 34; }
      else { ctx.shadowColor = BOSS_COLORS[boss.id].glow; ctx.shadowBlur = 18; }
      if (flash) {
        try { ctx.filter = 'brightness(1.9) saturate(0.4)'; } catch { /* abaikan */ }
      }
      ctx.drawImage(img, boss.x - w / 2, boss.y - h / 2 + bob, w, h);
      ctx.restore();
    }
    if (enrage) {
      ctx.fillStyle = '#FF2E63';
      ctx.font = `bold ${Math.round(boss.r * 0.28)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('ENRAGE', boss.x, boss.y - boss.r - 18);
    }
    return;
  }
  const c = BOSS_COLORS[boss.id];
  const flash = boss.flash > 0;
  const enrage = boss.phase === 3;
  ctx.save();
  ctx.translate(boss.x, boss.y + Math.sin(t * 1.4) * 6);
  if (enrage) {
    ctx.shadowColor = '#FF2E63';
    ctx.shadowBlur = 34;
  } else {
    ctx.shadowColor = c.glow;
    ctx.shadowBlur = 18;
  }
  ctx.fillStyle = flash ? '#FFFFFF' : c.body;
  ctx.strokeStyle = c.edge;
  ctx.lineWidth = 7;
  const r = boss.r;
  // Tubuh ombak: tiga gelombang bertumpuk.
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  ctx.beginPath();
  ctx.arc(-r * 0.5, r * 0.35, r * 0.5, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  ctx.beginPath();
  ctx.arc(r * 0.5, r * 0.35, r * 0.5, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0;
  // Mata besar menyala.
  ctx.fillStyle = enrage ? '#FF2E63' : c.glow;
  ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.15, r * 0.14, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(r * 0.3, -r * 0.15, r * 0.14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.black;
  ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.15, r * 0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(r * 0.3, -r * 0.15, r * 0.06, 0, Math.PI * 2); ctx.fill();
  // Tanduk/mahkota ombak.
  ctx.fillStyle = c.body;
  ctx.beginPath();
  ctx.moveTo(-r * 0.55, -r * 0.65); ctx.lineTo(-r * 0.85, -r * 1.2); ctx.lineTo(-r * 0.2, -r * 0.85);
  ctx.moveTo(r * 0.55, -r * 0.65); ctx.lineTo(r * 0.85, -r * 1.2); ctx.lineTo(r * 0.2, -r * 0.85);
  ctx.fill(); ctx.stroke();
  if (enrage) {
    ctx.fillStyle = '#FF2E63';
    ctx.font = `bold ${Math.round(r * 0.28)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('ENRAGE', 0, -r - 18);
  }
  ctx.restore();
}

// --- Portrait berbingkai untuk layar victory (shot 4): boss final yang
// dikalahkan, digambar di screen space (BUKAN lewat drawBoss — boss final
// r=240 terlalu besar untuk view zoom 2.3: 528 field px vs lebar view 557).
// Pola sama seperti cabang 'great' di drawBoss: backing gelap + bingkai emas
// + papan nama. Mengembalikan false kalau gambar belum termuat.
export function drawFramedBossPortrait(ctx, key, x, y, w, name) {
  const img = images.get(key);
  if (!img) return false;
  const h = w * (img.naturalHeight / img.naturalWidth);
  ctx.fillStyle = '#141414';
  ctx.fillRect(x - 10, y - 10, w + 20, h + 44);
  ctx.drawImage(img, x, y, w, h);
  ctx.strokeStyle = PALETTE.sunGold;
  ctx.lineWidth = 6;
  ctx.strokeRect(x - 10, y - 10, w + 20, h + 44);
  ctx.fillStyle = PALETTE.sunGold;
  ctx.font = `bold 20px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(name, x + w / 2, y + h + 26);
  return true;
}

// --- Bumper: 3 file beda warna (bumper-1 emas, bumper-2 merah, bumper-3 indigo) ---
export function drawBumper(ctx, b, index, t) {
  const img = images.get(`bumper-${index + 1}`);
  const pulse = 1 + Math.sin(t * 3 + b.x) * 0.05;
  if (img) {
    const w = b.r * 2 * 1.4 * pulse;
    const h = w * (img.naturalHeight / img.naturalWidth);
    ctx.drawImage(img, b.x - w / 2, b.y - h / 2, w, h);
    return;
  }
  ctx.fillStyle = PALETTE.vermilion;
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.r * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = PALETTE.black;
  ctx.stroke();
  ctx.fillStyle = PALETTE.sunGold;
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.r * 0.45, 0, Math.PI * 2);
  ctx.fill();
}

// --- Flipper kayu: file generate adalah pasangan cermin, pivot di ujung soket.
// flipper-right.png (pivot kiri-bawah, blade ke kanan-atas) dipakai untuk flipper
// KIRI; flipper-left.png (pivot kanan-bawah, blade ke kiri-atas) untuk flipper
// KANAN. Gambar dirotasi supaya diagonal pivot->ujung blade sejajar segmen flipper.
// Pivot (px, dlm koordinat file) + sudut diagonal diukur dari file aslinya.
const FLIPPER_IMG = {
  left: { key: 'flipper-right', px: 55, py: 240, diagLen: 315, diagAngle: -0.796 },
  right: { key: 'flipper-left', px: 236, py: 240, diagLen: 315, diagAngle: -2.345 },
};

export function drawFlipperImage(ctx, side, pivotX, pivotY, tipX, tipY, len) {
  const spec = FLIPPER_IMG[side];
  const img = images.get(spec.key);
  if (!img) return false;
  const segAngle = Math.atan2(tipY - pivotY, tipX - pivotX);
  const scale = len / spec.diagLen;
  ctx.save();
  ctx.translate(pivotX, pivotY);
  ctx.rotate(segAngle - spec.diagAngle);
  ctx.scale(scale, scale);
  ctx.drawImage(img, -spec.px, -spec.py);
  ctx.restore();
  return true;
}
