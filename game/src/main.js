// The frame loop and the wiring: create the island, take input, run one tick of rules, then
// draw the world and the HUD. Also owns the camera, the effects list and the strike.

import { World, TILE, WORLD_TILES } from './world.js';
import { Player } from './player.js';
import { Input } from './input.js';
import { drawScene } from './render.js';
import { drawHud } from './hud.js';
import { gather, nearestGatherable, craft, nearestCampfire, updateStructures, RECIPES } from './craft.js';
import { Creatures } from './creatures.js';
import { setupShot } from './shots.js';
import { mulberry32 } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', { alpha: false });
const statusLine = document.getElementById('status');

const view = { w: window.innerWidth, h: window.innerHeight, dpr: 1 };

function resize() {
  view.dpr = Math.min(2, window.devicePixelRatio || 1);
  view.w = Math.max(640, window.innerWidth);
  view.h = Math.max(360, window.innerHeight);
  canvas.width = Math.round(view.w * view.dpr);
  canvas.height = Math.round(view.h * view.dpr);
  canvas.style.width = `${view.w}px`;
  canvas.style.height = `${view.h}px`;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function createGame(seed = 7) {
  const world = new World(seed);
  const player = new Player(world.spawn.x, world.spawn.y);
  const game = {
    seed,
    world,
    player,
    creatures: new Creatures(),
    structures: [],
    effects: [],
    camera: { x: 0, y: 0 },
    camLocked: false,
    viewW: view.w,
    viewH: view.h,
    animTime: 0,
    elapsed: 0,
    shake: 0,
    target: null,
    frozen: false,
    darkCanvas: null,
    rng: mulberry32((seed * 7919 + 17) >>> 0),
    stats: { kills: 0 },
    ui: {
      mode: 'title',
      craftOpen: false,
      craftRects: [],
      flash: null,
      craftPulse: 0,
    },
  };

  game.canStand = function canStand(x, y, r) {
    if (!this.world.walkableCircle(x, y, r)) return false;
    if (this.world.propBlocked(x, y, r)) return false;
    for (const s of this.structures) {
      const solid = s.type === 'wall' ? 15 : 10;
      if (Math.hypot(s.x - x, s.y - y) < r + solid) return false;
    }
    return true;
  };

  game.creatureCanStand = function creatureCanStand(x, y, r) {
    if (!this.world.walkableCircle(x, y, r)) return false;
    for (const s of this.structures) {
      if (s.type !== 'wall') continue;
      if (Math.hypot(s.x - x, s.y - y) < r + 14) return false;
    }
    return true;
  };

  game.nearCampfire = function nearCampfire(x, y, range) {
    for (const s of this.structures) {
      if (s.type !== 'fire') continue;
      if (Math.hypot(s.x - x, s.y - y) < range) return true;
    }
    return false;
  };

  game.nearestCampfire = function nearestFire(x, y) {
    return nearestCampfire(this, x, y);
  };

  game.floatText = function floatText(x, y, str, color = '#ffffff', life = 1.1, size = 15) {
    this.effects.push({ kind: 'text', x, y, text: str, color, life, maxLife: life, size });
    if (this.effects.length > 120) this.effects.shift();
  };

  game.burst = function burst(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const a = this.rng() * Math.PI * 2;
      const sp = 30 + this.rng() * 90;
      this.effects.push({
        kind: 'chunk',
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 30,
        life: 0.4 + this.rng() * 0.4,
        maxLife: 0.8,
        size: 1.6 + this.rng() * 2.6,
        color,
      });
    }
  };

  game.spawnCrab = function spawnCrab(x, y) {
    return this.creatures.spawn(x, y, this.rng);
  };

  game.playerAttack = function playerAttack() {
    const p = this.player;
    if (p.attackCd > 0) return false;
    p.attackCd = 0.36;
    p.attackAnim = 0.24;
    let hits = 0;
    for (const crab of this.creatures.list) {
      const dx = crab.x - p.x;
      const dy = crab.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 68 + crab.r) continue;
      const ang = Math.atan2(dy, dx);
      let diff = Math.abs((((ang - p.facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI));
      if (diff > 1.25) continue;
      hits++;
      crab.hp -= 26;
      crab.flash = 0.22;
      crab.aggro = 1;
      const nx = crab.x + Math.cos(ang) * 20;
      const ny = crab.y + Math.sin(ang) * 20;
      if (this.creatureCanStand(nx, ny, crab.r)) {
        crab.x = nx;
        crab.y = ny;
      }
      this.burst(crab.x, crab.y - 8, '#ffb06a', 7);
      this.floatText(crab.x, crab.y - 32, '-26', '#ffe1a8', 0.7);
      if (crab.hp <= 0) {
        crab.dead = true;
        this.stats.kills++;
        p.addItem('food', 1);
        this.floatText(crab.x, crab.y - 36, '+1 FOOD', '#ff8a9e', 1.15);
        this.burst(crab.x, crab.y - 6, '#5a3d70', 18);
      }
    }
    if (hits === 0) {
      this.burst(p.x + Math.cos(p.facing) * 46, p.y + Math.sin(p.facing) * 46, 'rgba(255, 246, 225, 0.55)', 3);
    }
    return true;
  };

  game.updateCamera = function updateCamera(dt) {
    if (this.camLocked) return;
    const worldW = WORLD_TILES * TILE;
    const tx = clamp(this.player.x - this.viewW / 2, 0, Math.max(0, worldW - this.viewW));
    const ty = clamp(this.player.y - this.viewH / 2, 0, Math.max(0, worldW - this.viewH));
    const k = Math.min(1, dt * 6.5);
    this.camera.x += (tx - this.camera.x) * k;
    this.camera.y += (ty - this.camera.y) * k;
  };

  game.snapCamera = function snapCamera() {
    this.camera.x = clamp(this.player.x - this.viewW / 2, 0, Math.max(0, WORLD_TILES * TILE - this.viewW));
    this.camera.y = clamp(this.player.y - this.viewH / 2, 0, Math.max(0, WORLD_TILES * TILE - this.viewH));
  };

  game.updateEffects = function updateEffects(dt) {
    for (const e of this.effects) {
      e.life -= dt;
      if (e.kind === 'chunk') {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.vy += 150 * dt;
        e.vx *= 0.96;
      }
    }
    this.effects = this.effects.filter((e) => e.life > 0);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt);
    if (this.ui.flash) {
      this.ui.flash.t -= dt;
      if (this.ui.flash.t <= 0) this.ui.flash = null;
    }
  };

  game.tick = function tick(dt, rawIntent) {
    if (this.frozen) return;
    const intent = rawIntent || {};
    const p = this.player;
    this.elapsed += dt;
    if (this.ui.mode === 'dead') return;

    if (intent.close) this.ui.craftOpen = false;
    if (intent.craftOpen) this.ui.craftOpen = !this.ui.craftOpen;
    if (intent.craft && this.ui.craftOpen) {
      craft(this, intent.craft);
    }
    if (intent.eat) p.eat(this);

    p.update(dt, intent, this);
    if (intent.gather) gather(this);

    if (intent.click) {
      const wx = intent.click.x + this.camera.x;
      const wy = intent.click.y + this.camera.y;
      const dist = Math.hypot(wx - p.x, wy - p.y);
      const near = nearestGatherable(this, Math.max(58, dist + 20));
      if (near !== null && dist < 130) gather(this);
      else {
        p.facing = Math.atan2(wy - p.y, wx - p.x);
        this.playerAttack();
      }
    }
    if (intent.attack) this.playerAttack();

    this.creatures.update(this, dt);
    updateStructures(this, dt);
    this.world.update(dt);
    this.updateEffects(dt);
    this.updateCamera(dt);
    this.target = nearestGatherable(this, 60);
    if (p.hp <= 0) {
      p.hp = 0;
      this.ui.mode = 'dead';
      this.ui.craftOpen = false;
      this.shake = 0.5;
    }
  };

  return game;
}

