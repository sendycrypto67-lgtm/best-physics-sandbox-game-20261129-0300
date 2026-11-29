// The bridge itself: the nodes and beams the player builds, on top of the
// physics world. A node is either a bolt (pinned to a cliff, free to build
// from) or a free joint the player placed. A beam is a physics link with a
// material, a cost and a breaking point. This module owns the budget math.
import { MATERIALS, NODE_COST, WORLD } from './config.js';
import { SimLink, SimPoint } from './physics.js';

/** A build node: a point in the world the player can attach beams to. */
export class BridgeNode {
  constructor(point, kind) {
    this.point = point;
    this.kind = kind; // 'bolt' (on a cliff) or 'joint' (player-placed)
    // The height the joint was built at, and the fatigue it has taken from
    // sagging under load. A joint that sags far below where it was built is
    // a joint about to give way.
    this.buildY = point.y;
    this.damage = 0;
    // The two beams that were most nearly straight through this joint when
    // it was built, and the angle between them then. A joint that bends far
    // from how it was built gives way: triangles hold, flat decks sag.
    this.restPair = null;
    this.restAngle = null;
  }
}

/** A built beam: a physics link plus its material and what it cost. */
export class BridgeBeam {
  constructor(link, material) {
    this.link = link;
    this.material = material;
    this.cost = MATERIALS[material].cost;
  }
}

export class Bridge {
  constructor(world, gapStart, gapEnd) {
    this.world = world;
    this.gapStart = gapStart;
    this.gapEnd = gapEnd;
    this.nodes = [];
    this.beams = [];
    this.spent = 0;
    this.brokenCount = 0;
    this._placeBolts();
  }

  /** Bolts along both cliff decks: the fixed anchors every bridge starts from. */
  _placeBolts() {
    const y = WORLD.deckY;
    const leftX = [this.gapStart - 16, this.gapStart - 76, this.gapStart - 136];
    const rightX = [this.gapEnd + 16, this.gapEnd + 76, this.gapEnd + 136];
    for (const x of leftX) this._addBolt(x, y);
    for (const x of rightX) this._addBolt(x, y);
    // Two face bolts under each deck edge, for cables to hang from.
    this._addBolt(this.gapStart - 10, y + 64);
    this._addBolt(this.gapEnd + 10, y + 64);
  }

  _addBolt(x, y) {
    const point = new SimPoint(x, y, { pinned: true, radius: 7 });
    this.world.addPoint(point);
    const node = new BridgeNode(point, 'bolt');
    this.nodes.push(node);
    return node;
  }

  /** The node nearest (x, y) within the snap radius, or null. */
  nearestNode(x, y, radius = WORLD.nodeSnapRadius) {
    let best = null;
    let bestD = radius;
    for (const node of this.nodes) {
      const d = Math.hypot(node.point.x - x, node.point.y - y);
      if (d < bestD) {
        bestD = d;
        best = node;
      }
    }
    return best;
  }

  /** Is there already a beam between these two nodes? */
  hasBeam(a, b) {
    return this.beams.some(
      (beam) =>
        (beam.link.a === a.point && beam.link.b === b.point) ||
        (beam.link.a === b.point && beam.link.b === a.point),
    );
  }

  /**
   * Place a free joint at (x, y) and return it. Returns null when the point
   * is inside a cliff or below the water line.
   */
  addJoint(x, y) {
    if (y > WORLD.deckY + 190) return null;
    // A joint may sit on the deck line itself, but never inside a cliff.
    if (this.world.groundHeightAt(x) !== null && y > WORLD.deckY + 2) return null;
    const point = new SimPoint(x, y, { radius: 5 });
    this.world.addPoint(point);
    const node = new BridgeNode(point, 'joint');
    this.nodes.push(node);
    this.spent += NODE_COST;
    return node;
  }

  /**
   * Build a beam between two nodes. Returns the beam, or null when the span
   * is too long, the pair is already joined, or the nodes are the same.
   */
  addBeam(a, b, material) {
    if (a === b || this.hasBeam(a, b)) return null;
    const max = material === 'cable' ? WORLD.maxCableLength : WORLD.maxBeamLength;
    const dist = Math.hypot(b.point.x - a.point.x, b.point.y - a.point.y);
    if (dist > max || dist < 12) return null;
    const link = new SimLink(a.point, b.point, {
      kind: material === 'cable' ? 'cable' : 'beam',
      material,
      breakStrain: MATERIALS[material].breakStrain,
    });
    this.world.addLink(link);
    const beam = new BridgeBeam(link, material);
    this.beams.push(beam);
    this.spent += beam.cost;
    this._noteRestAngle(a);
    this._noteRestAngle(b);
    return beam;
  }

  /**
   * Remember how straight the beams through a joint were when it was built:
   * the pair with the widest angle between them, and that angle. A joint
   * that later bends far from this shape is a joint about to give way.
   */
  _noteRestAngle(node) {
    if (node.kind !== 'joint') return;
    const attached = this.beams.filter((b) => !b.link.broken && (b.link.a === node.point || b.link.b === node.point));
    if (attached.length < 2) return;
    let best = null;
    let bestAngle = -1;
    for (let i = 0; i < attached.length; i += 1) {
      for (let j = i + 1; j < attached.length; j += 1) {
        const angle = angleBetween(node.point, attached[i], attached[j]);
        if (angle > bestAngle) {
          bestAngle = angle;
          best = [attached[i], attached[j]];
        }
      }
    }
    if (best) {
      node.restPair = best;
      node.restAngle = bestAngle;
    }
  }

