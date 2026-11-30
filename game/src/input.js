// Keyboard and mouse, folded into one intent object per frame: a direction, edge-triggered
// actions, and where the pointer was when it clicked.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: 0, y: 0, inside: false };
    this.clicks = [];

    window.addEventListener('keydown', (event) => {
      const code = event.key.toLowerCase();
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(code)) event.preventDefault();
      if (!this.keys.has(code)) this.pressed.add(code);
      this.keys.add(code);
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.key.toLowerCase());
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
    });
    canvas.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = event.clientX - rect.left;
      this.mouse.y = event.clientY - rect.top;
      this.mouse.inside = true;
    });
    canvas.addEventListener('mouseleave', () => {
      this.mouse.inside = false;
    });
    canvas.addEventListener('mousedown', (event) => {
      if (event.button !== 0) return;
      const rect = canvas.getBoundingClientRect();
      this.clicks.push({ x: event.clientX - rect.left, y: event.clientY - rect.top });
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  poll() {
    const k = this.keys;
    let x = 0;
    let y = 0;
    if (k.has('a') || k.has('arrowleft')) x -= 1;
    if (k.has('d') || k.has('arrowright')) x += 1;
    if (k.has('w') || k.has('arrowup')) y -= 1;
    if (k.has('s') || k.has('arrowdown')) y += 1;

    const click = this.clicks.shift() || null;
    const intent = {
      x,
      y,
      gather: this.pressed.has('e'),
      attack: this.pressed.has(' ') || this.pressed.has('shift'),
      eat: this.pressed.has('f'),
      craftOpen: this.pressed.has('c') || this.pressed.has('q') || this.pressed.has('tab'),
      close: this.pressed.has('escape'),
      craft: this.pressed.has('1') ? 'campfire' : this.pressed.has('2') ? 'wall' : null,
      click,
      start: this.pressed.has('enter') || this.pressed.has(' ') || click !== null,
      restart: this.pressed.has('r'),
      pointer: { ...this.mouse },
    };
    this.pressed.clear();
    return intent;
  }
}
