// input.js — keyboard and mouse state, edge-triggered presses included.
// One job: know what the player is pressing right now. No game logic here.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    pressed: new Set(), // keys pressed since the last consumePresses()
    mouse: { x: 0, y: 0, down: false, clicked: false, clickX: 0, clickY: 0 },
    anyKey: false,
  };

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    KeyJ: 'pass', KeyX: 'pass',
    KeyK: 'shoot', KeyZ: 'shoot',
    Space: 'switch',
    ShiftLeft: 'sprint', ShiftRight: 'sprint',
    KeyP: 'pause', KeyM: 'mute', Enter: 'confirm', Escape: 'back',
    Digit1: 'mode1', Digit2: 'mode2', Digit3: 'mode3',
  };

  function onKey(e, isDown) {
    const action = KEYMAP[e.code];
    if (!action) return;
    if (['up', 'down', 'left', 'right', 'Space'].includes(action) || e.code.startsWith('Arrow')) {
      e.preventDefault();
    }
    if (isDown) {
      if (!input.keys.has(action)) input.pressed.add(action);
      input.keys.add(action);
    } else {
      input.keys.delete(action);
    }
    input.anyKey = true;
  }

  window.addEventListener('keydown', (e) => onKey(e, true));
  window.addEventListener('keyup', (e) => onKey(e, false));
  window.addEventListener('blur', () => { input.keys.clear(); });

  function toLocal(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }
  canvas.addEventListener('mousemove', (e) => {
    const p = toLocal(e);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toLocal(e);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.down = true;
    input.mouse.clicked = true;
    input.mouse.clickX = p.x;
    input.mouse.clickY = p.y;
    input.anyKey = true;
  });
  window.addEventListener('mouseup', () => { input.mouse.down = false; });

  input.axis = () => {
    let x = 0;
    let y = 0;
    if (input.keys.has('left')) x -= 1;
    if (input.keys.has('right')) x += 1;
    if (input.keys.has('up')) y -= 1;
    if (input.keys.has('down')) y += 1;
    if (x !== 0 && y !== 0) { x *= 0.7071; y *= 0.7071; }
    return { x, y };
  };

  input.down = (action) => input.keys.has(action);

  // True once per physical press; call once a frame after reading.
  input.wasPressed = (action) => input.pressed.has(action);

  input.consumePresses = () => {
    input.pressed.clear();
    input.mouse.clicked = false;
  };

  return input;
}