  /**
   * Pin (or unpin) every free joint. While the player builds, the bridge
   * holds exactly the shape they put it in; when the test starts, the joints
   * are freed and the physics takes over.
   */
  setFrozen(frozen) {
    for (const node of this.nodes) {
      if (node.kind === 'joint') node.point.pinned = frozen;
    }
  }

  /**
   * Joints that bent too far from how they were built give way, and joints
   * that sag far below where they were built fatigue and give way too. A
   * straight deck joint that sags under the cart bends and breaks, while a
   * triangulated joint barely moves — that is the whole lesson of the game.
   * Returns the links that snapped.
   */
  checkJointFailure() {
    const snapped = [];
    for (const node of this.nodes) {
      if (node.kind !== 'joint') continue;
      const attached = this.beams.filter((b) => !b.link.broken && (b.link.a === node.point || b.link.b === node.point));
      if (attached.length === 0) continue;
      // Fatigue: sagging far below the build height wears the joint out.
      const drop = node.point.y - node.buildY;
      if (drop > 30) {
        node.damage += (drop - 30) * 0.03;
      } else {
        node.damage *= 0.995;
      }
      let victim = null;
      if (node.damage > 8) {
        victim = attached.reduce((a, b) => (a.link.stress >= b.link.stress ? a : b));
        node.damage = 0;
      } else if (node.restPair && node.restAngle !== null) {
        // A violent bend snaps the joint at once.
        const [b1, b2] = node.restPair;
        if (this.beams.includes(b1) && this.beams.includes(b2)) {
          const now = angleBetween(node.point, b1, b2);
          if (Math.abs(now - node.restAngle) > 0.5) {
            victim = b1.link.stress >= b2.link.stress ? b1 : b2;
          }
        }
      }
      if (victim) {
        victim.link.broken = true;
        victim.link.stress = 0;
        this.world.removeLink(victim.link);
        // The beam stays in the list as falling debris; it just stops
        // holding anything up.
        this.brokenCount += 1;
        snapped.push(victim.link);
      }
    }
    return snapped;
  }

  /** Remove a beam (refund nothing: the wood is already cut). */
  removeBeam(beam) {
    this.world.removeLink(beam.link);
    this.beams = this.beams.filter((b) => b !== beam);
  }

  /** Remove a joint and every beam attached to it. Bolts cannot be removed. */
  removeNode(node) {
    if (node.kind === 'bolt') return false;
    for (const beam of [...this.beams]) {
      if (beam.link.a === node.point || beam.link.b === node.point) this.removeBeam(beam);
    }
    this.world.removePoint(node.point);
    this.nodes = this.nodes.filter((n) => n !== node);
    return true;
  }

  /** The beam nearest (x, y) within `radius`, or null. */
  nearestBeam(x, y, radius = 14) {
    let best = null;
    let bestD = radius;
    for (const beam of this.beams) {
      const d = distanceToSegment(x, y, beam.link.a, beam.link.b);
      if (d < bestD) {
        bestD = d;
        best = beam;
      }
    }
    return best;
  }

  /** Count the beams that snapped since the last call and forget them. */
  takeBrokenCount() {
    const n = this.brokenCount;
    this.brokenCount = 0;
    return n;
  }

  /** How stressed is the bridge right now, 0 (slack) to 1 (about to snap)? */
  maxStress() {
    let max = 0;
    for (const beam of this.beams) max = Math.max(max, beam.link.stress);
    return max;
  }

  /** Remove every player-built beam and joint, keep the bolts. */
  clear() {
    for (const beam of [...this.beams]) this.removeBeam(beam);
    for (const node of [...this.nodes]) {
      if (node.kind === 'joint') this.removeNode(node);
    }
    this.spent = 0;
    this.brokenCount = 0;
  }
}

/** Shortest distance from a point to a line segment. */
export function distanceToSegment(px, py, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - a.x) * dx + (py - a.y) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = a.x + dx * t;
  const cy = a.y + dy * t;
  return Math.hypot(px - cx, py - cy);
}

/** The angle (0 to PI) between two beams as seen from their shared joint. */
export function angleBetween(joint, beamA, beamB) {
  const otherA = beamA.link.a === joint ? beamA.link.b : beamA.link.a;
  const otherB = beamB.link.a === joint ? beamB.link.b : beamB.link.a;
  const ax = otherA.x - joint.x;
  const ay = otherA.y - joint.y;
  const bx = otherB.x - joint.x;
  const by = otherB.y - joint.y;
  const la = Math.hypot(ax, ay);
  const lb = Math.hypot(bx, by);
  if (la === 0 || lb === 0) return 0;
  const cos = Math.max(-1, Math.min(1, (ax * bx + ay * by) / (la * lb)));
  return Math.acos(cos);
}
