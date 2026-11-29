// The screenshot scenes behind ?shot=cover|build|collapse|sandbox. Each one
// builds a real bridge with the game's own build functions, then plays the
// physics forward a fixed number of steps, so the frame is what a real game
// looks like and the same seed always gives the same frame.
import { WORLD } from './config.js';
import { Prop, scatterDeckProps } from './levels.js';
import { mulberry32 } from './random.js';

const STEP = 1 / 60;

/** Lay a truss between two deck bolts: the road runs along the deck line and the triangles hang below it. */
function buildTruss(game, from, to, material) {
  const bridge = game.bridge;
  const steps = Math.ceil(Math.hypot(to.point.x - from.point.x, to.point.y - from.point.y) / 110);
  const top = [];
  const bottom = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const x = from.point.x + (to.point.x - from.point.x) * t;
    const y = from.point.y + (to.point.y - from.point.y) * t;
    top.push(i === 0 ? from : i === steps ? to : bridge.addJoint(x, y));
    bottom.push(i === 0 ? from : i === steps ? to : bridge.addJoint(x, y + 46));
  }
  for (let i = 0; i < steps; i += 1) {
    bridge.addBeam(top[i], top[i + 1], material);
    bridge.addBeam(bottom[i], bottom[i + 1], material);
    bridge.addBeam(top[i], bottom[i + 1], material);
    bridge.addBeam(bottom[i], top[i + 1], material);
  }
}

/** A plain flat deck, no king post: the sandbox floor for the crate tower. */
function buildFlatDeck(game, from, to) {
  const bridge = game.bridge;
  const steps = Math.ceil(Math.hypot(to.point.x - from.point.x, to.point.y - from.point.y) / 120);
  const deck = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const x = from.point.x + (to.point.x - from.point.x) * t;
    const y = from.point.y + (to.point.y - from.point.y) * t;
    deck.push(i === 0 ? from : i === steps ? to : bridge.addJoint(x, y));
  }
  for (let i = 0; i < steps; i += 1) bridge.addBeam(deck[i], deck[i + 1], 'wood');
  return deck;
}

/** A flat deck bridge with a couple of sagging cables, for the cover shot. */
function buildDeckBridge(game, from, to) {
  const bridge = game.bridge;
  const steps = Math.ceil(Math.hypot(to.point.x - from.point.x, to.point.y - from.point.y) / 120);
  const deck = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const x = from.point.x + (to.point.x - from.point.x) * t;
    const y = from.point.y + (to.point.y - from.point.y) * t;
    deck.push(i === 0 ? from : i === steps ? to : bridge.addJoint(x, y));
  }
  for (let i = 0; i < steps; i += 1) bridge.addBeam(deck[i], deck[i + 1], 'wood');
  // A king post in the middle with cables down to the deck.
  const mid = deck[Math.floor(steps / 2)];
  const post = bridge.addJoint(mid.point.x, mid.point.y - 120);
  bridge.addBeam(mid, post, 'steel');
  for (const n of deck) {
    if (n !== mid) bridge.addBeam(post, n, 'cable');
  }
  return deck;
}

/** Step the world forward `seconds` with the cart driving if asked. */
function runFor(game, seconds, drive, breakY) {
  game.staging = true;
  game.mode = 'test';
  if (drive) game.cart.drive();
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    game._step();
    if (game.cart.state === 'fallen' || game.cart.state === 'crossed') break;
    // Freeze a falling cart while it is still on screen, not after it has
    // dropped out of the frame.
    if (breakY && Math.max(game.cart.rear.y, game.cart.front.y) > breakY) break;
  }
  game.staging = false;
  game.mode = 'build';
}

/**
 * Set the game to the named scene and freeze it for the screenshot. The
 * scenes use the real build and drive code, so every pixel is the game.
 */
export function stageShot(name, game) {
  const bridge = game.bridge;
  const geo = game.geometry;
  const rng = mulberry32(20261129);
  const leftBolt = bridge.nodes.find((n) => n.kind === 'bolt' && Math.abs(n.point.x - (geo.gapStart - 16)) < 1);
  const rightBolt = bridge.nodes.find((n) => n.kind === 'bolt' && Math.abs(n.point.x - (geo.gapEnd + 16)) < 1);

  if (name === 'build') {
    // A half-finished truss, with a ghost beam where the player is aiming.
    buildTruss(game, leftBolt, rightBolt, 'wood');
    const tip = bridge.nodes[bridge.nodes.length - 1];
    game.setGhost(tip.point, { x: tip.point.x + 90, y: tip.point.y - 30 }, 'wood');
    game.frozen = true;
    return { screen: 'build' };
  }

  if (name === 'collapse') {
    // A weak flat deck: the cart gets halfway, then the middle gives way.
    const deck = buildDeckBridge(game, leftBolt, rightBolt);
    // Weaken the two middle beams so they snap under the cart.
    const mid = deck[Math.floor(deck.length / 2)];
    for (const beam of bridge.beams) {
      if (beam.link.a === mid.point || beam.link.b === mid.point) {
        beam.link.breakStrain = 0.012;
      }
    }
    runFor(game, 3.4, true, 680);
    game.frozen = true;
    return { screen: 'collapse' };
  }

  if (name === 'sandbox') {
    // A flat deck across the gap, a crate tower on it, loose props on the
    // cliffs, and a wrecking ball swinging in from the crane above.
    game.setSandbox(true);
    buildFlatDeck(game, leftBolt, rightBolt);
    for (const prop of scatterDeckProps(game.world, geo.gapStart, geo.gapEnd, 7)) {
      game.world.props.push(prop);
      game.sandboxProps.push(prop);
    }
    const wrecker = new Prop(game.world, 'wrecker', 640, 120);
    game.world.props.push(wrecker);
    game.sandboxProps.push(wrecker);
    // A crate pyramid stacked in contact: 28 px pitch for 26 px crates,
    // bottom row resting on the deck, so it stands instead of collapsing.
    const towerX = 640;
    const towerRows = [[612, 640, 668], [626, 654], [640]];
    for (let row = 0; row < towerRows.length; row += 1) {
      for (const x of towerRows[row]) {
        const prop = new Prop(game.world, 'crate', x, WORLD.deckY - 13 - row * 28);
        game.world.props.push(prop);
        game.sandboxProps.push(prop);
      }
    }
    runFor(game, 2.5, false);
    game.frozen = true;
    return { screen: 'sandbox' };
  }

  // Cover: a full truss, the cart halfway across, one beam glowing hot.
  buildTruss(game, leftBolt, rightBolt, 'wood');
  const hot = bridge.beams[Math.floor(bridge.beams.length / 2)];
  if (hot) hot.link.stress = 0.9;
  runFor(game, 3.0, true);
  // Keep the hot beam glowing for the frame, and stay in test mode so the
  // TESTING banner shows over the frame.
  if (hot) hot.link.stress = 0.9;
  game.mode = 'test';
  game.frozen = true;
  return { screen: 'cover' };
}
