// All of the drawing: the tile island, its palms, rocks and berry bushes, the castaway, the
// crabs, the campfire glow and the layer of night that the light pushes back.

import { TILE, WORLD_TILES, WATER, SHALLOW, SAND, GRASS, JUNGLE } from './world.js';
import { hash2 } from './random.js';

const WATER_COLORS = ['#0d3a55', '#104260', '#0c3d59'];
const SHALLOW_COLORS = ['#2f8b92', '#37999f', '#2a8189'];
const SAND_COLORS = ['#e6d3a4', '#e1cd9c', '#e9d7ab'];
const GRASS_COLORS = ['#5b8c4c', '#619552', '#578649'];
const JUNGLE_COLORS = ['#3f6d43', '#446f47', '#3a6540'];

function tileColor(type, tx, ty, seed) {
  const h = hash2(tx, ty, seed + 17);
  if (type === WATER) return WATER_COLORS[Math.floor(h * 3) % 3];
  if (type === SHALLOW) return SHALLOW_COLORS[Math.floor(h * 3) % 3];
  if (type === SAND) return SAND_COLORS[Math.floor(h * 3) % 3];
  if (type === GRASS) return GRASS_COLORS[Math.floor(h * 3) % 3];
  return JUNGLE_COLORS[Math.floor(h * 3) % 3];
}

function isShore(world, tx, ty) {
  const t = world.tile(tx, ty);
  if (t > SHALLOW) return false;
  return (
    world.tile(tx + 1, ty) >= SAND ||
    world.tile(tx - 1, ty) >= SAND ||
    world.tile(tx, ty + 1) >= SAND ||
    world.tile(tx, ty - 1) >= SAND
  );
}

