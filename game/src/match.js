// match.js — the match itself: screens, clock, goals, restarts, tournament,
// penalties, and the human player's moment-to-moment actions.
// One job: the rules and flow of Piala RT 07. Drawing lives in render.js,
// player brains in ai.js, the ball in ball.js.

import { HALF_SECONDS, HOME_TEAM, OPPONENTS, ROUNDS, PENALTY_KICKS, PLAYER } from './config.js';
import { pitch, crossedGoalLine } from './pitch.js';
import { createBall, kickBall, dribbleBall, updateBall } from './ball.js';
import { createSquad, resetSquadPositions, moveToward, integratePlayer, drainStamina, speedFactor, isTired } from './players.js';
import { updateAI, humanPass, humanShoot } from './ai.js';
import { makeRng, clamp, dist } from './rng.js';

export function createGame(seed = 7) {
  const rng = makeRng(seed);
  const G = {
    seed,
    rng,
    time: 0,
    screen: 'menu', // menu | playing | goal | restart | halftime | fulltime | penalty | over
    mode: 'tournament', // tournament | friendly | shootout
    round: 0, // tournament round index 0..2
    awayId: OPPONENTS[0].id,
    difficulty: OPPONENTS[0],
    squads: {},
    ball: createBall(),
    score: { rt07: 0, away: 0 },
    clockSec: 0, // seconds of real play elapsed in the match
    half: 1,
    screenTimer: 0,
    banner: null, // { text, sub, t, dur }
    message: null, // small restart label { text, t }
    stats: { shots: {}, passes: {}, tackles: {} },
    crowdExcite: 0.25,
    confetti: [],
    shake: 0,
    controlled: null,
    shotCharge: 0,
    charging: false,
    lastTouchTeam: 'rt07',
    penalty: null,
    result: null, // { text, sub } for full-time / tournament-over screens
    paused: false,
    protectUntil: 0, // no tackles until this game-time (after kick-offs/restarts)
    lastShotAt: {},
    autopilot: false,
    muted: false,
    audio: null, // set by main.js
    input: null, // set by main.js
    menuSel: 0,
    flash: 0,
  };
  G.squads.rt07 = createSquad(HOME_TEAM, true, rng);
  G.squads[G.awayId] = createSquad(OPPONENTS[0], false, rng);
  return G;
}

export function teamOf(G, id) {
  return id === 'rt07' ? HOME_TEAM : OPPONENTS.find((o) => o.id === id);
}

export function setOpponent(G, index) {
  const opp = OPPONENTS[index];
  G.awayId = opp.id;
  G.difficulty = opp;
  G.squads[opp.id] = createSquad(opp, false, G.rng);
}

export function resetMatch(G) {
  G.score = { rt07: 0, away: 0 };
  G.clockSec = 0;
  G.half = 1;
  G.stats = { shots: {}, passes: {}, tackles: {} };
  G.ball = createBall();
  G.penalty = null;
  G.result = null;
  G.banner = null;
  G.message = null;
  G.confetti = [];
  G.crowdExcite = 0.25;
  G.shotCharge = 0;
  G.charging = false;
  resetSquadPositions(G.squads.rt07, true);
  resetSquadPositions(G.squads[G.awayId], false);
  kickoff(G, 'rt07');
}

export function kickoff(G, teamWithBall) {
  const squad = G.squads[teamWithBall];
  const fw = squad.find((p) => p.role === 'FW');
  const mf = squad.find((p) => p.role === 'MF');
  resetSquadPositions(G.squads.rt07, true);
  resetSquadPositions(G.squads[G.awayId], false);
  G.ball = createBall();
  G.ball.x = pitch.cx;
  G.ball.y = pitch.cy;
  G.ball.lastTouch = teamWithBall;
  fw.x = pitch.cx - 18;
  fw.y = pitch.cy;
  mf.x = pitch.cx - 60;
  mf.y = pitch.cy + 40;
  dribbleBall(G.ball, fw);
  G.lastTouchTeam = teamWithBall;
  G.protectUntil = G.time + 1.0; // the kick-off taker gets a yard of space
  pickControlled(G);
  G.screen = 'playing';
}

