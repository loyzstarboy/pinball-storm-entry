// Feel — juice: screen shake, hitstop (beku sepersekian detik saat smash),
// flash putih saat boss jatuh, dan zoom punch saat chain meledak.
// Semua angka di sini hanya mengubah PRESENTASI, bukan aturan game.
export function createFeel() {
  return {
    trauma: 0, // 0..1, shake = trauma^2
    hitstop: 0, // detik beku
    flash: 0, // 0..1 overlay putih
    zoomPunch: 0, // 0..1, tambahan zoom sesaat
    timeScale: 1, // slow-motion (upgrade Slow Motion)
    slowT: 0,
  };
}

export function addShake(feel, amount) {
  feel.trauma = Math.min(1, feel.trauma + amount);
}

export function addHitstop(feel, seconds) {
  feel.hitstop = Math.max(feel.hitstop, seconds);
}

export function addFlash(feel, amount) {
  feel.flash = Math.min(1, feel.flash + amount);
}

export function addZoomPunch(feel, amount) {
  feel.zoomPunch = Math.min(1, feel.zoomPunch + amount);
}

// Slow motion 50% selama 3 detik (upgrade Slow Motion saat bola di zona bahaya).
export function triggerSlowMo(feel, seconds = 3) {
  feel.slowT = Math.max(feel.slowT, seconds);
}

export function stepFeel(feel, dt) {
  feel.trauma = Math.max(0, feel.trauma - dt * 1.6);
  feel.flash = Math.max(0, feel.flash - dt * 2.2);
  feel.zoomPunch = Math.max(0, feel.zoomPunch - dt * 3);
  if (feel.hitstop > 0) feel.hitstop = Math.max(0, feel.hitstop - dt);
  if (feel.slowT > 0) {
    feel.slowT -= dt;
    feel.timeScale = 0.5;
  } else {
    feel.timeScale = 1;
  }
}

// Offset shake (px, logis) untuk kamera frame ini.
export function shakeOffset(feel, t) {
  const s = feel.trauma * feel.trauma * 14;
  return {
    x: Math.sin(t * 91.7) * s,
    y: Math.cos(t * 113.3) * s,
  };
}

export function isFrozen(feel) {
  return feel.hitstop > 0;
}
