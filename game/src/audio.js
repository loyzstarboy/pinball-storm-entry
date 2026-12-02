// Audio — synth WebAudio, tanpa aset file. Semua efek dibuat dari oscillator +
// noise buffer, jadi tidak ada network request dan tidak ada file audio.
// Headless/tanpa AudioContext: semua panggilan jadi no-op yang aman (tapi tetap
// tercatat di toneLog/musicLog supaya bisa diverifikasi dari Node/CDP).
//
// Bus layout (skill audio-design pola 1):
//   destination <- masterGain <- sfxGain   (semua SFX: tone/noise)
//                           <- musicGain (semua nada musik)
// Slider 0..1 dipetakan kuadrat ke gain (gain = slider^2, mute di 0).
//
// Musik (skill audio-design pola 6 + references/adaptive-music.md):
// loop code-synthesized 4 bar (64 step 16th) dalam tangga pentatonik minor
// A-C-D-E-G (Ukiyo-e). Vertical layering: bass + melodi selalu jalan;
// layer drum (kick + hat) hanya saat intensitas boss. Intensitas boss juga
// menaikkan tempo 112 -> 144 BPM. Scheduler lookahead dari jam audio,
// jadi perubahan intensitas tidak memutus loop.
let ctx = null;
let muted = false;

// --- Bus ---
let masterGain = null;
let sfxGain = null;
let musicGain = null;
let masterSlider = 1;
let sfxSlider = 1;
let musicSlider = 1;

// --- Variasi SFX (skill pola 3): log tiap tone supaya terukur ---
// toneLog: [{ freq, vol, type, slideTo }] — maks 64 entri terakhir.
const toneLog = [];

// --- Musik ---
const MUSIC_BPM_NORMAL = 112;
const MUSIC_BPM_BOSS = 144;
const MUSIC_SCALE = [220, 261.63, 293.66, 329.63, 392, 440, 523.25, 659.25]; // A3 C4 D4 E4 G4 A4 C5 E5
const MUSIC_BASS_ROOTS = [110, 87.31, 130.81, 98]; // A2 F2 C3 G2, satu per bar
// Melodi 64 step (4 bar x 16): indeks MUSIC_SCALE, null = rest.
const MUSIC_MELODY = [
  0, null, 1, null, 2, null, 3, null, 4, null, 3, null, 2, null, 1, null,
  5, null, 4, null, 3, null, 4, null, 5, null, 7, null, 5, null, 4, null,
  2, null, 3, null, 4, null, 5, null, 7, null, 5, null, 4, null, 3, null,
  4, null, 3, null, 2, null, 1, null, 0, null, 1, null, 0, null, null, null,
];
const MUSIC_STEPS = 64;
let musicPlaying = false;
let musicIntensity = 0; // 0 = normal (bass + melodi), 1 = boss (tambah drum, BPM naik)
let musicStep = 0;
let musicNextStepWall = 0;
let musicWallStart = 0;
let musicCtxStart = 0;
let musicTimer = null;
let musicNoteCount = 0;
// musicLog: [{ step, freq, layer, intensity, bpm }] — maks 256 entri terakhir.
const musicLog = [];

function nowWall() {
  try {
    if (typeof performance !== 'undefined' && performance.now) return performance.now() / 1000;
  } catch {
    // abaikan, pakai Date
  }
  return Date.now() / 1000;
}

function ensureCtx() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    return null;
  }
  ensureBuses();
  return ctx;
}

function ensureBuses() {
  if (!ctx || masterGain) return;
  try {
    masterGain = ctx.createGain();
    sfxGain = ctx.createGain();
    musicGain = ctx.createGain();
    sfxGain.connect(masterGain);
    musicGain.connect(masterGain);
    masterGain.connect(ctx.destination);
    applyBusGains();
  } catch {
    masterGain = null;
    sfxGain = null;
    musicGain = null;
  }
}

function applyBusGains() {
  if (!ctx) return;
  try {
    if (masterGain) masterGain.gain.value = muted ? 0 : masterSlider * masterSlider;
    if (sfxGain) sfxGain.gain.value = sfxSlider * sfxSlider;
    if (musicGain) musicGain.gain.value = musicSlider * musicSlider;
  } catch {
    // no-op
  }
}

// Slider 0..1 -> gain kuadrat (skill pola 1); 0 = mute (gain 0).
function setBusVolume(which, v) {
  const slider = Math.max(0, Math.min(1, Number(v) || 0));
  if (which === 'sfx') sfxSlider = slider;
  else if (which === 'music') musicSlider = slider;
  else masterSlider = slider;
  applyBusGains();
  return slider * slider;
}