export function startTournament(G) {
  G.mode = 'tournament';
  G.round = 0;
  setOpponent(G, 0);
  resetMatch(G);
}

export function startFriendly(G, oppIndex = 1) {
  G.mode = 'friendly';
  setOpponent(G, oppIndex);
  resetMatch(G);
}

export function startShootoutMode(G) {
  G.mode = 'shootout';
  setOpponent(G, 2);
  startPenalties(G, 'rt07');
}

export function pickControlled(G) {
  const mates = G.squads.rt07;
  const ball = G.ball;
  let best = mates[0];
  let bd = Infinity;
  for (const p of mates) {
    if (p.role === 'GK') continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bd) { bd = d; best = p; }
  }
  // Prefer the ball carrier when we have it.
  if (ball.holder && ball.holder.team === 'rt07') best = ball.holder;
  for (const p of mates) p.controlled = false;
  best.controlled = true;
  G.controlled = best;
}

export function cycleControlled(G) {
  const mates = G.squads.rt07.filter((p) => p.role !== 'GK');
  const idx = mates.indexOf(G.controlled);
  const next = mates[(idx + 1) % mates.length];
  for (const p of mates) p.controlled = false;
  next.controlled = true;
  G.controlled = next;
}

function showBanner(G, text, sub, dur = 2.4) {
  G.banner = { text, sub, t: 0, dur };
}

function burstConfetti(G, n, x, y) {
  const colors = ['#ff7a1a', '#fde047', '#ffffff', '#2563eb', '#16a34a'];
  for (let i = 0; i < n; i++) {
    G.confetti.push({
      x: x + (G.rng() - 0.5) * 260,
      y: y + (G.rng() - 0.5) * 60,
      vx: (G.rng() - 0.5) * 160,
      vy: 40 + G.rng() * 160,
      color: colors[i % colors.length],
      size: 4 + G.rng() * 5,
      rot: G.rng() * Math.PI,
      vr: (G.rng() - 0.5) * 8,
      life: 1.6 + G.rng() * 0.8,
    });
  }
}

function onGoal(G, scoringTeam) {
  const scorer = scoringTeam === 'rt07' ? 'RT 07' : teamOf(G, G.awayId).name;
  if (scoringTeam === 'rt07') G.score.rt07 += 1;
  else G.score.away += 1;
  G.crowdExcite = 1;
  G.shake = 10;
  G.flash = 0.35;
  const gx = scoringTeam === 'rt07' ? pitch.right : pitch.left;
  burstConfetti(G, 130, gx, pitch.cy);
  G.conceded = scoringTeam === 'rt07' ? G.awayId : 'rt07';
  showBanner(G, 'GOAL!', `${scorer} scores — ${G.score.rt07} : ${G.score.away}`, 2.6);
  G.audio.goal();
  G.screen = 'goal';
  G.screenTimer = 0;
}

function restartBall(G, kind, teamId, x, y) {
  // kind: throw-in | corner | goal-kick. Ball placed, nearest player takes it.
  G.ball = createBall();
  G.ball.x = x;
  G.ball.y = y;
  G.ball.lastTouch = teamId;
  const squad = G.squads[teamId];
  // The taker is the nearest outfield player — never the keeper, who would
  // be swarmed the instant the ball is placed at his feet.
  let best = squad.find((p) => p.role !== 'GK');
  let bd = Infinity;
  for (const p of squad) {
    if (p.role === 'GK') continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bd) { bd = d; best = p; }
  }
  G.protectUntil = G.time + 1.2; // the taker gets a yard of space
  best.x = x;
  best.y = y;
  best.vx = 0;
  best.vy = 0;
  dribbleBall(G.ball, best);
  const label = kind === 'throw-in' ? 'THROW-IN' : kind === 'corner' ? 'CORNER' : 'GOAL KICK';
  G.message = { text: `${label} — ${teamOf(G, teamId).name}`, t: 0 };
  G.screen = 'restart';
  G.screenTimer = 0;
  pickControlled(G);
}

