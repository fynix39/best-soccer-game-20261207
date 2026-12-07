// pitch.js — pitch geometry and the painted pitch itself.
// One job: know where everything on the field is, and draw the field.
// Geometry helpers are pure; drawPitch only paints.

import { PITCH, GOAL_MOUTH, GOAL_DEPTH } from './config.js';

export const pitch = {
  left: PITCH.x,
  right: PITCH.x + PITCH.w,
  top: PITCH.y,
  bottom: PITCH.y + PITCH.h,
  cx: PITCH.x + PITCH.w / 2,
  cy: PITCH.y + PITCH.h / 2,
  w: PITCH.w,
  h: PITCH.h,
};

export function goalMouthY() {
  return { top: pitch.cy - GOAL_MOUTH / 2, bottom: pitch.cy + GOAL_MOUTH / 2 };
}

// True when the ball fully crossed a goal line inside the mouth.
export function crossedGoalLine(x, y) {
  const m = goalMouthY();
  if (y < m.top || y > m.bottom) return 0;
  if (x < pitch.left - 2) return -1; // into the left goal (opponent scores on us)
  if (x > pitch.right + 2) return 1; // into the right goal (we score)
  return 0;
}

export function insidePitch(x, y, margin = 0) {
  return x >= pitch.left - margin && x <= pitch.right + margin &&
    y >= pitch.top - margin && y <= pitch.bottom + margin;
}

export function clampToPitch(x, y, r) {
  return {
    x: Math.max(pitch.left + r, Math.min(pitch.right - r, x)),
    y: Math.max(pitch.top + r, Math.min(pitch.bottom - r, y)),
  };
}

function stripes(ctx) {
  // Mown stripes, village pitch: alternating greens, slightly dusty.
  const n = 12;
  const sw = pitch.w / n;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3f9e4d' : '#379144';
    ctx.fillRect(pitch.left + i * sw, pitch.top, sw + 1, pitch.h);
  }
  // Worn patches where the village plays every Sunday.
  ctx.fillStyle = 'rgba(120, 90, 40, 0.10)';
  ctx.beginPath(); ctx.ellipse(pitch.cx, pitch.cy, 150, 70, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(pitch.left + 180, pitch.cy, 110, 80, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(pitch.right - 180, pitch.cy, 110, 80, 0, 0, Math.PI * 2); ctx.fill();
}

function lines(ctx) {
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(pitch.left, pitch.top, pitch.w, pitch.h);
  // Halfway line + centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(pitch.cx, pitch.top);
  ctx.lineTo(pitch.cx, pitch.bottom);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(pitch.cx, pitch.cy, 78, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(pitch.cx, pitch.cy, 4, 0, Math.PI * 2); ctx.fill();
  // Penalty boxes, six-yard boxes, penalty spots and arcs, both ends.
  for (const side of [1, -1]) {
    const x0 = side === 1 ? pitch.left : pitch.right;
    const dir = side === 1 ? 1 : -1;
    ctx.strokeRect(
      side === 1 ? pitch.left : pitch.right - 168, pitch.cy - 132, 168, 264);
    ctx.strokeRect(
      side === 1 ? pitch.left : pitch.right - 66, pitch.cy - 78, 66, 156);
    const px = x0 + dir * 118;
    ctx.beginPath(); ctx.arc(px, pitch.cy, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.arc(px, pitch.cy, 66, side === 1 ? -0.9 : Math.PI - 0.9, side === 1 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [
    [pitch.left, pitch.top, 0], [pitch.right, pitch.top, Math.PI / 2],
    [pitch.right, pitch.bottom, Math.PI], [pitch.left, pitch.bottom, -Math.PI / 2],
  ]) {
    ctx.beginPath(); ctx.arc(cx, cy, 14, a0, a0 + Math.PI / 2); ctx.stroke();
  }
  // Painted tournament name, faint, across the centre stripe.
  ctx.save();
  ctx.globalAlpha = 0.10;
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 38px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PIALA RT 07', pitch.cx, pitch.top + 34);
  ctx.restore();
}

function goals(ctx) {
  const m = goalMouthY();
  for (const side of ['left', 'right']) {
    const gx = side === 'left' ? pitch.left : pitch.right;
    const nx0 = side === 'left' ? gx - GOAL_DEPTH : gx;
    // Net: pale box behind the line with a mesh.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(nx0, m.top, GOAL_DEPTH, GOAL_MOUTH);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let y = m.top; y <= m.bottom; y += 12) {
      ctx.beginPath(); ctx.moveTo(nx0, y); ctx.lineTo(nx0 + GOAL_DEPTH, y); ctx.stroke();
    }
    for (let x = nx0; x <= nx0 + GOAL_DEPTH; x += 12) {
      ctx.beginPath(); ctx.moveTo(x, m.top); ctx.lineTo(x, m.bottom); ctx.stroke();
    }
    // Posts and crossbar: thick white.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, m.top); ctx.lineTo(gx, m.bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(side === 'left' ? gx - GOAL_DEPTH : gx, m.top);
    ctx.lineTo(gx, m.top);
    ctx.moveTo(side === 'left' ? gx - GOAL_DEPTH : gx, m.bottom);
    ctx.lineTo(gx, m.bottom);
    ctx.stroke();
  }
}

export function drawPitch(ctx) {
  stripes(ctx);
  lines(ctx);
  goals(ctx);
}
