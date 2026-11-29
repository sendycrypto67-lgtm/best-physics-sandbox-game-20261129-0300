// Input: mouse and keyboard for building. Drag from a bolt or a joint to
// lay a beam; drag to empty ground to plant a joint first. Click a prop
// tool to drop it. Everything is also on keys 1-7, Space tests the bridge,
// R rebuilds the level and Esc closes the result card.
import { BALL_COST, CRATE_COST, MATERIALS, NODE_COST, TOOLS, WORLD } from './config.js';
import { Prop } from './levels.js';

export class InputHandler {
  constructor(game, canvas) {
    this.game = game;
    this.canvas = canvas;
    this.dragging = false;
    this.dragFrom = null;
    this.dragCurrent = null;
    this._bind();
  }

  /** Canvas pixels to world coordinates (the canvas is scaled to fit). */
  toWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * WORLD.width,
      y: ((clientY - rect.top) / rect.height) * WORLD.height,
    };
  }

  _bind() {
    this.canvas.addEventListener('pointerdown', (e) => this._down(e));
    this.canvas.addEventListener('pointermove', (e) => this._move(e));
    window.addEventListener('pointerup', (e) => this._up(e));
    window.addEventListener('keydown', (e) => this._key(e));
  }

  _down(e) {
    const game = this.game;
    game.sound.ensure();
    const pos = this.toWorld(e.clientX, e.clientY);
    if (game.mode !== 'build') return;
    const tool = game.tool;
    if (tool.kind === 'erase') {
      this._eraseAt(pos);
      return;
    }
    if (tool.kind === 'prop') {
      this._dropProp(tool.prop, pos);
      return;
    }
    // Beam tool: start a drag from the nearest node, if there is one.
    const node = game.bridge.nearestNode(pos.x, pos.y);
    if (node) {
      this.dragging = true;
      this.dragFrom = node;
      this.dragCurrent = pos;
      game.setGhost(node.point, pos, tool.material);
    }
  }

  _move(e) {
    const pos = this.toWorld(e.clientX, e.clientY);
    this.game.hover = pos;
    if (!this.dragging) return;
    this.dragCurrent = pos;
    const tool = this.game.tool;
    const target = this.game.bridge.nearestNode(pos.x, pos.y);
    const to = target ? { x: target.point.x, y: target.point.y } : pos;
    this.game.setGhost(this.dragFrom.point, to, tool.material);
  }

  _up() {
    if (!this.dragging) return;
    const game = this.game;
    this.dragging = false;
    const tool = game.tool;
    const from = this.dragFrom;
    const pos = this.dragCurrent;
    game.clearGhost();
    if (!from || !pos) return;
    let to = game.bridge.nearestNode(pos.x, pos.y);
    if (!to) {
      // Dragging to empty space plants a joint there, then joins it.
      const dist = Math.hypot(pos.x - from.point.x, pos.y - from.point.y);
      const max = tool.material === 'cable' ? WORLD.maxCableLength : WORLD.maxBeamLength;
      if (dist > max) {
        game.flashMessage('Too far — beams reach only so far');
        return;
      }
      if (game.budgetLeft() < NODE_COST + MATERIALS[tool.material].cost) {
        game.flashMessage('Not enough budget for a joint and a beam');
        return;
      }
      to = game.bridge.addJoint(pos.x, pos.y);
      if (!to) {
        game.flashMessage('Cannot build there');
        return;
      }
    }
    if (game.budgetLeft() < MATERIALS[tool.material].cost) {
      game.flashMessage('Not enough budget for that beam');
      if (to.kind === 'joint') game.bridge.removeNode(to);
      return;
    }
    const beam = game.bridge.addBeam(from, to, tool.material);
    if (beam) {
      game.sound.place();
      game.onBeamBuilt();
    } else {
      game.flashMessage('Those two are already joined');
      if (to.kind === 'joint' && !game.bridge.beams.some((b) => b.link.a === to.point || b.link.b === to.point)) {
        game.bridge.removeNode(to);
      }
    }
  }

  _eraseAt(pos) {
    const game = this.game;
    const beam = game.bridge.nearestBeam(pos.x, pos.y, 16);
    if (beam) {
      game.bridge.removeBeam(beam);
      game.sound.place();
      game.onBeamBuilt();
      return;
    }
    const node = game.bridge.nearestNode(pos.x, pos.y, 20);
    if (node && node.kind === 'joint') {
      game.bridge.removeNode(node);
      game.sound.place();
      game.onBeamBuilt();
    }
  }

  _dropProp(kind, pos) {
    const game = this.game;
    if (game.mode !== 'build') return;
    const cost = kind === 'ball' ? BALL_COST : kind === 'crate' ? CRATE_COST : 0;
    if (game.budgetLeft() < cost) {
      game.flashMessage('Not enough budget for that prop');
      return;
    }
    if (kind === 'wrecker') {
      const prop = new Prop(game.world, 'wrecker', pos.x, 120);
      game.world.props.push(prop);
      game.sandboxProps.push(prop);
    } else {
      const prop = new Prop(game.world, kind, pos.x, pos.y);
      game.world.props.push(prop);
      game.sandboxProps.push(prop);
      game.bridge.spent += cost;
    }
    game.sound.place();
  }

  _key(e) {
    const game = this.game;
    if (e.repeat) return;
    const tool = TOOLS.find((t) => t.key === e.key);
    if (tool) {
      game.setTool(tool.id);
      return;
    }
    if (e.key === ' ' || e.key === 'Spacebar') {
      e.preventDefault();
      game.toggleTest();
    } else if (e.key === 'r' || e.key === 'R') {
      game.resetLevel();
    } else if (e.key === 'Escape') {
      game.hideResult();
    } else if (e.key === 'm' || e.key === 'M') {
      game.toggleMute();
    }
  }
}
