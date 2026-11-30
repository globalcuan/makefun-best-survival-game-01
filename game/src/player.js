// The castaway: walking, health and hunger, the pack, eating, and the little timers that make
// a hit or a pickup read instantly.

export const MAX_HP = 100;
export const MAX_HUNGER = 100;
export const HUNGER_RATE = 0.5; // hunger points per second

export class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.radius = 13;
    this.speed = 176;
    this.hp = MAX_HP;
    this.maxHp = MAX_HP;
    this.hunger = 88;
    this.maxHunger = MAX_HUNGER;
    this.inv = { wood: 2, stone: 1, food: 3 };
    this.facing = -Math.PI / 2;
    this.walkPhase = 0;
    this.moving = false;
    this.attackCd = 0;
    this.attackAnim = 0;
    this.swing = 0;
    this.gatherCd = 0;
    this.gatherAnim = 0;
    this.hurt = 0;
    this.eatFlash = 0;
    this.pulse = { wood: 0, stone: 0, food: 0 };
    this.steps = 0;
  }

  update(dt, intent, game) {
    let ix = Number(intent.x) || 0;
    let iy = Number(intent.y) || 0;
    const len = Math.hypot(ix, iy);
    if (len > 0.01) {
      ix /= len;
      iy /= len;
      this.facing = Math.atan2(iy, ix);
      this.moving = true;
    } else {
      this.moving = false;
    }
    const k = Math.min(1, dt * 14);
    this.vx += (ix * this.speed - this.vx) * k;
    this.vy += (iy * this.speed - this.vy) * k;

    const nx = this.x + this.vx * dt;
    if (game.canStand(nx, this.y, this.radius)) this.x = nx;
    else this.vx *= -0.15;
    const ny = this.y + this.vy * dt;
    if (game.canStand(this.x, ny, this.radius)) this.y = ny;
    else this.vy *= -0.15;

    const speed = Math.hypot(this.vx, this.vy);
    this.walkPhase += dt * (speed / 24);
    if (speed > 150) this.steps += dt;

    // Hunger falls all day; at zero it starts taking health. A warm fire and a full belly give it back.
    this.hunger = Math.max(0, this.hunger - dt * HUNGER_RATE);
    if (this.hunger <= 0) this.hp -= dt * 3.4;
    else if (this.hunger > 62 && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + dt * 0.55);
    if (game.nearCampfire(this.x, this.y, 130)) this.hp = Math.min(this.maxHp, this.hp + dt * 1.1);
    this.hp = Math.min(this.maxHp, this.hp);

    this.attackCd = Math.max(0, this.attackCd - dt);
    this.attackAnim = Math.max(0, this.attackAnim - dt);
    this.gatherCd = Math.max(0, this.gatherCd - dt);
    this.gatherAnim = Math.max(0, this.gatherAnim - dt);
    this.hurt = Math.max(0, this.hurt - dt);
    this.eatFlash = Math.max(0, this.eatFlash - dt);
    for (const key of Object.keys(this.pulse)) this.pulse[key] = Math.max(0, this.pulse[key] - dt);
  }

  addItem(kind, amount) {
    this.inv[kind] = Math.max(0, (this.inv[kind] || 0) + amount);
    if (kind in this.pulse) this.pulse[kind] = 0.55;
  }

  eat(game) {
    if (this.inv.food <= 0 || this.hunger >= this.maxHunger - 0.5) return false;
    this.inv.food -= 1;
    this.pulse.food = 0.55;
    this.hunger = Math.min(this.maxHunger, this.hunger + 24);
    this.eatFlash = 0.7;
    game.floatText(this.x + 14, this.y - 36, '+24 FOOD', '#ffd479', 1.1);
    game.burst(this.x, this.y - 10, '#ff8ba0', 9);
    return true;
  }

  hurtBy(amount) {
    this.hp -= amount;
    this.hurt = 0.4;
  }
}
