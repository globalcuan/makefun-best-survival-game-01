// Everything drawn over the world: health and hunger, the pack, the clock, the craft book,
// the gather prompt, the threat warning, and the title and death screens.

import { RECIPES, canAfford, nearestGatherable, PROP_NAME, HARVEST } from './craft.js';
import { PHASE_COLOR } from './world.js';

const UI_FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

function font(weight, size) {
  return `${weight} ${size}px ${UI_FONT}`;
}

function text(ctx, str, x, y, opts = {}) {
  ctx.save();
  ctx.font = font(opts.weight || 600, opts.size || 13);
  ctx.fillStyle = opts.color || '#e8eef6';
  ctx.textAlign = opts.align || 'left';
  ctx.textBaseline = opts.baseline || 'alphabetic';
  if (opts.spacing !== undefined && 'letterSpacing' in ctx) ctx.letterSpacing = `${opts.spacing}px`;
  if (opts.shadow) {
    ctx.shadowColor = opts.shadow;
    ctx.shadowBlur = opts.blur || 12;
  }
  ctx.fillText(str, x, y);
  ctx.restore();
}

function panel(ctx, x, y, w, h, opts = {}) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, opts.radius || 12);
  ctx.fillStyle = opts.fill || 'rgba(7, 13, 24, 0.78)';
  ctx.fill();
  ctx.strokeStyle = opts.stroke || 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1;
  ctx.stroke();
  if (opts.glow) {
    ctx.shadowColor = opts.glow;
    ctx.shadowBlur = 22;
    ctx.stroke();
  }
  ctx.restore();
}

function bar(ctx, x, y, w, h, value, colors, label) {
  const pct = Math.max(0, Math.min(1, value));
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.fill();
  if (pct > 0.001) {
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, colors[0]);
    grad.addColorStop(1, colors[1]);
    ctx.beginPath();
    ctx.roundRect(x + 1.5, y + 1.5, Math.max(h - 3, (w - 3) * pct), h - 3, (h - 3) / 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.roundRect(x + 3, y + 3, Math.max(2, (w - 6) * pct), 2.6, 1.3);
    ctx.fill();
  }
  // Notches every quarter, so the bar reads at a glance.
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    const nx = x + (w * i) / 4;
    ctx.beginPath();
    ctx.moveTo(nx, y + 2);
    ctx.lineTo(nx, y + h - 2);
    ctx.stroke();
  }
  if (label !== undefined) {
    ctx.font = font(700, 12);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 3;
    ctx.fillText(label, x + w - 9, y + h / 2 + 0.5);
  }
  ctx.restore();
}

// ---- icons ---------------------------------------------------------------

function heart(ctx, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 16, s / 16);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.bezierCurveTo(-7, -1, -6, -7, -1.5, -7);
  ctx.bezierCurveTo(1, -7, 0.5, -5.5, 0, -4.5);
  ctx.bezierCurveTo(0.5, -5.5, 1.5, -7, 4, -7);
  ctx.bezierCurveTo(8.5, -7, 8.5, -1, 0, 5);
  ctx.fill();
  ctx.restore();
}

function berryIcon(ctx, x, y, s, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x - s * 0.22, y + s * 0.1, s * 0.28, 0, Math.PI * 2);
  ctx.arc(x + s * 0.24, y + s * 0.16, s * 0.24, 0, Math.PI * 2);
  ctx.arc(x + s * 0.02, y - s * 0.22, s * 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x + s * 0.02, y - s * 0.4);
  ctx.quadraticCurveTo(x + s * 0.24, y - s * 0.52, x + s * 0.4, y - s * 0.36);
  ctx.stroke();
  ctx.restore();
}

function logIcon(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.32);
  ctx.fillStyle = '#b07b4a';
  ctx.beginPath();
  ctx.roundRect(-s * 0.55, -s * 0.3, s * 1.1, s * 0.6, s * 0.18);
  ctx.fill();
  ctx.fillStyle = '#8a5c33';
  ctx.beginPath();
  ctx.arc(-s * 0.42, 0, s * 0.27, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d3a36e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-s * 0.42, 0, s * 0.16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 220, 170, 0.4)';
  ctx.fillRect(-s * 0.2, -s * 0.24, s * 0.6, s * 0.1);
  ctx.restore();
}

