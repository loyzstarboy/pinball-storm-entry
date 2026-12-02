// Probe — window.__probe tiap frame (aturan 2). Angka kanon dihitung ulang dari
// ledger; angka tambahan game dikirim lewat parameter kedua buildProbe(game, {...})
// — JANGAN import file game lain dari file ini (bug lama: import statis).
import { LEDGER, LEDGER_FINAL, ledgerSum, CANON } from './state.js';

export function buildProbe(game, extraCanon = {}) {
  const s = game.state;
  const sum = ledgerSum();
  return {
    camera: { x: Math.round(game.camera.x), y: Math.round(game.camera.y), zoom: game.camera.zoom },
    // layout: { panelName: { x, y, w, h }, ... } — box tiap panel/HUD (koordinat logis 1280x720).
    layout: game.layout,
    canon: {
      ledger: {
        rows: Object.fromEntries(LEDGER.map((r) => [r.key, r.value])),
        sum,
        finalOk: sum === LEDGER_FINAL,
        // Di shot victory, skor akhir HARUS sama dengan ledger.
        netOk: s.phase !== 'victory' || s.score === LEDGER_FINAL,
      },
      finalGold: LEDGER_FINAL,
      // Angka kanon tambahan khusus game ini.
      ...extraCanon,
    },
  };
}

// Angka kanon tambahan standar untuk game ini (dipanggil main.js tiap frame).
export function extraCanonFor(game) {
  const s = game.state;
  return {
    score: s.score,
    balls: s.balls,
    wave: s.wave,
    waves: CANON.waves,
    multiplier: s.multiplier,
    foesSmashed: s.foesSmashed,
    foesTotal: 125, // total spawn kanonik 10 wave (dicek canon test)
    chainBest: s.chainBest,
    nearMissBest: s.nearMissBest,
    ballDmg: s.upgradesOwned.includes('heavy') ? 75 : 50,
    bossHp: s.bossHp,
    bossMax: s.bossMax,
    speedPct: Math.round(CANON.ballSpeedPct(s.wave)),
    upgradesOwned: s.upgradesOwned.length,
    upgradesTotal: 16,
    grade: CANON.grade(s.score),
    ballBoxW: game.layout.ballBox ? game.layout.ballBox.w : 0,
    ballCoreBrightW: game.layout.ballCoreBrightBox ? game.layout.ballCoreBrightBox.w : 0,
    ballSpriteW: game.layout.ballSpriteBox ? game.layout.ballSpriteBox.w : 0,
  };
}
