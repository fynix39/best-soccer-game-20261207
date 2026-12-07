// render.js — everything the eye sees: stands, pitch, players, ball, HUD,
// banners, menus, shootout, and result screens. One job: paint the state.
// No rules here — match.js decides, this file only shows.

import { VIEW, PITCH, GOAL_MOUTH, HOME_TEAM, OPPONENTS, ROUNDS, PENALTY_KICKS } from './config.js';
import { pitch } from './pitch.js';
import { drawPitch } from './pitch.js';
import { drawBall } from './ball.js';
import { drawPlayer } from './players.js';
import { drawCrowd, drawBanners, drawConfetti } from './crowd.js';
import { matchClockText, teamOf } from './match.js';

export function menuButtons() {
  return [
    { id: 'tournament', x: 190, y: 330, w: 280, h: 150 },
    { id: 'friendly', x: 500, y: 330, w: 280, h: 150 },
    { id: 'shootout', x: 810, y: 330, w: 280, h: 150 },
  ];
}

export function resultButtons(G) {
  const buttons = [];
  if (G.screen !== 'fulltime') return buttons;
  if (G.mode === 'tournament' && G.result && G.result.text.includes('THROUGH')) {
    buttons.push({ id: 'next', x: 490, y: 500, w: 300, h: 56 });
  } else if (G.mode === 'tournament' && G.result && G.result.text.includes('CHAMPIONS')) {
    buttons.push({ id: 'menu', x: 490, y: 500, w: 300, h: 56 });
  } else {
    buttons.push({ id: 'again', x: 380, y: 500, w: 220, h: 56 });
    buttons.push({ id: 'menu', x: 630, y: 500, w: 220, h: 56 });
  }
  return buttons;
}

function drawBackground(ctx) {
  // The ground around the pitch: dark green terraces.
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, '#14532d');
  g.addColorStop(1, '#052e16');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}

function drawScoreboard(ctx, G) {
  const away = teamOf(G, G.awayId);
  const bw = 620;
  const bx = (VIEW.w - bw) / 2;
  const by = 2;
  const bh = 58;
  ctx.fillStyle = 'rgba(2, 20, 8, 0.92)';
  roundRect(ctx, bx, by, bw, bh, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, bx, by, bw, bh, 10);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Home chip.
  chip(ctx, bx + 8, by + 13, 118, 32, HOME_TEAM.shirt, HOME_TEAM.name);
  // Away chip.
  chip(ctx, bx + bw - 126, by + 13, 118, 32, away.shirt, away.name);
  // Round label on top, score in the middle, clock at the bottom — stacked,
  // never overlapping.
  const halfLabel = G.screen === 'penalty' ? 'PENALTIES' : G.half === 1 ? '1ST HALF' : '2ND HALF';
  const roundLabel = G.mode === 'tournament' ? ROUNDS[G.round].label : G.mode === 'shootout' ? 'SHOOTOUT' : 'FRIENDLY';
  ctx.fillStyle = '#bbf7d0';
  ctx.font = '700 10px Verdana, sans-serif';
  ctx.fillText(`${roundLabel}  •  ${halfLabel}`, bx + bw / 2, by + 11);
  // Score, huge.
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 26px Verdana, sans-serif';
  ctx.fillText(`${G.score.rt07}  :  ${G.score.away}`, bx + bw / 2, by + 30);
  // Clock.
  ctx.fillStyle = '#fde047';
  ctx.font = '900 13px Verdana, sans-serif';
  ctx.fillText(G.screen === 'penalty' ? '—' : matchClockText(G), bx + bw / 2, by + 50);
  // Tiny mode tag on the left edge of the bar.
  ctx.fillStyle = '#86efac';
  ctx.font = '900 11px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('★ PIALA RT 07', 16, by + 24);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 11px Verdana, sans-serif';
  ctx.fillText(G.muted ? 'M — MUTED' : 'M — SOUND ON', VIEW.w - 16, by + 24);
  ctx.textAlign = 'center';
}

