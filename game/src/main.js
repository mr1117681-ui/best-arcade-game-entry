// Entry point: wire the canvas, input, audio and game loop together.
// One clear job: bootstrap the game and run it.

import { WORLD, PHASE, freshState } from './state.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createGame, resetGame, update, hudText } from './game.js';
import { render } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const livesEl = document.getElementById('lives');
const waveEl = document.getElementById('wave');
const comboEl = document.getElementById('combo');

const input = createInput(canvas);
const audio = createAudio();
const game = createGame();
game.audio = audio;

let state = freshState();
resetGame(game, state);

function syncHud() {
  const hud = hudText(state);
  scoreEl.textContent = hud.score;
  livesEl.textContent = hud.lives;
  waveEl.textContent = hud.wave;
  comboEl.textContent = hud.combo;
}

function startGame() {
  state = freshState();
  state.phase = PHASE.PLAYING;
  resetGame(game, state);
  audio.unlock();
  syncHud();
}

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - (loop.last || now)) / 1000 || 0.016);
  loop.last = now;

  if (input.mutePressed) {
    audio.setMuted(!audio.isMuted());
  }
  if (input.pausePressed && (state.phase === PHASE.PLAYING || state.phase === PHASE.PAUSED)) {
    state.phase = state.phase === PHASE.PLAYING ? PHASE.PAUSED : PHASE.PLAYING;
    audio.unlock();
  }

  if (state.phase === PHASE.TITLE && (input.enterPressed || input.firePressed)) {
    startGame();
  } else if (state.phase === PHASE.OVER && (input.restartPressed || input.firePressed)) {
    startGame();
  } else if (state.phase === PHASE.PLAYING && input.restartPressed) {
    startGame();
  }

  if (state.phase !== PHASE.PAUSED) {
    update(game, input, dt);
  }
  render(ctx, game);
  syncHud();
  input.consumeEdges();
}

syncHud();
requestAnimationFrame(loop);
