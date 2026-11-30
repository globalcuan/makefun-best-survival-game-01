// Gathering, the recipe book and building: every swing at a tree, rock or bush, and every
// campfire or palisade wall the castaway puts down, runs through here.

export const REACH = 58;

export const HARVEST = {
  tree: { label: 'WOOD', verb: 'CHOP', amount: 2, color: '#ffcf8a', chunk: '#b98245' },
  rock: { label: 'STONE', verb: 'MINE', amount: 2, color: '#dbe7f0', chunk: '#95a3b0' },
  bush: { label: 'FOOD', verb: 'PICK', amount: 2, color: '#ff8a9e', chunk: '#d94a63' },
};

export const PROP_NAME = { tree: 'PALM', rock: 'ROCK', bush: 'BERRY BUSH' };

export const RECIPES = [
  {
    id: 'campfire',
    name: 'Campfire',
    blurb: 'Warm light. Dusk crabs will not cross it.',
    wood: 6,
    stone: 3,
    key: '1',
    kind: 'fire',
  },
  {
    id: 'wall',
    name: 'Palisade Wall',
    blurb: 'Solid timber. Blocks crabs and the dark.',
    wood: 4,
    stone: 4,
    key: '2',
    kind: 'wall',
  },
];

export function recipeById(id) {
  return RECIPES.find((r) => r.id === id) || null;
}

export function canAfford(player, recipe) {
  return player.inv.wood >= recipe.wood && player.inv.stone >= recipe.stone;
}

/** The closest unharvested prop within reach, or null. */
export function nearestGatherable(game, maxDist = REACH) {
  const p = game.player;
  let best = null;
  let bestD = Infinity;
  for (const prop of game.world.query(p.x, p.y, maxDist + 34)) {
    if (prop.depleted) continue;
    const gap = Math.hypot(prop.x - p.x, prop.y - p.y) - prop.r;
    if (gap <= maxDist && gap < bestD) {
      bestD = gap;
      best = prop;
    }
  }
  return best;
}

export function gather(game) {
  const p = game.player;
  if (p.gatherCd > 0) return false;
  const prop = nearestGatherable(game);
  if (prop === null) {
    p.gatherCd = 0.22;
    return false;
  }
  const spec = HARVEST[prop.type];
  p.facing = Math.atan2(prop.y - p.y, prop.x - p.x);
  p.gatherCd = 0.34;
  p.gatherAnim = 0.3;
  prop.shake = 0.28;
  prop.charges -= 1;

  p.addItem(prop.type === 'bush' ? 'food' : prop.type === 'tree' ? 'wood' : 'stone', spec.amount);
  const floatY = prop.type === 'tree' ? prop.y - 152 : prop.y - prop.r - 22;
  game.floatText(prop.x + 16, floatY, `+${spec.amount} ${spec.label}`, spec.color, 1.4, 16);
  game.burst(prop.x, prop.y - prop.r * 0.5, spec.chunk, 9);
  game.ui.flash = { kind: prop.type, t: 0.18 };

  if (prop.charges <= 0) {
    prop.depleted = true;
    prop.charges = 0;
    prop.regrowTimer = prop.type === 'tree' ? 90 + game.rng() * 40 : prop.type === 'rock' ? 120 + game.rng() * 40 : 55 + game.rng() * 25;
    game.burst(prop.x, prop.y - prop.r * 0.4, spec.chunk, 16);
    game.floatText(prop.x + 6, floatY - 20, `${PROP_NAME[prop.type]} SPENT`, '#b9c6d4', 0.9, 0.9);
  }
  return true;
}

/** Place a structure in clear ground near the castaway, trying a fan of directions. */
function findStructureSpot(game, kind) {
  const p = game.player;
  const reach = kind === 'fire' ? 62 : 58;
  const offsets = [0, 0.5, -0.5, 1.0, -1.0, 1.6, -1.6, 2.4, -2.4, Math.PI];
  for (const off of offsets) {
    const angle = p.facing + off;
    const x = p.x + Math.cos(angle) * reach;
    const y = p.y + Math.sin(angle) * reach;
    if (!game.world.walkableCircle(x, y, kind === 'fire' ? 22 : 26)) continue;
    if (game.world.propBlocked(x, y, kind === 'fire' ? 22 : 26)) continue;
    let clash = false;
    for (const s of game.structures) {
      const gap = kind === 'wall' && s.type === 'wall' ? 44 : 36;
      if (Math.hypot(s.x - x, s.y - y) < gap) {
        clash = true;
        break;
      }
    }
    if (clash) continue;
    return { x, y, angle };
  }
  return null;
}

export function craft(game, id) {
  const p = game.player;
  const recipe = recipeById(id);
  if (recipe === null) return false;
  if (!canAfford(p, recipe)) {
    game.floatText(p.x, p.y - 48, `NEED ${recipe.wood} WOOD · ${recipe.stone} STONE`, '#ff8f8f', 1.3);
    return false;
  }
  const spot = findStructureSpot(game, recipe.kind);
  if (spot === null) {
    game.floatText(p.x, p.y - 48, 'NO CLEAR GROUND', '#ff8f8f', 1.3);
    return false;
  }
  p.inv.wood -= recipe.wood;
  p.inv.stone -= recipe.stone;
  game.structures.push({
    type: recipe.kind,
    id: game.structures.length + 1,
    x: spot.x,
    y: spot.y,
    angle: spot.angle,
    r: recipe.kind === 'fire' ? 20 : 22,
    born: game.animTime,
    flicker: game.rng() * 10,
  });
  game.burst(spot.x, spot.y - 4, recipe.kind === 'fire' ? '#ffb257' : '#c79a63', 20);
  for (let i = 0; i < 3; i++) {
    game.floatText(spot.x + (game.rng() - 0.5) * 20, spot.y - 20 - i * 6, '·', '#ffe2ae', 0.7 + i * 0.1, 0.6);
  }
  game.floatText(p.x, p.y - 52, `${recipe.name.toUpperCase()} BUILT`, '#ffe6b3', 1.5, 1.0);
  game.ui.craftPulse = 0.6;
  return true;
}

export function nearestCampfire(game, x, y) {
  let best = null;
  for (const s of game.structures) {
    if (s.type !== 'fire') continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (best === null || d < best.dist) best = { fire: s, dist: d, radius: 235 };
  }
  return best;
}

export function updateStructures(game, dt) {
  for (const s of game.structures) {
    if (s.type === 'fire') s.flame = 1 + Math.sin(game.animTime * 9 + s.flicker) * 0.08;
  }
}