function restart(game) {
  const world = new World(game.seed);
  const player = new Player(world.spawn.x, world.spawn.y);
  game.world = world;
  game.player = player;
  game.creatures.reset();
  game.structures = [];
  game.effects = [];
  game.rng = mulberry32((game.seed * 7919 + 17) >>> 0);
  game.elapsed = 0;
  game.shake = 0;
  game.target = null;
  game.camLocked = false;
  game.ui.mode = 'play';
  game.ui.craftOpen = false;
  game.stats.kills = 0;
  game.snapCamera();
}

// ---- boot ---------------------------------------------------------------

resize();
const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') || '', 10);
const seed = Number.isFinite(seedParam) && seedParam > 0 ? seedParam : 7;
let game = createGame(seed);
game.snapCamera();
const input = new Input(canvas);

const shotName = params.get('shot');
if (shotName) {
  const staged = setupShot(game, shotName);
  game.frozen = staged;
}

function updateStatus() {
  if (statusLine === null) return;
  if (game.ui.mode === 'title') statusLine.textContent = 'Wrecklight title screen. Press Enter to begin surviving on the island.';
  else if (game.ui.mode === 'dead') statusLine.textContent = `You died after ${game.world.day} days. Press R to start again.`;
  else {
    const threats = game.creatures.list.length;
    statusLine.textContent = `Day ${game.world.day}, ${game.world.phase.toLowerCase()}. Health ${Math.ceil(game.player.hp)} of 100, hunger ${Math.ceil(game.player.hunger)} of 100. Wood ${game.player.inv.wood}, stone ${game.player.inv.stone}, food ${game.player.inv.food}. ${threats} dusk crabs nearby.`;
  }
}
updateStatus();
let statusClock = 0;

