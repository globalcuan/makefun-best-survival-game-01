// Screenshot staging. ?shot=<name>&seed=7 builds a fresh seeded island, then plays the real
// rules forward with a small autopilot (walk, gather, craft, strike) and freezes the frame.
// Each scene ends with window.__shotReady set by main.js after the first draw.

import { TILE, WORLD_TILES, SAND, SHALLOW } from './world.js';
import { nearestGatherable, craft } from './craft.js';

const STEP = 1 / 60;

function tick(game, intent) {
  game.tick(STEP, intent || {});
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Walk toward a point, sliding around palms and rocks instead of walking into them. */
function walkTo(game, tx, ty, stop = 40, maxSteps = 1200) {
  const p = game.player;
  for (let i = 0; i < maxSteps; i++) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= stop) return true;
    let mx = dx / dist;
    let my = dy / dist;
    if (!game.canStand(p.x + mx * 12, p.y + my * 12, p.radius)) {
      let found = false;
      for (const a of [0.55, -0.55, 1.1, -1.1, 1.7, -1.7, 2.4, -2.4]) {
        const c = Math.cos(a);
        const s = Math.sin(a);
        const rx = mx * c - my * s;
        const ry = mx * s + my * c;
        if (game.canStand(p.x + rx * 12, p.y + ry * 12, p.radius)) {
          mx = rx;
          my = ry;
          found = true;
          break;
        }
      }
      if (!found) return false;
    }
    tick(game, { x: mx, y: my });
  }
  return Math.hypot(tx - p.x, ty - p.y) <= stop + 8;
}

/** One swing inside reach; returns whether the prop lost a charge. */
function gatherOnce(game, prop) {
  const before = prop.charges;
  for (let i = 0; i < 45; i++) {
    tick(game, { gather: true });
    if (prop.charges < before) return true;
  }
  return false;
}

function travelTo(game, prop) {
  const stop = prop.r + 32;
  walkTo(game, prop.x, prop.y, stop, 900);
  return Math.hypot(prop.x - game.player.x, prop.y - game.player.y) <= prop.r + 62;
}

function closestProp(game, types, blacklist) {
  const p = game.player;
  let best = null;
  let bestD = Infinity;
  for (const prop of game.world.props) {
    if (prop.depleted || blacklist.has(prop.id) || !types.includes(prop.type)) continue;
    const d = Math.hypot(prop.x - p.x, prop.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = prop;
    }
  }
  return best;
}

/** Autopilot gathering: walk to the nearest needed resource and harvest it until the pack is full enough. */
function collect(game, want) {
  const blacklist = new Set();
  const done = () => {
    const inv = game.player.inv;
    return inv.wood >= want.wood && inv.stone >= want.stone && inv.food >= want.food;
  };
  for (let trip = 0; trip < 45; trip++) {
    if (done()) return true;
    const inv = game.player.inv;
    const types = [];
    if (inv.wood < want.wood) types.push('tree');
    if (inv.stone < want.stone) types.push('rock');
    if (inv.food < want.food) types.push('bush');
    const prop = closestProp(game, types.length > 0 ? types : ['bush'], blacklist);
    if (prop === null) return done();
    if (!travelTo(game, prop)) {
      blacklist.add(prop.id);
      continue;
    }
    let guard = 0;
    while (!prop.depleted && guard++ < 60) {
      if (!gatherOnce(game, prop)) {
        if (!travelTo(game, prop)) {
          blacklist.add(prop.id);
          break;
        }
        continue;
      }
      if (done()) break;
    }
    if (!prop.depleted) blacklist.add(prop.id);
  }
  return done();
}

/** A tree with company around it, so the day shot has wood, stone and berries in frame. */
function pickGatheringTree(game) {
  const p = game.player;
  let best = null;
  let bestScore = -Infinity;
  for (const prop of game.world.props) {
    if (prop.type !== 'tree' || prop.depleted) continue;
    const d = Math.hypot(prop.x - p.x, prop.y - p.y);
    if (d < 150 || d > 430) continue;
    let neighbours = 0;
    for (const other of game.world.query(prop.x, prop.y, 210)) {
      if (other !== prop) neighbours++;
    }
    const score = neighbours * 2.5 - d * 0.012;
    if (score > bestScore) {
      bestScore = score;
      best = prop;
    }
  }
  if (best === null) return closestProp(game, ['tree'], new Set());
  return best;
}

