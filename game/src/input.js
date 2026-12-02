// Input — keyboard + pointer. Flipper kiri/kanan ditahan (respons frame yang
// sama); tekan sekali (start/restart/pause/pilih upgrade) diantre sebagai bit
// flag dan diambil sekali oleh loop, supaya tekan antar-frame tidak hilang
// dan tidak terhitung dua kali.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_PICK_1 = 8;
export const ACTION_PICK_2 = 16;
export const ACTION_PICK_3 = 32;
export const ACTION_DIFF_1 = 64;
export const ACTION_DIFF_2 = 128;
export const ACTION_DIFF_3 = 256;
export const ACTION_MUTE = 512;

const LEFT_KEYS = new Set(['ArrowLeft', 'KeyA', 'KeyZ']);
const RIGHT_KEYS = new Set(['ArrowRight', 'KeyD', 'Slash']);
const CONFIRM_KEYS = new Set(['Space', 'Enter']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);
const RESTART_KEYS = new Set(['KeyR']);
const MUTE_KEYS = new Set(['KeyM']);

export function createInput(target) {
  let left = false;
  let right = false;
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (LEFT_KEYS.has(event.code)) left = true;
    else if (RIGHT_KEYS.has(event.code)) right = true;
    else if (CONFIRM_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (RESTART_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else if (MUTE_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (event.code === 'Digit1') {
      if (!event.repeat) actions |= ACTION_PICK_1 | ACTION_DIFF_1;
    } else if (event.code === 'Digit2') {
      if (!event.repeat) actions |= ACTION_PICK_2 | ACTION_DIFF_2;
    } else if (event.code === 'Digit3') {
      if (!event.repeat) actions |= ACTION_PICK_3 | ACTION_DIFF_3;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT_KEYS.has(event.code)) left = false;
    else if (RIGHT_KEYS.has(event.code)) right = false;
  });
  window.addEventListener('blur', () => {
    left = false;
    right = false;
  });
  // Pointer: ketuk kiri/kanan layar = flipper; ketuk = confirm di layar judul.
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    const x = event.clientX - rect.left;
    if (x < rect.width / 2) left = true;
    else right = true;
    actions |= ACTION_CONFIRM;
  });
  target.addEventListener('pointerup', () => {
    left = false;
    right = false;
  });
  target.addEventListener('pointercancel', () => {
    left = false;
    right = false;
  });

  return {
    get left() { return left; },
    get right() { return right; },
    // Keadaan flipper saat ini (untuk render + probe).
    flippers() { return { left, right }; },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
