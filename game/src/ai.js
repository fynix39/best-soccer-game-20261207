// ai.js — team brains: pressing, marking, support runs, shooting, goalkeeping.
// One job: decide what every non-controlled player does each tick.
// Model (game-ai skill): perceive once (ball, carrier, nearest) → decide an
// intent per player → steer with moveToward. FSM states: chase, contain,
// mark, support, shoot, dive, hold. Hysteresis: a presser keeps pressing
// until the ball is 40px further away than the range that started the press.

import { PLAYER, BALL } from './config.js';
import { pitch, clampToPitch } from './pitch.js';
import { moveToward, integratePlayer, drainStamina, speedFactor, isTired } from './players.js';
import { kickBall, dribbleBall } from './ball.js';
import { clamp, dist, angleTo } from './rng.js';

function nearestOf(squad, x, y, excludeRole) {
  let best = null;
  let bd = Infinity;
  for (const p of squad) {
    if (excludeRole && p.role === excludeRole) continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bd) { bd = d; best = p; }
  }
  return { player: best, dist: bd };
}

function goalTarget(team, attackingRight) {
  const gx = attackingRight ? pitch.right : pitch.left;
  return { x: gx, y: pitch.cy };
}

function openness(p, opponents) {
  let min = Infinity;
  for (const o of opponents) min = Math.min(min, dist(p.x, p.y, o.x, o.y));
  return min;
}

