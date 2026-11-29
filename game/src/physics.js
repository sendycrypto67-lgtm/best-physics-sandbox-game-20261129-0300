// The physics core: a small Verlet engine. Points carry their previous
// position, so velocity is implicit; constraints pull pairs of points back to
// their rest length; the terrain pushes points out of the cliffs. Nothing
// here touches the DOM, so Node can run it headless for tests.
import { WORLD } from './config.js';

/** One simulated point: a joint, a beam end, a wheel hub, a prop corner. */
export class SimPoint {
  constructor(x, y, options = {}) {
    this.x = x;
    this.y = y;
    this.px = x;
    this.py = y;
    this.pinned = options.pinned === true;
    this.radius = options.radius ?? 4;
    // Inverse mass: 1 is a normal joint, lower is heavier (the cart's wheels).
    this.invMass = options.invMass ?? 1;
    this.dead = false;
  }

  /** Nudge the point without giving it velocity (used when placing parts). */
  teleport(x, y) {
    this.x = x;
    this.y = y;
    this.px = x;
    this.py = y;
  }

  addVelocity(vx, vy) {
    this.px -= vx;
    this.py -= vy;
  }
}

/**
 * A link between two points. `kind` is 'beam' (rigid both ways), 'cable'
 * (pulls only, never pushes) or 'axle' (rigid, never breaks). `breakStrain`
 * is null for unbreakable links. `stress` is a smoothed measure of how hard
 * the link is being pulled this frame, 0 when slack, 1 at breaking point.
 */
export class SimLink {
  constructor(a, b, options = {}) {
    this.a = a;
    this.b = b;
    this.kind = options.kind ?? 'beam';
    this.material = options.material ?? null;
    this.rest = Math.hypot(b.x - a.x, b.y - a.y);
    this.breakStrain = options.breakStrain ?? null;
    this.stress = 0;
    this.broken = false;
    this.snapFlash = 0;
  }

  /** How far the link is stretched right now, as a fraction of its length. */
  currentStrain() {
    const d = Math.hypot(this.b.x - this.a.x, this.b.y - this.a.y);
    return (d - this.rest) / this.rest;
  }

  /** One relaxation pass: pull the two ends toward the rest length. */
  relax() {
    if (this.broken) return 0;
    const dx = this.b.x - this.a.x;
    const dy = this.b.y - this.a.y;
    const d = Math.hypot(dx, dy);
    if (d === 0) return 0;
    const strain = (d - this.rest) / this.rest;
    // A cable goes slack when its ends are closer than its rest length.
    if (this.kind === 'cable' && strain <= 0) {
      this.stress = Math.max(0, this.stress - 0.08);
      return 0;
    }
    const wa = this.a.invMass;
    const wb = this.b.invMass;
    const sum = wa + wb;
    if (sum === 0) return 0;
    const diff = (d - this.rest) / d;
    // A cable is a rope, not a rod: it gives a little each pass, so a
    // sudden snap cannot catapult a joint across the sky.
    const give = this.kind === 'cable' ? 0.5 : 1;
    const fa = (wa / sum) * diff * give;
    const fb = (wb / sum) * diff * give;
    if (!this.a.pinned) {
      this.a.x += dx * fa;
      this.a.y += dy * fa;
    }
    if (!this.b.pinned) {
      this.b.x -= dx * fb;
      this.b.y -= dy * fb;
    }
    // Stress is the strain this pass had to correct, smoothed over frames.
    const s = this.breakStrain ? Math.min(1.4, Math.abs(strain) / this.breakStrain) : 0;
    this.stress = this.stress * 0.82 + s * 0.18;
    return Math.abs(diff);
  }
}

/**
 * The world: points, links and props stepped at a fixed 1/60s. The terrain
 * is two cliffs with a chasm between them; `gapStart` and `gapEnd` are the
 * cliff edges in world x, `deckY` the height of the cliff tops.
 */
export class PhysicsWorld {
  constructor(gapStart, gapEnd) {
    this.gapStart = gapStart;
    this.gapEnd = gapEnd;
    this.points = [];
    this.links = [];
    this.props = [];
    this.time = 0;
  }

  addPoint(point) {
    this.points.push(point);
    return point;
  }

  addLink(link) {
    this.links.push(link);
    return link;
  }

  removePoint(point) {
    point.dead = true;
    this.points = this.points.filter((p) => p !== point);
    this.links = this.links.filter((l) => l.a !== point && l.b !== point);
  }

  removeLink(link) {
    this.links = this.links.filter((l) => l !== link);
  }

  /** The height of solid ground at world x, or null over the chasm. */
  groundHeightAt(x) {
    if (x < this.gapStart || x > this.gapEnd) return WORLD.deckY;
    return null;
  }

  /** Push a point out of the cliffs: up onto a deck, or sideways off a face. */
  collideTerrain(point) {
    if (point.pinned || point.dead) return false;
    const r = point.radius;
    const ground = this.groundHeightAt(point.x);
    if (ground !== null) {
      // On a deck: rest on top of it.
      if (point.y + r > ground) {
        point.y = ground - r;
        return true;
      }
      return false;
    }
    // Over the chasm: the cliff faces are vertical walls at the gap edges.
    if (point.x < this.gapStart && point.x + r > this.gapStart && point.y > WORLD.deckY) {
      point.x = this.gapStart - r;
      return true;
    }
    if (point.x > this.gapEnd && point.x - r < this.gapEnd && point.y > WORLD.deckY) {
      point.x = this.gapEnd + r;
      return true;
    }
    return false;
  }

