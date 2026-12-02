// Palet ukiyo-e — satu-satunya tempat warna didefinisikan. Flat bold colours
// (indigo / cream / red / gold) + outline hitam tebal, gaya woodblock Jepang.
// Tiga mood: day (action, biru ombak), dusk (boss, merah-oranye), night (tally, gelap).
export const PALETTE = {
  indigo: '#1B2A6B',
  deepIndigo: '#0E1740',
  sea: '#1F5FA8',
  waveBlue: '#2E7FC2',
  waveLight: '#7FC4E8',
  foam: '#F4EFE3',
  cream: '#F4EFE3',
  paper: '#EFE6CF',
  vermilion: '#D93A2B',
  // MERAH DARAH khusus bar HP musuh (keputusan user 2 Des 14:24 WIB):
  // #A61E1E (166,30,30) — lebih gelap dari vermilion, tetap terbaca di atas
  // backing hitam (kontras 2,83:1). PALETTE.vermilion JANGAN diubah (dipakai
  // gradient bola + bar HP bos di HUD + badan Hulk/Demon).
  bloodRed: '#A61E1E',
  red: '#C1272D',
  gold: '#F2B705',
  sunGold: '#FFC400',
  pink: '#FF639F',
  black: '#141414',
  ink: '#1A1A22',
  text: '#F4EFE3',
  muted: '#B9C4DE',
  panel: '#101736',
  panelEdge: '#F2B705',
  ballCore: '#FFE9A8',
  ballRim: '#D93A2B',
  flipper: '#F2B705',
  danger: '#FF2E63',
  ghost: '#B9C4DE',
  // Mood per shot/mode.
  moods: {
    day: { skyTop: '#27408F', skyMid: '#2E7FC2', skyBot: '#7FC4E8', horizon: '#F2B705', fog: 'rgba(127,196,232,0.25)' },
    dusk: { skyTop: '#3D0E2E', skyMid: '#8F2D1E', skyBot: '#F2701D', horizon: '#FFC400', fog: 'rgba(242,112,29,0.30)' },
    night: { skyTop: '#07071A', skyMid: '#101736', skyBot: '#27408F', horizon: '#7FC4E8', fog: 'rgba(16,23,54,0.45)' },
  },
};

// Warna tiap tipe musuh (siluet dibedakan bentuk + warna, bukan cuma warna).
export const ENEMY_COLORS = {
  drone: { body: '#2E7FC2', edge: '#141414', eye: '#F4EFE3' },
  hulk: { body: '#D93A2B', edge: '#141414', eye: '#FFC400' },
  seeker: { body: '#7A3FD1', edge: '#141414', eye: '#FF639F' },
  splitter: { body: '#2FA36B', edge: '#141414', eye: '#F4EFE3' },
  mine: { body: '#3A3A44', edge: '#F2B705', eye: '#FF2E63' },
  ghost: { body: '#B9C4DE', edge: '#5A6A9A', eye: '#1A1A22' },
  bomber: { body: '#F2701D', edge: '#141414', eye: '#141414' },
  shield: { body: '#8A94A6', edge: '#F2B705', eye: '#2E7FC2' },
};

export const BOSS_COLORS = {
  river: { body: '#2E7FC2', edge: '#141414', glow: '#7FC4E8' },
  great: { body: '#7A3FD1', edge: '#141414', glow: '#FF639F' },
  demon: { body: '#D93A2B', edge: '#141414', glow: '#F2701D' },
  oni: { body: '#8F2D1E', edge: '#141414', glow: '#FFC400' },
  greatwave: { body: '#1B2A6B', edge: '#F4EFE3', glow: '#7FC4E8' },
};

// --- Acts (FIX-visual item 13): 4 babak campaign, boss tetap di wave 2/4/7/8/10.
// Act I wave 1-2 (RIVER), Act II 3-4, Act III 5-7, Act IV 8-10. Tint langit
// per act: overlay tipis (0.09-0.12) di atas tint mood, cukup untuk menggeser
// piksel langit secara terukur, cukup tipis untuk tidak mengotori arena.
export function actOfWave(wave) {
  if (wave <= 2) return 1;
  if (wave <= 4) return 2;
  if (wave <= 7) return 3;
  return 4;
}
export const ACT_ROMAN = { 1: 'I', 2: 'II', 3: 'III', 4: 'IV' };
export const ACT_TINTS = {
  1: 'rgba(47,127,194,0.10)', // I RIVER — biru sungai
  2: 'rgba(242,183,5,0.09)', // II — emas siang
  3: 'rgba(242,112,29,0.10)', // III — oranye bara
  4: 'rgba(143,45,30,0.12)', // IV — merah badai
};
