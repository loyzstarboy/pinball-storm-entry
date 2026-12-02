// Ball physics — THE BALL IS THE WEAPON. Bola adalah senjata: tiap benturan ke
// musuh memberi damage, tiap pantulan membangun combo. Fisika pinball murni:
// gravitasi, dinding miring, bumper, flipper (respons frame yang sama).
import { ARENA, BALL, FIELD } from './config.js';
import { CANON } from './state.js';

export function createBall() {
  return {
    x: BALL.launchX, y: BALL.launchY, vx: 0, vy: 0,
    r: BALL.radius, active: true, launched: false,
    trail: [], // posisi 10 frame terakhir (efek gerak)
    minDrainGap: Infinity, // jarak terdekat ke drain selama kunjungan zona bahaya
    inDanger: false, // sedang di zona bahaya (y > dangerY)
    saved: false,
  };
}

export function launchBall(ball, random) {
  ball.x = BALL.launchX;
  ball.y = BALL.launchY;
  ball.vx = (random() - 0.5) * 240;
  ball.vy = BALL.launchSpeed;
  ball.active = true;
  ball.launched = true;
  ball.minDrainGap = Infinity;
  ball.inDanger = false;
  ball.trail.length = 0;
}

// Dinding arena = ELIPS dari bg-arena.jpg (config ARENA.ellipse). Bola dijaga
// di dalam elips (radius dikurangi r bola); pantulan memakai normal gradien elips.
// Celah drain di bawah tengah (x 566..714, y > 590) TIDAK ada dinding —
// bola yang lolos di antara flipper jatuh ke drain.
export const ELLIPSE = ARENA.ellipse;

export function inDrainChannel(x, y) {
  return x > ARENA.drainX0 && x < ARENA.drainX1 && y > 590;
}

// Apakah titik (x, y) di dalam elips (dengan margin r)? Mengembalikan {x, y, outside}.
export function clampToEllipse(x, y, r) {
  const rx = ELLIPSE.rx - r;
  const ry = ELLIPSE.ry - r;
  const u = (x - ELLIPSE.cx) / rx;
  const v = (y - ELLIPSE.cy) / ry;
  const d2 = u * u + v * v;
  if (d2 <= 1) return { x, y, outside: false };
  const s = 1 / Math.sqrt(d2);
  return { x: ELLIPSE.cx + u * s * rx, y: ELLIPSE.cy + v * s * ry, outside: true };
}

// Pantulkan bola di dinding elips. Mengembalikan true kalau memantul.
export function ellipseBounce(ball, upgrades, random) {
  if (inDrainChannel(ball.x, ball.y)) return false;
  const rx = ELLIPSE.rx - ball.r;
  const ry = ELLIPSE.ry - ball.r;
  const u = (ball.x - ELLIPSE.cx) / rx;
  const v = (ball.y - ELLIPSE.cy) / ry;
  const d2 = u * u + v * v;
  if (d2 <= 1) return false;
  // Normal gradien elips.
  let nx = (2 * u) / rx;
  let ny = (2 * v) / ry;
  const nl = Math.hypot(nx, ny) || 1;
  nx /= nl;
  ny /= nl;
  const dot = ball.vx * nx + ball.vy * ny;
  if (dot > 0) {
    ball.vx -= 2 * dot * nx;
    ball.vy -= 2 * dot * ny;
    ball.vx *= ARENA.wallBounce;
    ball.vy *= ARENA.wallBounce;
    if (upgrades.has('lucky') && random() < 0.1) {
      ball.vx *= 2;
      ball.vy *= 2;
    }
  }
  // Dorong kembali ke dalam elips.
  const s = 1 / Math.sqrt(d2);
  ball.x = ELLIPSE.cx + u * s * rx;
  ball.y = ELLIPSE.cy + v * s * ry;
  return true;
}

