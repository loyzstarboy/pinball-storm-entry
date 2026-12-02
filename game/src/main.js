// Boot + satu loop: input dibaca tiap frame, world maju dalam langkah tetap
// 1/60 detik, renderer menggambar. Layar: title, play, upgrade, paused,
// game over, victory. ?shot=1..4 men-stage scene dari kode live yang sama,
// menggambar dua kali, lalu set window.__shotReady untuk screenshot.
// Probe hook (aturan 2): window.__probe = buildProbe(...) di SETIAP frame.
import { BEST_KEY, FIELD, STEP } from './config.js';
import { CANON, ledgerOk } from './state.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_OVER, EVENT_WIN, EVENT_WAVE_CLEAR, EVENT_BOSS_DOWN, EVENT_NEAR_MISS } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, ACTION_MUTE, ACTION_PICK_1, ACTION_PICK_2, ACTION_PICK_3, ACTION_DIFF_1, ACTION_DIFF_2, ACTION_DIFF_3, createInput } from './input.js';
import { createRenderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER, SCREEN_UPGRADE, SCREEN_VICTORY } from './render.js';
import { buildProbe, extraCanonFor } from './probe.js';
import { stageShot } from './shots.js';
import { audio } from './audio.js';
import { loadManifest } from './sprites.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 7;

if (!ledgerOk()) throw new Error('canon ledger tidak menutup — game tidak bisa boot');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const game = createWorld(createRandom(seed));
// Hook debug/G-1: dunia game bisa diakses dari console/CDP (mis. __game.startWave(4)).
window.__game = game;
window.__audio = audio; // audio: __audio.musicNoteCount, __audio.toggleMute(), dst.
const renderer = createRenderer(canvas);
loadManifest(); // aset artist (kalau manifest sudah mendarat); fallback code-drawn

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage mati: best hanya bertahan kunjungan ini.
  }
}

function updateProbe() {
  window.__probe = buildProbe(game, extraCanonFor(game));
}

