// Rendering: everything drawn on the canvas. One clear job: turn the game
// state into pixels — star, pay rings, entities, title and game-over screens.

import { WORLD, PHASE } from './state.js';
import { payZone } from './entities.js';

const TAU = Math.PI * 2;

function circle(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
}

function ring(ctx, x, y, r, width, stroke) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.lineWidth = width;
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

function drawStarfield(ctx, time) {
  ctx.fillStyle = '#05060f';
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  // Deterministic starfield: same sky every run.
  for (let i = 0; i < 130; i++) {
    const sx = (i * 173.31) % WORLD.width;
    const sy = (i * 311.77) % WORLD.height;
    const tw = 0.35 + 0.3 * Math.sin(time * 1.7 + i);
    ctx.globalAlpha = Math.max(0.08, tw);
    ctx.fillStyle = i % 7 === 0 ? '#ffd9a0' : '#cfe4ff';
    const s = i % 11 === 0 ? 2.4 : 1.3;
    ctx.fillRect(sx, sy, s, s);
  }
  ctx.globalAlpha = 1;
}

function drawStar(ctx, time, flareWarn) {
  const pulse = 1 + 0.05 * Math.sin(time * 2.2);
  const r = WORLD.starRadius * pulse;
  const glow = ctx.createRadialGradient(
    WORLD.starX, WORLD.starY, r * 0.4,
    WORLD.starX, WORLD.starY, r * 3.4,
  );
  glow.addColorStop(0, 'rgba(255, 214, 120, 0.9)');
  glow.addColorStop(0.35, 'rgba(255, 122, 26, 0.45)');
  glow.addColorStop(1, 'rgba(255, 80, 20, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(WORLD.starX - r * 3.4, WORLD.starY - r * 3.4, r * 6.8, r * 6.8);

  const core = ctx.createRadialGradient(
    WORLD.starX - 10, WORLD.starY - 12, 4,
    WORLD.starX, WORLD.starY, r,
  );
  core.addColorStop(0, '#fff7d0');
  core.addColorStop(0.55, '#ffb347');
  core.addColorStop(1, '#ff5e1f');
  circle(ctx, WORLD.starX, WORLD.starY, r, core);

  // Solar spots crawling on the surface.
  ctx.fillStyle = 'rgba(200, 60, 10, 0.55)';
  for (let i = 0; i < 5; i++) {
    const a = time * 0.4 + (i * TAU) / 5;
    circle(ctx, WORLD.starX + Math.cos(a) * r * 0.5, WORLD.starY + Math.sin(a) * r * 0.45, 6, 'rgba(200, 60, 10, 0.55)');
  }
  if (flareWarn) {
    ring(ctx, WORLD.starX, WORLD.starY, r + 10 + 4 * Math.sin(time * 14), 3, 'rgba(255, 60, 60, 0.9)');
  }
}

function drawPayRings(ctx, time) {
  // Danger ring — the twist, drawn loud so the first screenshot shows it.
  const dash = 14 + 6 * Math.sin(time * 3);
  ctx.setLineDash([dash, 10]);
  ring(ctx, WORLD.starX, WORLD.starY, WORLD.dangerRadius, 3, 'rgba(255, 70, 60, 0.85)');
  ctx.setLineDash([]);
  ring(ctx, WORLD.starX, WORLD.starY, WORLD.midRadius, 1.5, 'rgba(255, 180, 80, 0.35)');

  ctx.font = 'bold 13px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff8a7a';
  ctx.fillText('EMBER ZONE  x3', WORLD.starX, WORLD.starY - WORLD.dangerRadius - 10);
  ctx.fillStyle = 'rgba(255, 200, 120, 0.7)';
  ctx.fillText('HOT RING  x2', WORLD.starX, WORLD.starY - WORLD.midRadius - 8);
}

function drawDrone(ctx, drone) {
  ctx.save();
  ctx.translate(drone.x, drone.y);
  ctx.rotate(drone.angle);
  if (drone.invulnerable > 0 && Math.floor(drone.invulnerable * 12) % 2 === 0) {
    ctx.globalAlpha = 0.35;
  }
  // Hull: a salvage tug with a claw arm.
  ctx.fillStyle = '#7df9ff';
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-10, -11);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-10, 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff9a3c';
  circle(ctx, 2, 0, 5, '#ff9a3c');
  // Claw.
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(14, -4);
  ctx.lineTo(21, -9);
  ctx.moveTo(14, 4);
  ctx.lineTo(21, 9);
  ctx.stroke();
  // Engine flame.
  if (drone.thrust > 0.1) {
    ctx.fillStyle = '#ffcf5e';
    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.lineTo(-10 - 10 * drone.thrust, 0);
    ctx.lineTo(-10, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawDebris(ctx, d) {
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.rotate(d.rot);
  if (d.kind === 'rock') {
    ctx.fillStyle = '#8d7d8a';
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU;
      const rr = d.radius * (0.8 + 0.25 * Math.sin(i * 2.7));
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5d4f5a';
    circle(ctx, -d.radius * 0.3, d.radius * 0.2, d.radius * 0.3, '#5d4f5a');
  } else if (d.kind === 'panel') {
    ctx.fillStyle = '#3f6fb5';
    ctx.fillRect(-d.radius, -d.radius * 0.6, d.radius * 2, d.radius * 1.2);
    ctx.strokeStyle = '#9fc4ff';
    ctx.lineWidth = 2;
    ctx.strokeRect(-d.radius, -d.radius * 0.6, d.radius * 2, d.radius * 1.2);
    ctx.beginPath();
    ctx.moveTo(0, -d.radius * 0.6);
    ctx.lineTo(0, d.radius * 0.6);
    ctx.stroke();
  } else {
    // tank: armoured, takes 3 hits.
    ctx.fillStyle = '#b5533c';
    circle(ctx, 0, 0, d.radius, '#b5533c');
    ring(ctx, 0, 0, d.radius * 0.62, 3, '#ffd166');
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 12px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(d.hp), 0, 1);
    ctx.textBaseline = 'alphabetic';
  }
  ctx.restore();
}

function drawScrap(ctx, s) {
  const pulse = 1 + 0.25 * Math.sin(s.bob);
  const zone = payZone(s.x, s.y);
  const color = zone.mult === 3 ? '#ff6b5e' : zone.mult === 2 ? '#ffb347' : '#ffe98a';
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.bob * 0.4);
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;
  const r = s.radius * pulse;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.7, 0);
  ctx.lineTo(0, r);
  ctx.lineTo(-r * 0.7, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.shadowBlur = 0;
}

function drawBolt(ctx, b) {
  ctx.strokeStyle = '#aefcff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(b.x - b.vx * 0.02, b.y - b.vy * 0.02);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

function drawFlare(ctx, flare) {
  if (flare.phase === 'warn') {
    ctx.font = 'bold 22px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = Math.floor(flare.timer * 8) % 2 === 0 ? '#ff5d5d' : '#ffb347';
    ctx.fillText('!! SOLAR FLARE INCOMING !!', WORLD.width / 2, 84);
  } else if (flare.phase === 'sweep') {
    ring(ctx, WORLD.starX, WORLD.starY, flare.radius, flare.band, 'rgba(255, 90, 40, 0.75)');
    ring(ctx, WORLD.starX, WORLD.starY, flare.radius, 3, '#ffd166');
  }
}

function drawParticles(ctx, parts) {
  for (const p of parts) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    circle(ctx, p.x, p.y, p.size, p.color);
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, floaters) {
  ctx.textAlign = 'center';
  for (const f of floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.font = `bold ${f.size}px "Trebuchet MS", Verdana, sans-serif`;
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(5, 6, 20, 0.82)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#ff9a3c';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
}

function drawTitle(ctx, state) {
  panel(ctx, 180, 110, 600, 380);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 54px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('EMBER ORBIT', WORLD.width / 2, 178);
  ctx.fillStyle = '#ff6b5e';
  ctx.font = 'bold 19px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('SALVAGE THE DYING STAR', WORLD.width / 2, 208);

  ctx.fillStyle = '#f5f0e6';
  ctx.font = '16px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Debris spirals into the star. Blast it, grab the scrap', WORLD.width / 2, 252);
  ctx.fillText('before it burns — and dive close to earn more:', WORLD.width / 2, 276);
  ctx.fillStyle = '#ff8a7a';
  ctx.font = 'bold 17px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('EMBER ZONE x3   ·   HOT RING x2   ·   deep space x1', WORLD.width / 2, 306);
  ctx.fillStyle = '#b9a8d6';
  ctx.font = '15px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Solar flares sweep out from the star — get clear of the ring.', WORLD.width / 2, 336);
  ctx.fillText('3 drones. Chain pickups to raise your combo.', WORLD.width / 2, 358);

  ctx.fillStyle = '#7df9ff';
  ctx.font = 'bold 20px "Trebuchet MS", Verdana, sans-serif';
  const blink = Math.floor(state.time * 2) % 2 === 0;
  if (blink) ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', WORLD.width / 2, 412);
  ctx.fillStyle = '#b9a8d6';
  ctx.font = '14px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Move: mouse or WASD / arrows   ·   Fire: click or Space', WORLD.width / 2, 448);
}