// Satu langkah fisika bola. Mengembalikan event: 'bumper' | 'wall' | null.
// `upgrades` = Set id upgrade aktif; `hooks` = { onBumper(b), onNearMissSave(gap) }.
export function stepBall(ball, dt, upgrades, hooks, random) {
  if (!ball.active) return null;
  const speedPct = CANON.ballSpeedPct(1); // kecepatan dasar; wave multiplier diterapkan di world
  void speedPct;
  ball.vy += ARENA.gravity * dt;
  // Gesekan udara ringan.
  ball.vx *= 1 - ARENA.drag * dt;
  ball.vy *= 1 - ARENA.drag * dt * 0.4;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Batasi kecepatan.
  const sp = Math.hypot(ball.vx, ball.vy);
  if (sp > ARENA.maxSpeed) {
    ball.vx = (ball.vx / sp) * ARENA.maxSpeed;
    ball.vy = (ball.vy / sp) * ARENA.maxSpeed;
  }

  // Trail (10 titik).
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > BALL.trail) ball.trail.shift();

  // Zona bahaya near-miss: lacak jarak terdekat ke drain.
  if (ball.y > ARENA.dangerY) {
    ball.inDanger = true;
    const gap = Math.max(0, ARENA.drainY - ball.y);
    if (gap < ball.minDrainGap) ball.minDrainGap = gap;
  }

  // Dinding elips (kecuali celah drain di bawah tengah).
  if (ellipseBounce(ball, upgrades, random)) return 'wall';
  // Pengaman: bola yang lolos ke bawah di luar channel dipantulkan kembali.
  if (ball.y > 690 && !inDrainChannel(ball.x, ball.y)) {
    ball.y = 685;
    ball.vy = -Math.abs(ball.vy) * 0.8;
    return 'wall';
  }
  // Bumper bundar atas: pantul keras + poin.
  for (const b of ARENA.bumpers) {
    const dx = ball.x - b.x;
    const dy = ball.y - b.y;
    const d = Math.hypot(dx, dy);
    if (d < ball.r + b.r && d > 0.001) {
      const nx = dx / d;
      const ny = dy / d;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx -= 2 * dot * nx;
        ball.vy -= 2 * dot * ny;
        const boost = 1.35;
        ball.vx *= boost;
        ball.vy *= boost;
        ball.x = b.x + nx * (ball.r + b.r + 1);
        ball.y = b.y + ny * (ball.r + b.r + 1);
        if (hooks.onBumper) hooks.onBumper(b);
        return 'bumper';
      }
    }
  }
  return null;
}

// Flipper: segmen dari poros; saat aktif, bola di dekatnya mendapat impuls.
// Mengembalikan true kalau bola dipantulkan (dipakai near-miss save).
export function flipperHit(ball, side, active, upgrades) {
  const pivotX = side === 'left' ? ARENA.flipperLX : ARENA.flipperRX;
  const pivotY = ARENA.flipperY;
  const len = ARENA.flipperLen;
  const angle = active ? ARENA.activeAngle : ARENA.restAngle;
  const dir = side === 'left' ? 1 : -1;
  // Ujung flipper (arah dari poros).
  const tipX = pivotX + Math.cos(angle) * len * dir;
  const tipY = pivotY - Math.sin(angle) * len;
  // Jarak bola ke segmen poros->ujung.
  const px = ball.x - pivotX;
  const py = ball.y - pivotY;
  const segX = tipX - pivotX;
  const segY = tipY - pivotY;
  const segLen2 = segX * segX + segY * segY;
  let t = (px * segX + py * segY) / segLen2;
  t = Math.max(0, Math.min(1, t));
  const cx = pivotX + segX * t;
  const cy = pivotY + segY * t;
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  const d = Math.hypot(dx, dy);
  if (d >= ball.r + 14) return false;
  if (!active) {
    // Flipper diam: bola bertumpu, dorong keluar pelan.
    if (d > 0.001) {
      ball.x = cx + (dx / d) * (ball.r + 14);
      ball.y = cy + (dy / d) * (ball.r + 14);
    }
    return false;
  }
  // Flipper aktif: impuls ke atas + menjauh dari poros. Respons frame yang sama.
  const power = ARENA.flipperPower * (upgrades.has('flippers') ? 1.35 : 1);
  const away = side === 'left' ? 1 : -1;
  ball.vy = -power * (0.75 + 0.25 * t);
  ball.vx = away * power * 0.45 * (0.5 + t);
  ball.y = cy - (ball.r + 15);
  return true;
}

// Cek drain: bola jatuh lewat celah antar flipper, atau lolos ke bawah.
export function isDrained(ball) {
  if (ball.y > ARENA.drainY && ball.x > ARENA.drainX0 && ball.x < ARENA.drainX1 && ball.vy > 0) return true;
  if (ball.y > 705) return true;
  return false;
}