  /**
   * Push a point out of the beams: a wheel (or a ball) resting on a beam
   * segment is pushed to the segment's surface, so the cart can drive over
   * the bridge instead of falling through it. A point that is an endpoint of
   * the beam is skipped: joints sit on their own beams by definition.
   */
  collideBeams(point) {
    if (point.pinned || point.dead) return;
    for (const link of this.links) {
      if (link.kind !== 'beam' || link.a === point || link.b === point) continue;
      const dx = link.b.x - link.a.x;
      const dy = link.b.y - link.a.y;
      const len2 = dx * dx + dy * dy;
      let t = len2 === 0 ? 0 : ((point.x - link.a.x) * dx + (point.y - link.a.y) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const cx = link.a.x + dx * t;
      const cy = link.a.y + dy * t;
      let nx = point.x - cx;
      let ny = point.y - cy;
      const d = Math.hypot(nx, ny);
      if (d >= point.radius || d === 0) continue;
      nx /= d;
      ny /= d;
      point.x = cx + nx * point.radius;
      point.y = cy + ny * point.radius;
      // Kill the velocity into the beam, keep the slide along it.
      const vx = point.x - point.px;
      const vy = point.y - point.py;
      const into = vx * nx + vy * ny;
      if (into < 0) {
        point.px = point.x - (vx - into * nx);
        point.py = point.y - (vy - into * ny);
      }
    }
  }

  /**
   * Props are clouds of points, so two props only meet if their points do:
   * push the points of different props apart when their circles overlap, so
   * a wrecking ball can smash a crate tower and a ball can knock crates
   * around. Two crates never push each other: two rigid point-clouds
   * fighting over the same corners jitter themselves apart, so crates
   * simply pass through each other and a stacked tower stands by
   * placement, the way it did before this collision existed.
   */
  collideProps() {
    const pts = [];
    for (const prop of this.props) {
      for (const p of prop.points) pts.push([prop, p]);
    }
    for (let i = 0; i < pts.length; i += 1) {
      for (let j = i + 1; j < pts.length; j += 1) {
        const [propA, a] = pts[i];
        const [propB, b] = pts[j];
        if (propA === propB || a.pinned || b.pinned || a.dead || b.dead) continue;
        if (propA.kind === 'crate' && propB.kind === 'crate') continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = a.radius + b.radius;
        if (d >= min || d === 0) continue;
        const nx = dx / d;
        const ny = dy / d;
        const overlap = min - d;
        const wa = a.invMass;
        const wb = b.invMass;
        const sum = wa + wb;
        if (sum === 0) continue;
        a.x -= nx * overlap * (wa / sum);
        a.y -= ny * overlap * (wa / sum);
        b.x += nx * overlap * (wb / sum);
        b.y += ny * overlap * (wb / sum);
        // Kill the part of the relative velocity that is driving the two
        // points into each other.
        const rvx = (b.x - b.px) - (a.x - a.px);
        const rvy = (b.y - b.py) - (a.y - a.py);
        const into = rvx * nx + rvy * ny;
        if (into < 0) {
          a.px -= nx * into * (wa / sum);
          a.py -= ny * into * (wa / sum);
          b.px += nx * into * (wb / sum);
          b.py += ny * into * (wb / sum);
        }
      }
    }
  }

  /** One fixed step: integrate, relax, collide, then check for snapped links. */
  step(dt = WORLD.stepDt) {
    const g = WORLD.gravity;
    for (const p of this.points) {
      if (p.pinned || p.dead) continue;
      // A little air drag, and a hard speed cap: no snap, however violent,
      // may fling a point out of the world. A falling cart tops out near
      // 20 px per step, so 28 leaves real motion alone.
      let vx = (p.x - p.px) * 0.995;
      let vy = (p.y - p.py) * 0.995;
      vx = Math.max(-28, Math.min(28, vx));
      vy = Math.max(-28, Math.min(28, vy));
      p.px = p.x;
      p.py = p.y;
      p.x += vx;
      // Gravity is tuned per fixed step (0.42 px per step squared at 60 Hz).
      p.y += vy + g;
    }
    for (let i = 0; i < WORLD.constraintIterations; i += 1) {
      for (const link of this.links) link.relax();
      for (const p of this.points) this.collideTerrain(p);
      for (const p of this.points) {
        // Every loose point collides with beams, crate corners included:
        // a crate dropped on a bridge must sit on it, not fall through it.
        // Bridge joints and cart body points are endpoints of their own
        // beams, so the per-link skip keeps them out of the way.
        if (p.radius >= 4) this.collideBeams(p);
      }
    }
    this.collideProps();
    // A link whose smoothed stress passed its breaking point snaps.
    const snapped = [];
    for (const link of this.links) {
      if (!link.broken && link.breakStrain !== null && link.stress >= 1) {
        link.broken = true;
        link.stress = 0; // a snapped beam stops glowing; it is debris now
        link.snapFlash = 1;
        snapped.push(link);
      }
    }
    if (snapped.length > 0) {
      this.links = this.links.filter((l) => !l.broken);
    }
    for (const prop of this.props) prop.step(this, dt);
    // Drop anything that fell out of the world.
    for (const p of this.points) {
      if (p.y > WORLD.killY) p.dead = true;
    }
    this.points = this.points.filter((p) => !p.dead);
    this.time += dt;
    return snapped;
  }
}