export function choosePassTarget(carrier, mates, opponents, rng) {
  let best = null;
  let bestScore = -Infinity;
  const gx = carrier.team === 'rt07' ? pitch.right : pitch.left;
  const forward = carrier.team === 'rt07' ? 1 : -1;
  for (const m of mates) {
    if (m === carrier) continue;
    const d = dist(carrier.x, carrier.y, m.x, m.y);
    if (d < 40 || d > 620) continue;
    const progress = (m.x - carrier.x) * forward;
    const open = openness(m, opponents);
    const score = progress * 0.9 + Math.min(open, 220) * 0.8 - d * 0.35 + rng() * 30;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best;
}

function aiCarrierDecides(G, carrier, mates, opponents, diff, dt) {
  const ball = G.ball;
  const target = goalTarget(carrier.team, carrier.team === 'rt07');
  const dGoal = dist(carrier.x, carrier.y, target.x, target.y);
  const nearestOpp = nearestOf(opponents, carrier.x, carrier.y, 'GK');
  const pressure = nearestOpp.dist;

  // Shoot: in range, roughly in front of goal, and not straight after the
  // team's last shot — a team that shoots every second is not playing soccer.
  const sinceShot = G.time - (G.lastShotAt[carrier.team] || -99);
  if (dGoal < diff.shootRange && sinceShot > 2.2 && (carrier.shootCooldown || 0) <= 0 &&
      pressure > 55 && Math.abs(carrier.y - pitch.cy) < 220 &&
      (pressure > 75 || dGoal < 170)) {
    const power = clamp(0.55 + (1 - dGoal / diff.shootRange) * 0.45, 0.55, 1);
    const aimY = pitch.cy + (G.rng() - 0.5) * 90;
    const loft = power > 0.8 ? 260 + G.rng() * 120 : 60;
    kickBall(ball, target.x, aimY, BALL.maxShotSpeed * power, loft);
    ball.lastTouch = carrier.team;
    G.stats.shots[carrier.team] = (G.stats.shots[carrier.team] || 0) + 1;
    G.lastShotAt[carrier.team] = G.time;
    G.audio.kick(power);
    carrier.shootCooldown = 1.2;
    return;
  }
  // Pass: pressured, or a mate is wide open ahead. Build-up beats chasing.
  if ((pressure < 80 && G.rng() < diff.passiveness) || pressure < 42) {
    const mate = choosePassTarget(carrier, mates, opponents, G.rng);
    if (mate) {
      const leadX = mate.x + mate.vx * 0.25;
      const leadY = mate.y + mate.vy * 0.25;
      kickBall(ball, leadX, leadY, BALL.passSpeed, 0);
      ball.lastTouch = carrier.team;
      G.stats.passes[carrier.team] = (G.stats.passes[carrier.team] || 0) + 1;
      G.audio.kick(0.4);
      carrier.passCooldown = 0.8;
      return;
    }
  }
  // Otherwise dribble upfield, steering around the nearest defender.
  let tx = carrier.x + (carrier.team === 'rt07' ? 130 : -130);
  let ty = carrier.y + (G.rng() - 0.5) * 60;
  if (nearestOpp.player && pressure < 90) {
    const away = angleTo(nearestOpp.player.x, nearestOpp.player.y, carrier.x, carrier.y);
    tx = carrier.x + Math.cos(away) * 60 + (carrier.team === 'rt07' ? 70 : -70);
    ty = carrier.y + Math.sin(away) * 60;
  }
  const c = clampToPitch(tx, ty, 20);
  moveToward(carrier, c.x, c.y, dt, speedFactor(carrier) * diff.speed, false);
  drainStamina(carrier, dt, false);
}

function keeperUpdate(G, keeper, attackingRight, dt) {
  const ball = G.ball;
  const gx = attackingRight ? pitch.left : pitch.right;
  const m = { top: pitch.cy - 75, bottom: pitch.cy + 75 };
  // Track the ball along the line.
  let ty = clamp(ball.y, m.top, m.bottom);
  let tx = gx + (attackingRight ? 26 : -26);
  let speed = 1.0;
  // Dive: a fast ball heading for our goal — rush to its line-crossing point.
  const headingGoal = attackingRight ? ball.vx < -260 : ball.vx > 260;
  if (ball.holder === null && headingGoal && Math.abs(ball.vx) > 260) {
    const t = (gx - ball.x) / (ball.vx || 1);
    if (t > 0 && t < 0.9) {
      const crossY = ball.y + ball.vy * t;
      if (Math.abs(crossY - pitch.cy) < 95) {
        tx = gx + (attackingRight ? 12 : -12);
        ty = clamp(crossY, m.top - 30, m.bottom + 30);
        speed = 1.7;
      }
    }
  }
  // Rush out for a loose ball near the box.
  if (ball.holder === null && Math.hypot(ball.vx, ball.vy) < 60) {
    const d = dist(keeper.x, keeper.y, ball.x, ball.y);
    if (d < 170 && Math.abs(ball.x - gx) < 240) {
      tx = ball.x;
      ty = ball.y;
      speed = 1.5;
    }
  }
  moveToward(keeper, tx, ty, dt, speed, false);
  drainStamina(keeper, dt, false);
}

export function updateAI(G, dt) {
  const ball = G.ball;
  const home = G.squads.rt07;
  const away = G.squads[G.awayId];
  const carrier = ball.holder;
  const carrierTeam = carrier ? carrier.team : ball.lastTouch;
  // A carrier fresh from a kick-off or restart cannot be tackled yet.
  const protectedCarrier = G.time < (G.protectUntil || 0);
  // Our mates play at base strength; the visitors play at the round's difficulty.
  const baseDiff = { speed: 1, aggression: 0.7, pressRadius: 210, shootRange: 290, passiveness: 0.5, keeperReach: 1 };
  const diff = G.difficulty;

  for (const [squad, oppSquad, isHome] of [[home, away, true], [away, home, false]]) {
    const teamId = squad[0].team;
    const attackingRight = isHome; // RT 07 attacks right; visitors attack left.
    const hasBall = carrierTeam === teamId;
    const teamDiff = isHome ? baseDiff : diff;

    for (const p of squad) {
      if (p.role === 'GK') {
        keeperUpdate(G, p, attackingRight, dt);
        continue;
      }
      const humanControlled = isHome && p.controlled && !G.autopilot;
      if (humanControlled) continue; // the human drives this one in players.js/main.js

      // --- With the ball ---
      if (hasBall && carrier === p) {
        p.intent = 'carry';
        if (carrier.shootCooldown > 0) carrier.shootCooldown -= dt;
        if (carrier.passCooldown > 0) carrier.passCooldown -= dt;
        aiCarrierDecides(G, p, squad, oppSquad, teamDiff, dt);
        continue;
      }
      // --- Without the ball ---
      if (hasBall) {
        // Support: drift to a spot ahead of the ball, shifted from our anchor.
        p.intent = 'support';
        const shift = clamp((ball.x - pitch.cx) / pitch.w, -1, 1) * 130;
        const fx = attackingRight ? 1 : -1;
        const tx = clamp(p.anchor.x + shift * fx + (p.role === 'FW' ? 70 * fx : 0), pitch.left + 20, pitch.right - 20);
        const ty = clamp(p.anchor.y + (ball.y - pitch.cy) * 0.28, pitch.top + 20, pitch.bottom - 20);
        moveToward(p, tx, ty, dt, speedFactor(p) * teamDiff.speed, false);
      } else {
        // Defend: nearest presses, second contains, the rest mark and hold shape.
        const press = nearestOf(squad, ball.x, ball.y, 'GK');
        const second = nearestOf(squad.filter((q) => q !== press.player), ball.x, ball.y, 'GK');
        if (p === press.player) {
          p.intent = 'press';
          const range = teamDiff.pressRadius;
          const pressNow = dist(p.x, p.y, ball.x, ball.y) < range + 40; // hysteresis
          if (pressNow && !protectedCarrier) {
            const sprint = dist(p.x, p.y, ball.x, ball.y) > 90;
            moveToward(p, ball.x, ball.y, dt, speedFactor(p) * teamDiff.speed, sprint);
            drainStamina(p, dt, sprint);
            // Tackle: close in on the carrier and win it back.
            if (carrier && dist(p.x, p.y, carrier.x, carrier.y) < PLAYER.tackleRange && p.tackleTimer <= 0) {
              p.tackleTimer = PLAYER.tackleCooldown;
              dribbleBall(ball, p);
              ball.lastTouch = teamId;
              G.audio.kick(0.35);
              G.stats.tackles[teamId] = (G.stats.tackles[teamId] || 0) + 1;
            }
          } else {
            moveToward(p, p.anchor.x, p.anchor.y, dt, 0.8, false);
          }
        } else if (p === second.player) {
          p.intent = 'contain';
          const gx = attackingRight ? pitch.left : pitch.right;
          const mx = (ball.x + gx) / 2;
          const my = (ball.y + pitch.cy) / 2;
          moveToward(p, mx, my, dt, speedFactor(p) * 0.9, false);
        } else {
          p.intent = 'mark';
          // Mark the nearest opponent, staying goal-side of them.
          const mark = nearestOf(oppSquad, p.anchor.x, p.anchor.y, 'GK');
          const gx = attackingRight ? pitch.left : pitch.right;
          const mx = mark.player ? (mark.player.x + gx) / 2 : p.anchor.x;
          const my = mark.player ? (mark.player.y + pitch.cy) / 2 : p.anchor.y;
          moveToward(p, mx, my, dt, speedFactor(p) * 0.85, false);
        }
      }
      if (p.intent !== 'press') drainStamina(p, dt, false);
    }
  }

  // Loose ball: the nearest player of either side runs onto it and traps it.
  if (!ball.holder && Math.hypot(ball.vx, ball.vy) < 420 && ball.z === 0) {
    for (const squad of [home, away]) {
      for (const p of squad) {
        if (p.role === 'GK' && dist(p.x, p.y, ball.x, ball.y) > 200) continue;
        if (p.controlled && !G.autopilot) continue;
        const d = dist(p.x, p.y, ball.x, ball.y);
        if (d < 18) {
          dribbleBall(ball, p);
          ball.lastTouch = p.team;
          break;
        }
      }
      if (ball.holder) break;
    }
  }
}

// A human pass: pick the best mate in the direction the player is moving or
// facing, lead them, and kick. Returns the receiver or null.
export function humanPass(G, passer) {
  const mates = G.squads[passer.team];
  const opps = passer.team === 'rt07' ? G.squads[G.awayId] : G.squads.rt07;
  const input = G.input;
  let dx = 0;
  let dy = 0;
  if (input) {
    const ax = input.axis();
    dx = ax.x;
    dy = ax.y;
  }
  if (dx === 0 && dy === 0) {
    dx = Math.cos(passer.facing);
    dy = Math.sin(passer.facing);
  }
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    if (m === passer) continue;
    const d = dist(passer.x, passer.y, m.x, m.y);
    if (d < 30 || d > 640) continue;
    const ang = angleTo(passer.x, passer.y, m.x, m.y);
    const align = Math.cos(ang - Math.atan2(dy, dx));
    const open = openness(m, opps);
    const score = align * 220 + Math.min(open, 220) * 0.5 - d * 0.25 + G.rng() * 10;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  if (!best) return null;
  const ball = G.ball;
  kickBall(ball, best.x + best.vx * 0.3, best.y + best.vy * 0.3, BALL.passSpeed, 0);
  ball.lastTouch = passer.team;
  G.stats.passes[passer.team] = (G.stats.passes[passer.team] || 0) + 1;
  G.audio.kick(0.45);
  return best;
}

// A human shot: power from the charge (0..1), aimed at the far goal with a
// spread that shrinks with power and grows when tired.
export function humanShoot(G, shooter, power) {
  const ball = G.ball;
  const gx = pitch.right;
  const tired = isTired(shooter);
  const spread = (tired ? 120 : 70) * (1.1 - power * 0.5);
  const aimY = pitch.cy + (G.rng() - 0.5) * 2 * spread;
  const loft = power > 0.75 ? 240 + G.rng() * 140 : 40 + power * 80;
  const speed = BALL.maxShotSpeed * (0.45 + power * 0.55) * (tired ? 0.85 : 1);
  kickBall(ball, gx, aimY, speed, loft);
  ball.lastTouch = shooter.team;
  G.stats.shots[shooter.team] = (G.stats.shots[shooter.team] || 0) + 1;
  G.audio.kick(0.6 + power * 0.4);
}
