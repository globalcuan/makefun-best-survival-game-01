// Dusk crabs: they crawl out of the surf when the light goes, hunt by scent, and refuse to
// step into campfire light. They can be fought, and they drop meat.

export class Crab {
  constructor(x, y, rng) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.r = 15;
    this.hp = 52;
    this.maxHp = 52;
    this.facing = 0;
    this.attackCd = 0.6;
    this.flash = 0;
    this.wob = rng() * Math.PI * 2;
    this.speed = 74 + rng() * 14;
    this.aggro = 0;
    this.scuttle = 0;
    this.dead = false;
  }

  update(dt, game) {
    const p = game.player;
    const dx = p.x - this.x;
    const dy = p.y - this.y;
    const dist = Math.hypot(dx, dy) || 1;
    this.flash = Math.max(0, this.flash - dt);
    this.attackCd = Math.max(0, this.attackCd - dt);
    this.scuttle += dt;
    this.wob += dt * (6 + this.aggro * 5);

    const light = game.nearestCampfire(this.x, this.y);
    const inLight = light !== null && light.dist < light.radius * 0.94;
    let ax = 0;
    let ay = 0;

    if (inLight) {
      // Repelled: scramble back out of the glow, hissing.
      ax = -dx / dist;
      ay = -dy / dist;
      this.aggro = Math.max(0, this.aggro - dt);
    } else if (dist < 560) {
      ax = dx / dist;
      ay = dy / dist;
      this.aggro = Math.min(1, this.aggro + dt * 0.8);
    } else {
      const drift = Math.sin(this.wob * 0.3) * 0.5 + Math.cos(this.wob * 0.17) * 0.5;
      ax = Math.cos(this.wob * 0.2) * 0.4 + (dx / dist) * 0.4;
      ay = Math.sin(this.wob * 0.2) * 0.4 + drift * 0.2 + (dy / dist) * 0.4;
    }

    // Keep a little space from siblings so two crabs never draw on the same pixel.
    for (const other of game.creatures.list) {
      if (other === this) continue;
      const ox = this.x - other.x;
      const oy = this.y - other.y;
      const od = Math.hypot(ox, oy);
      if (od > 0.001 && od < 34) {
        ax += (ox / od) * 0.9;
        ay += (oy / od) * 0.9;
      }
    }
    const alen = Math.hypot(ax, ay) || 1;
    ax /= alen;
    ay /= alen;
    this.facing = Math.atan2(ay, ax);

    const speed = this.speed * (inLight ? 1.25 : 1) * (0.75 + this.aggro * 0.45);
    const nx = this.x + ax * speed * dt;
    if (game.creatureCanStand(nx, this.y, this.r)) this.x = nx;
    const ny = this.y + ay * speed * dt;
    if (game.creatureCanStand(this.x, ny, this.r)) this.y = ny;

    if (!inLight && dist < this.r + p.radius + 6 && this.attackCd <= 0) {
      this.attackCd = 1.05;
      p.hurtBy(7);
      game.shake = 0.32;
      game.floatText(p.x, p.y - 44, '-7', '#ff7d7d', 0.9);
      game.burst(p.x, p.y - 8, '#c83b52', 7);
    }
  }
}

export class Creatures {
  constructor() {
    this.list = [];
    this.spawnTimer = 2.2;
  }

  reset() {
    this.list.length = 0;
    this.spawnTimer = 2.2;
  }

  spawn(x, y, rng) {
    const crab = new Crab(x, y, rng);
    this.list.push(crab);
    return crab;
  }

  update(game, dt) {
    const dark = game.world.darkness;
    const night = dark > 0.42;

    if (night) {
      this.spawnTimer -= dt;
      const cap = Math.min(6, 2 + Math.floor((game.world.day - 1) * 0.8));
      if (this.spawnTimer <= 0 && this.list.length < cap) {
        this.spawnTimer = 2.8 + game.rng() * 2.2;
        for (let tries = 0; tries < 4; tries++) {
          const spot = game.world.findNightSpawn(game.player.x, game.player.y, 330, 560, 250);
          if (spot === null) break;
          let lit = false;
          for (const s of game.structures) {
            if (s.type !== 'fire') continue;
            if (Math.hypot(s.x - spot.x, s.y - spot.y) < 230) {
              lit = true;
              break;
            }
          }
          if (lit) continue;
          this.spawn(spot.x, spot.y, game.rng);
          break;
        }
      }
    } else if (this.list.length > 0) {
      // Daylight: whatever is left scuttles for the water and fades away.
      for (const crab of this.list) {
        crab.scuttle += dt;
      }
      this.list = this.list.filter((crab) => {
        const away = Math.hypot(crab.x - game.player.x, crab.y - game.player.y);
        return away < 900 && dark > 0.12;
      });
    }

    for (const crab of this.list) crab.update(dt, game);
    this.list = this.list.filter((crab) => !crab.dead);
  }

  /** The crab nearest a point, for HUD threat counts. */
  nearest(x, y, maxDist = 700) {
    let best = null;
    let bestD = maxDist;
    for (const crab of this.list) {
      const d = Math.hypot(crab.x - x, crab.y - y);
      if (d < bestD) {
        bestD = d;
        best = crab;
      }
    }
    return best;
  }
}