function stoneIcon(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#8d99a5';
  ctx.beginPath();
  ctx.moveTo(-s * 0.5, s * 0.2);
  ctx.lineTo(-s * 0.32, -s * 0.42);
  ctx.lineTo(s * 0.2, -s * 0.5);
  ctx.lineTo(s * 0.52, -s * 0.05);
  ctx.lineTo(s * 0.3, s * 0.42);
  ctx.lineTo(-s * 0.28, s * 0.46);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.beginPath();
  ctx.moveTo(-s * 0.3, -s * 0.3);
  ctx.lineTo(s * 0.16, -s * 0.42);
  ctx.lineTo(s * 0.34, -s * 0.08);
  ctx.lineTo(-s * 0.1, -s * 0.04);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function fireIcon(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  const grad = ctx.createLinearGradient(0, -s * 0.6, 0, s * 0.5);
  grad.addColorStop(0, '#ffe08a');
  grad.addColorStop(0.5, '#ff9d3c');
  grad.addColorStop(1, '#e8571f');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.62);
  ctx.quadraticCurveTo(s * 0.5, -s * 0.28, s * 0.38, s * 0.06);
  ctx.quadraticCurveTo(s * 0.3, s * 0.42, 0, s * 0.44);
  ctx.quadraticCurveTo(-s * 0.3, s * 0.42, -s * 0.38, s * 0.06);
  ctx.quadraticCurveTo(-s * 0.5, -s * 0.28, s * 0.05, -s * 0.18);
  ctx.quadraticCurveTo(-s * 0.04, -s * 0.44, 0, -s * 0.62);
  ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.18, s * 0.14, s * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function wallIcon(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  for (let i = -1; i <= 1; i++) {
    ctx.fillStyle = i === 0 ? '#b7895c' : '#9c7048';
    ctx.beginPath();
    ctx.roundRect(i * s * 0.3 - s * 0.12, -s * 0.4, s * 0.24, s * 0.8, 2);
    ctx.fill();
    ctx.fillStyle = '#c9a476';
    ctx.beginPath();
    ctx.moveTo(i * s * 0.3 - s * 0.12, -s * 0.4);
    ctx.lineTo(i * s * 0.3, -s * 0.54);
    ctx.lineTo(i * s * 0.3 + s * 0.12, -s * 0.4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#7d5733';
  ctx.fillRect(-s * 0.45, -s * 0.05, s * 0.9, s * 0.12);
  ctx.restore();
}

// ---- the play HUD --------------------------------------------------------

function drawVitals(ctx, game) {
  const p = game.player;
  const x = 22;
  const y = 20;
  const w = 288;
  panel(ctx, x, y, w, 96);
  text(ctx, 'SURVIVAL', x + 16, y + 20, { size: 9, weight: 700, color: 'rgba(200, 216, 232, 0.6)', spacing: 2.4 });

  const lowHp = p.hp / p.maxHp < 0.3;
  heart(ctx, x + 22, y + 42, 17, lowHp ? '#ff6b6b' : '#ff7d7d');
  text(ctx, 'HEALTH', x + 38, y + 40, { size: 9.5, weight: 700, color: '#c9d6e4', spacing: 1.6 });
  bar(ctx, x + 38, y + 46, w - 58, 16, p.hp / p.maxHp, lowHp ? ['#ff4d5e', '#ff8a7a'] : ['#3ecf8e', '#8fe3a8'], `${Math.ceil(p.hp)} / ${p.maxHp}`);

  const lowFood = p.hunger < 25;
  berryIcon(ctx, x + 22, y + 74, 16, lowFood ? '#ff6b6b' : '#ff9a6b');
  text(ctx, 'HUNGER', x + 38, y + 72, { size: 9.5, weight: 700, color: '#c9d6e4', spacing: 1.6 });
  text(ctx, lowFood ? 'STARVING' : 'FED', x + w - 16, y + 72, { size: 9, weight: 700, color: lowFood ? '#ff9a9a' : 'rgba(200,216,232,0.65)', align: 'right', spacing: 1.2 });
  bar(ctx, x + 38, y + 78, w - 58, 16, p.hunger / p.maxHunger, lowFood ? ['#ff6a3d', '#ffb35c'] : ['#f0a03c', '#ffd27a'], `${Math.ceil(p.hunger)} / ${p.maxHunger}`);
}

function drawClock(ctx, game, W) {
  const w = 246;
  const x = (W - w) / 2;
  const y = 18;
  const world = game.world;
  panel(ctx, x, y, w, 68);

  const t = world.time % 1;
  const cx = x + 36;
  const cy = y + 34;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 20, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Daylight arc.
  ctx.beginPath();
  ctx.arc(cx, cy, 20, -Math.PI / 2 + 0.06 * Math.PI * 2, -Math.PI / 2 + 0.58 * Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 205, 120, 0.55)';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Night arc.
  ctx.beginPath();
  ctx.arc(cx, cy, 20, -Math.PI / 2 + 0.72 * Math.PI * 2, -Math.PI / 2 + 0.98 * Math.PI * 2);
  ctx.strokeStyle = 'rgba(130, 155, 255, 0.5)';
  ctx.stroke();
  const ang = -Math.PI / 2 + t * Math.PI * 2;
  const mx = cx + Math.cos(ang) * 20;
  const my = cy + Math.sin(ang) * 20;
  ctx.fillStyle = world.isNight ? '#cdd8ff' : '#ffd884';
  ctx.shadowColor = world.isNight ? '#8fa6ff' : '#ffb347';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(mx, my, 4.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = ctx.fillStyle;
  ctx.restore();

  text(ctx, `DAY ${world.day}`, x + 68, y + 31, { size: 17, weight: 800, color: '#f2f6fa' });
  const phaseColor = PHASE_COLOR[world.phase] || '#d8e3ee';
  text(ctx, world.phase, x + 68, y + 49, { size: 10.5, weight: 700, color: phaseColor, spacing: 1.8 });
  const secs = world.secondsToNight();
  text(ctx, secs > 0 ? `${Math.ceil(secs)}s TO DARK` : `DARK · ${Math.ceil(-secs)}s IN`, x + w - 16, y + 49, {
    size: 9.5,
    weight: 600,
    color: 'rgba(200, 216, 232, 0.7)',
    align: 'right',
    spacing: 0.6,
  });
  text(ctx, world.rain > 0.05 ? 'RAIN' : world.fog > 0.08 ? 'FOG' : 'CLEAR', x + w - 16, y + 31, {
    size: 9.5,
    weight: 600,
    color: 'rgba(200, 216, 232, 0.55)',
    align: 'right',
    spacing: 1.2,
  });
}

function drawPack(ctx, game, W) {
  const p = game.player;
  const w = 306;
  const x = W - 22 - w;
  const y = 20;
  panel(ctx, x, y, w, 96);
  text(ctx, 'PACK', x + 16, y + 20, { size: 9, weight: 700, color: 'rgba(200, 216, 232, 0.6)', spacing: 2.4 });
  text(ctx, 'GATHERED ON THE ISLAND', x + w - 16, y + 20, { size: 8.5, weight: 600, color: 'rgba(200,216,232,0.4)', align: 'right', spacing: 1 });
  const slots = [
    { key: 'wood', label: 'WOOD', icon: logIcon },
    { key: 'stone', label: 'STONE', icon: stoneIcon },
    { key: 'food', label: 'FOOD', icon: berryIcon },
  ];
  const sw = 90;
  const gap = 4;
  const startX = x + 12;
  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    const sx = startX + i * (sw + gap);
    const sy = y + 30;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.055)';
    ctx.beginPath();
    ctx.roundRect(sx, sy, sw, 56, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.lineWidth = 1;
    ctx.stroke();
    text(ctx, s.label, sx + sw / 2, sy + 15, { size: 8, weight: 700, color: 'rgba(200, 216, 232, 0.65)', align: 'center', spacing: 1.4 });
    if (s.key === 'food') s.icon(ctx, sx + 22, sy + 34, 15, '#ff8a9c');
    else s.icon(ctx, sx + 22, sy + 34, 16);
    const pulse = p.pulse[s.key] || 0;
    const value = p.inv[s.key] || 0;
    ctx.save();
    const scale = 1 + Math.min(0.45, pulse * 0.7);
    const tx = sx + sw - 22;
    const ty = sy + 41;
    ctx.translate(tx, ty);
    ctx.scale(scale, scale);
    text(ctx, String(value), 0, 7, { size: 20, weight: 800, color: pulse > 0.02 ? '#ffe6a8' : '#f4f8fc', align: 'right' });
    ctx.restore();
  }
}

function drawThreat(ctx, game, W) {
  const p = game.player;
  let close = 0;
  for (const crab of game.creatures.list) {
    if (Math.hypot(crab.x - p.x, crab.y - p.y) < 700) close++;
  }
  if (close === 0) return;
  const label = `${close} DUSK CRAB${close === 1 ? '' : 'S'}${game.world.isNight ? ' · HUNTING' : ''}`;
  const w = Math.max(184, 62 + label.length * 7.6);
  const x = (W - w) / 2;
  const y = 96;
  const pulse = 0.5 + Math.sin(game.animTime * 5) * 0.5;
  panel(ctx, x, y, w, 30, { radius: 15, fill: 'rgba(78, 16, 26, 0.82)', stroke: `rgba(255, 110, 120, ${0.45 + pulse * 0.4})` });
  ctx.fillStyle = `rgba(255, 110, 120, ${0.55 + pulse * 0.45})`;
  ctx.beginPath();
  ctx.arc(x + 17, y + 15, 4.2, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, label, x + 29, y + 19, { size: 10.5, weight: 800, color: '#ffd9d9', spacing: 1.4 });
}

function drawPrompt(ctx, game, W, H) {
  const target = game.target;
  if (target === null) return;
  // During a fight the threat matters more than the harvest hint.
  if (game.creatures.nearest(game.player.x, game.player.y, 340) !== null) return;
  const spec = HARVEST[target.type];
  const sx = target.x - game.camera.x;
  const sy = target.y - game.camera.y - target.r - (target.type === 'tree' ? 106 : 40);
  const label = `${spec.verb} ${PROP_NAME[target.type]}`;
  const w = 62 + label.length * 8;
  const x = Math.max(12, Math.min(W - w - 12, sx - w / 2));
  const y = Math.max(12, sy);
  panel(ctx, x, y, w, 32, { radius: 8, fill: 'rgba(9, 15, 26, 0.86)', stroke: 'rgba(255, 232, 170, 0.35)' });
  ctx.fillStyle = 'rgba(255, 232, 170, 0.92)';
  ctx.beginPath();
  ctx.roundRect(x + 8, y + 7, 19, 18, 4);
  ctx.fill();
  text(ctx, 'E', x + 17.5, y + 20, { size: 11, weight: 800, color: '#171208', align: 'center' });
  text(ctx, label, x + 34, y + 20, { size: 11, weight: 700, color: '#fbeccb', spacing: 1.1 });
  const pips = target.maxCharges || 3;
  for (let i = 0; i < pips; i++) {
    ctx.fillStyle = i < target.charges ? 'rgba(255, 224, 150, 0.95)' : 'rgba(255, 255, 255, 0.2)';
    ctx.beginPath();
    ctx.arc(x + w - 12 - i * 9, y + 16, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCraft(ctx, game, W) {
  const recipes = RECIPES;
  const w = 372;
  const x = W - 22 - w;
  const y = 130;
  const rowH = 88;
  const h = 60 + recipes.length * (rowH + 8) + 30;
  panel(ctx, x, y, w, h, { fill: 'rgba(7, 13, 24, 0.9)', stroke: 'rgba(255, 220, 150, 0.25)' });
  text(ctx, 'CRAFTING', x + 18, y + 26, { size: 12, weight: 800, color: '#ffe4b0', spacing: 2.6 });
  text(ctx, 'PRESS C TO CLOSE', x + w - 18, y + 26, { size: 8.5, weight: 700, color: 'rgba(200,216,232,0.5)', align: 'right', spacing: 1.2 });

  game.ui.craftRects = [];
  for (let i = 0; i < recipes.length; i++) {
    const r = recipes[i];
    const ry = y + 40 + i * (rowH + 8);
    const ready = canAfford(game.player, r);
    ctx.fillStyle = ready ? 'rgba(78, 122, 84, 0.18)' : 'rgba(255, 255, 255, 0.04)';
    ctx.beginPath();
    ctx.roundRect(x + 12, ry, w - 24, rowH, 9);
    ctx.fill();
    ctx.strokeStyle = ready ? 'rgba(140, 220, 150, 0.35)' : 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // Key badge.
    ctx.fillStyle = ready ? 'rgba(255, 226, 170, 0.95)' : 'rgba(255, 255, 255, 0.14)';
    ctx.beginPath();
    ctx.roundRect(x + 24, ry + 14, 22, 22, 5);
    ctx.fill();
    text(ctx, r.key, x + 35, ry + 30, { size: 12, weight: 800, color: ready ? '#191206' : 'rgba(255,255,255,0.55)', align: 'center' });

    if (r.kind === 'fire') fireIcon(ctx, x + 68, ry + 26, 34);
    else wallIcon(ctx, x + 68, ry + 26, 34);

    text(ctx, r.name, x + 96, ry + 26, { size: 15, weight: 800, color: ready ? '#f4f8fc' : 'rgba(232, 240, 248, 0.6)' });
    text(ctx, r.blurb, x + 96, ry + 43, { size: 10.5, weight: 500, color: 'rgba(200, 216, 232, 0.62)' });
    text(ctx, `${r.wood} WOOD  ·  ${r.stone} STONE`, x + 96, ry + 62, {
      size: 10,
      weight: 700,
      color: ready ? 'rgba(255, 219, 160, 0.9)' : 'rgba(255, 150, 150, 0.75)',
      spacing: 0.8,
    });
    const status = ready ? 'READY' : 'NEED MORE';
    ctx.fillStyle = ready ? 'rgba(120, 220, 150, 0.16)' : 'rgba(255, 100, 100, 0.12)';
    ctx.beginPath();
    ctx.roundRect(x + w - 100, ry + 54, 76, 22, 11);
    ctx.fill();
    text(ctx, status, x + w - 62, ry + 69, { size: 8.5, weight: 800, color: ready ? '#a9f0bd' : '#ff9c9c', align: 'center', spacing: 1.2 });
    game.ui.craftRects.push({ x: x + 12, y: ry, w: w - 24, h: rowH, id: r.id });
  }
  text(ctx, 'BUILT THINGS STAY WHERE YOU PUT THEM', x + 18, y + h - 14, { size: 8.5, weight: 600, color: 'rgba(200, 216, 232, 0.38)', spacing: 1 });
}

function drawHints(ctx, game, W, H) {
  const hints = [
    ['WASD', 'MOVE'],
    ['E', 'GATHER'],
    ['CLICK / SPACE', 'STRIKE'],
    ['C', 'CRAFT'],
    ['F', 'EAT'],
  ];
  let total = 34;
  const parts = hints.map(([k, v]) => {
    const w = k.length * 7.4 + v.length * 7 + 30;
    total += w;
    return { k, v, w };
  });
  const w = Math.min(W - 40, total);
  const x = (W - w) / 2;
  const y = H - 50;
  panel(ctx, x, y, w, 34, { radius: 17, fill: 'rgba(7, 13, 24, 0.74)' });
  let cx = x + 18;
  for (const p of parts) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.beginPath();
    ctx.roundRect(cx, y + 8, p.k.length * 6.3 + 12, 18, 4);
    ctx.fill();
    text(ctx, p.k, cx + p.k.length * 3.15 + 6, y + 20.5, { size: 8.5, weight: 800, color: '#f0e6d2', align: 'center', spacing: 0.6 });
    text(ctx, p.v, cx + p.k.length * 6.3 + 20, y + 21, { size: 9.5, weight: 700, color: 'rgba(210, 224, 238, 0.8)', spacing: 1 });
    cx += p.w;
  }
}

export function drawHud(ctx, game, W, H) {
  if (game.ui.mode === 'play' || game.ui.mode === 'dead') {
    drawVitals(ctx, game);
    drawClock(ctx, game, W);
    drawPack(ctx, game, W);
    drawThreat(ctx, game, W);
    drawPrompt(ctx, game, W, H);
    if (game.ui.craftOpen) drawCraft(ctx, game, W);
    drawHints(ctx, game, W, H);
  }
  if (game.ui.mode === 'title') drawTitle(ctx, game, W, H);
  if (game.ui.mode === 'dead') drawDeath(ctx, game, W, H);
}

// ---- title and death -----------------------------------------------------

function drawTitle(ctx, game, W, H) {
  const t = game.animTime;
  // Top and bottom shade so the type stays legible over the island.
  let grad = ctx.createLinearGradient(0, 0, 0, H * 0.55);
  grad.addColorStop(0, 'rgba(3, 8, 18, 0.82)');
  grad.addColorStop(0.45, 'rgba(3, 8, 18, 0.45)');
  grad.addColorStop(1, 'rgba(3, 8, 18, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H * 0.55);
  grad = ctx.createLinearGradient(0, H * 0.5, 0, H);
  grad.addColorStop(0, 'rgba(3, 8, 18, 0)');
  grad.addColorStop(0.55, 'rgba(3, 8, 18, 0.6)');
  grad.addColorStop(1, 'rgba(3, 8, 18, 0.9)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, H * 0.5, W, H * 0.5);

  text(ctx, 'A CASTAWAY SURVIVAL NIGHT', W / 2, H * 0.15, {
    size: 11.5,
    weight: 700,
    color: '#f0c68b',
    align: 'center',
    spacing: 4,
    shadow: 'rgba(255, 170, 80, 0.5)',
    blur: 14,
  });

  ctx.save();
  ctx.font = `900 ${Math.round(H * 0.115)}px ${UI_FONT}`;
  ctx.textAlign = 'center';
  ctx.letterSpacing = '6px';
  const titleGrad = ctx.createLinearGradient(0, H * 0.19, 0, H * 0.33);
  titleGrad.addColorStop(0, '#fff3d2');
  titleGrad.addColorStop(0.5, '#ffd48c');
  titleGrad.addColorStop(1, '#ff9f52');
  ctx.shadowColor = 'rgba(255, 150, 60, 0.55)';
  ctx.shadowBlur = 40;
  ctx.fillStyle = titleGrad;
  ctx.fillText('WRECKLIGHT', W / 2, H * 0.315);
  ctx.restore();

  // Rule and tagline.
  ctx.strokeStyle = 'rgba(255, 210, 150, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 170, H * 0.35);
  ctx.lineTo(W / 2 - 16, H * 0.35);
  ctx.moveTo(W / 2 + 16, H * 0.35);
  ctx.lineTo(W / 2 + 170, H * 0.35);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 220, 160, 0.85)';
  ctx.save();
  ctx.translate(W / 2, H * 0.35);
  ctx.rotate(Math.PI / 4);
  ctx.fillRect(-3.4, -3.4, 6.8, 6.8);
  ctx.restore();
  text(ctx, 'The Kestrel is gone. The tide is rising. See the dawn.', W / 2, H * 0.395, {
    size: 15,
    weight: 500,
    color: '#dbe6f1',
    align: 'center',
  });

  // Three survival beats.
  const cards = [
    { tag: 'DAY', color: '#8fe3b0', icon: logIcon, body: 'Gather wood, stone and berries while the light holds.' },
    { tag: 'DUSK', color: '#ffb067', icon: fireIcon, body: 'Craft a campfire and a palisade wall from what you gathered.' },
    { tag: 'NIGHT', color: '#93a9ff', icon: wallIcon, body: 'Dusk crabs hunt the dark. Fight them or hold the firelight.' },
  ];
  const cw = 268;
  const ch = 104;
  const gap = 18;
  const startX = (W - (cw * 3 + gap * 2)) / 2;
  for (let i = 0; i < cards.length; i++) {
    const c = cards[i];
    const x = startX + i * (cw + gap);
    const y = H * 0.47;
    panel(ctx, x, y, cw, ch, { fill: 'rgba(6, 12, 22, 0.72)', stroke: 'rgba(255, 255, 255, 0.1)' });
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.roundRect(x + 16, y + 16, 4, 72, 2);
    ctx.fill();
    text(ctx, c.tag, x + 30, y + 29, { size: 10, weight: 800, color: c.color, spacing: 2.2 });
    c.icon(ctx, x + cw - 32, y + 26, 26);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x + 30, y + 42, cw - 46, 46, 4);
    ctx.clip();
    ctx.font = font(500, 12.5);
    ctx.fillStyle = 'rgba(219, 232, 245, 0.82)';
    const words = c.body.split(' ');
    let line = '';
    let ly = y + 56;
    for (const word of words) {
      const test = line === '' ? word : `${line} ${word}`;
      if (ctx.measureText(test).width > cw - 54) {
        ctx.fillText(line, x + 30, ly);
        line = word;
        ly += 16;
      } else {
        line = test;
      }
    }
    if (line !== '') ctx.fillText(line, x + 30, ly);
    ctx.restore();
  }

  const pulse = 0.6 + Math.sin(t * 2.6) * 0.4;
  const by = H * 0.665;
  ctx.save();
  ctx.globalAlpha = 0.5 + pulse * 0.5;
  ctx.strokeStyle = 'rgba(255, 214, 150, 0.7)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(W / 2 - 168, by - 24, 336, 48, 24);
  ctx.stroke();
  text(ctx, 'PRESS ENTER TO WASH ASHORE', W / 2, by + 6, {
    size: 14,
    weight: 800,
    color: '#ffe6b8',
    align: 'center',
    spacing: 2.4,
  });
  ctx.restore();
  text(ctx, 'or click anywhere · WASD to move · gather with E · craft with C', W / 2, by + 46, {
    size: 11,
    weight: 500,
    color: 'rgba(205, 222, 238, 0.6)',
    align: 'center',
  });

  text(ctx, 'SEED 7  ·  ONE ISLAND  ·  ONE NIGHT AT A TIME', 22, H - 22, {
    size: 9,
    weight: 600,
    color: 'rgba(200, 216, 232, 0.35)',
    spacing: 1.4,
  });
}

function drawDeath(ctx, game, W, H) {
  ctx.fillStyle = 'rgba(4, 7, 16, 0.74)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'THE TIDE TAKES YOU', W / 2, H * 0.38, {
    size: 52,
    weight: 900,
    color: '#ffd9c2',
    align: 'center',
    spacing: 3,
    shadow: 'rgba(255, 90, 60, 0.5)',
    blur: 34,
  });
  text(ctx, `You kept the fire for ${game.world.day} day${game.world.day === 1 ? '' : 's'}.`, W / 2, H * 0.45, {
    size: 15,
    weight: 500,
    color: 'rgba(220, 232, 245, 0.8)',
    align: 'center',
  });
  text(ctx, `Wood ${game.stats.wood} · Stone ${game.stats.stone} · Berries ${game.stats.food} · Crabs felled ${game.stats.kills}`, W / 2, H * 0.51, {
    size: 12,
    weight: 600,
    color: 'rgba(210, 225, 240, 0.6)',
    align: 'center',
    spacing: 0.8,
  });
  text(ctx, 'PRESS R TO WASH ASHORE AGAIN', W / 2, H * 0.6, {
    size: 13,
    weight: 800,
    color: '#ffe6b8',
    align: 'center',
    spacing: 2.4,
  });
}
