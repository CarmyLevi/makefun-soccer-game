// Senja Strikers — keyboard and mouse. One job: turn keys and clicks into intents
// (move direction, sprint, aim point, pass, shoot, switch player, restart).
// It never touches the world itself; main.js asks it what the player wants.
export function makeInput(canvas) {
  const keys = new Set();
  const state = {
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    passPressed: false,
    shootPressed: false,
    shootHeld: 0,
    switchPressed: false,
    restartPressed: false,
    startPressed: false,
    pausePressed: false,
  };

  function keyName(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  window.addEventListener('keydown', (e) => {
    const k = keyName(e);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!e.repeat) {
      if (k === 'x' || k === 'c') state.passPressed = true;
      if (k === ' ') state.shootPressed = true;
      if (k === 'q' || k === 'tab') { state.switchPressed = true; e.preventDefault(); }
      if (k === 'r') state.restartPressed = true;
      if (k === 'enter') state.startPressed = true;
      if (k === 'p' || k === 'escape') state.pausePressed = true;
    }
    keys.add(k);
    keys.add(e.key);
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(keyName(e));
    keys.delete(e.key);
  });
  window.addEventListener('blur', () => keys.clear());

  function mousePos(e) {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = ((e.clientX - rect.left) / rect.width) * canvas.width;
    state.mouseY = ((e.clientY - rect.top) / rect.height) * canvas.height;
  }
  canvas.addEventListener('mousemove', mousePos);
  canvas.addEventListener('mousedown', (e) => {
    mousePos(e);
    state.mouseDown = true;
    if (e.button === 0) state.passPressed = true;
    if (e.button === 2) state.shootPressed = true;
  });
  window.addEventListener('mouseup', () => { state.mouseDown = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  function held(...names) {
    return names.some((n) => keys.has(n));
  }

  return {
    state,
    // Movement vector from WASD or arrows, normalized.
    move() {
      let x = 0;
      let y = 0;
      if (held('a', 'ArrowLeft')) x -= 1;
      if (held('d', 'ArrowRight')) x += 1;
      if (held('w', 'ArrowUp')) y -= 1;
      if (held('s', 'ArrowDown')) y += 1;
      const len = Math.hypot(x, y);
      return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
    },
    sprint() {
      return held('Shift', 'ShiftLeft', 'ShiftRight');
    },
    aim(player) {
      // Aim at the mouse when it has moved over the canvas, else where the player faces.
      if (state.mouseX !== 0 || state.mouseY !== 0) {
        return { x: state.mouseX, y: state.mouseY };
      }
      return { x: player.x + Math.cos(player.face) * 120, y: player.y + Math.sin(player.face) * 120 };
    },
    consumePass() {
      const v = state.passPressed;
      state.passPressed = false;
      return v;
    },
    consumeShoot() {
      const v = state.shootPressed;
      state.shootPressed = false;
      return v;
    },
    consumeSwitch() {
      const v = state.switchPressed;
      state.switchPressed = false;
      return v;
    },
    consumeRestart() {
      const v = state.restartPressed;
      state.restartPressed = false;
      return v;
    },
    consumeStart() {
      const v = state.startPressed;
      state.startPressed = false;
      return v;
    },
    consumePause() {
      const v = state.pausePressed;
      state.pausePressed = false;
      return v;
    },
  };
}