function checkOutOfBounds(G) {
  const b = G.ball;
  if (b.holder) return;
  if (b.z > 0) return;
  // Goal?
  const g = crossedGoalLine(b.x, b.y);
  if (g !== 0) {
    onGoal(G, g === 1 ? 'rt07' : G.awayId);
    return;
  }
  // Behind the goal line, outside the mouth: corner or goal kick.
  if (b.x < pitch.left - 4 || b.x > pitch.right + 4) {
    const attackingRight = b.x > pitch.right;
    const last = b.lastTouch;
    const attackingTeam = attackingRight ? 'rt07' : G.awayId;
    const defendingTeam = attackingRight ? G.awayId : 'rt07';
    if (last === attackingTeam) {
      // Attacker touched it last: goal kick for the defence.
      restartBall(G, 'goal-kick', defendingTeam,
        attackingRight ? pitch.right - 130 : pitch.left + 130,
        pitch.cy + (b.y > pitch.cy ? 60 : -60));
    } else {
      // Defender touched it last: corner for the attack.
      restartBall(G, 'corner', attackingTeam,
        attackingRight ? pitch.right - 40 : pitch.left + 40,
        b.y > pitch.cy ? pitch.bottom - 30 : pitch.top + 30);
    }
    return;
  }
  // Over a touchline: throw-in to the other side.
  if (b.y < pitch.top - 4 || b.y > pitch.bottom + 4) {
    const other = b.lastTouch === 'rt07' ? G.awayId : 'rt07';
    restartBall(G, 'throw-in', other,
      clamp(b.x, pitch.left + 60, pitch.right - 60),
      b.y < pitch.top ? pitch.top + 30 : pitch.bottom - 30);
  }
}

export function matchClockText(G) {
  const total = G.clockSec;
  const minutes = Math.floor(total * 0.5); // 180 real seconds = 90 match minutes
  const mm = String(minutes).padStart(2, '0');
  const ss = String(Math.floor((total % 2) * 30)).padStart(2, '0');
  return `${mm}:${ss}`;
}

function endHalf(G) {
  if (G.half === 1) {
    G.half = 2;
    showBanner(G, 'HALF-TIME', `${G.score.rt07} : ${G.score.away} — second half coming up`, 2.6);
    G.screen = 'halftime';
    G.screenTimer = 0;
    G.audio.whistle(2);
  } else {
    endMatch(G);
  }
}

function endMatch(G) {
  G.audio.whistle(3);
  const home = G.score.rt07;
  const away = G.score.away;
  if (G.mode === 'shootout') {
    G.result = { text: home > away ? 'RT 07 WIN THE SHOOTOUT!' : 'RT 07 LOSE THE SHOOTOUT', sub: `${home} : ${away} on penalties` };
    G.screen = 'fulltime';
    G.screenTimer = 0;
    return;
  }
  if (home === away) {
    if (G.mode === 'tournament' || G.mode === 'friendly') {
      startPenalties(G, 'rt07');
      return;
    }
  }
  const won = home > away;
  if (G.mode === 'tournament') {
    if (won) {
      if (G.round >= 2) {
        G.result = { text: 'CHAMPIONS! PIALA RT 07 IS OURS!', sub: `Final: RT 07 ${home} : ${away} ${teamOf(G, G.awayId).name} — the village erupts` };
        G.crowdExcite = 1;
        burstConfetti(G, 220, pitch.cx, pitch.cy);
        G.screen = 'fulltime';
      } else {
        G.result = { text: 'THROUGH TO THE NEXT ROUND!', sub: `RT 07 ${home} : ${away} ${teamOf(G, G.awayId).name} — ${ROUNDS[G.round + 1].label} awaits` };
        G.screen = 'fulltime';
      }
    } else {
      G.result = { text: 'KNOCKED OUT OF PIALA RT 07', sub: `RT 07 ${home} : ${away} ${teamOf(G, G.awayId).name} — the cup dream ends here` };
      G.screen = 'fulltime';
    }
  } else {
    G.result = {
      text: won ? 'FULL-TIME — RT 07 WIN!' : home === away ? 'FULL-TIME — A DRAW' : 'FULL-TIME — RT 07 LOSE',
      sub: `RT 07 ${home} : ${away} ${teamOf(G, G.awayId).name}`,
    };
    G.screen = 'fulltime';
  }
  G.screenTimer = 0;
}

