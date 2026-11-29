// The test cart: a little flatbed truck the player sends across the bridge.
// Two wheels and a chassis, all verlet points, driven by pushing the wheels
// forward while they touch the ground. Its load grows with the level, so the
// same bridge that held a light cart sags under a heavy one.
import { WORLD } from './config.js';
import { SimLink, SimPoint } from './physics.js';

export const CART_STATE = {
  parked: 'parked',
  driving: 'driving',
  crossed: 'crossed',
  fallen: 'fallen',
};

export class Cart {
  constructor(world, startX, load = 1.0) {
    this.world = world;
    this.load = load;
    this.state = CART_STATE.parked;
    this.distance = 0;
    // Chassis corners and wheel hubs. Wheels are heavy points with a big
    // radius, so they roll on the deck and press the bridge down.
    const y = WORLD.deckY;
    const wheelMass = 0.55 / load;
    this.rear = new SimPoint(startX - 26, y - 14, { radius: 13, invMass: wheelMass });
    this.front = new SimPoint(startX + 26, y - 14, { radius: 13, invMass: wheelMass });
    this.bodyRear = new SimPoint(startX - 26, y - 38, { radius: 5, invMass: 0.8 / load });
    this.bodyFront = new SimPoint(startX + 26, y - 38, { radius: 5, invMass: 0.8 / load });
    this.points = [this.rear, this.front, this.bodyRear, this.bodyFront];
    for (const p of this.points) world.addPoint(p);
    const axle = { kind: 'axle', breakStrain: null };
    this.links = [
      new SimLink(this.rear, this.front, axle),
      new SimLink(this.bodyRear, this.bodyFront, axle),
      new SimLink(this.rear, this.bodyRear, axle),
      new SimLink(this.front, this.bodyFront, axle),
      new SimLink(this.rear, this.bodyFront, axle),
      new SimLink(this.front, this.bodyRear, axle),
    ];
    for (const l of this.links) world.addLink(l);
    this.startX = startX;
  }

  /** Send the cart rolling. */
  drive() {
    this.state = CART_STATE.driving;
  }

  /** Park the cart back at its start line. */
  reset(startX) {
    const y = WORLD.deckY;
    this.rear.teleport(startX - 26, y - 14);
    this.front.teleport(startX + 26, y - 14);
    this.bodyRear.teleport(startX - 26, y - 38);
    this.bodyFront.teleport(startX + 26, y - 38);
    this.state = CART_STATE.parked;
    this.distance = 0;
  }

  /** Remove every cart point and link from the world. */
  destroy() {
    for (const l of this.links) this.world.removeLink(l);
    for (const p of this.points) this.world.removePoint(p);
  }

  /** Push the wheels forward while they rest on something solid. */
  applyDrive(world, finishX) {
    if (this.state !== CART_STATE.driving) return;
    for (const wheel of [this.rear, this.front]) {
      const ground = world.groundHeightAt(wheel.x);
      const onDeck = ground !== null && wheel.y + wheel.radius >= ground - 2;
      const onBeam = this._onBeam(wheel);
      if (onDeck || onBeam) {
        // A steady push, capped so the cart never outruns its own physics.
        const vx = wheel.x - wheel.px;
        if (vx < 2.6) wheel.addVelocity(0.09, 0);
      }
    }
  }

  /** Is this wheel resting on a beam? (Beams are not terrain, so check by hand.) */
  _onBeam(wheel) {
    for (const link of this.world.links) {
      if (link.kind !== 'beam' && link.kind !== 'cable') continue;
      const d = distancePointToSegment(wheel.x, wheel.y, link.a, link.b);
      if (d < wheel.radius + 6) {
        // Only count it when the wheel sits above the beam, not beside it.
        const midY = (link.a.y + link.b.y) / 2;
        if (wheel.y < midY + 8) return true;
      }
    }
    return false;
  }

  /** Update the cart's state after a step: crossed, fallen, or still going. */
  update(world, finishX) {
    const cx = (this.rear.x + this.front.x) / 2;
    this.distance = Math.max(this.distance, cx - this.startX);
    if (this.state === CART_STATE.driving) {
      if (cx > finishX) this.state = CART_STATE.crossed;
      else if (this.rear.y > WORLD.killY - 60 || this.front.y > WORLD.killY - 60) {
        this.state = CART_STATE.fallen;
      }
    }
    return this.state;
  }
}

function distancePointToSegment(px, py, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - a.x) * dx + (py - a.y) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (a.x + dx * t), py - (a.y + dy * t));
}