function chip(ctx, x, y, w, h, color, text) {
  ctx.fillStyle = color;
  roundRect(ctx, x, y, w, h, 7);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 15px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + h / 2 + 1);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBanner(ctx, G) {
  const b = G.banner;
  if (!b) return;
  const a = b.t < 0.2 ? b.t / 0.2 : b.t > b.dur - 0.3 ? Math.max(0, (b.dur - b.t) / 0.3) : 1;
  const w = 640;
  const h = 92;
  const x = (VIEW.w - w) / 2;
  const y = 250;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(2, 20, 8, 0.88)';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
  ctx.fillStyle = '#fde047';
  ctx.font = '900 52px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(b.text, VIEW.w / 2, y + 36);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 17px Verdana, sans-serif';
  ctx.fillText(b.sub || '', VIEW.w / 2, y + 72);
  ctx.restore();
}

function drawMessage(ctx, G) {
  if (!G.message) return;
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - G.message.t / 1.6);
  ctx.fillStyle = 'rgba(2, 20, 8, 0.85)';
  ctx.font = '900 16px Verdana, sans-serif';
  const tw = ctx.measureText(G.message.text).width;
  roundRect(ctx, VIEW.w / 2 - tw / 2 - 16, 120, tw + 32, 34, 8);
  ctx.fill();
  ctx.fillStyle = '#fde047';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(G.message.text, VIEW.w / 2, 138);
  ctx.restore();
}

function drawShotCharge(ctx, G) {
  if (!G.charging || !G.controlled) return;
  const p = G.controlled;
  const w = 90;
  const x = p.x - w / 2;
  const y = p.y - 34;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  roundRect(ctx, x - 2, y - 2, w + 4, 12, 5);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, '#4ade80');
  grad.addColorStop(0.6, '#facc15');
  grad.addColorStop(1, '#ef4444');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w * G.shotCharge, 8);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 10px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('POWER', p.x, y - 8);
}

function drawHints(ctx, G) {
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '700 12px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const hints = G.screen === 'penalty'
    ? 'ARROWS aim  •  K / CLICK shoot  •  place it in the corner'
    : 'WASD / ARROWS move  •  J pass  •  hold K to charge a shot  •  SPACE switch player  •  SHIFT sprint (drains stamina)  •  P pause';
  ctx.fillText(hints, VIEW.w / 2, 708);
}