// ---------- Penalty shootout ----------
export function startPenalties(G, firstKicker) {
  G.screen = 'penalty';
  G.screenTimer = 0;
  G.penalty = {
    kicks: [], // { team, scored }
    round: 1,
    kicker: firstKicker, // team taking the current kick
    phase: 'aim', // aim | flight | done
    aimX: 0.5, // 0..1 across the goal mouth
    aimY: 0.35, // 0..1 down the goal
    power: 0,
    powerDir: 1,
    keeperDive: 0, // -1 left, 0 stay, 1 right (in goal-relative terms)
    keeperX: 0,
    resultText: null,
    resultT: 0,
  };
  showBanner(G, 'PENALTY SHOOTOUT', 'Five kicks each — the cup is decided here', 2.2);
}

function penaltyScore(G, team) {
  return G.penalty.kicks.filter((k) => k.team === team && k.scored).length;
}

function penaltyTaken(G, team) {
  return G.penalty.kicks.filter((k) => k.team === team).length;
}

function penaltyDecided(G) {
  const hs = penaltyScore(G, 'rt07');
  const as = penaltyScore(G, G.awayId);
  const ht = penaltyTaken(G, 'rt07');
  const at = penaltyTaken(G, G.awayId);
  if (ht >= PENALTY_KICKS && at >= PENALTY_KICKS) {
    if (hs !== as) return hs > as ? 'rt07' : G.awayId;
    return null; // sudden death continues
  }
  if (ht === PENALTY_KICKS && hs < as) return G.awayId;
  if (at === PENALTY_KICKS && as < hs) return 'rt07';
  if (ht >= PENALTY_KICKS && as + (PENALTY_KICKS - at) < hs) return 'rt07';
  if (at >= PENALTY_KICKS && hs + (PENALTY_KICKS - ht) < as) return G.awayId;
  return null;
}

export function takePenaltyKick(G) {
  const pen = G.penalty;
  const kickerTeam = pen.kicker;
  const isHome = kickerTeam === 'rt07';
  // Keeper guesses a side; a well-placed kick beats a wrong guess.
  const r = G.rng();
  let dive;
  if (r < 0.3) dive = 0;
  else if (r < 0.65) dive = pen.aimX < 0.5 ? -1 : 1; // guesses the right side sometimes
  else dive = pen.aimX < 0.5 ? 1 : -1;
  pen.keeperDive = dive;
  const aimSide = pen.aimX < 0.35 ? -1 : pen.aimX > 0.65 ? 1 : 0;
  const cornered = Math.abs(pen.aimX - 0.5) > 0.3 || pen.aimY < 0.25;
  let scored;
  if (dive === aimSide && !cornered) scored = G.rng() < 0.25; // keeper got there
  else if (dive === aimSide && cornered) scored = G.rng() < 0.6;
  else scored = G.rng() < 0.94;
  // A wild miss if the player aimed too close to the edge with full power.
  if ((pen.aimX < 0.06 || pen.aimX > 0.94 || pen.aimY < 0.05) && pen.power > 0.85) {
    scored = false;
  }
  pen.kicks.push({ team: kickerTeam, scored });
  pen.phase = 'flight';
  pen.resultText = scored ? 'SCORED!' : dive === aimSide ? 'SAVED!' : 'OFF TARGET!';
  pen.resultT = 0;
  if (scored) {
    G.crowdExcite = 1;
    burstConfetti(G, 60, isHome ? pitch.right : pitch.left, pitch.cy);
    G.audio.goal();
    if (isHome) G.score.rt07 += 1;
    else G.score.away += 1;
  } else {
    G.audio.kick(0.8);
  }
  G.shake = 6;
}

