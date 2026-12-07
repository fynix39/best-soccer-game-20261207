// main.js — wiring: the game loop, menu clicks, pause/mute keys, and the
// deterministic screenshot scenes (?shot=cover|menu|penalty|goal&seed=N).
// One job: run the game. Rules live in match.js, painting in render.js.

import { VIEW } from './config.js';
import {
  createGame, update, stageScene, startTournament, startFriendly,
  startShootoutMode, setOpponent, resetMatch,
} from './match.js';
import { createCrowd } from './crowd.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { render, menuButtons, resultButtons } from './render.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.w;
canvas.height = VIEW.h;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seed = parseInt(params.get('seed') || '7', 10) || 7;
const shot = params.get('shot');
const demo = params.get('demo') === '1';
const fastForward = parseFloat(params.get('ff') || '1') || 1;

const G = createGame(seed);
G.crowd = createCrowd(seed);
G.audio = createAudio();
G.input = createInput(canvas);
G.autopilot = demo;

if (shot) {
  stageScene(G, shot);
  // Let a staged scene settle for a few frames (ball trail, crowd wave).
  const settle = shot === 'cover' ? 6 : shot === 'goal' ? 12 : 0;
  for (let i = 0; i < settle; i++) update(G, 1 / 60, null);
  render(ctx, G);
  document.title = `Piala RT 07 — ${shot}`;
} else {
  let last = performance.now();
  let acc = 0;
  const STEP = 1 / 60;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    handleGlobalKeys();
    handleClicks();
    acc += dt * fastForward;
    let n = 0;
    while (acc >= STEP && n < 8) {
      update(G, STEP, G.input);
      acc -= STEP;
      n++;
    }
    if (n === 8) acc = 0;
    G.audio.setExcitement(G.crowdExcite);
    render(ctx, G);
    G.input.consumePresses();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function handleGlobalKeys() {
  const input = G.input;
  if (input.wasPressed('mute')) {
    G.muted = !G.muted;
    G.audio.setMuted(G.muted);
  }
  // Number keys pick a mode on the menu.
  if (G.screen === 'menu') {
    if (input.wasPressed('mode1')) startMode('tournament');
    else if (input.wasPressed('mode2')) startMode('friendly');
    else if (input.wasPressed('mode3')) startMode('shootout');
    else if (input.wasPressed('confirm')) startMode('tournament');
  }
  // Enter on the result screen advances.
  if (G.screen === 'fulltime' && input.wasPressed('confirm')) {
    advanceResult();
  }
  // Any key/click starts the audio context (autoplay policy).
  if (input.anyKey) G.audio.ensure();
}

function handleClicks() {
  const input = G.input;
  if (!input.mouse.clicked) return;
  const { clickX, clickY } = input.mouse;
  if (G.screen === 'menu') {
    for (const b of menuButtons()) {
      if (clickX > b.x && clickX < b.x + b.w && clickY > b.y && clickY < b.y + b.h) {
        startMode(b.id);
        return;
      }
    }
  }
  if (G.screen === 'fulltime') {
    for (const b of resultButtons(G)) {
      if (clickX > b.x && clickX < b.x + b.w && clickY > b.y && clickY < b.y + b.h) {
        advanceResult(b.id);
        return;
      }
    }
  }
}

function startMode(mode) {
  G.audio.ensure();
  G.audio.click();
  if (mode === 'tournament') startTournament(G);
  else if (mode === 'friendly') startFriendly(G, 1);
  else startShootoutMode(G);
}

function advanceResult(buttonId) {
  G.audio.click();
  const r = G.result;
  if (G.mode === 'tournament' && r && r.text.includes('THROUGH')) {
    // Next round: harder opponent, same tournament.
    G.round += 1;
    setOpponent(G, G.round);
    resetMatch(G);
    return;
  }
  if (buttonId === 'menu' || (r && r.text.includes('CHAMPIONS'))) {
    G.screen = 'menu';
    return;
  }
  // Play again: same mode, fresh match.
  if (G.mode === 'tournament') startTournament(G);
  else if (G.mode === 'friendly') startFriendly(G, 1);
  else startShootoutMode(G);
}

// Expose the game for play-testing from the console.
window.__piala = G;