// Variasi per play (skill pola 3): pitch +/-1 semitone, volume +/-2 dB.
function vary(freq, vol) {
  const semitones = (Math.random() * 2 - 1) * 1;
  const db = (Math.random() * 2 - 1) * 2;
  return {
    freq: freq * Math.pow(2, semitones / 12),
    vol: vol * Math.pow(10, db / 20),
  };
}

function tone(freq, dur, type = 'square', vol = 0.08, slideTo = null) {
  if (muted) return;
  const v = vary(freq, vol);
  const variedSlide = slideTo === null ? null : slideTo * (v.freq / freq);
  toneLog.push({ freq: v.freq, vol: v.vol, type, slideTo: variedSlide });
  if (toneLog.length > 64) toneLog.shift();
  const c = ensureCtx();
  if (!c) return;
  try {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(v.freq, c.currentTime);
    if (variedSlide) o.frequency.exponentialRampToValueAtTime(variedSlide, c.currentTime + dur);
    g.gain.setValueAtTime(v.vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    o.connect(g).connect(sfxGain || c.destination);
    o.start();
    o.stop(c.currentTime + dur);
  } catch {
    // Audio gagal: game tetap jalan tanpa suara.
  }
}

function noise(dur, vol = 0.12) {
  if (muted) return;
  const v = vary(1, vol); // hanya volumenya yang divariasi (+/-2 dB)
  const c = ensureCtx();
  if (!c) return;
  try {
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const g = c.createGain();
    g.gain.setValueAtTime(v.vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    src.connect(g).connect(sfxGain || c.destination);
    src.start();
  } catch {
    // no-op
  }
}

// --- Musik: nada terjadwal (tanpa variasi pitch — melodi harus tetap stem) ---
function musicTone(freq, dur, type, vol, whenCtx) {
  const c = ctx;
  if (!c || muted) return;
  try {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, whenCtx);
    g.gain.setValueAtTime(vol, whenCtx);
    g.gain.exponentialRampToValueAtTime(0.0001, whenCtx + dur);
    o.connect(g).connect(musicGain || c.destination);
    o.start(whenCtx);
    o.stop(whenCtx + dur);
  } catch {
    // no-op
  }
}

function musicNoise(dur, vol, whenCtx) {
  const c = ctx;
  if (!c || muted) return;
  try {
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, whenCtx);
    g.gain.exponentialRampToValueAtTime(0.0001, whenCtx + dur);
    src.connect(g).connect(musicGain || c.destination);
    src.start(whenCtx);
  } catch {
    // no-op
  }
}

function musicBpm() {
  return musicIntensity >= 1 ? MUSIC_BPM_BOSS : MUSIC_BPM_NORMAL;
}

function musicLayers() {
  return musicIntensity >= 1 ? 3 : 2; // bass + melodi, boss tambah drum
}

function logMusicNote(step, freq, layer) {
  musicNoteCount += 1;
  musicLog.push({ step, freq, layer, intensity: musicIntensity, bpm: musicBpm() });
  if (musicLog.length > 256) musicLog.shift();
}

function scheduleMusicStep(step, wallTime) {
  if (muted) return; // mute = tidak ada note yang berbunyi / terhitung
  const bar = Math.floor(step / 16);
  const s16 = step % 16;
  const stepDur = 60 / musicBpm() / 4;
  const whenCtx = ctx ? musicCtxStart + (wallTime - musicWallStart) : 0;
  // Layer bass: root di awal bar, fifth di tengah bar.
  if (s16 === 0 || s16 === 8) {
    const root = MUSIC_BASS_ROOTS[bar] * (s16 === 8 ? 1.5 : 1);
    logMusicNote(step, root, 'bass');
    musicTone(root, stepDur * 3.5, 'sine', 0.09, Math.max(whenCtx, ctx ? ctx.currentTime : 0));
  }
  // Layer melodi: pola tetap 64 step.
  const deg = MUSIC_MELODY[step];
  if (deg !== null && deg !== undefined) {
    const freq = MUSIC_SCALE[deg];
    logMusicNote(step, freq, 'melody');
    musicTone(freq, stepDur * 1.8, 'triangle', 0.05, Math.max(whenCtx, ctx ? ctx.currentTime : 0));
  }
  // Layer drum (hanya intensitas boss): kick tiap ketuk, hat tiap off-beat.
  if (musicIntensity >= 1) {
    if (s16 % 4 === 0) {
      logMusicNote(step, 120, 'kick');
      musicTone(120, 0.12, 'sine', 0.12, Math.max(whenCtx, ctx ? ctx.currentTime : 0));
    } else if (s16 % 4 === 2) {
      logMusicNote(step, 0, 'hat');
      musicNoise(0.05, 0.05, Math.max(whenCtx, ctx ? ctx.currentTime : 0));
    }
  }
}