/** Open ground big enough for a campfire and a wall, not too far from where the autopilot stands. */
function findClearSpot(game, attempt = 0) {
  const p = game.player;
  let best = null;
  let bestScore = Infinity;
  for (let gy = -4; gy <= 4; gy++) {
    for (let gx = -4; gx <= 4; gx++) {
      const x = p.x + gx * 46 + attempt * 26;
      const y = p.y + gy * 46 - attempt * 20;
      const d = Math.hypot(x - p.x, y - p.y);
      if (d < 50 || d > 200) continue;
      if (!game.world.walkableCircle(x, y, 44)) continue;
      if (game.world.propBlocked(x, y, 52)) continue;
      const score = Math.abs(d - 90);
      if (score < bestScore) {
        bestScore = score;
        best = { x, y };
      }
    }
  }
  return best;
}

function snap(game) {
  game.snapCamera();
  game.target = nearestGatherable(game, 60);
}

function faceTarget(game, x, y) {
  game.player.facing = Math.atan2(y - game.player.y, x - game.player.x);
}

/** A sandy strip with water within a couple of tiles and palms along it. */
function findShoreSpot(game) {
  const world = game.world;
  let best = null;
  let bestScore = -Infinity;
  for (let ty = 6; ty < WORLD_TILES - 6; ty++) {
    for (let tx = 6; tx < WORLD_TILES - 6; tx++) {
      if (world.tile(tx, ty) !== SAND) continue;
      let nearWater = false;
      for (let oy = -2; oy <= 2 && !nearWater; oy++) {
        for (let ox = -2; ox <= 2; ox++) {
          if (world.tile(tx + ox, ty + oy) <= SHALLOW) {
            nearWater = true;
            break;
          }
        }
      }
      if (!nearWater) continue;
      const x = tx * TILE + TILE / 2;
      const y = ty * TILE + TILE / 2;
      if (!world.walkableCircle(x, y, 20)) continue;
      let palms = 0;
      let bushes = 0;
      let crowded = false;
      for (const prop of world.query(x, y, 240)) {
        if (prop.type === 'tree') palms++;
        if (prop.type === 'bush') bushes++;
        if (Math.hypot(prop.x - x, prop.y - y) < 62) crowded = true;
      }
      if (crowded) continue;
      const score = palms * 2 + bushes * 0.5 - Math.hypot(x - world.spawn.x, y - world.spawn.y) * 0.004;
      if (score > bestScore) {
        bestScore = score;
        best = { x, y };
      }
    }
  }
  return best;
}

function stageStart(game) {
  game.ui.mode = 'title';
  game.world.setSky(0.088);
  game.world.setWeather(0, 0.18);
  const shore = findShoreSpot(game);
  const p = game.player;
  if (shore !== null) {
    p.x = shore.x;
    p.y = shore.y;
  }
  p.facing = Math.PI * 0.55;
  for (let i = 0; i < 40; i++) tick(game, {});
  game.ui.mode = 'title';
  game.camLocked = true;
  game.camera.x = clamp(p.x - game.viewW * 0.17, 0, Math.max(0, WORLD_TILES * TILE - game.viewW));
  game.camera.y = clamp(p.y - game.viewH * 0.34, 0, Math.max(0, WORLD_TILES * TILE - game.viewH));
  game.target = null;
  return true;
}

function stageDay(game) {
  game.ui.mode = 'play';
  game.world.setSky(0.33);
  game.world.setWeather(0, 0);
  const p = game.player;
  p.inv = { wood: 4, stone: 2, food: 3 };
  const tree = pickGatheringTree(game);
  if (tree !== null) {
    walkTo(game, tree.x, tree.y, tree.r + 34, 700);
    faceTarget(game, tree.x, tree.y);
    gatherOnce(game, tree);
    game.effects = [];
    gatherOnce(game, tree);
    for (let i = 0; i < 5; i++) tick(game, {});
    faceTarget(game, tree.x, tree.y);
    game.target = nearestGatherable(game, 60);
  }
  p.hunger = 96;
  p.hp = p.maxHp;
  p.inv.food = Math.max(p.inv.food, 4);
  p.inv.stone = Math.max(p.inv.stone, 3);
  game.ui.mode = 'play';
  game.ui.craftOpen = false;
  snap(game);
  return true;
}

