// crowd.js — the village crowd: stands full of neighbours, banners, and the
// wave that rolls when RT 07 scores. One job: the people around the pitch.

import { PITCH } from './config.js';
import { makeRng, range } from './rng.js';

const SHIRT_COLORS = ['#ff7a1a', '#fde047', '#ffffff', '#2563eb', '#16a34a', '#dc2626', '#f472b6', '#a78bfa'];
const SKIN_COLORS = ['#8d5524', '#c68642', '#e0ac69', '#6b4423'];

export function createCrowd(seed) {
  const rng = makeRng(seed * 31 + 5);
  const fans = [];
  // Top band: two rows. Bottom band: three rows, plus the standing crowd.
  // Top band sits under the 16px banner strip; the bottom band sits under
  // the warung boards, so no fan ever hides a word.
  const bands = [
    { y: 80, h: 14, rows: 2, n: 150 },
    { y: 656, h: 34, rows: 2, n: 200 },
  ];
  for (const band of bands) {
    for (let i = 0; i < band.n; i++) {
      const row = Math.floor(rng() * band.rows);
      fans.push({
        x: 24 + rng() * (PITCH.x + PITCH.w - 48),
        y: band.y + 8 + (row * (band.h - 14)) / Math.max(1, band.rows - 1) + range(rng, -2, 2),
        shirt: SHIRT_COLORS[Math.floor(rng() * SHIRT_COLORS.length)],
        skin: SKIN_COLORS[Math.floor(rng() * SKIN_COLORS.length)],
        phase: rng() * Math.PI * 2,
        jump: 0.7 + rng() * 0.6,
        home: rng() < 0.55, // home fans jump higher for RT 07
      });
    }
  }
  return { fans, seed };
}

// Excitement 0..1: how high the crowd jumps. A goal sends it to 1.
export function drawCrowd(ctx, G, time) {
  const excite = G.crowdExcite;
  for (const f of G.crowd.fans) {
    // Idle sway, plus a jump that scales with excitement and rolls as a wave.
    const wave = Math.sin(time * 2.2 + f.x * 0.012) * 0.5 + 0.5;
    const jump = excite * excite * 9 * f.jump * (0.4 + 0.6 * wave) * Math.abs(Math.sin(time * 6 + f.phase));
    const bob = Math.sin(time * 2 + f.phase) * 1.2;
    const y = f.y - jump + bob;
    // Body.
    ctx.fillStyle = f.shirt;
    ctx.beginPath(); ctx.arc(f.x, y, 4.4, 0, Math.PI * 2); ctx.fill();
    // Head.
    ctx.fillStyle = f.skin;
    ctx.beginPath(); ctx.arc(f.x, y - 6, 3, 0, Math.PI * 2); ctx.fill();
    // Arms up when the crowd erupts.
    if (excite > 0.55) {
      ctx.strokeStyle = f.skin;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(f.x - 3, y - 2);
      ctx.lineTo(f.x - 6, y - 9);
      ctx.moveTo(f.x + 3, y - 2);
      ctx.lineTo(f.x + 6, y - 9);
      ctx.stroke();
    }
  }
}

export function drawBanners(ctx, G) {
  // Painted bedsheets and warung boards around the ground.
  const boards = [
    { x: 60, y: 626, w: 210, h: 26, text: 'BAKSO PAK DE — 10RB', bg: '#b45309', fg: '#fff7ed' },
    { x: 300, y: 626, w: 230, h: 26, text: 'WARUNG BU SRI • ES TEH', bg: '#0f766e', fg: '#f0fdfa' },
    { x: 560, y: 626, w: 200, h: 26, text: 'PIALA RT 07', bg: '#ff7a1a', fg: '#ffffff' },
    { x: 790, y: 626, w: 210, h: 26, text: 'KARANG TARUNA', bg: '#1d4ed8', fg: '#eff6ff' },
    { x: 1030, y: 626, w: 190, h: 26, text: 'SEBLAK MBA RINI', bg: '#be185d', fg: '#fdf2f8' },
  ];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 13px Verdana, sans-serif';
  for (const b of boards) {
    ctx.fillStyle = b.bg;
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = b.fg;
    ctx.fillText(b.text, b.x + b.w / 2, b.y + b.h / 2 + 1);
  }
  // Top band: a slim tournament banner strip above the fans.
  ctx.fillStyle = '#7f1d1d';
  ctx.fillRect(340, 62, 600, 16);
  ctx.fillStyle = '#fde68a';
  ctx.font = '900 11px Verdana, sans-serif';
  ctx.fillText('★ PIALA RT 07 ★  TURNAMEN KAMPUNG  ★', 640, 70);
  // Corner flags.
  ctx.fillStyle = '#fde047';
  for (const [x, y] of [[40, 96], [1240, 96], [40, 624], [1240, 624]]) {
    ctx.fillRect(x - 1, y - 16, 2, 16);
    ctx.beginPath();
    ctx.moveTo(x + 1, y - 16);
    ctx.lineTo(x + 13, y - 12);
    ctx.lineTo(x + 1, y - 8);
    ctx.closePath();
    ctx.fill();
  }
  void G;
}

export function drawConfetti(ctx, G) {
  for (const c of G.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.globalAlpha = Math.max(0, Math.min(1, c.life));
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
