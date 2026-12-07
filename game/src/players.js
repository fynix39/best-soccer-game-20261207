// players.js — the footballers: creation, movement, stamina, and drawing.
// One job: a single player on the pitch. Team tactics live in ai.js,
// the match flow in match.js.

import { PLAYER, FORMATION } from './config.js';
import { pitch, clampToPitch } from './pitch.js';
import { clamp } from './rng.js';

export function createSquad(team, attackingRight, rng) {
  return FORMATION.map((slot, i) => {
    const fx = attackingRight ? slot.x : 1 - slot.x;
    return {
      id: `${team.id}-${i}`,
      team: team.id,
      role: slot.role,
      name: team.names[i],
      number: team.numbers[i],
      shirt: team.shirt,
      shirtDark: team.shirtDark,
      shorts: team.shorts,
      socks: team.socks,
      skin: team.skin[i % team.skin.length],
      anchor: { x: pitch.left + fx * pitch.w, y: pitch.top + slot.y * pitch.h },
      x: pitch.left + fx * pitch.w,
      y: pitch.top + slot.y * pitch.h,
      vx: 0, vy: 0,
      facing: attackingRight ? 0 : Math.PI,
      stamina: 78 + rng() * 22,
      sprinting: false,
      tackleTimer: 0,
      controlled: false,
      // AI state, written by ai.js each tick.
      intent: 'hold',
      target: null,
      home: { x: pitch.left + fx * pitch.w, y: pitch.top + slot.y * pitch.h },
    };
  });
}

export function resetSquadPositions(squad, attackingRight) {
  squad.forEach((p) => {
    p.x = p.home.x;
    p.y = p.home.y;
    p.vx = 0;
    p.vy = 0;
    p.facing = attackingRight ? 0 : Math.PI;
    p.tackleTimer = 0;
  });
}

// Move a player toward a point with acceleration; returns nothing, mutates p.
export function moveToward(p, tx, ty, dt, speedMul = 1, sprint = false) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) return;
  const top = (sprint ? PLAYER.sprintSpeed : PLAYER.maxSpeed) * speedMul;
  const want = Math.min(top, d * 6);
  const ax = (dx / d) * PLAYER.accel;
  const ay = (dy / d) * PLAYER.accel;
  p.vx += ax * dt;
  p.vy += ay * dt;
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > want) {
    p.vx = (p.vx / sp) * want;
    p.vy = (p.vy / sp) * want;
  }
  if (sp > 12) p.facing = Math.atan2(p.vy, p.vx);
}

export function integratePlayer(p, dt) {
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  const c = clampToPitch(p.x, p.y, PLAYER.radius);
  p.x = c.x;
  p.y = c.y;
  // Friction when nobody is driving the player.
  p.vx *= Math.pow(0.12, dt);
  p.vy *= Math.pow(0.12, dt);
  if (p.tackleTimer > 0) p.tackleTimer -= dt;
}

export function drainStamina(p, dt, sprinting) {
  p.sprinting = sprinting;
  if (sprinting) {
    p.stamina = clamp(p.stamina - PLAYER.sprintDrain * dt, 0, PLAYER.staminaMax);
  } else {
    p.stamina = clamp(p.stamina + PLAYER.staminaRecover * dt, 0, PLAYER.staminaMax);
  }
}

export function isTired(p) {
  return p.stamina < PLAYER.tiredAt;
}

// A tired player runs and shoots worse — stamina must be managed, not spammed.
export function speedFactor(p) {
  return isTired(p) ? 0.72 : 1;
}

export function drawPlayer(ctx, p, time) {
  const r = PLAYER.radius;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + r * 0.75, r * 0.95, r * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();

  // Sprint puff.
  if (p.sprinting && Math.hypot(p.vx, p.vy) > 120) {
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(p.x - Math.cos(p.facing) * r, p.y - Math.sin(p.facing) * r, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Controlled-player ring + arrow, so the eye finds its man instantly.
  if (p.controlled) {
    const pulse = 1 + Math.sin(time * 5) * 0.08;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, (r + 7) * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - r - 16);
    ctx.lineTo(p.x - 6, p.y - r - 7);
    ctx.lineTo(p.x + 6, p.y - r - 7);
    ctx.closePath();
    ctx.fill();
  }

  // Body: shirt circle with a dark rim, shorts wedge, head.
  ctx.fillStyle = p.shirtDark;
  ctx.beginPath(); ctx.arc(p.x, p.y, r + 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = p.shirt;
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  // Shorts: a darker band at the bottom of the disc.
  ctx.fillStyle = p.shorts;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, Math.PI * 0.15, Math.PI * 0.85);
  ctx.closePath();
  ctx.fill();
  // Head.
  ctx.fillStyle = p.skin;
  ctx.beginPath(); ctx.arc(p.x, p.y - 2, 5.5, 0, Math.PI * 2); ctx.fill();
  // Hair.
  ctx.fillStyle = '#1f2937';
  ctx.beginPath(); ctx.arc(p.x, p.y - 4, 5, Math.PI, Math.PI * 2); ctx.fill();
  // Shirt number, big and readable.
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 13px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 4);

  // Stamina bar under the controlled player; a thin tired bar under anyone gassed.
  if (p.controlled || isTired(p)) {
    const w = 34;
    const frac = p.stamina / PLAYER.staminaMax;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(p.x - w / 2, p.y + r + 5, w, 5);
    ctx.fillStyle = frac > 0.5 ? '#4ade80' : frac > 0.22 ? '#facc15' : '#ef4444';
    ctx.fillRect(p.x - w / 2, p.y + r + 5, w * frac, 5);
    if (isTired(p)) {
      ctx.fillStyle = '#ef4444';
      ctx.font = '900 9px Verdana, sans-serif';
      ctx.fillText('TIRED', p.x, p.y + r + 16);
    }
  }

  // Name tag for the controlled player.
  if (p.controlled) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    const label = p.name.toUpperCase();
    ctx.font = '700 10px Verdana, sans-serif';
    const tw = ctx.measureText(label).width;
    ctx.fillRect(p.x - tw / 2 - 4, p.y - r - 30, tw + 8, 13);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, p.x, p.y - r - 23);
  }
}
