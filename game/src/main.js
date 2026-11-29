// SPANSMITH — the game itself. The Game class owns the world, the bridge,
// the cart, the score and the mode machine (build / test / result), and
// ticks the physics at a fixed 60 Hz. Rendering lives in render.js, input
// in input.js and the DOM in ui.js, so this file is the rules, not the paint.
import { LEVELS, MATERIALS, SCORE, WORLD } from './config.js';
import { Bridge } from './bridge.js';
import { Cart, CART_STATE } from './cart.js';
import { InputHandler } from './input.js';
import { levelGeometry } from './levels.js';
import { Particles } from './particles.js';
import { PhysicsWorld } from './physics.js';
import { mulberry32, range } from './random.js';
import { renderScene } from './render.js';
import { stageShot } from './shots.js';
import { SoundBank } from './sound.js';
import { GameUI } from './ui.js';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sound = new SoundBank();
    this.particles = new Particles();
    this.levelIndex = 0;
    this.score = 0;
    this.streak = 0;
    this.best = 0;
    try {
      this.best = Number(window.localStorage.getItem('spansmith-best') ?? 0) || 0;
    } catch {
      this.best = 0;
    }
    this.mode = 'build'; // 'build' | 'test'
    this.sandbox = false;
    this.frozen = false;
    this.staging = false; // true while a screenshot scene is being staged
    this.tool = { id: 'wood', kind: 'beam', material: 'wood' };
    this.ghost = null;
    this.hover = null;
    this.time = 0;
    this.shake = 0;
    this.result = null;
    this._setupLevel(0);
    this._makeScenery();
    this.ui = new GameUI(this);
    this.input = new InputHandler(this, canvas);
    this._lastFrame = 0;
    this._accumulator = 0;
  }

  /** Ambient scenery: clouds and birds, seeded per level. */
  _makeScenery() {
    const rng = mulberry32(1000 + this.levelIndex * 77);
    this.clouds = Array.from({ length: 5 }, () => ({
      x: range(rng, 0, WORLD.width),
      y: range(rng, 60, 220),
      speed: range(rng, 2, 7),
    }));
    this.birds = Array.from({ length: 3 }, (_, i) => ({
      x: range(rng, 0, WORLD.width),
      y: range(rng, 90, 260),
      speed: range(rng, 14, 26),
      phase: i * 2.1,
    }));
  }

  /** Build a fresh world, bridge and cart for a level. */
  _setupLevel(index) {
    this.levelIndex = index;
    this.geometry = levelGeometry(index);
    this.world = new PhysicsWorld(this.geometry.gapStart, this.geometry.gapEnd);
    this.bridge = new Bridge(this.world, this.geometry.gapStart, this.geometry.gapEnd);
    this.cart = new Cart(this.world, this.geometry.startX, this.geometry.level.cartLoad);
    this.sandboxProps = [];
    this.mode = 'build';
    this.result = null;
    this.ghost = null;
    this.shake = 0;
  }

  /** Money left to spend on this level (sandbox is unlimited). */
  budgetLeft() {
    if (this.sandbox) return Infinity;
    return Math.max(0, this.geometry.level.budget - this.bridge.spent);
  }

  setTool(id) {
    const found = { wood: 'wood', steel: 'steel', cable: 'cable' }[id];
    if (found) this.tool = { id, kind: 'beam', material: found };
    else if (id === 'erase') this.tool = { id, kind: 'erase' };
    else if (id === 'ball') this.tool = { id, kind: 'prop', prop: 'ball' };
    else if (id === 'crate') this.tool = { id, kind: 'prop', prop: 'crate' };
    else if (id === 'wrecker') this.tool = { id, kind: 'prop', prop: 'wrecker' };
    this.ui.update();
  }

  setGhost(from, to, material) {
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    const max = material === 'cable' ? WORLD.maxCableLength : WORLD.maxBeamLength;
    this.ghost = {
      from,
      to,
      material,
      valid: dist <= max && dist >= 12,
      cost: MATERIALS[material].cost,
    };
  }

  clearGhost() {
    this.ghost = null;
  }

  onBeamBuilt() {
    this.ui.update();
  }

  flashMessage(text) {
    this.ui.flashMessage(text);
  }

  /** Start or stop a test run of the cart. */
  toggleTest() {
    if (this.mode === 'test') {
      this.stopTest();
      return;
    }
    if (this.bridge.beams.length === 0) {
      this.flashMessage('Build a bridge first — drag from a bolt');
      return;
    }
    this.hideResult();
    this.mode = 'test';
    this.cart.drive();
    this.ui.update();
  }

  stopTest() {
    this.mode = 'build';
    this.cart.reset(this.geometry.startX);
    this.sound.stopCreak();
    this.ui.update();
  }

  resetLevel() {
    this.hideResult();
    this._setupLevel(this.levelIndex);
    this._makeScenery();
    this.ui.update();
  }

  setSandbox(on) {
    this.sandbox = on;
    if (on) {
      this.hideResult();
      this._setupLevel(this.levelIndex);
      this._makeScenery();
    }
    this.ui.update();
  }

  toggleSandbox() {
    this.setSandbox(!this.sandbox);
  }

  toggleMute() {
    this.sound.setMuted(!this.sound.muted);
    this.ui.update();
  }

  hideResult() {
    this.result = null;
    this.ui.hideResult();
  }

  /** The primary button of the result card: next level, or rebuild. */
  resultPrimary() {
    if (!this.result) return;
    if (this.result.kind === 'crossed') {
      this.hideResult();
      this._setupLevel((this.levelIndex + 1) % LEVELS.length);
      this._makeScenery();
      this.ui.update();
    } else {
      this.resetLevel();
    }
  }

  /** Copy a shareable result line to the clipboard. */
  shareResult() {
    const text = this.result
      ? `SPANSMITH — ${this.result.title} Level ${this.levelIndex + 1} (${this.geometry.level.name}), score ${this.score}, streak ×${this.streak}. Can you build a bridge that holds?`
      : `SPANSMITH — I built a bridge and drove across. Score ${this.score}.`;
    const done = () => this.flashMessage('Result copied — share it anywhere');
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(done, done);
    } else {
      done();
    }
  }

  /** One fixed physics step, plus the sights and sounds it causes. */
  _step() {
    // While the player builds, the joints hold exactly where they were put.
    this.bridge.setFrozen(this.mode === 'build');
    const snapped = this.world.step();
    // Joints that bent too far from how they were built give way too.
    const jointSnaps = this.mode === 'test' ? this.bridge.checkJointFailure() : [];
    const allSnapped = [...snapped, ...jointSnaps];
    if (allSnapped.length > 0) {
      this.bridge.brokenCount += jointSnaps.length;
      this.shake = Math.min(14, this.shake + allSnapped.length * 4);
      for (const link of allSnapped) {
        const mx = (link.a.x + link.b.x) / 2;
        const my = (link.a.y + link.b.y) / 2;
        this.particles.burst(mx, my, 14, ['#b07a3f', '#7d5426', '#d9a55f', '#ff8a5a'], { speed: 4 });
      }
      this.sound.snap();
      if (this.mode === 'test') this.sound.thud();
    }
    this.cart.applyDrive(this.world, this.geometry.finishX);
    const state = this.cart.update(this.world, this.geometry.finishX);
    // Wheel dust where the cart rolls.
    if (this.mode === 'test' && Math.random() < 0.25) {
      const wheel = Math.random() < 0.5 ? this.cart.rear : this.cart.front;
      this.particles.dust(wheel.x, wheel.y + wheel.radius - 2, 2);
    }
    // The bridge groans while it strains.
    this.sound.setCreak(this.mode === 'test' ? this.bridge.maxStress() : 0);
    if (state === CART_STATE.crossed) this._onCrossed();
    else if (state === CART_STATE.fallen) this._onFallen();
    this.particles.step();
    if (this.shake > 0) this.shake *= 0.88;
  }

  _onCrossed() {
    this.mode = 'build';
    this.sound.stopCreak();
    if (this.staging) return;
    this.sound.success();
    const budgetLeft = this.budgetLeft();
    const gained =
      SCORE.levelBonus +
      (Number.isFinite(budgetLeft) ? budgetLeft * SCORE.budgetMultiplier : 0) +
      this.streak * SCORE.streakBonus;
    this.score += gained;
    this.streak += 1;
    if (this.streak > 1) this.sound.ping();
    if (this.score > this.best) {
      this.best = this.score;
      try {
        window.localStorage.setItem('spansmith-best', String(this.best));
      } catch {
        // Storage unavailable: the best score just lives for this visit.
      }
    }
    this.particles.confetti(this.geometry.finishX, WORLD.deckY - 60);
    this.result = { kind: 'crossed', gained };
    this.ui.showResult({
      title: 'CROSSED!',
      body: `The cart made it over ${this.geometry.level.name}. Your bridge held — barely, or beautifully, the toll is the same.`,
      stats: [
        ['Score', `+${gained}`],
        ['Budget left', Number.isFinite(budgetLeft) ? `$${budgetLeft}` : '∞'],
        ['Streak', `×${this.streak}`],
        ['Best', `${this.best}`],
      ],
      primaryLabel: 'Next crossing →',
    });
    this.cart.reset(this.geometry.startX);
    this.ui.update();
  }

  _onFallen() {
    this.mode = 'build';
    this.sound.stopCreak();
    if (this.staging) return;
    this.sound.fail();
    this.sound.thud();
    this.streak = 0;
    this.result = { kind: 'fallen' };
    this.ui.showResult({
      title: 'BRIDGE DOWN',
      body: `The ${this.geometry.level.name} crossing swallowed the cart. Strengthen the weak span — triangles hold, flat decks sag.`,
      stats: [
        ['Beams lost', `${this.bridge.takeBrokenCount()}`],
        ['Score', `${this.score}`],
        ['Streak', '×0'],
        ['Best', `${this.best}`],
      ],
      primaryLabel: 'Rebuild and retry',
    });
    this.cart.reset(this.geometry.startX);
    this.ui.update();
  }

  /** The animation loop: fixed-step physics, then one draw. */
  loop = (timestamp) => {
    const dt = Math.min(0.1, (timestamp - this._lastFrame) / 1000 || 0);
    this._lastFrame = timestamp;
    if (!this.frozen) {
      this._accumulator += dt;
      const step = WORLD.stepDt;
      let guard = 0;
      while (this._accumulator >= step && guard < 5) {
        this._step();
        this._accumulator -= step;
        guard += 1;
      }
      this.time += dt;
    }
    this._draw();
    window.requestAnimationFrame(this.loop);
  };

  _draw() {
    const ctx = this.ctx;
    ctx.save();
    if (this.shake > 0.4) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }
    renderScene(ctx, this);
    ctx.restore();
    this.ui.update();
  }

  /** Start the game. With ?shot=, stage a screenshot scene instead. */
  start() {
    const params = new URLSearchParams(window.location.search);
    const shot = params.get('shot');
    if (shot) {
      // A higher level makes a better cover: the gap is wider, the stakes higher.
      const level = shot === 'cover' || shot === 'collapse' ? 2 : 0;
      this._setupLevel(level);
      this._makeScenery();
      stageShot(shot, this);
      this._draw();
      return;
    }
    this.ui.update();
    window.requestAnimationFrame(this.loop);
  }
}