async function runShot(name) {
  // Tunggu SEMUA aset gambar termuat (atau gagal) SEBELUM staging, supaya
  // screenshot memakai sprite artist asli, bukan fallback code-drawn.
  await loadManifest();
  const scene = stageShot(name, game);
  let painted = 0;
  function paint() {
    renderer.draw(game, scene.screen, scene.best);
    updateProbe();
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  game.state.best = best;

  function announce(message) {
    status.textContent = message;
  }

  function startGame(difficulty) {
    audio.unlock();
    audio.startMusic(0);
    game.reset(difficulty || game.state.difficulty);
    game.state.best = best;
    screen = SCREEN_PLAY;
    announce(`Playing. ${game.state.balls} balls. Wave 1 of 10. The ball is the weapon.`);
  }

  function startEndless() {
    audio.unlock();
    audio.startMusic(0);
    game.reset(game.state.difficulty);
    game.state.endless = true;
    game.state.best = best;
    game.startWave(11);
    screen = SCREEN_PLAY;
    announce('Endless mode. Wave 11.');
  }

  function endGame(won) {
    screen = won ? SCREEN_VICTORY : SCREEN_OVER;
    audio.stopMusic();
    if (game.state.score > best) {
      best = game.state.score;
      saveBest(best);
      game.state.best = best;
    }
    if (won) audio.victory();
    else audio.gameOver();
    announce(won ? `Victory! Great Wave broken. Score ${game.state.score}.` : `Game over. ${game.state.deathReason}. Score ${game.state.score}.`);
  }

  // Klik pada kartu upgrade (koordinat logis 1280x720).
  canvas.addEventListener('click', (event) => {
    if (screen !== SCREEN_UPGRADE) return;
    const rect = canvas.getBoundingClientRect();
    const lx = ((event.clientX - rect.left) / rect.width) * 1280;
    const ly = ((event.clientY - rect.top) / rect.height) * 720;
    for (let i = 0; i < 3; i += 1) {
      const cx = 150 + 40 + i * 310;
      if (lx >= cx && lx <= cx + 280 && ly >= 290 && ly <= 500) {
        pickUpgrade(i);
        break;
      }
    }
  });

  function pickUpgrade(index) {
    const choice = game.chooseUpgrade(index);
    if (!choice) return;
    audio.upgrade();
    screen = SCREEN_PLAY;
    announce(`Upgrade: ${choice.name}. Wave ${game.state.wave}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    game.input = input.flippers();
    // Mute (tombol M) berlaku di layar mana pun, sebelum cabang layar lain.
    if (actions & ACTION_MUTE) {
      const m = audio.toggleMute();
      announce(m ? 'Muted. Press M to unmute.' : 'Sound on. Press M to mute.');
    }
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) {
      startGame(game.state.difficulty);
      return;
    }
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_DIFF_1) game.setDifficulty('CALM');
      else if (actions & ACTION_DIFF_2) game.setDifficulty('NORMAL');
      else if (actions & ACTION_DIFF_3) game.setDifficulty('STORM');
      if (actions & ACTION_CONFIRM) startGame(game.state.difficulty);
    } else if (screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) startGame(game.state.difficulty);
    } else if (screen === SCREEN_VICTORY) {
      if (actions & ACTION_CONFIRM) startEndless();
    } else if (screen === SCREEN_UPGRADE) {
      if (actions & ACTION_PICK_1) pickUpgrade(0);
      else if (actions & ACTION_PICK_2) pickUpgrade(1);
      else if (actions & ACTION_PICK_3) pickUpgrade(2);
    } else if (screen === SCREEN_PLAY) {
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PAUSED;
        audio.stopMusic();
        announce('Paused.');
      }
    } else if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        audio.startMusic(game.boss && game.boss.active ? 1 : 0);
        announce('Playing.');
      }
    }
  }

  function step() {
    // H2 fix pass #7: KUNCI KAMERA selama live play — cam TETAP (640,360),
    // zoom TETAP 1.0. Dulu kamera ngikutin bola (lerp + zoom 1.15) sementara
    // drawBackground() digambar DI DALAM transform kamera, jadi background +
    // arena ikut geser 1:1 sama kamera — live play kelihatan beda dari staged
    // shot (?shot=, kamera tengah zoom 1.0). Sekarang background + arena
    // DIEM, cuma bola/musuh yang gerak. Shake (shakeOffset) tetap jalan —
    // juice sesaat, kembali ke 0 lewat stepFeel() di world.step().
    const cam = game.camera;
    cam.x = FIELD.width / 2;
    cam.y = FIELD.height / 2;
    cam.zoom = 1;
    cam.targetZoom = 1;
    // Mood: dusk saat boss aktif, night saat kalah/menang.
    game.mood = game.boss && game.boss.active ? 'dusk' : 'day';
    // Musik adaptif: intensitas boss (BPM + layer drum) saat boss aktif.
    audio.setMusicIntensity(game.boss && game.boss.active ? 1 : 0);
    // H1 fix: JANGAN early-return saat hitstop di sini — game.step() harus
    // selalu dipanggil supaya stepFeel() di dalam world.step() jalan tiap
    // fixed step dan hitstop selalu turun. Gate world-update pindah ke
    // DALAM world.step(), SETELAH stepFeel().
    const events = game.step(STEP, input.flippers());
    if (events & EVENT_NEAR_MISS) audio.nearMiss();
    if (events & EVENT_BOSS_DOWN) audio.bossDown();
    if (events & EVENT_WAVE_CLEAR) {
      audio.waveClear();
      screen = SCREEN_UPGRADE;
      announce(`Wave ${game.state.wave} clear. Choose 1 upgrade.`);
    }
    if (events & EVENT_WIN) {
      endGame(true);
    } else if (events & EVENT_OVER) {
      endGame(false);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE) {
      // Backdrop judul: world jalan tanpa skor (bola memantul sendiri).
      game.mood = 'day';
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(game, screen, best);
    updateProbe();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.stopMusic();
      announce('Paused.');
    }
  });

  announce('Pinball Storm. The ball is the weapon. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