function drawPaused(ctx) {
  panel(ctx, 330, 240, 300, 110);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff6d8';
  ctx.font = 'bold 34px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('PAUSED', WORLD.width / 2, 290);
  ctx.fillStyle = '#b9a8d6';
  ctx.font = '15px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Press P to resume', WORLD.width / 2, 322);
}

function drawGameOver(ctx, state) {
  panel(ctx, 210, 120, 540, 360);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5d73';
  ctx.font = 'bold 46px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('GAME OVER', WORLD.width / 2, 182);
  ctx.fillStyle = '#f5f0e6';
  ctx.font = '17px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(state.overReason, WORLD.width / 2, 214);

  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('FINAL SCORE', WORLD.width / 2, 258);
  ctx.fillStyle = '#fff6d8';
  ctx.font = 'bold 58px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(String(state.score), WORLD.width / 2, 322);

  ctx.fillStyle = '#c9a7ff';
  ctx.font = '17px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`Wave ${state.wave}  ·  ${state.scrapCollected} scrap salvaged  ·  ${state.debrisShot} debris blasted`, WORLD.width / 2, 356);
  ctx.fillText(`Best combo x${state.bestCombo}`, WORLD.width / 2, 382);

  ctx.fillStyle = '#7df9ff';
  ctx.font = 'bold 19px "Trebuchet MS", Verdana, sans-serif';
  const blink = Math.floor(state.time * 2) % 2 === 0;
  if (blink) ctx.fillText('PRESS R OR CLICK TO FLY AGAIN', WORLD.width / 2, 436);
}

export function render(ctx, game) {
  const { state, drone, debris, scraps, bolts, flares, particles, floaters } = game;
  ctx.save();
  if (state.shake > 0) {
    const s = state.shake;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }

  const flareWarn = flares.some((f) => f.phase === 'warn');
  drawStarfield(ctx, state.time);
  drawPayRings(ctx, state.time);
  drawStar(ctx, state.time, flareWarn);
  for (const d of debris) drawDebris(ctx, d);
  for (const s of scraps) drawScrap(ctx, s);
  for (const b of bolts) drawBolt(ctx, b);
  for (const f of flares) drawFlare(ctx, f);
  drawParticles(ctx, particles);
  drawFloaters(ctx, floaters);
  if (state.phase !== PHASE.OVER) drawDrone(ctx, drone);

  ctx.restore();

  if (state.flash > 0) {
    ctx.fillStyle = `rgba(255, 60, 40, ${Math.min(0.35, state.flash * 0.5)})`;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  }

  if (state.phase === PHASE.TITLE) drawTitle(ctx, state);
  if (state.phase === PHASE.PAUSED) drawPaused(ctx);
  if (state.phase === PHASE.OVER) drawGameOver(ctx, state);
}