function drawMenu(ctx, G) {
  // Title block.
  ctx.fillStyle = 'rgba(2, 20, 8, 0.72)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fde047';
  ctx.font = '900 64px Verdana, sans-serif';
  ctx.fillText('PIALA RT 07', VIEW.w / 2, 96);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 20px Verdana, sans-serif';
  ctx.fillText('The village cup — five-a-side, three rounds, one trophy', VIEW.w / 2, 140);
  ctx.fillStyle = '#bbf7d0';
  ctx.font = '700 14px Verdana, sans-serif';
  ctx.fillText('RT 07 Sebelas  •  home of the orange shirts  •  Lapangan Kampung, Sunday 4pm', VIEW.w / 2, 168);

  // Bracket strip.
  const rounds = ['QUARTER-FINAL', 'SEMI-FINAL', 'THE FINAL'];
  ctx.font = '900 13px Verdana, sans-serif';
  for (let i = 0; i < 3; i++) {
    const x = 330 + i * 220;
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    roundRect(ctx, x, 196, 190, 64, 10);
    ctx.fill();
    ctx.strokeStyle = i === 0 ? '#fde047' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    roundRect(ctx, x, 196, 190, 64, 10);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.fillText(rounds[i], x + 95, 214);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 14px Verdana, sans-serif';
    ctx.fillText(`vs ${OPPONENTS[i].name}`, x + 95, 238);
    ctx.font = '700 11px Verdana, sans-serif';
    ctx.fillStyle = '#bbf7d0';
    ctx.fillText(OPPONENTS[i].style.split('—')[0].trim(), x + 95, 254);
    ctx.font = '900 13px Verdana, sans-serif';
    if (i < 2) {
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 20px Verdana, sans-serif';
      ctx.fillText('›', x + 200, 228);
      ctx.font = '900 13px Verdana, sans-serif';
    }
  }

  // Mode cards.
  const cards = [
    { id: 'tournament', title: '🏆 TOURNAMENT', body: 'Win three rounds to lift the cup. Draws go to penalties. Stamina carries between rounds.', key: 'press 1' },
    { id: 'friendly', title: '⚽ FRIENDLY', body: 'One match against Gang Melati. No stakes — just the love of the game.', key: 'press 2' },
    { id: 'shootout', title: '🎯 PENALTIES', body: 'Five kicks each from the spot. Aim with the arrows, time your power, beat the keeper.', key: 'press 3' },
  ];
  const buttons = menuButtons();
  for (let i = 0; i < 3; i++) {
    const b = buttons[i];
    const c = cards[i];
    const hover = G.input && G.input.mouse.x > b.x && G.input.mouse.x < b.x + b.w &&
      G.input.mouse.y > b.y && G.input.mouse.y < b.y + b.h;
    ctx.fillStyle = hover ? 'rgba(255,122,26,0.92)' : 'rgba(255,255,255,0.10)';
    roundRect(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.fill();
    ctx.strokeStyle = hover ? '#fde047' : 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 2;
    roundRect(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 20px Verdana, sans-serif';
    ctx.fillText(c.title, b.x + b.w / 2, b.y + 34);
    ctx.font = '400 13px Verdana, sans-serif';
    wrapText(ctx, c.body, b.x + b.w / 2, b.y + 66, b.w - 28, 18);
    ctx.fillStyle = '#fde047';
    ctx.font = '900 13px Verdana, sans-serif';
    ctx.fillText(c.key.toUpperCase(), b.x + b.w / 2, b.y + b.h - 22);
  }

  // Controls.
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 14px Verdana, sans-serif';
  ctx.fillText('WASD / ARROWS move   •   J pass   •   hold K to charge a shot   •   SPACE switch player   •   SHIFT sprint   •   P pause   •   M mute', VIEW.w / 2, 530);
  ctx.fillStyle = '#bbf7d0';
  ctx.font = '400 13px Verdana, sans-serif';
  ctx.fillText('Passing beats chasing: work the ball, tire them out, then shoot. A tired player shoots wide.', VIEW.w / 2, 556);
  ctx.fillText('Keyboard and mouse. No network, no downloads — everything is drawn and sounded in code.', VIEW.w / 2, 580);
}

function wrapText(ctx, text, cx, y, maxW, lineH) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => ctx.fillText(l, cx, y + i * lineH));
}

