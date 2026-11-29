// Levels: where the chasm sits, where the cart starts and where it must
// arrive, plus the decorative props (crates, balls, a wrecking ball) that
// make the sandbox feel lived in. All geometry derives from the level's gap
// so a wider gap is a harder crossing, not a different game.
import { LEVELS, WORLD } from './config.js';
import { mulberry32, range } from './random.js';
import { SimLink, SimPoint } from './physics.js';

/** Geometry for one level: gap edges, start line and finish line. */
export function levelGeometry(levelIndex) {
  const level = LEVELS[levelIndex % LEVELS.length];
  const gap = level.gap;
  const gapStart = (WORLD.width - gap) / 2;
  const gapEnd = gapStart + gap;
  return {
    level,
    levelIndex,
    gapStart,
    gapEnd,
    startX: gapStart - 190,
    finishX: gapEnd + 130,
  };
}

/**
 * A loose prop: a ball, a crate or a wrecking ball on a chain. Props are
 * physics objects the player can drop in sandbox mode, and the wrecking ball
 * swings from a fixed sky hook to smash whatever it hits.
 */
export class Prop {
  constructor(world, kind, x, y, options = {}) {
    this.world = world;
    this.kind = kind;
    this.points = [];
    this.links = [];
    this.dead = false;
    if (kind === 'ball') {
      const p = new SimPoint(x, y, { radius: options.radius ?? 16, invMass: 0.9 });
      this.points.push(p);
      world.addPoint(p);
      this.radius = p.radius;
    } else if (kind === 'crate') {
      const s = options.size ?? 26;
      const half = s / 2;
      const corners = [
        new SimPoint(x - half, y - half, { radius: 4, invMass: 0.7 }),
        new SimPoint(x + half, y - half, { radius: 4, invMass: 0.7 }),
        new SimPoint(x + half, y + half, { radius: 4, invMass: 0.7 }),
        new SimPoint(x - half, y + half, { radius: 4, invMass: 0.7 }),
      ];
      for (const p of corners) world.addPoint(p);
      this.points = corners;
      const rigid = { kind: 'axle', breakStrain: null };
      const pairs = [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]];
      for (const [i, j] of pairs) {
        const link = new SimLink(corners[i], corners[j], rigid);
        this.links.push(link);
        world.addLink(link);
      }
      this.size = s;
    } else if (kind === 'wrecker') {
      // A heavy iron ball hung from a sky hook by a chain of links.
      const hook = new SimPoint(x, 90, { pinned: true, radius: 5 });
      world.addPoint(hook);
      this.points.push(hook);
      let prev = hook;
      const chainLen = options.chain ?? 7;
      for (let i = 1; i <= chainLen; i += 1) {
        const p = new SimPoint(x, 90 + i * 26, { radius: 4, invMass: 0.9 });
        world.addPoint(p);
        this.points.push(p);
        const link = new SimLink(prev, p, { kind: 'axle', breakStrain: null });
        this.links.push(link);
        world.addLink(link);
        prev = p;
      }
      const ball = new SimPoint(x, 90 + (chainLen + 1) * 26, {
        radius: 30,
        invMass: 0.22,
      });
      world.addPoint(ball);
      this.points.push(ball);
      const link = new SimLink(prev, ball, { kind: 'axle', breakStrain: null });
      this.links.push(link);
      world.addLink(link);
      this.ball = ball;
      // Give it a shove so it swings on its own.
      ball.addVelocity(-2.2, 0);
      this.radius = 30;
    }
  }

  step() {
    // Props ride the world step; nothing extra to do per frame.
  }

  destroy() {
    for (const l of this.links) this.world.removeLink(l);
    for (const p of this.points) this.world.removePoint(p);
    this.dead = true;
  }

  get x() {
    return this.points.reduce((s, p) => s + p.x, 0) / this.points.length;
  }

  get y() {
    return this.points.reduce((s, p) => s + p.y, 0) / this.points.length;
  }
}

/** Scatter a few crates and balls on the decks, for the sandbox scenes. */
export function scatterDeckProps(world, gapStart, gapEnd, seed) {
  const rng = mulberry32(seed);
  const props = [];
  const spots = [
    [range(rng, 90, gapStart - 160), WORLD.deckY - 30],
    [range(rng, 120, gapStart - 200), WORLD.deckY - 30],
    [range(rng, gapEnd + 160, 1180), WORLD.deckY - 30],
  ];
  for (const [x, y] of spots) {
    props.push(new Prop(world, rng() < 0.5 ? 'crate' : 'ball', x, y));
  }
  return props;
}
