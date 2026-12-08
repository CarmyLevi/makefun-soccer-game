// Senja Strikers — keyboard and mouse input.
// WASD / arrows move, click or X passes, E plays a through-ball into
// space, Space or right-click shoots toward the mouse, Shift sprints,
// F slide-tackles, Q switches player, 1/2/3 pick the difficulty,
// R restarts, P pauses. The loop polls this; nothing here touches
// the world.

export class Input {
  constructor(canvas, hooks) {
    this.canvas = canvas;
    this.hooks = hooks || {};
    this.keys = new Set();
    this.mouse = { x: 640, y: 360, inside: false };
    this.shootHeld = false;
    this.shootCharge = 0;
    this._onKeyDown = (e) => this.keyDown(e);
    this._onKeyUp = (e) => this.keyUp(e);
    this._onMouseMove = (e) => this.mouseMove(e);
    this._onMouseDown = (e) => this.mouseDown(e);
    this._onMouseUp = (e) => this.mouseUp(e);
    this._onContext = (e) => e.preventDefault();
    this._onBlur = () => {
      this.keys.clear();
      this.shootHeld = false;
    };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    canvas.addEventListener('mousemove', this._onMouseMove);
    canvas.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    canvas.addEventListener('contextmenu', this._onContext);
    window.addEventListener('blur', this._onBlur);
  }

  destroy() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    this.canvas.removeEventListener('mousemove', this._onMouseMove);
    this.canvas.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('mouseup', this._onMouseUp);
    this.canvas.removeEventListener('contextmenu', this._onContext);
    window.removeEventListener('blur', this._onBlur);
  }

  keyDown(e) {
    const k = e.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      e.preventDefault();
    }
    if (e.repeat) {
      this.keys.add(k);
      return;
    }
    this.keys.add(k);
    if (k === 'x') this.hooks.onPass && this.hooks.onPass();
    if (k === 'e') this.hooks.onThrough && this.hooks.onThrough();
    if (k === 'f') this.hooks.onSlide && this.hooks.onSlide();
    if (k === '1' || k === '2' || k === '3') {
      this.hooks.onDifficulty && this.hooks.onDifficulty(Number(k) - 1);
    }
    if (k === ' ') {
      this.shootHeld = true;
      this.shootCharge = 0;
    }
    if (k === 'q') this.hooks.onSwitch && this.hooks.onSwitch();
    if (k === 'r') this.hooks.onRestart && this.hooks.onRestart();
    if (k === 'p') this.hooks.onPause && this.hooks.onPause();
  }

  keyUp(e) {
    const k = e.key.toLowerCase();
    this.keys.delete(k);
    if (k === ' ' && this.shootHeld) {
      this.shootHeld = false;
      const power = 0.35 + Math.min(this.shootCharge, 0.65);
      this.hooks.onShoot && this.hooks.onShoot(this.mouse.x, this.mouse.y, power);
      this.shootCharge = 0;
    }
  }

  mouseMove(e) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouse.x = ((e.clientX - rect.left) / rect.width) * this.canvas.width;
    this.mouse.y = ((e.clientY - rect.top) / rect.height) * this.canvas.height;
    this.mouse.inside = true;
  }

  mouseDown(e) {
    this.mouseMove(e);
    if (e.button === 0) {
      this.hooks.onPass && this.hooks.onPass();
    } else if (e.button === 2) {
      this.shootHeld = true;
      this.shootCharge = 0;
    }
  }

  mouseUp(e) {
    if (e.button === 2 && this.shootHeld) {
      this.shootHeld = false;
      const power = 0.35 + Math.min(this.shootCharge, 0.65);
      this.hooks.onShoot && this.hooks.onShoot(this.mouse.x, this.mouse.y, power);
      this.shootCharge = 0;
    }
  }

  // Called every frame so a held shot keeps charging.
  tick(dt) {
    if (this.shootHeld) {
      this.shootCharge = Math.min(this.shootCharge + dt, 0.65);
    }
  }

  // Normalised movement vector from the held keys.
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) y -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) y += 1;
    if (x !== 0 && y !== 0) {
      const len = Math.sqrt(2);
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  get sprinting() {
    return this.keys.has('shift');
  }

  get charging() {
    return this.shootHeld;
  }

  get chargePower() {
    return 0.35 + Math.min(this.shootCharge, 0.65);
  }
}
