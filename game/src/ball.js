// ball.js — the ball: physics, dribbling, lofted shots, trail, and drawing.
// One job: the ball's motion and look. Match logic decides goals and restarts.

import { BALL, GOAL_MOUTH } from './config.js';
import { pitch } from './pitch.js';
import { clamp } from './rng.js';

export function createBall() {
  return {
    x: pitch.cx, y: pitch.cy, z: 0, vz: 0,
    vx: 0, vy: 0,
    holder: null, // player currently dribbling it, or null when loose
    lastTouch: null, // team id that last touched it
    trail: [], // recent positions, for the speed trail
    spin: 0,
  };
}

export function kickBall(ball, tx, ty, speed, loft = 0) {
  const d = Math.hypot(tx - ball.x, ty - ball.y) || 1;
  ball.vx = ((tx - ball.x) / d) * speed;
  ball.vy = ((ty - ball.y) / d) * speed;
  ball.vz = loft;
  ball.holder = null;
  ball.trail.length = 0;
}

// Keep the ball glued slightly ahead of its dribbler.
export function dribbleBall(ball, carrier) {
  ball.x = carrier.x + Math.cos(carrier.facing) * 20;
  ball.y = carrier.y + Math.sin(carrier.facing) * 20;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.holder = carrier;
}

export function updateBall(ball, dt) {
  if (ball.holder) return; // the carrier moves it
  ball.trail.unshift({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 10) ball.trail.pop();

  const damp = Math.pow(BALL.friction, dt);
  ball.vx *= damp;
  ball.vy *= damp;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;

  // Loft: a shot that rises, then falls back to the grass.
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= BALL.loftGravity * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
  }

  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < BALL.stopSpeed && ball.z === 0) {
    ball.vx = 0;
    ball.vy = 0;
  }

  const m = { top: pitch.cy - GOAL_MOUTH / 2, bottom: pitch.cy + GOAL_MOUTH / 2 };
  // Posts: a hard ball clips the post and deflects.
  for (const py of [m.top, m.bottom]) {
    for (const px of [pitch.left, pitch.right]) {
      const dx = ball.x - px;
      const dy = ball.y - py;
      const d = Math.hypot(dx, dy);
      if (d < BALL.radius + 3 && d > 0.01) {
        const nx = dx / d;
        const ny = dy / d;
        const dot = ball.vx * nx + ball.vy * ny;
        ball.vx -= 2 * dot * nx;
        ball.vy -= 2 * dot * ny;
        ball.x = px + nx * (BALL.radius + 3);
        ball.y = py + ny * (BALL.radius + 3);
      }
    }
  }
}

export function drawBall(ctx, ball) {
  // Shadow on the grass, shrinking as the ball rises.
  const shScale = clamp(1 - ball.z / 220, 0.45, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, BALL.radius * shScale, (BALL.radius * 0.55) * shScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Speed trail: fading white ghosts behind a fast ball.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 260) {
    for (let i = 1; i < ball.trail.length; i++) {
      const t = ball.trail[i];
      const a = 0.28 * (1 - i / ball.trail.length);
      ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y - (t.z || 0), BALL.radius * (1 - i * 0.07), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const bx = ball.x;
  const by = ball.y - ball.z;
  // The ball: white with a hot-orange rim so it reads at speed and at a glance.
  ctx.fillStyle = '#ff5e1a';
  ctx.beginPath(); ctx.arc(bx, by, BALL.radius + 2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(bx, by, BALL.radius, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#111827';
  ctx.beginPath(); ctx.arc(bx, by, 3.4, 0, Math.PI * 2); ctx.fill();
  // Rotating pentagon dots, so the spin is visible.
  for (let i = 0; i < 3; i++) {
    const a = ball.spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(bx + Math.cos(a) * 5.6, by + Math.sin(a) * 5.6, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}