function drawPenaltyScene(ctx, G) {
  const pen = G.penalty;
  const away = teamOf(G, G.awayId);
  drawPitch(ctx);
  // The spot, the kicker, the keeper, the ball.
  const spotX = pitch.right - 150;
  const spotY = pitch.cy;
  const gx = pitch.right;
  const mouthTop = pitch.cy - GOAL_MOUTH / 2;
  const mouthBottom = pitch.cy + GOAL_MOUTH / 2;

  // Aim target: where this kick is going.
  if (pen.phase === 'aim') {
    const ax = gx - 14 - pen.aimX * 60;
    const ay = mouthTop + pen.aimY * GOAL_MOUTH;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(ax, ay, 12, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ax - 18, ay); ctx.lineTo(ax + 18, ay);
    ctx.moveTo(ax, ay - 18); ctx.lineTo(ax, ay + 18);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.font = '900 13px Verdana, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('AIM', ax - 20, ay + 4);
    ctx.textAlign = 'center';
  }

  // Keeper on the line, diving on the kick.
  const keeperTeam = pen.kicker === 'rt07' ? away : HOME_TEAM;
  const keeperX = gx - 14 + (pen.phase === 'flight' ? pen.keeperX * 0.35 : 0);
  const keeperY = pitch.cy + (pen.phase === 'flight' ? pen.keeperDive * 34 : 0);
  drawKeeperFigure(ctx, keeperX, keeperY, keeperTeam);

  // Kicker at the spot.
  const kickerTeam = pen.kicker === 'rt07' ? HOME_TEAM : away;
  drawKickerFigure(ctx, spotX, spotY, kickerTeam);

  // The ball on the spot (or flying, during the flight phase).
  const ballX = pen.phase === 'flight'
    ? spotX + (gx - 10 - spotX) * Math.min(1, pen.resultT / 0.35)
    : spotX + 22;
  const ballY = pen.phase === 'flight'
    ? spotY + ((mouthTop + pen.aimY * GOAL_MOUTH) - spotY) * Math.min(1, pen.resultT / 0.35)
    : spotY;
  const fakeBall = { x: ballX, y: ballY, z: pen.phase === 'flight' ? 14 : 0, vz: 0, vx: 0, vy: 0, trail: [], spin: 1 };
  drawBall(ctx, fakeBall);

  // Kick dots: five each.
  drawKickDots(ctx, G);

  // Power meter while aiming — over the pitch, clear of the boards and crowd.
  if (pen.phase === 'aim' && (pen.kicker === 'rt07' || G.autopilot)) {
    const w = 260;
    const x = (VIEW.w - w) / 2;
    const y = 596;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    roundRect(ctx, x - 2, y - 2, w + 4, 14, 6);
    ctx.fill();
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, '#4ade80');
    grad.addColorStop(0.6, '#facc15');
    grad.addColorStop(1, '#ef4444');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w * pen.power, 10);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 12px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('POWER — K OR CLICK TO SHOOT', VIEW.w / 2, y - 10);
  }

  // Result flash.
  if (pen.phase === 'flight' && pen.resultText) {
    const a = pen.resultT < 0.2 ? pen.resultT / 0.2 : 1;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = pen.resultText === 'SCORED!' ? '#4ade80' : '#ef4444';
    ctx.font = '900 44px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(pen.resultText, VIEW.w / 2, 210);
    ctx.restore();
  }

  // Whose kick is it.
  const kickNo = Math.floor(pen.kicks.length / 2) + 1;
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 16px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    pen.phase === 'aim'
      ? `${pen.kicker === 'rt07' ? 'RT 07' : away.name} TO KICK — KICK ${Math.min(kickNo, PENALTY_KICKS)} OF ${PENALTY_KICKS}`
      : `${pen.kicker === 'rt07' ? 'RT 07' : away.name} KICKED`,
    VIEW.w / 2, 184);
}

