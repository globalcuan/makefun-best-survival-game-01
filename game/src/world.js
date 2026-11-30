// The island: a seeded tile map, its trees, rocks and berry bushes, the weather on top of it,
// and the clock that swings the sky from dawn to night. Nothing here draws; render.js reads it.

import { mulberry32, hash2, fbm2 } from './random.js';

export const TILE = 32;
export const WORLD_TILES = 88;
export const DAY_LENGTH = 170; // seconds for a full dawn-to-dawn turn of the sky
export const DARK_NIGHT = 0.8;
export const WATER = 0;
export const SHALLOW = 1;
export const SAND = 2;
export const GRASS = 3;
export const JUNGLE = 4;

const PROP_SPEC = {
  tree: { r: 17, charges: 3, regrow: 78, radius: 8 },
  rock: { r: 14, charges: 2, regrow: 110, radius: 10 },
  bush: { r: 12, charges: 2, regrow: 52, radius: 0 },
};

// Sky brightness through one day: 1 is black night, 0 is full sun. Keyframes in day fraction.
const LIGHT_KEYS = [
  [0.0, 0.56],
  [0.05, 0.42],
  [0.11, 0.08],
  [0.18, 0.0],
  [0.55, 0.0],
  [0.61, 0.06],
  [0.67, 0.3],
  [0.73, 0.56],
  [0.79, 0.76],
  [0.95, 0.8],
  [1.0, 0.56],
];

export const PHASE_COLOR = {
  DAWN: '#ffc169',
  DAY: '#8fe3b0',
  DUSK: '#ff9a6b',
  NIGHT: '#93a9ff',
};

export class World {
  constructor(seed = 7) {
    this.seed = seed >>> 0;
    this.rng = mulberry32(this.seed ^ 0x9e3779b9);
    this.tiles = new Uint8Array(WORLD_TILES * WORLD_TILES);
    this.props = [];
    this.grid = new Map();
    this.time = 0.3; // start mid-morning
    this.day = 1;
    this.timeScale = 1;
    this.rain = 0;
    this.fog = 0;
    this.rainTarget = 0;
    this.fogTarget = 0;
    this.weatherClock = 20;
    this.wind = 0.35;
    this.generate();
    this.spawn = this.findSpawn();
    this.scatterProps();
  }

  // ---- terrain -----------------------------------------------------------

  tileIndex(tx, ty) {
    return ty * WORLD_TILES + tx;
  }