function drawTerrain(ctx, game, W, H) {
  const { world, camera: cam } = game;
  const x0 = Math.floor(cam.x / TILE) - 1;
  const y0 = Math.floor(cam.y / TILE) - 1;
  const x1 = Math.ceil((cam.x + W) / TILE) + 1;
  const y1 = Math.ceil((cam.y + H) / TILE) + 1;
  const t = game.animTime;
  const seed = world.seed;

  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const type = world.tile(tx, ty);
      const sx = tx * TILE - cam.x;
      const sy = ty * TILE - cam.y;
      ctx.fillStyle = tileColor(type, tx, ty, seed);
      ctx.fillRect(sx - 1, sy - 1, TILE + 2, TILE + 2);

      const h = hash2(tx, ty, seed + 41);
      if (type === WATER) {
        // Sparse drifting glints on open water.
        if (h > 0.55) {
          const off = Math.sin(t * 1.6 + tx * 0.5 + ty * 0.8) * 5;
          ctx.strokeStyle = 'rgba(190, 235, 255, 0.13)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(sx + 4 + off * 0.3, sy + 8 + h * 16);
          ctx.lineTo(sx + 20 + off, sy + 8 + h * 16);
          ctx.stroke();
        }
      } else if (type === SHALLOW) {
        const off = Math.sin(t * 2 + tx + ty) * 3;
        ctx.strokeStyle = 'rgba(230, 250, 255, 0.2)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(sx + 3, sy + 14 + off);
        ctx.quadraticCurveTo(sx + 16, sy + 9 + off, sx + 29, sy + 14 + off);
        ctx.stroke();
      } else if (type === SAND) {
        ctx.fillStyle = 'rgba(140, 110, 66, 0.16)';
        const n = hash2(tx, ty, seed + 3);
        ctx.fillRect(sx + 4 + n * 20, sy + 5 + h * 18, 2, 2);
        ctx.fillRect(sx + 16 + h * 10, sy + 20 + n * 7, 1.6, 1.6);
        if (h > 0.85) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
          ctx.beginPath();
          ctx.ellipse(sx + 10 + h * 12, sy + 22, 3, 1.6, 0.4, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Grass tufts, a touch darker in the jungle.
        const dark = type === JUNGLE;
        ctx.strokeStyle = dark ? 'rgba(28, 58, 34, 0.55)' : 'rgba(40, 82, 45, 0.45)';
        ctx.lineWidth = 1.2;
        const bx = sx + 6 + h * 18;
        const by = sy + 10 + hash2(tx, ty, seed + 9) * 14;
        ctx.beginPath();
        ctx.moveTo(bx, by + 4);
        ctx.quadraticCurveTo(bx - 2, by, bx - 3, by - 3);
        ctx.moveTo(bx + 3, by + 4);
        ctx.quadraticCurveTo(bx + 3, by - 1, bx + 5, by - 2);
        ctx.stroke();
        if (dark && h > 0.6) {
          ctx.fillStyle = 'rgba(24, 52, 30, 0.3)';
          ctx.beginPath();
          ctx.ellipse(sx + 16, sy + 18, 9, 5, h, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Foam where the shallows meet the beach.
      if (type <= SHALLOW && isShore(world, tx, ty)) {
        const pulse = 0.35 + Math.sin(t * 1.8 + tx * 0.6 + ty * 0.4) * 0.18;
        ctx.strokeStyle = `rgba(245, 255, 255, ${pulse})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (world.tile(tx + 1, ty) >= SAND) {
          ctx.moveTo(sx + 28, sy + 3);
          ctx.quadraticCurveTo(sx + 33, sy + 16, sx + 28, sy + 29);
        } else if (world.tile(tx - 1, ty) >= SAND) {
          ctx.moveTo(sx + 4, sy + 3);
          ctx.quadraticCurveTo(sx - 1, sy + 16, sx + 4, sy + 29);
        } else if (world.tile(tx, ty + 1) >= SAND) {
          ctx.moveTo(sx + 3, sy + 28);
          ctx.quadraticCurveTo(sx + 16, sy + 33, sx + 29, sy + 28);
        } else {
          ctx.moveTo(sx + 3, sy + 4);
          ctx.quadraticCurveTo(sx + 16, sy - 1, sx + 29, sy + 4);
        }
        ctx.stroke();
      }
    }
  }
}

// ---- props ---------------------------------------------------------------

function drawProp(ctx, prop, game) {
  const cam = game.camera;
  const x = prop.x - cam.x;
  const y = prop.y - cam.y;
  const t = game.animTime;
  const sway = Math.sin(t * 1.1 + prop.sway) * 2 + (prop.shake > 0 ? Math.sin(t * 55) * 4 * prop.shake : 0);

  if (prop.type === 'tree') {
    ctx.fillStyle = 'rgba(10, 30, 18, 0.22)';
    ctx.beginPath();
    ctx.ellipse(x + 8, y + 8, 26, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    if (prop.depleted) {
      ctx.fillStyle = '#7a5334';
      ctx.beginPath();
      ctx.roundRect(x - 8, y - 14, 16, 16, 4);
      ctx.fill();
      ctx.fillStyle = '#a67b4f';
      ctx.beginPath();
      ctx.ellipse(x + sway * 0.2, y - 14, 8, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c99b63';
      ctx.beginPath();
      ctx.ellipse(x + sway * 0.2, y - 14, 4, 2, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    // Curved palm trunk.
    ctx.strokeStyle = '#8a5f3b';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y + 7);
    ctx.quadraticCurveTo(x + sway * 0.4, y - 24, x + sway, y - 48);
    ctx.stroke();
    ctx.strokeStyle = '#a97b4e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 2, y + 5);
    ctx.quadraticCurveTo(x + sway * 0.4 - 2, y - 24, x + sway - 2, y - 47);
    ctx.stroke();

    const crownX = x + sway;
    const crownY = y - 50;
    const leaf = '#3f7a45';
    const leafLight = '#5b9a56';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + prop.tilt;
      const len = 27 + (i % 2) * 5;
      ctx.save();
      ctx.translate(crownX, crownY);
      ctx.rotate(a + 0.25);
      ctx.fillStyle = i % 2 === 0 ? leaf : leafLight;
      ctx.beginPath();
      ctx.ellipse(len * 0.55, 0, len * 0.62, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(20, 60, 30, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.lineTo(len * 1.05, 0);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#5a3f22';
    ctx.beginPath();
    ctx.arc(crownX - 5, crownY + 7, 3.6, 0, Math.PI * 2);
    ctx.arc(crownX + 6, crownY + 5, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 235, 150, 0.25)';
    ctx.beginPath();
    ctx.arc(crownX - 10, crownY - 4, 8, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (prop.type === 'rock') {
    ctx.fillStyle = 'rgba(10, 20, 30, 0.22)';
    ctx.beginPath();
    ctx.ellipse(x + 3, y + 5, 19, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    const chunks = prop.depleted ? 2 : 4;
    for (let i = 0; i < chunks; i++) {
      const a = prop.sway + i * 2.1;
      const off = i === 0 ? 0 : 7;
      const cx = x + Math.cos(a) * off;
      const cy = y + Math.sin(a) * off * 0.5;
      const r = i === 0 ? 12 : 5.5;
      const grad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      grad.addColorStop(0, prop.depleted ? '#98a4ae' : '#aab6c0');
      grad.addColorStop(1, '#6f7d89');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx, cy - r * 0.4, r, r * 0.82, a * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.beginPath();
      ctx.ellipse(cx - r * 0.25, cy - r * 0.7, r * 0.4, r * 0.24, a * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    if (!prop.depleted) {
      ctx.fillStyle = 'rgba(90, 132, 70, 0.55)';
      ctx.beginPath();
      ctx.ellipse(x - 5, y + 1, 5, 2.4, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  // Berry bush.
  ctx.fillStyle = 'rgba(10, 25, 14, 0.2)';
  ctx.beginPath();
  ctx.ellipse(x + 2, y + 5, 17, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  const blobs = [
    [-7, -4, 11],
    [7, -5, 10],
    [0, -11, 11],
    [0, -1, 10],
  ];
  for (let i = 0; i < blobs.length; i++) {
    const [ox, oy, r] = blobs[i];
    ctx.fillStyle = prop.depleted ? '#4c6640' : i % 2 === 0 ? '#3f6f3c' : '#4a7d44';
    ctx.beginPath();
    ctx.arc(x + ox + sway * 0.3, y + oy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  if (!prop.depleted) {
    for (let i = 0; i < 6; i++) {
      const a = i * 1.7 + prop.sway;
      const bx = x + Math.cos(a) * 10;
      const by = y - 6 + Math.sin(a) * 6;
      ctx.fillStyle = i % 2 === 0 ? '#e2445c' : '#ff6b81';
      ctx.beginPath();
      ctx.arc(bx, by, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.strokeStyle = '#6b7a4c';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x - 4, y - 2);
    ctx.lineTo(x - 8, y - 12);
    ctx.moveTo(x + 4, y - 3);
    ctx.lineTo(x + 9, y - 12);
    ctx.stroke();
  }
}

// ---- structures ----------------------------------------------------------

function drawCampfire(ctx, s, game) {
  const x = s.x - game.camera.x;
  const y = s.y - game.camera.y;
  const t = game.animTime;
  const flicker = 1 + Math.sin(t * 11 + s.flicker) * 0.07;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.22, 1.22);
  ctx.translate(-x, -y);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.ellipse(x + 2, y + 8, 22, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.fillStyle = i % 2 === 0 ? '#8a8f96' : '#767d85';
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * 17, y + Math.sin(a) * 9 + 3, 6, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#6d4a2a';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 10, y + 2);
  ctx.lineTo(x + 10, y - 4);
  ctx.moveTo(x + 9, y + 2);
  ctx.lineTo(x - 9, y - 4);
  ctx.stroke();

  // Flame: layered teardrops that lean with the wind.
  const lean = Math.sin(t * 6 + s.flicker) * 2.5;
  const flame = (h, w, color, alpha) => {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x - w, y + 1);
    ctx.quadraticCurveTo(x - w * 0.8, y - h * 0.55, x + lean, y - h);
    ctx.quadraticCurveTo(x + w * 0.8, y - h * 0.55, x + w, y + 1);
    ctx.quadraticCurveTo(x, y + 5, x - w, y + 1);
    ctx.fill();
    ctx.globalAlpha = 1;
  };
  flame(31 * flicker, 13, '#ff6a21', 0.92);
  flame(23 * flicker, 9, '#ffab3f', 0.96);
  flame(13 * flicker, 5, '#fff2c0', 1);

  // Sparks and smoke.
  for (let i = 0; i < 3; i++) {
    const p = ((t * 0.5 + i * 0.33) % 1);
    ctx.globalAlpha = (1 - p) * 0.22;
    ctx.fillStyle = '#cdd6e0';
    ctx.beginPath();
    ctx.arc(x + lean * p * 2 + Math.sin(p * 9 + i) * 6, y - 24 - p * 40, 4 + p * 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.globalAlpha = 0.8;
  ctx.fillStyle = '#ffd27a';
  for (let i = 0; i < 3; i++) {
    const p = (t * 1.6 + i * 0.37) % 1;
    ctx.globalAlpha = (1 - p) * 0.8;
    ctx.fillRect(x + Math.sin(t * 3 + i * 2) * 6, y - 30 - p * 26, 2, 2);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawWall(ctx, s, game) {
  const x = s.x - game.camera.x;
  const y = s.y - game.camera.y;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(x + 3, y + 8, 34, 11, s.angle, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(s.angle + Math.PI / 2);
  for (let i = -1; i <= 1; i++) {
    const px = i * 17;
    ctx.fillStyle = i === 0 ? '#b98a5a' : '#9a7047';
    ctx.beginPath();
    ctx.roundRect(px - 7, -34, 14, 50, 3);
    ctx.fill();
    // Sharpened top.
    ctx.fillStyle = '#d2aa76';
    ctx.beginPath();
    ctx.moveTo(px - 7, -34);
    ctx.lineTo(px, -44);
    ctx.lineTo(px + 7, -34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(60, 36, 18, 0.35)';
    ctx.fillRect(px - 2, -32, 2.4, 46);
    ctx.fillStyle = 'rgba(255, 226, 180, 0.2)';
    ctx.fillRect(px - 5, -20, 2, 32);
  }
  ctx.fillStyle = '#835d39';
  ctx.fillRect(-30, -8, 60, 6);
  ctx.fillRect(-30, 8, 60, 6);
  ctx.fillStyle = 'rgba(255, 220, 160, 0.2)';
  ctx.fillRect(-30, -8, 60, 1.6);
  ctx.restore();
}

function drawStructure(ctx, s, game) {
  if (s.type === 'fire') drawCampfire(ctx, s, game);
  else drawWall(ctx, s, game);
}

// ---- actors --------------------------------------------------------------

function drawCrab(ctx, crab, game) {
  const x = crab.x - game.camera.x;
  const y = crab.y - game.camera.y;
  const t = game.animTime;
  const legBeat = Math.sin(t * 12 + crab.wob) * 3;
  const scale = 1.22;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.translate(-x, -y);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y + 11, 18, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#2b1d38';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(x + side * 8, y + 2);
      ctx.lineTo(x + side * (17 + i * 2), y + 7 + i * 3 + (i % 2 === 0 ? legBeat : -legBeat) * 0.5);
      ctx.stroke();
    }
  }
  // Claws.
  for (let side = -1; side <= 1; side += 2) {
    ctx.fillStyle = '#4a3159';
    ctx.beginPath();
    ctx.ellipse(x + side * 16, y - 7 + (side === 1 ? legBeat * 0.3 : -legBeat * 0.3), 6, 4.5, side * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const grad = ctx.createLinearGradient(x - 16, y - 14, x + 16, y + 8);
  grad.addColorStop(0, '#7c5794');
  grad.addColorStop(0.55, '#4e335f');
  grad.addColorStop(1, '#33203f');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(x, y, 17, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 186, 130, 0.4)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(x, y, 17, 12, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(200, 165, 225, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(x, y - 2, 12, 7, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 235, 235, 0.28)';
  ctx.beginPath();
  ctx.ellipse(x - 5, y - 6, 5, 2.6, -0.4, 0, Math.PI * 2);
  ctx.fill();
  // Amber eyes.
  for (let side = -1; side <= 1; side += 2) {
    ctx.fillStyle = '#ffcf6e';
    ctx.shadowColor = '#ff9a33';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(x + side * 5.5, y - 13, 2.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  if (crab.flash > 0) {
    ctx.globalAlpha = Math.min(0.85, crab.flash * 4);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(x, y, 18, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (crab.hp < crab.maxHp) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(x - 14, y - 28, 28, 4);
    ctx.fillStyle = '#ff5a6e';
    ctx.fillRect(x - 14, y - 28, 28 * Math.max(0, crab.hp / crab.maxHp), 4);
  }
  ctx.restore();
}

function drawPlayer(ctx, p, game) {
  const x = p.x - game.camera.x;
  const y = p.y - game.camera.y;
  const t = game.animTime;
  const bob = p.moving ? Math.sin(p.walkPhase * 2) * 1.5 : Math.sin(t * 2) * 0.6;
  const swing = p.attackAnim > 0 ? 1 - p.attackAnim / 0.24 : 0;
  const gatherSwing = p.gatherAnim > 0 ? Math.sin((1 - p.gatherAnim / 0.3) * Math.PI) : 0;

  ctx.save();
  ctx.translate(x, y - 6);
  ctx.scale(1.16, 1.16);
  ctx.translate(-x, -(y - 6));

  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(x + 1, y + 12, 13, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Feet.
  const stride = p.moving ? Math.sin(p.walkPhase * 2) * 4 : 0;
  ctx.fillStyle = '#4b3a2c';
  ctx.beginPath();
  ctx.ellipse(x - 5, y + 9 + stride * 0.4, 4, 3, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 5, y + 9 - stride * 0.4, 4, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body.
  ctx.fillStyle = p.hurt > 0 && Math.floor(t * 20) % 2 === 0 ? '#ff9a9a' : '#c97042';
  ctx.beginPath();
  ctx.ellipse(x, y - 2 + bob, 11, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.beginPath();
  ctx.ellipse(x - 3, y - 6 + bob, 5, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Satchel.
  ctx.fillStyle = '#6d4f34';
  ctx.beginPath();
  ctx.roundRect(x - 10, y - 4 + bob, 6, 9, 2);
  ctx.fill();

  // Arm and spear, pointing at the cursor direction.
  const armBase = p.facing;
  let armAngle = armBase;
  if (p.attackAnim > 0) armAngle = armBase - 0.95 + swing * 1.9;
  else if (gatherSwing > 0) armAngle = armBase - 0.4 + gatherSwing * 0.9;
  ctx.save();
  ctx.translate(x, y - 3 + bob);
  ctx.rotate(armAngle);
  ctx.strokeStyle = '#e0ac80';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(4, 0);
  ctx.lineTo(13, 0);
  ctx.stroke();
  ctx.strokeStyle = '#9b7448';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(8, 0);
  ctx.lineTo(31, 0);
  ctx.stroke();
  ctx.fillStyle = '#d9d3c4';
  ctx.beginPath();
  ctx.moveTo(31, -3.4);
  ctx.lineTo(39, 0);
  ctx.lineTo(31, 3.4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Head with a straw hat.
  ctx.fillStyle = '#e8b58a';
  ctx.beginPath();
  ctx.arc(x, y - 15 + bob, 7.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3b2b22';
  ctx.beginPath();
  ctx.arc(x - 1, y - 17 + bob, 6.4, Math.PI * 0.9, Math.PI * 1.9);
  ctx.fill();
  ctx.fillStyle = '#e2c274';
  ctx.beginPath();
  ctx.ellipse(x, y - 20 + bob, 12.5, 5, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#cfa94f';
  ctx.beginPath();
  ctx.ellipse(x, y - 23 + bob, 7, 4.4, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 245, 200, 0.5)';
  ctx.beginPath();
  ctx.ellipse(x - 2, y - 21 + bob, 8, 2, 0.15, 0, Math.PI * 2);
  ctx.fill();

  if (p.attackAnim > 0) {
    const a = p.facing;
    ctx.strokeStyle = `rgba(255, 250, 230, ${0.85 * (p.attackAnim / 0.24)})`;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(x, y - 2, 46, a - 1.1 + swing * 2.2, a - 0.5 + swing * 2.2);
    ctx.stroke();
  }
  ctx.restore();
}

// ---- effects -------------------------------------------------------------

function drawEffects(ctx, game) {
  for (const f of game.effects) {
    if (f.kind === 'text') {
      const k = f.life / f.maxLife;
      ctx.globalAlpha = Math.min(1, k * 1.8);
      ctx.font = `700 ${f.size || 15}px system-ui, -apple-system, "Segoe UI", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(6, 10, 18, 0.8)';
      const sx = f.x - game.camera.x;
      const sy = f.y - game.camera.y - (1 - k) * 26;
      ctx.strokeText(f.text, sx, sy);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, sx, sy);
      ctx.globalAlpha = 1;
    } else if (f.kind === 'chunk') {
      const k = f.life / f.maxLife;
      ctx.globalAlpha = k;
      ctx.fillStyle = f.color;
      const sx = f.x - game.camera.x;
      const sy = f.y - game.camera.y;
      ctx.beginPath();
      ctx.arc(sx, sy, f.size * (0.5 + k * 0.7), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}

// ---- weather -------------------------------------------------------------

function drawWeather(ctx, game, W, H) {
  const { world } = game;
  const t = game.animTime;
  if (world.fog > 0.02) {
    for (let i = 0; i < 7; i++) {
      const seed = i * 131;
      const speed = 9 + (i % 3) * 6;
      const fx = ((hash2(i, 1, seed) * (W + 400) + t * speed) % (W + 500)) - 250;
      const fy = hash2(i, 2, seed) * H;
      const r = 120 + hash2(i, 3, seed) * 150;
      const grad = ctx.createRadialGradient(fx, fy, 0, fx, fy, r);
      const a = world.fog * (0.1 + hash2(i, 4, seed) * 0.09);
      grad.addColorStop(0, `rgba(196, 213, 226, ${a})`);
      grad.addColorStop(1, 'rgba(196, 213, 226, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(fx, fy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (world.rain > 0.03) {
    const count = Math.floor(210 * world.rain);
    const slant = 0.22 + world.wind * 0.3;
    ctx.strokeStyle = `rgba(196, 226, 250, ${0.26 + world.rain * 0.32})`;
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const speed = 540 + hash2(i, 0, 7) * 320;
      const x = ((hash2(i, 1, 7) * W + t * speed * slant * 0.25) % (W + 60)) - 30;
      const y = ((hash2(i, 2, 7) * H + t * speed) % (H + 90)) - 40;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 6.5 * slant * 2, y + 19);
    }
    ctx.stroke();
    ctx.fillStyle = `rgba(210, 236, 252, ${0.14 + world.rain * 0.16})`;
    for (let i = 0; i < 26; i++) {
      const x = ((hash2(i, 3, 11) * W + t * 70) % W);
      const y = ((hash2(i, 4, 11) * H + t * 110) % H);
      ctx.beginPath();
      ctx.ellipse(x, y, 6, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// ---- light and mood ------------------------------------------------------

function drawLighting(ctx, game, W, H) {
  const { world } = game;
  const dark = world.darkness;
  const t = game.animTime;

  // Warm glow from every fire, laid down before the dark layer.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const s of game.structures) {
    if (s.type !== 'fire') continue;
    const x = s.x - game.camera.x;
    const y = s.y - game.camera.y;
    if (x < -320 || y < -320 || x > W + 320 || y > H + 320) continue;
    const flick = 1 + Math.sin(t * 9 + s.flicker) * 0.05;
    const radius = 285 * flick;
    const grad = ctx.createRadialGradient(x, y - 6, 6, x, y - 6, radius);
    grad.addColorStop(0, 'rgba(255, 176, 84, 0.36)');
    grad.addColorStop(0.42, 'rgba(255, 132, 52, 0.16)');
    grad.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y - 6, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  if (dark > 0.01) {
    if (game.darkCanvas === null) game.darkCanvas = document.createElement('canvas');
    const layer = game.darkCanvas;
    if (layer.width !== W || layer.height !== H) {
      layer.width = W;
      layer.height = H;
    }
    const lctx = layer.getContext('2d');
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.clearRect(0, 0, W, H);
    lctx.fillStyle = `rgba(5, 9, 26, ${0.84 * dark})`;
    lctx.fillRect(0, 0, W, H);
    lctx.globalCompositeOperation = 'destination-out';

    const cut = (sx, sy, radius, strength) => {
      const g = lctx.createRadialGradient(sx, sy, radius * 0.1, sx, sy, radius);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(0.55, `rgba(0,0,0,${strength * 0.75})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(sx, sy, radius, 0, Math.PI * 2);
      lctx.fill();
    };

    for (const s of game.structures) {
      if (s.type !== 'fire') continue;
      const x = s.x - game.camera.x;
      const y = s.y - game.camera.y;
      const flick = 1 + Math.sin(t * 9 + s.flicker) * 0.05;
      cut(x, y - 6, 278 * flick, 1);
      cut(x, y - 6, 372 * flick, 0.5);
    }
    cut(game.player.x - game.camera.x, game.player.y - game.camera.y, 126, 0.7);
    lctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(layer, 0, 0);
  }

  // Sky colour cast: warm at the edges of the day, cold at night.
  const phase = world.phase;
  if (phase === 'DAWN') {
    ctx.fillStyle = 'rgba(255, 168, 96, 0.1)';
    ctx.fillRect(0, 0, W, H);
  } else if (phase === 'DUSK') {
    ctx.fillStyle = 'rgba(255, 110, 70, 0.12)';
    ctx.fillRect(0, 0, W, H);
  } else if (phase === 'NIGHT') {
    ctx.fillStyle = 'rgba(30, 52, 122, 0.12)';
    ctx.fillRect(0, 0, W, H);
  }
  if (world.rain > 0.05) {
    ctx.fillStyle = `rgba(16, 28, 44, ${world.rain * 0.1})`;
    ctx.fillRect(0, 0, W, H);
  }
}

function drawVignette(ctx, W, H) {
  const grad = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.32, W / 2, H / 2, Math.max(W, H) * 0.72);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.34)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
}

export function drawScene(ctx, game, W, H) {
  ctx.fillStyle = '#0a2f49';
  ctx.fillRect(0, 0, W, H);
  drawTerrain(ctx, game, W, H);

  const cam = game.camera;
  const margin = 90;
  const items = [];
  for (const prop of game.world.queryRect(cam.x - margin, cam.y - margin, cam.x + W + margin, cam.y + H + margin)) {
    if (prop.x < cam.x - margin || prop.x > cam.x + W + margin || prop.y < cam.y - margin || prop.y > cam.y + H + margin) continue;
    items.push({ y: prop.y, draw: () => drawProp(ctx, prop, game) });
  }
  for (const s of game.structures) {
    if (s.x < cam.x - margin || s.x > cam.x + W + margin || s.y < cam.y - margin || s.y > cam.y + H + margin) continue;
    items.push({ y: s.y + 4, draw: () => drawStructure(ctx, s, game) });
  }
  for (const crab of game.creatures.list) {
    if (crab.x < cam.x - margin || crab.x > cam.x + W + margin || crab.y < cam.y - margin || crab.y > cam.y + H + margin) continue;
    items.push({ y: crab.y + 12, draw: () => drawCrab(ctx, crab, game) });
  }
  items.push({ y: game.player.y + 22, draw: () => drawPlayer(ctx, game.player, game) });
  items.sort((a, b) => a.y - b.y);
  for (const item of items) item.draw();

  // Small names under built things, so the fire and the wall read at a glance.
  ctx.textAlign = 'center';
  ctx.font = '700 9px system-ui, -apple-system, "Segoe UI", sans-serif';
  for (const s of game.structures) {
    const sx = s.x - cam.x;
    const sy = s.y - cam.y + (s.type === 'fire' ? 36 : 40);
    if (sx < -60 || sx > W + 60 || sy < -20 || sy > H + 40) continue;
    const label = s.type === 'fire' ? 'CAMPFIRE' : 'PALISADE';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(6, 10, 18, 0.75)';
    ctx.strokeText(label, sx, sy);
    ctx.fillStyle = s.type === 'fire' ? 'rgba(255, 214, 150, 0.9)' : 'rgba(236, 218, 190, 0.8)';
    ctx.fillText(label, sx, sy);
  }
  ctx.textAlign = 'left';

  // The ring around whatever the castaway would gather next.
  const target = game.target;
  if (target !== null && !target.depleted) {
    const x = target.x - cam.x;
    const y = target.y - cam.y;
    ctx.strokeStyle = 'rgba(255, 236, 180, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 5]);
    ctx.lineDashOffset = -game.animTime * 14;
    ctx.beginPath();
    ctx.ellipse(x, y + 4, target.r + 12, (target.r + 12) * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  drawEffects(ctx, game);
  drawWeather(ctx, game, W, H);
  drawLighting(ctx, game, W, H);
  drawVignette(ctx, W, H);
}