function musicTick() {
  if (!musicPlaying) return;
  const horizon = nowWall() + 0.25; // lookahead 250 ms
  while (musicNextStepWall < horizon) {
    scheduleMusicStep(musicStep, musicNextStepWall);
    musicNextStepWall += 60 / musicBpm() / 4;
    musicStep = (musicStep + 1) % MUSIC_STEPS;
  }
}

function startMusic(intensity = musicIntensity) {
  if (musicPlaying) {
    setMusicIntensity(intensity);
    return true;
  }
  const c = ensureCtx();
  if (c && c.resume) {
    try {
      const r = c.resume();
      if (r && r.catch) r.catch(() => {});
    } catch {
      // abaikan
    }
  }
  musicIntensity = intensity >= 1 ? 1 : 0;
  musicPlaying = true;
  musicStep = 0;
  musicNoteCount = 0;
  musicLog.length = 0;
  musicWallStart = nowWall();
  musicCtxStart = c ? c.currentTime : 0;
  musicNextStepWall = musicWallStart + 0.05;
  musicTick();
  musicTimer = setInterval(musicTick, 100);
  return true;
}

function setMusicIntensity(level) {
  const next = level >= 1 ? 1 : 0;
  const changed = next !== musicIntensity;
  musicIntensity = next;
  return changed;
}

function stopMusic() {
  musicPlaying = false;
  if (musicTimer !== null) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
}

export const audio = {
  unlock() { ensureCtx(); },
  toggleMute() {
    muted = !muted;
    applyBusGains();
    return muted;
  },
  get muted() { return muted; },
  // --- Bus (node + slider + gain efektif) ---
  get masterGain() { return masterGain; },
  get sfxGain() { return sfxGain; },
  get musicGain() { return musicGain; },
  get masterVolume() { return masterSlider; },
  get sfxVolume() { return sfxSlider; },
  get musicVolume() { return musicSlider; },
  get masterGainValue() { return masterGain ? masterGain.gain.value : masterSlider * masterSlider; },
  get sfxGainValue() { return sfxGain ? sfxGain.gain.value : sfxSlider * sfxSlider; },
  get musicGainValue() { return musicGain ? musicGain.gain.value : musicSlider * musicSlider; },
  setMasterVolume(v) { return setBusVolume('master', v); },
  setSfxVolume(v) { return setBusVolume('sfx', v); },
  setMusicVolume(v) { return setBusVolume('music', v); },
  // --- Musik adaptif ---
  startMusic,
  setMusicIntensity,
  stopMusic,
  get musicPlaying() { return musicPlaying; },
  get musicIntensity() { return musicIntensity; },
  get musicBpm() { return musicBpm(); },
  get musicLayers() { return musicLayers(); },
  get musicNoteCount() { return musicNoteCount; },
  get musicLog() { return musicLog; },
  get toneLog() { return toneLog; },
  // --- SFX (tak berubah: nama + parameter dasar sama, hanya variasi di tone()) ---
  bounce() { tone(220, 0.06, 'square', 0.05, 330); },
  bumper() { tone(520, 0.09, 'triangle', 0.09, 780); },
  smash() { tone(180, 0.12, 'sawtooth', 0.1, 60); noise(0.1, 0.1); },
  mineBoom() { noise(0.35, 0.2); tone(90, 0.3, 'sine', 0.16, 40); },
  nearMiss() { tone(880, 0.1, 'sine', 0.1, 1320); tone(1320, 0.14, 'sine', 0.08, 1760); },
  bossHit() { tone(140, 0.1, 'sawtooth', 0.1, 90); },
  bossDown() { tone(110, 0.5, 'sawtooth', 0.14, 440); noise(0.4, 0.14); },
  waveClear() { tone(523, 0.12, 'triangle', 0.1); tone(659, 0.12, 'triangle', 0.1); tone(784, 0.2, 'triangle', 0.12); },
  upgrade() { tone(659, 0.1, 'triangle', 0.1); tone(988, 0.18, 'triangle', 0.1); },
  drain() { tone(330, 0.4, 'sine', 0.12, 82); },
  gameOver() { tone(392, 0.25, 'triangle', 0.1, 311); tone(311, 0.25, 'triangle', 0.1, 233); tone(233, 0.5, 'triangle', 0.12, 116); },
  victory() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => {
      setTimeout(() => tone(f, 0.3, 'triangle', 0.11), i * 130);
    });
  },
};