let last = performance.now();
let readyPosted = false;

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  game.animTime += dt;
  game.viewW = view.w;
  game.viewH = view.h;

  const intent = input.poll();
  const ui = game.ui;

  // A click on the craft book builds instead of swinging.
  if (intent.click && ui.craftOpen && ui.mode === 'play') {
    for (const rect of ui.craftRects) {
      if (
        intent.click.x >= rect.x &&
        intent.click.x <= rect.x + rect.w &&
        intent.click.y >= rect.y &&
        intent.click.y <= rect.y + rect.h
      ) {
        if (!game.frozen) {
          craft(game, rect.id);
          intent.click = null;
        }
        break;
      }
    }
  }

  if (!game.frozen && ui.mode === 'title') {
    if (intent.start) {
      ui.mode = 'play';
      game.snapCamera();
      updateStatus();
    } else {
      game.world.update(dt * 0.35);
      game.updateCamera(dt);
    }
  } else if (!game.frozen && ui.mode === 'play') {
    game.tick(dt, intent);
    statusClock += dt;
    if (statusClock > 1.5) {
      statusClock = 0;
      updateStatus();
    }
  } else if (!game.frozen && ui.mode === 'dead') {
    if (intent.restart) {
      restart(game);
      updateStatus();
    }
  }
  if (game.frozen) game.updateEffects(0);

  // Draw.
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.imageSmoothingEnabled = true;
  const shake = game.shake > 0 ? Math.sin(game.animTime * 90) * 4 * Math.min(1, game.shake * 3) : 0;
  if (shake !== 0) {
    ctx.save();
    ctx.translate(shake, -shake * 0.4);
  }
  drawScene(ctx, game, view.w, view.h);
  if (shake !== 0) ctx.restore();
  drawHud(ctx, game, view.w, view.h);

  if (game.frozen && !readyPosted) {
    readyPosted = true;
    requestAnimationFrame(() => {
      window.__shotReady = true;
    });
  }
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  resize();
  game.viewW = view.w;
  game.viewH = view.h;
  if (!game.camLocked) game.snapCamera();
});

requestAnimationFrame(frame);