  tile(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= WORLD_TILES || ty >= WORLD_TILES) return WATER;
    return this.tiles[ty * WORLD_TILES + tx];
  }

  tileAtPx(x, y) {
    return this.tile(Math.floor(x / TILE), Math.floor(y / TILE));
  }

  generate() {
    const N = WORLD_TILES;
    const cx = (N - 1) / 2;
    const cy = (N - 1) / 2;
    for (let ty = 0; ty < N; ty++) {
      for (let tx = 0; tx < N; tx++) {
        const dx = (tx - cx) / (N * 0.5);
        const dy = (ty - cy) / (N * 0.5);
        const d = Math.sqrt(dx * dx + dy * dy);
        const n = fbm2(tx * 0.062, ty * 0.062, this.seed, 4);
        const n2 = fbm2(tx * 0.019, ty * 0.019, this.seed + 71, 3);
        let h = 0.76 - d * 0.86 + (n - 0.5) * 0.78 + (n2 - 0.5) * 0.34;
        // A small bay bites into the south-east shore so the island is not a perfect blob.
        const bay = Math.hypot((tx - N * 0.74) / N, (ty - N * 0.68) / N);
        h -= Math.max(0, 0.2 - bay) * 7.0;
        let t;
        if (h < -0.06) t = WATER;
        else if (h < 0.055) t = SHALLOW;
        else if (h < 0.135) t = SAND;
        else if (h < 0.36) t = GRASS;
        else t = JUNGLE;
        this.tiles[ty * N + tx] = t;
      }
    }
  }

  findSpawn() {
    const N = WORLD_TILES;
    const mid = Math.floor(N / 2);
    for (let ring = 0; ring < 26; ring++) {
      for (let ty = mid - ring; ty <= mid + ring; ty++) {
        for (let tx = mid - ring; tx <= mid + ring; tx++) {
          if (this.tile(tx, ty) !== GRASS) continue;
          let clear = true;
          for (let oy = -1; oy <= 1 && clear; oy++) {
            for (let ox = -1; ox <= 1; ox++) {
              if (this.tile(tx + ox, ty + oy) < SAND) {
                clear = false;
                break;
              }
            }
          }
          if (clear) return { x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 };
        }
      }
    }
    return { x: (mid * TILE) + TILE / 2, y: (mid * TILE) + TILE / 2 };
  }

  scatterProps() {
    const counts = [
      ['tree', 320],
      ['rock', 120],
      ['bush', 170],
    ];
    for (const [type, count] of counts) {
      const spec = PROP_SPEC[type];
      let placed = 0;
      let guard = 0;
      while (placed < count && guard < count * 60) {
        guard++;
        const tx = 2 + Math.floor(this.rng() * (WORLD_TILES - 4));
        const ty = 2 + Math.floor(this.rng() * (WORLD_TILES - 4));
        const t = this.tile(tx, ty);
        if (type === 'bush' ? t !== GRASS && t !== JUNGLE : t !== GRASS && t !== JUNGLE && t !== SAND) continue;
        const x = tx * TILE + TILE / 2 + (this.rng() - 0.5) * 16;
        const y = ty * TILE + TILE / 2 + (this.rng() - 0.5) * 16;
        if (Math.hypot(x - this.spawn.x, y - this.spawn.y) < 150) continue;
        if (Math.abs(x - this.spawn.x) > WORLD_TILES * TILE * 0.46 || Math.abs(y - this.spawn.y) > WORLD_TILES * TILE * 0.46) continue;
        let crowded = false;
        for (const other of this.query(x, y, 40)) {
          if (Math.hypot(other.x - x, other.y - y) < 40) {
            crowded = true;
            break;
          }
        }
        if (crowded) continue;
        const prop = {
          id: this.props.length + 1,
          type,
          x,
          y,
          r: spec.r,
          charges: spec.charges,
          maxCharges: spec.charges,
          depleted: false,
          regrowTimer: 0,
          shake: 0,
          sway: this.rng() * Math.PI * 2,
          tilt: (this.rng() - 0.5) * 0.4,
          variant: Math.floor(this.rng() * 3),
        };
        this.props.push(prop);
        this.indexProp(prop);
        placed++;
      }
    }
  }

  // ---- spatial index -----------------------------------------------------

  indexProp(prop) {
    const key = `${Math.floor(prop.x / 160)},${Math.floor(prop.y / 160)}`;
    let bucket = this.grid.get(key);
    if (bucket === undefined) {
      bucket = [];
      this.grid.set(key, bucket);
    }
    bucket.push(prop);
  }

  query(x, y, radius) {
    const out = [];
    const cx0 = Math.floor((x - radius) / 160);
    const cx1 = Math.floor((x + radius) / 160);
    const cy0 = Math.floor((y - radius) / 160);
    const cy1 = Math.floor((y + radius) / 160);
    for (let cy = cy0; cy <= cy1; cy++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        const bucket = this.grid.get(`${cx},${cy}`);
        if (bucket === undefined) continue;
        for (const prop of bucket) {
          if (Math.hypot(prop.x - x, prop.y - y) <= radius + prop.r) out.push(prop);
        }
      }
    }
    return out;
  }

  queryRect(x0, y0, x1, y1) {
    const out = [];
    const midX = (x0 + x1) / 2;
    const midY = (y0 + y1) / 2;
    const radius = Math.hypot(x1 - x0, y1 - y0) / 2 + 20;
    const cx0 = Math.floor((midX - radius) / 160);
    const cx1 = Math.floor((midX + radius) / 160);
    const cy0 = Math.floor((midY - radius) / 160);
    const cy1 = Math.floor((midY + radius) / 160);
    for (let cy = cy0; cy <= cy1; cy++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        const bucket = this.grid.get(`${cx},${cy}`);
        if (bucket === undefined) continue;
        for (const prop of bucket) {
          if (prop.x >= x0 - 40 && prop.x <= x1 + 40 && prop.y >= y0 - 40 && prop.y <= y1 + 40) out.push(prop);
        }
      }
    }
    return out;
  }

  nearestProp(x, y, types, maxDist = 900) {
    let best = null;
    let bestD = maxDist;
    for (const prop of this.query(x, y, maxDist)) {
      if (prop.depleted) continue;
      if (types !== null && !types.includes(prop.type)) continue;
      const d = Math.hypot(prop.x - x, prop.y - y);
      if (d < bestD) {
        bestD = d;
        best = prop;
      }
    }
    return best;
  }

  // ---- movement rules ----------------------------------------------------

  isLandPx(x, y) {
    return this.tileAtPx(x, y) >= SAND;
  }

  walkableCircle(x, y, r) {
    if (x < r + 8 || y < r + 8 || x > WORLD_TILES * TILE - r - 8 || y > WORLD_TILES * TILE - r - 8) return false;
    const probes = [
      [0, 0],
      [r, 0],
      [-r, 0],
      [0, r],
      [0, -r],
      [r * 0.7, r * 0.7],
      [-r * 0.7, r * 0.7],
      [r * 0.7, -r * 0.7],
      [-r * 0.7, -r * 0.7],
    ];
    for (const [ox, oy] of probes) {
      if (this.tileAtPx(x + ox, y + oy) <= SHALLOW) return false;
    }
    return true;
  }

  propBlocked(x, y, r) {
    for (const prop of this.query(x, y, r + 22)) {
      if (prop.type === 'bush' || prop.depleted) continue;
      const solid = PROP_SPEC[prop.type].radius;
      if (Math.hypot(prop.x - x, prop.y - y) < solid + r) return true;
    }
    return false;
  }

  // ---- sky ---------------------------------------------------------------

  get phase() {
    const t = this.time % 1;
    if (t < 0.1) return 'DAWN';
    if (t < 0.58) return 'DAY';
    if (t < 0.72) return 'DUSK';
    return 'NIGHT';
  }

  get darkness() {
    const t = this.time % 1;
    for (let i = 0; i < LIGHT_KEYS.length - 1; i++) {
      const [t0, v0] = LIGHT_KEYS[i];
      const [t1, v1] = LIGHT_KEYS[i + 1];
      if (t >= t0 && t <= t1) {
        const k = (t - t0) / (t1 - t0);
        return v0 + (v1 - v0) * k;
      }
    }
    return 0;
  }

  get isNight() {
    return this.darkness > 0.5;
  }

  /** 0 just after midnight, 0.5 at dusk, 1 at the end of night: useful for moon placement. */
  get nightAmount() {
    return Math.min(1, this.darkness / DARK_NIGHT);
  }

  /** Seconds of daylight left before night proper, or negative at night. */
  secondsToNight() {
    const t = this.time % 1;
    if (t < 0.72) return (0.72 - t) * DAY_LENGTH;
    return -(t - 0.72) * DAY_LENGTH;
  }

  setSky(time, day = this.day) {
    this.time = time % 1;
    this.day = day;
  }

  setWeather(rain, fog) {
    this.rain = rain;
    this.rainTarget = rain;
    this.fog = fog;
    this.fogTarget = fog;
    this.weatherClock = 9999;
  }

  // ---- clock, weather, regrowth -----------------------------------------

  update(dt) {
    if (this.timeScale > 0) {
      this.time += (dt * this.timeScale) / DAY_LENGTH;
      if (this.time >= 1) {
        this.time -= 1;
        this.day += 1;
      }
    }
    this.rain += (this.rainTarget - this.rain) * Math.min(1, dt * 0.45);
    this.fog += (this.fogTarget - this.fog) * Math.min(1, dt * 0.4);
    if (this.weatherClock < 9000) {
      this.weatherClock -= dt;
      if (this.weatherClock <= 0) {
        this.weatherClock = 16 + this.rng() * 22;
        const roll = this.rng();
        if (roll < 0.42) {
          this.rainTarget = 0;
          this.fogTarget = 0;
        } else if (roll < 0.72) {
          this.rainTarget = 0.35 + this.rng() * 0.45;
          this.fogTarget = 0.1;
        } else {
          this.rainTarget = 0;
          this.fogTarget = 0.4 + this.rng() * 0.35;
        }
        this.wind = 0.2 + this.rng() * 0.5;
      }
    }
    for (const prop of this.props) {
      if (prop.shake > 0) prop.shake = Math.max(0, prop.shake - dt);
      if (prop.depleted) {
        prop.regrowTimer -= dt;
        if (prop.regrowTimer <= 0) {
          prop.depleted = false;
          prop.charges = prop.maxCharges;
        }
      }
    }
  }

  /** A walkable spot on land, at least `min` and at most `max` px from the player, clear of campfire light. */
  findNightSpawn(px, py, min, max, minFireDist = 0) {
    for (let i = 0; i < 90; i++) {
      const angle = this.rng() * Math.PI * 2;
      const dist = min + this.rng() * (max - min);
      const x = px + Math.cos(angle) * dist;
      const y = py + Math.sin(angle) * dist;
      if (!this.isLandPx(x, y)) continue;
      if (!this.walkableCircle(x, y, 16)) continue;
      if (this.props.some((p) => !p.depleted && p.type !== 'bush' && Math.hypot(p.x - x, p.y - y) < 30)) continue;
      return { x, y };
    }
    return null;
  }
}

/** A deterministic speckle: render.js uses this for sand and grass detail without per-tile randomness. */
export function tileNoise(tx, ty, seed, salt = 0) {
  return hash2(tx, ty, seed + salt * 977);
}