function advancePenalty(G) {
  const pen = G.penalty;
  const winner = penaltyDecided(G);
  if (winner) {
    const won = winner === 'rt07';
    if (G.mode === 'tournament') {
      if (won && G.round >= 2) {
        G.result = { text: 'CHAMPIONS! WON ON PENALTIES!', sub: `RT 07 win the shootout ${penaltyScore(G, 'rt07')} : ${penaltyScore(G, G.awayId)} — Piala RT 07 is ours!` };
      } else if (won) {
        G.result = { text: 'THROUGH ON PENALTIES!', sub: `RT 07 win the shootout ${penaltyScore(G, 'rt07')} : ${penaltyScore(G, G.awayId)} — ${ROUNDS[G.round + 1].label} awaits` };
      } else {
        G.result = { text: 'KNOCKED OUT ON PENALTIES', sub: `RT 07 lose the shootout ${penaltyScore(G, 'rt07')} : ${penaltyScore(G, G.awayId)}` };
      }
    } else {
      G.result = {
        text: won ? 'RT 07 WIN THE SHOOTOUT!' : 'RT 07 LOSE THE SHOOTOUT',
        sub: `Penalties ${penaltyScore(G, 'rt07')} : ${penaltyScore(G, G.awayId)}`,
      };
    }
    G.screen = 'fulltime';
    G.screenTimer = 0;
    G.crowdExcite = won ? 1 : 0.2;
    return;
  }
  pen.kicker = pen.kicker === 'rt07' ? G.awayId : 'rt07';
  pen.phase = 'aim';
  pen.aimX = 0.5;
  pen.aimY = 0.35;
  pen.power = 0;
  pen.powerDir = 1;
  pen.keeperDive = 0;
  pen.resultText = null;
}

function updatePenalty(G, dt, input) {
  const pen = G.penalty;
  if (!pen) return;
  if (pen.phase === 'aim') {
    // Aim with the mouse or arrow keys; power oscillates until the kick.
    if (input) {
      const ax = input.axis();
      pen.aimX = clamp(pen.aimX + ax.x * dt * 0.9, 0.02, 0.98);
      pen.aimY = clamp(pen.aimY + ax.y * dt * 0.7, 0.04, 0.9);
    }
    pen.power += pen.powerDir * dt * 1.4;
    if (pen.power > 1) { pen.power = 1; pen.powerDir = -1; }
    if (pen.power < 0) { pen.power = 0; pen.powerDir = 1; }
    // The AI takes its own kicks.
    if (pen.kicker !== 'rt07' || G.autopilot) {
      pen.aimX = 0.15 + G.rng() * 0.7;
      pen.aimY = 0.1 + G.rng() * 0.5;
      pen.power = 0.6 + G.rng() * 0.35;
      takePenaltyKick(G);
      return;
    }
    if (input && (input.wasPressed('shoot') || input.mouse.clicked)) {
      takePenaltyKick(G);
    }
  } else if (pen.phase === 'flight') {
    pen.resultT += dt;
    pen.keeperX += pen.keeperDive * dt * 260;
    if (pen.resultT > 1.5) advancePenalty(G);
  }
}

