// Shared game state: score, lives, wave, combo, phase and the world clock.
// One clear job: hold the numbers every other module reads and writes.

export const WORLD = {
  width: 960,
  height: 600,
  starX: 480,
  starY: 300,
  starRadius: 46,
  // Danger ring: inside this radius scrap pays 3x. The visible twist.
  dangerRadius: 150,
  // Mid ring: inside this radius scrap pays 2x.
  midRadius: 265,
};

export const PHASE = {
  TITLE: 'title',
  PLAYING: 'playing',
  PAUSED: 'paused',
  OVER: 'over',
};

export function freshState() {
  return {
    phase: PHASE.TITLE,
    score: 0,
    lives: 3,
    wave: 1,
    combo: 0,
    comboTimer: 0,
    bestCombo: 0,
    scrapCollected: 0,
    debrisShot: 0,
    time: 0,
    waveTime: 0,
    flareTimer: 16,
    spawnTimer: 0,
    shake: 0,
    flash: 0,
    muted: false,
    overReason: '',
  };
}
