// Particles: dust puffs where wheels touch, wood chips and sparks when a
// beam snaps, and confetti when the cart crosses. Purely visual, drawn as
// small canvas shapes, never part of the physics.
import { mulberry32, range } from './random.js';

export class Particles {
  constructor() {
    this.items = [];
  }

  /** A burst of `count` chips at (x, y) in the given colours. */
  burst(x, y, count, colors, options = {}) {
    const rng = mulberry32((Math.random() * 1e9) | 0);
    for (let i = 0; i < count; i += 1) {
      const angle = rng() * Math.PI * 2;
      const speed = range(rng, 1, options.speed ?? 5);
      this.items.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (options.up ?? 1.5),
        life: 1,
        decay: range(rng, 0.015, 0.045),
        size: range(rng, 2, options.size ?? 6),
        color: colors[Math.floor(rng() * colors.length)],
        spin: range(rng, -0.3, 0.3),
        angle: rng() * Math.PI,
        shape: options.shape ?? 'chip',
        gravity: options.gravity ?? 0.22,
      });
    }
  }

  /** A soft dust puff, for wheel contact and landings. */
  dust(x, y, count = 6) {
    this.burst(x, y, count, ['#cbb896', '#b8a684', '#d8c9a8'], {
      speed: 1.6,
      size: 5,
      up: 0.4,
      gravity: 0.02,
      shape: 'puff',
    });
  }

  /** Confetti for a crossing: bright, slow-falling, no gravity rush. */
  confetti(x, y, count = 90) {
    this.burst(x, y, count, ['#ffb347', '#7ee787', '#6fa8c9', '#ff5a4e', '#ffd9a0', '#e08a5a'], {
      speed: 4.5,
      size: 7,
      up: 3,
      gravity: 0.09,
      shape: 'chip',
    });
  }

  step() {
    for (const p of this.items) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.vx *= 0.99;
      p.angle += p.spin;
      p.life -= p.decay;
    }
    this.items = this.items.filter((p) => p.life > 0 && p.y < 900);
  }

  draw(ctx) {
    for (const p of this.items) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = p.color;
      if (p.shape === 'puff') {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * (1.6 - p.life * 0.6), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      }
      ctx.restore();
    }
  }
}