// ---------- Human control during open play ----------
function updateHuman(G, dt, input) {
  const p = G.controlled;
  if (!p) return;
  const ball = G.ball;
  const ax = input.axis();
  const sprinting = input.down('sprint') && p.stamina > 1 && (ax.x !== 0 || ax.y !== 0);
  const tired = isTired(p);
  const speedMul = speedFactor(p) * (ball.holder === p ? 0.88 : 1);
  if (ax.x !== 0 || ax.y !== 0) {
    const top = (sprinting ? PLAYER.sprintSpeed : PLAYER.maxSpeed) * speedMul;
    p.vx += ax.x * PLAYER.accel * dt;
    p.vy += ax.y * PLAYER.accel * dt;
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > top) { p.vx = (p.vx / sp) * top; p.vy = (p.vy / sp) * top; }
    p.facing = Math.atan2(ax.y, ax.x);
  }
  drainStamina(p, dt, sprinting);
  p.sprinting = sprinting;

  if (ball.holder === p) {
    dribbleBall(ball, p);
    if (input.wasPressed('pass')) {
      const recv = humanPass(G, p);
      if (recv) G.stats.passes.rt07 = (G.stats.passes.rt07 || 0) + 1;
    }
    if (input.down('shoot')) {
      G.charging = true;
      G.shotCharge = clamp(G.shotCharge + dt / 0.7, 0, 1);
    } else if (G.charging) {
      humanShoot(G, p, Math.max(0.25, G.shotCharge));
      G.charging = false;
      G.shotCharge = 0;
    }
  } else {
    G.charging = false;
    G.shotCharge = 0;
    // Off the ball: Space switches man; a tackle happens by running into the carrier.
    if (input.wasPressed('switch')) cycleControlled(G);
    const carrier = ball.holder;
    if (carrier && carrier.team !== 'rt07' && p.tackleTimer <= 0 &&
        G.time >= (G.protectUntil || 0) &&
        dist(p.x, p.y, carrier.x, carrier.y) < PLAYER.tackleRange + 6) {
      p.tackleTimer = PLAYER.tackleCooldown;
      dribbleBall(ball, p);
      ball.lastTouch = 'rt07';
      G.audio.kick(0.35);
      G.stats.tackles.rt07 = (G.stats.tackles.rt07 || 0) + 1;
    }
  }
}

function updateConfetti(G, dt) {
  for (const c of G.confetti) {
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vy += 60 * dt;
    c.rot += c.vr * dt;
    c.life -= dt;
  }
  G.confetti = G.confetti.filter((c) => c.life > 0 && c.y < 720);
}

// ---------- Main update ----------
export function update(G, dt, input) {
  G.time += dt;
  if (G.banner) {
    G.banner.t += dt;
    if (G.banner.t > G.banner.dur) G.banner = null;
  }
  if (G.message) {
    G.message.t += dt;
    if (G.message.t > 1.6) G.message = null;
  }
  if (G.flash > 0) G.flash -= dt;
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 26);
  G.crowdExcite = Math.max(0.18, G.crowdExcite - dt * 0.12);
  updateConfetti(G, dt);

  if (G.screen === 'menu') return;
  if (G.screen === 'penalty') {
    updatePenalty(G, dt, input);
    return;
  }
  if (G.screen === 'fulltime' || G.screen === 'over') return;

  if (input && input.wasPressed('pause') && (G.screen === 'playing' || G.paused)) {
    G.paused = !G.paused;
  }
  if (G.paused) return;

  if (G.screen === 'goal' || G.screen === 'restart' || G.screen === 'halftime') {
    G.screenTimer += dt;
    const wait = G.screen === 'goal' ? 2.6 : G.screen === 'restart' ? 1.1 : 2.8;
    if (G.screenTimer >= wait) {
      if (G.screen === 'goal') kickoff(G, G.conceded || G.awayId);
      else if (G.screen === 'restart') G.screen = 'playing';
      else if (G.screen === 'halftime') {
        kickoff(G, G.awayId);
        showBanner(G, 'SECOND HALF', '45 minutes to decide it', 2.0);
      }
    }
    // Players still drift home during breaks; the ball dies where it is.
    for (const squad of Object.values(G.squads)) {
      for (const p of squad) integratePlayer(p, dt);
    }
    if (!G.ball.holder) {
      const damp = Math.pow(0.02, dt);
      G.ball.vx *= damp;
      G.ball.vy *= damp;
    }
    updateBall(G.ball, dt);
    return;
  }

  if (G.screen !== 'playing') return;

  // The clock runs only in open play.
  G.clockSec += dt;
  if (G.clockSec >= HALF_SECONDS * 2) {
    endMatch(G);
    return;
  }
  if (G.half === 1 && G.clockSec >= HALF_SECONDS) {
    endHalf(G);
    return;
  }

  if (input) updateHuman(G, dt, input);
  updateAI(G, dt);

  // Autopilot: the human side is driven by the same AI (used for testing).
  if (G.autopilot && G.controlled) {
    G.controlled.controlled = false;
    G.controlled = null;
  }

  for (const squad of Object.values(G.squads)) {
    for (const p of squad) integratePlayer(p, dt);
  }
  if (G.ball.holder) dribbleBall(G.ball, G.ball.holder);
  updateBall(G.ball, dt);

  // A loose ball near a player is trapped (also covers the human side).
  if (!G.ball.holder && G.ball.z === 0 && Math.hypot(G.ball.vx, G.ball.vy) < 200) {
    for (const squad of Object.values(G.squads)) {
      for (const p of squad) {
        if (dist(p.x, p.y, G.ball.x, G.ball.y) < 17) {
          dribbleBall(G.ball, p);
          G.ball.lastTouch = p.team;
          break;
        }
      }
      if (G.ball.holder) break;
    }
  }

  checkOutOfBounds(G);

  // Possession changed: hand control to the teammate nearest the ball.
  if (G.ball.holder && G.ball.holder.team === 'rt07' && G.controlled !== G.ball.holder && !G.autopilot) {
    pickControlled(G);
  }
}