function stageBuild(game) {
  game.ui.mode = 'play';
  game.world.setSky(0.35);
  game.world.setWeather(0, 0);
  const p = game.player;
  p.inv = { wood: 2, stone: 1, food: 3 };
  collect(game, { wood: 18, stone: 12, food: 5 });

  let built = false;
  for (let attempt = 0; attempt < 4 && !built; attempt++) {
    const spot = findClearSpot(game, attempt);
    if (spot === null) continue;
    walkTo(game, spot.x, spot.y, 14, 500);
    faceTarget(game, p.x - 80, p.y - 10);
    const fire = craft(game, 'campfire');
    faceTarget(game, p.x, p.y + 80);
    const wall = craft(game, 'wall');
    built = fire && wall;
  }
  // A staging fallback so the scene always shows what it promises.
  if (!game.structures.some((s) => s.type === 'fire')) {
    game.structures.push({ type: 'fire', id: 91, x: p.x - 66, y: p.y - 18, angle: 0, r: 20, born: 0, flicker: 1.3 });
  }
  if (!game.structures.some((s) => s.type === 'wall')) {
    game.structures.push({ type: 'wall', id: 92, x: p.x - 6, y: p.y + 62, angle: Math.PI / 2, r: 22, born: 0, flicker: 0 });
  }

  for (let i = 0; i < 10; i++) tick(game, {});
  game.effects = game.effects.filter((e) => e.kind === 'chunk' && e.life > 0.2);
  p.hunger = 84;
  p.hp = p.maxHp;
  game.ui.mode = 'play';
  game.ui.craftOpen = true;
  snap(game);
  return true;
}

function stageNight(game) {
  game.ui.mode = 'play';
  game.world.setSky(0.58);
  game.world.setWeather(0, 0);
  const p = game.player;
  p.inv = { wood: 2, stone: 1, food: 3 };
  collect(game, { wood: 14, stone: 9, food: 3 });

  let fire = game.structures.find((s) => s.type === 'fire');
  if (fire === undefined) {
    const spot = findClearSpot(game);
    if (spot !== null) {
      walkTo(game, spot.x, spot.y, 14, 500);
      faceTarget(game, p.x - 80, p.y - 10);
      craft(game, 'campfire');
      fire = game.structures.find((s) => s.type === 'fire');
    }
  }
  if (fire === undefined) {
    fire = { type: 'fire', id: 77, x: p.x - 70, y: p.y - 10, angle: 0, r: 20, born: 0, flicker: 2 };
    game.structures.push(fire);
  }

  // Stand off to one side of the fire so its light reaches the fight.
  for (let i = 0; i < 130 && p.x - fire.x < 150; i++) tick(game, { x: 1, y: 0.02 });

  game.world.setSky(0.85);
  game.world.day = 1;
  game.world.setWeather(0.8, 0.3);

  const spawnSpec = [
    [-0.5, 268],
    [0.1, 248],
    [0.62, 278],
  ];
  for (const [angle, dist] of spawnSpec) {
    let x = fire.x + Math.cos(angle) * dist;
    let y = fire.y + Math.sin(angle) * dist;
    if (!game.world.walkableCircle(x, y, 18)) {
      const spot = game.world.findNightSpawn(p.x, p.y, 180, 300, 230);
      if (spot === null) continue;
      x = spot.x;
      y = spot.y;
    }
    game.spawnCrab(x, y);
  }

  p.facing = 0;
  for (let i = 0; i < 170; i++) tick(game, {});
  let nearest = game.creatures.nearest(p.x, p.y, 320);
  if (nearest !== null) faceTarget(game, nearest.x, nearest.y);
  tick(game, { attack: true });
  for (let i = 0; i < 4; i++) tick(game, {});
  nearest = game.creatures.nearest(p.x, p.y, 320);
  if (nearest !== null) faceTarget(game, nearest.x, nearest.y);

  p.hunger = 72;
  p.hp = Math.max(p.hp, 96);
  game.ui.mode = 'play';
  game.ui.craftOpen = false;
  snap(game);
  return true;
}

const SCENES = {
  start: stageStart,
  day: stageDay,
  build: stageBuild,
  night: stageNight,
};

export function setupShot(game, name) {
  const scene = SCENES[name];
  if (scene === undefined) return false;
  game.world.timeScale = 0;
  const ok = scene(game);
  game.frozen = ok;
  return ok;
}

export const SHOT_NAMES = Object.keys(SCENES);