function drawKeeperFigure(ctx, x, y, team) {
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(x, y + 12, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = team.shirtDark;
  ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = team.shirt;
  ctx.beginPath(); ctx.arc(x, y, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e0ac69';
  ctx.beginPath(); ctx.arc(x, y - 2, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 12px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('1', x, y + 4);
  // Gloves up.
  ctx.fillStyle = '#fde047';
  ctx.beginPath(); ctx.arc(x - 12, y - 12, 4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 12, y - 12, 4, 0, Math.PI * 2); ctx.fill();
}

function drawKickerFigure(ctx, x, y, team) {
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(x, y + 12, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = team.shirtDark;
  ctx.beginPath(); ctx.arc(x, y, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = team.shirt;
  ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e0ac69';
  ctx.beginPath(); ctx.arc(x, y - 2, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 11px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('9', x, y + 4);
}

function drawKickDots(ctx, G) {
  const pen = G.penalty;
  const away = teamOf(G, G.awayId);
  // Broadcast panel: dark pill, two labelled rows of kick dots.
  ctx.fillStyle = 'rgba(2, 20, 8, 0.88)';
  roundRect(ctx, 440, 100, 400, 62, 10);
  ctx.fill();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2;
  roundRect(ctx, 440, 100, 400, 62, 10);
  ctx.stroke();
  const drawRow = (teamId, label, y) => {
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 13px Verdana, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 458, y);
    const kicks = pen.kicks.filter((k) => k.team === teamId);
    for (let i = 0; i < PENALTY_KICKS; i++) {
      const x = 640 + (i - 2) * 26;
      const k = kicks[i];
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, Math.PI * 2);
      if (!k) {
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (k.scored) {
        ctx.fillStyle = '#4ade80';
        ctx.fill();
      } else {
        ctx.fillStyle = '#ef4444';
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 11px Verdana, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('✕', x, y + 1);
      }
    }
  };
  drawRow('rt07', 'RT 07', 122);
  drawRow(G.awayId, away.name.toUpperCase(), 148);
  ctx.textAlign = 'center';
}

function drawFulltime(ctx, G) {
  const r = G.result || { text: 'FULL-TIME', sub: '' };
  ctx.fillStyle = 'rgba(2, 20, 8, 0.78)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fde047';
  ctx.font = '900 44px Verdana, sans-serif';
  ctx.fillText(r.text, VIEW.w / 2, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 20px Verdana, sans-serif';
  ctx.fillText(r.sub, VIEW.w / 2, 196);

  // Score box.
  const away = teamOf(G, G.awayId);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  roundRect(ctx, 440, 230, 400, 110, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 40px Verdana, sans-serif';
  ctx.fillText(`${G.score.rt07}  :  ${G.score.away}`, VIEW.w / 2, 272);
  ctx.font = '700 15px Verdana, sans-serif';
  ctx.fillText(`RT 07  vs  ${away.name}`, VIEW.w / 2, 314);

  // Match stats.
  const s = G.stats;
  const rows = [
    ['Shots', s.shots.rt07 || 0, s.shots[G.awayId] || 0],
    ['Passes', s.passes.rt07 || 0, s.passes[G.awayId] || 0],
    ['Tackles', s.tackles.rt07 || 0, s.tackles[G.awayId] || 0],
  ];
  ctx.font = '700 15px Verdana, sans-serif';
  rows.forEach(([label, a, b], i) => {
    const y = 372 + i * 30;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(a), 560, y);
    ctx.fillStyle = '#bbf7d0';
    ctx.fillText(label.toUpperCase(), 640, y);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(b), 720, y);
  });

  // Buttons.
  const buttons = resultButtons(G);
  for (const b of buttons) {
    const hover = G.input && G.input.mouse.x > b.x && G.input.mouse.x < b.x + b.w &&
      G.input.mouse.y > b.y && G.input.mouse.y < b.y + b.h;
    ctx.fillStyle = hover ? '#ff7a1a' : 'rgba(255,255,255,0.14)';
    roundRect(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2;
    roundRect(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 17px Verdana, sans-serif';
    ctx.fillText(
      b.id === 'next' ? 'NEXT ROUND  ›' : b.id === 'menu' ? 'BACK TO MENU' : 'PLAY AGAIN',
      b.x + b.w / 2, b.y + b.h / 2 + 1);
  }
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(2, 20, 8, 0.6)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 40px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PAUSED', VIEW.w / 2, VIEW.h / 2 - 10);
  ctx.font = '700 16px Verdana, sans-serif';
  ctx.fillText('Press P to resume', VIEW.w / 2, VIEW.h / 2 + 28);
}

export function render(ctx, G) {
  ctx.save();
  if (G.shake > 0) {
    ctx.translate((G.rng() - 0.5) * G.shake, (G.rng() - 0.5) * G.shake);
  }
  drawBackground(ctx);
  drawCrowd(ctx, G, G.time);
  drawBanners(ctx, G);

  if (G.screen === 'menu') {
    drawScoreboard(ctx, G);
    drawMenu(ctx, G);
  } else if (G.screen === 'penalty') {
    drawScoreboard(ctx, G);
    drawPenaltyScene(ctx, G);
  } else if (G.screen === 'fulltime') {
    drawScoreboard(ctx, G);
    drawPitch(ctx);
    for (const squad of Object.values(G.squads)) {
      for (const p of squad) drawPlayer(ctx, p, G.time);
    }
    drawBall(ctx, G.ball);
    drawFulltime(ctx, G);
  } else {
    drawPitch(ctx);
    // Players sorted by y so nearer ones draw over farther ones.
    const all = [...G.squads.rt07, ...G.squads[G.awayId]].sort((a, b) => a.y - b.y);
    for (const p of all) drawPlayer(ctx, p, G.time);
    drawBall(ctx, G.ball);
    drawConfetti(ctx, G);
    drawScoreboard(ctx, G);
    drawBanner(ctx, G);
    drawMessage(ctx, G);
    drawShotCharge(ctx, G);
    drawHints(ctx, G);
    if (G.paused) drawPaused(ctx);
  }
  ctx.restore();

  // Goal flash.
  if (G.flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${Math.min(0.35, G.flash).toFixed(2)})`;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  }
}