// ---------- Screenshot staging ----------
// Deterministic scenes for the screenshots: real game state, staged on load.
// The game is fully playable from each of these states; staging only picks
// the starting positions, score, and clock.
export function stageScene(G, name) {
  if (name === 'menu') {
    G.screen = 'menu';
    return;
  }
  if (name === 'penalty') {
    startShootoutMode(G);
    G.penalty.kicks = [
      { team: 'rt07', scored: true },
      { team: G.awayId, scored: true },
      { team: 'rt07', scored: false },
      { team: G.awayId, scored: true },
      { team: 'rt07', scored: true },
    ];
    G.penalty.kicker = 'rt07';
    G.score = { rt07: 2, away: 2 };
    G.penalty.aimX = 0.82;
    G.penalty.aimY = 0.18;
    G.penalty.power = 0.72;
    G.screen = 'penalty';
    return;
  }
  if (name === 'goal') {
    startTournament(G);
    G.score = { rt07: 1, away: 0 };
    G.clockSec = 118.7; // 59:21 on the clock
    G.half = 2;
    onGoal(G, 'rt07'); // replays the celebration: banner, confetti, crowd
    // The ball rests in the net where the goal was scored.
    G.ball.x = pitch.right + 8;
    G.ball.y = pitch.cy + 12;
    G.ball.vx = 0;
    G.ball.vy = 0;
    G.ball.z = 0;
    return;
  }
  // cover: a live attack, ball rising toward the far goal, score 1:0, 67:23.
  startTournament(G);
  G.score = { rt07: 1, away: 0 };
  G.clockSec = 134.8; // 67:23
  G.half = 2;
  const home = G.squads.rt07;
  const away = G.squads[G.awayId];
  const at = (p, x, y) => { p.x = x; p.y = y; p.vx = 0; p.vy = 0; };
  at(home[4], 1010, 330); // FW about to shoot
  at(home[3], 930, 440); // MF arriving late in the box
  at(home[1], 860, 240); // DF pushing up
  at(home[2], 700, 500);
  at(home[0], 120, 360); // GK
  at(away[0], 1160, 330); // keeper set
  at(away[1], 1075, 255); // DF closing down
  at(away[2], 1060, 430);
  at(away[3], 940, 320); // MF tracking back
  at(away[4], 820, 390);
  const ball = G.ball;
  ball.x = 1030;
  ball.y = 322;
  ball.z = 26;
  ball.vz = 90;
  ball.vx = 520;
  ball.vy = -30;
  ball.holder = null;
  ball.lastTouch = 'rt07';
  ball.trail = [
    { x: 1000, y: 326, z: 18 }, { x: 970, y: 330, z: 10 }, { x: 940, y: 333, z: 4 },
    { x: 915, y: 335, z: 0 }, { x: 895, y: 336, z: 0 },
  ];
  home[4].facing = -0.12;
  home[4].controlled = true;
  for (const p of home) p.controlled = p === home[4];
  G.controlled = home[4];
  G.crowdExcite = 0.65;
  G.screen = 'playing';
}
