// The DOM interface: the top toolbar with the build tools and the budget,
// the hint bar, the flash message and the result card. The canvas holds the
// world; the DOM holds everything the player clicks that is not the world.
import { MATERIALS, TOOLS } from './config.js';

export class GameUI {
  constructor(game) {
    this.game = game;
    this.root = document.getElementById('ui');
    this._buildToolbar();
    this._buildHud();
    this._buildHint();
    this._buildFlash();
    this._buildResult();
  }

  _el(tag, cls, parent) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (parent) parent.appendChild(el);
    return el;
  }

  _buildToolbar() {
    const bar = this._el('div', 'toolbar', this.root);
    const brand = this._el('div', 'brand', bar);
    brand.innerHTML = '<span class="brand-mark">⌁</span> SPANSMITH';
    const tools = this._el('div', 'tools', bar);
    this.toolButtons = {};
    for (const tool of TOOLS) {
      const btn = this._el('button', 'tool', tools);
      btn.dataset.tool = tool.id;
      const cost =
        tool.kind === 'beam'
          ? `$${MATERIALS[tool.material].cost}`
          : tool.kind === 'prop'
            ? tool.prop === 'wrecker'
              ? 'free'
              : `$${tool.prop === 'ball' ? 25 : 30}`
            : 'free';
      btn.innerHTML = `<span class="tool-key">${tool.key}</span> ${tool.label} <span class="tool-cost">${cost}</span>`;
      btn.addEventListener('click', () => this.game.setTool(tool.id));
      this.toolButtons[tool.id] = btn;
    }
    const actions = this._el('div', 'actions', bar);
    this.testButton = this._el('button', 'action test', actions);
    this.testButton.textContent = '▶ Test bridge';
    this.testButton.addEventListener('click', () => this.game.toggleTest());
    this.resetButton = this._el('button', 'action', actions);
    this.resetButton.textContent = '↺ Rebuild';
    this.resetButton.addEventListener('click', () => this.game.resetLevel());
    this.sandboxButton = this._el('button', 'action', actions);
    this.sandboxButton.textContent = 'Sandbox';
    this.sandboxButton.addEventListener('click', () => this.game.toggleSandbox());
    this.muteButton = this._el('button', 'action', actions);
    this.muteButton.textContent = '♪ Sound';
    this.muteButton.addEventListener('click', () => this.game.toggleMute());
  }

  _buildHud() {
    const hud = this._el('div', 'hud', this.root);
    this.levelLabel = this._el('span', 'hud-item', hud);
    this.budgetLabel = this._el('span', 'hud-item', hud);
    this.scoreLabel = this._el('span', 'hud-item', hud);
    this.streakLabel = this._el('span', 'hud-item', hud);
  }

  _buildHint() {
    this.hint = this._el('div', 'hint', this.root);
    this.hint.textContent =
      'Drag from a bolt to lay a beam · drag to empty space to plant a joint · Space tests the bridge · R rebuilds';
  }

  _buildFlash() {
    this.flash = this._el('div', 'flash', this.root);
    this._flashTimer = 0;
  }

  _buildResult() {
    const overlay = this._el('div', 'result-overlay hidden', this.root);
    const card = this._el('div', 'result-card', overlay);
    this.resultTitle = this._el('h2', '', card);
    this.resultBody = this._el('p', '', card);
    this.resultStats = this._el('div', 'result-stats', card);
    const buttons = this._el('div', 'result-buttons', card);
    this.resultPrimary = this._el('button', 'action test', buttons);
    this.resultPrimary.addEventListener('click', () => this.game.resultPrimary());
    this.resultSecondary = this._el('button', 'action', buttons);
    this.resultSecondary.textContent = 'Keep building';
    this.resultSecondary.addEventListener('click', () => this.game.hideResult());
    this.resultShare = this._el('button', 'action', buttons);
    this.resultShare.textContent = '⧉ Copy result';
    this.resultShare.addEventListener('click', () => this.game.shareResult());
    this.overlay = overlay;
  }

  /** Refresh the HUD numbers and the active tool highlight. */
  update() {
    const game = this.game;
    this.levelLabel.textContent = game.sandbox
      ? `Sandbox · ${game.geometry.level.name}`
      : `Level ${game.levelIndex + 1} · ${game.geometry.level.name}`;
    this.budgetLabel.textContent = game.sandbox
      ? 'Budget ∞'
      : `Budget $${game.budgetLeft()} of $${game.geometry.level.budget}`;
    this.scoreLabel.textContent = `Score ${game.score}`;
    this.streakLabel.textContent = `Streak ×${game.streak}`;
    for (const [id, btn] of Object.entries(this.toolButtons)) {
      btn.classList.toggle('active', game.tool.id === id);
    }
    this.testButton.textContent = game.mode === 'test' ? '■ Stop test' : '▶ Test bridge';
    this.testButton.classList.toggle('live', game.mode === 'test');
    this.sandboxButton.classList.toggle('active', game.sandbox);
    this.muteButton.classList.toggle('muted', game.sound.muted);
    this.muteButton.textContent = game.sound.muted ? '♪ Muted' : '♪ Sound';
  }

  flashMessage(text) {
    this.flash.textContent = text;
    this.flash.classList.add('show');
    clearTimeout(this._flashTimer);
    this._flashTimer = setTimeout(() => this.flash.classList.remove('show'), 2200);
  }

  showResult({ title, body, stats, primaryLabel }) {
    this.resultTitle.textContent = title;
    this.resultBody.textContent = body;
    this.resultStats.innerHTML = stats.map((s) => `<div><b>${s[0]}</b><span>${s[1]}</span></div>`).join('');
    this.resultPrimary.textContent = primaryLabel;
    this.overlay.classList.remove('hidden');
  }

  hideResult() {
    this.overlay.classList.add('hidden');
  }
}
