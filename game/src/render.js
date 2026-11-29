// Rendering: everything the player sees is drawn on one canvas — a dusk
// sky, layered hills, two grassy cliffs over dark water, and the bridge
// itself. Beams show their strain as a heat glow before they snap, wood
// carries a grain line, steel a rivet shine, and cables sag a little under
// their own weight. No image assets: every texture is drawn in code.
import { COLORS, MATERIALS, WORLD } from './config.js';

/** Draw the whole scene for one frame. */
export function renderScene(ctx, game) {
  const { width, height } = WORLD;
  drawSky(ctx, game);
  drawHills(ctx);
  drawWater(ctx, game);
  drawCliffs(ctx, game);
  drawBeams(ctx, game);
  drawNodes(ctx, game);
  drawProps(ctx, game);
  drawCart(ctx, game);
  game.particles.draw(ctx);
  drawGhost(ctx, game);
  drawBanners(ctx, game);
}

function drawSky(ctx, game) {
  const { width, height } = WORLD;
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, COLORS.skyTop);
  grad.addColorStop(0.45, COLORS.skyMid);
  grad.addColorStop(0.75, COLORS.skyLow);
  grad.addColorStop(1, '#3a2f4e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  // Low sun, half-sunk behind the far hills.
  const sunX = 1010;
  const sunY = 300;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 190);
  glow.addColorStop(0, 'rgba(255, 217, 160, 0.85)');
  glow.addColorStop(0.4, 'rgba(255, 180, 110, 0.28)');
  glow.addColorStop(1, 'rgba(255, 180, 110, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = COLORS.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 42, 0, Math.PI * 2);
  ctx.fill();
  // A few drifting clouds, seeded so the scene is stable per level.
  ctx.fillStyle = 'rgba(255, 235, 220, 0.16)';
  for (const cloud of game.clouds) {
    const cx = ((cloud.x + game.time * cloud.speed) % (width + 320)) - 160;
    ctx.beginPath();
    ctx.ellipse(cx, cloud.y, 74, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 44, cloud.y + 6, 52, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Birds: two little chevrons crossing the sky.
  ctx.strokeStyle = 'rgba(30, 30, 50, 0.55)';
  ctx.lineWidth = 2;
  for (const bird of game.birds) {
    const bx = ((bird.x + game.time * bird.speed) % (width + 120)) - 60;
    const flap = Math.sin(game.time * 6 + bird.phase) * 4;
    ctx.beginPath();
    ctx.moveTo(bx - 9, bird.y + flap);
    ctx.quadraticCurveTo(bx, bird.y - 4 - flap, bx + 9, bird.y + flap);
    ctx.stroke();
  }
}

function drawHills(ctx) {
  const { width, height } = WORLD;
  ctx.fillStyle = COLORS.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, 470);
  ctx.quadraticCurveTo(220, 380, 460, 460);
  ctx.quadraticCurveTo(700, 540, 940, 450);
  ctx.quadraticCurveTo(1120, 390, width, 460);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.hillNear;
  ctx.beginPath();
  ctx.moveTo(0, 520);
  ctx.quadraticCurveTo(300, 450, 560, 520);
  ctx.quadraticCurveTo(820, 580, 1060, 510);
  ctx.quadraticCurveTo(1180, 480, width, 520);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();
}

function drawWater(ctx, game) {
  const { width, height } = WORLD;
  const top = WORLD.deckY + 190;
  const grad = ctx.createLinearGradient(0, top, 0, height);
  grad.addColorStop(0, COLORS.water);
  grad.addColorStop(1, '#1e4258');
  ctx.fillStyle = grad;
  ctx.fillRect(0, top, width, height - top);
  // Sunlight shimmering on the water under the gap.
  ctx.strokeStyle = 'rgba(255, 217, 160, 0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i += 1) {
    const y = top + 18 + i * 16;
    const w = 60 + i * 26;
    const phase = Math.sin(game.time * 1.4 + i * 1.7) * 14;
    ctx.beginPath();
    ctx.moveTo(640 - w / 2 + phase, y);
    ctx.lineTo(640 + w / 2 + phase, y);
    ctx.stroke();
  }
}

function drawCliffs(ctx, game) {
  const { width, height } = WORLD;
  const { gapStart, gapEnd } = game.geometry;
  const deckY = WORLD.deckY;
  // Left and right cliff bodies.
  for (const [x0, x1] of [[0, gapStart], [gapEnd, width]]) {
    ctx.fillStyle = COLORS.cliffRock;
    ctx.beginPath();
    ctx.moveTo(x0, deckY);
    ctx.lineTo(x1, deckY);
    ctx.lineTo(x1, height);
    ctx.lineTo(x0, height);
    ctx.closePath();
    ctx.fill();
    // Rock strata lines.
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      const y = deckY + 34 + i * 42;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.bezierCurveTo(x0 + (x1 - x0) * 0.3, y + 8, x0 + (x1 - x0) * 0.7, y - 8, x1, y);
      ctx.stroke();
    }
    // Grass cap on the deck.
    ctx.fillStyle = COLORS.cliffTop;
    ctx.fillRect(x0, deckY - 6, x1 - x0, 12);
    ctx.fillStyle = COLORS.cliffGrass;
    ctx.fillRect(x0, deckY - 10, x1 - x0, 6);
    // Grass tufts.
    ctx.strokeStyle = COLORS.cliffGrass;
    ctx.lineWidth = 2;
    const tuftSeed = x0 === 0 ? 7 : 31;
    for (let i = 0; i < 9; i += 1) {
      const tx = x0 + ((i * 53 + tuftSeed * 17) % Math.max(1, x1 - x0 - 20)) + 8;
      ctx.beginPath();
      ctx.moveTo(tx, deckY - 8);
      ctx.lineTo(tx - 3, deckY - 18);
      ctx.moveTo(tx + 3, deckY - 8);
      ctx.lineTo(tx + 5, deckY - 17);
      ctx.stroke();
    }
  }
  // The cliff faces at the gap: darker, with a warning chevron strip.
  for (const edge of [gapStart, gapEnd]) {
    ctx.fillStyle = COLORS.cliffDark;
    ctx.fillRect(edge - 4, deckY, 8, 190);
  }
}

/** Draw every beam, glowing hotter as its stress rises toward the snap. */
function drawBeams(ctx, game) {
  for (const beam of game.bridge.beams) {
    // A snapped beam is gone: its pieces are the dust and the falling
    // joints, not a line stretched across the sky.
    if (beam.link.broken) continue;
    const { a, b } = beam.link;
    const mat = MATERIALS[beam.material];
    const stress = Math.min(1, beam.link.stress);
    ctx.save();
    ctx.lineCap = 'round';
    if (beam.material === 'cable') {
      // A cable sags: draw it as a shallow curve between its ends.
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2 + 7;
      ctx.strokeStyle = stress > 0.55 ? '#ffb08a' : mat.color;
      ctx.lineWidth = mat.width;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(mx, my, b.x, b.y);
      ctx.stroke();
    } else {
      // Heat glow under the beam when it strains.
      if (stress > 0.25) {
        ctx.strokeStyle = `rgba(255, ${Math.floor(120 - stress * 60)}, 40, ${0.25 + stress * 0.5})`;
        ctx.lineWidth = mat.width + 7;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.strokeStyle = stress > 0.6 ? '#d96a3f' : mat.color;
      ctx.lineWidth = mat.width;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      // Wood grain / steel shine: a thin lighter line along the beam.
      ctx.strokeStyle = mat.light;
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - 1.5);
      ctx.lineTo(b.x, b.y - 1.5);
      ctx.stroke();
      ctx.globalAlpha = 1;
      // Rivets at the ends for steel.
      if (beam.material === 'steel') {
        ctx.fillStyle = mat.dark;
        for (const p of [a, b]) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }
}

function drawNodes(ctx, game) {
  for (const node of game.bridge.nodes) {
    const { x, y } = node.point;
    if (node.kind === 'bolt') {
      // A bolt: a steel plate with four rivets, screwed into the cliff.
      ctx.fillStyle = '#2c3448';
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8fb0c7';
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2c3448';
      ctx.beginPath();
      ctx.arc(x, y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // A joint with no live beam left is a loose bolt flying through the
      // air: it reads as a glitch, so it is not drawn.
      const attached = game.bridge.beams.some(
        (b) => !b.link.broken && (b.link.a === node.point || b.link.b === node.point),
      );
      if (!attached) continue;
      ctx.fillStyle = '#ffd9a0';
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7d5426';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawProps(ctx, game) {
  for (const prop of game.world.props) {
    if (prop.kind === 'ball') {
      const p = prop.points[0];
      ctx.fillStyle = '#e25b4e';
      ctx.beginPath();
      ctx.arc(p.x, p.y, prop.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.arc(p.x - 5, p.y - 6, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (prop.kind === 'crate') {
      const pts = prop.points;
      ctx.fillStyle = '#c98f4e';
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < 4; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#7d5426';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      ctx.lineTo(pts[2].x, pts[2].y);
      ctx.moveTo(pts[1].x, pts[1].y);
      ctx.lineTo(pts[3].x, pts[3].y);
      ctx.stroke();
    } else if (prop.kind === 'wrecker') {
      // A tower crane holds the chain: mast off the top of the frame, a
      // jib out to where the chain hangs, a counter-jib and weight behind.
      const hx = prop.points[0].x;
      const hy = prop.points[0].y;
      ctx.strokeStyle = '#5f7d95';
      ctx.lineCap = 'round';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(hx - 110, 0);
      ctx.lineTo(hx - 110, hy);
      ctx.stroke();
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(hx - 110, hy);
      ctx.lineTo(hx + 30, hy);
      ctx.moveTo(hx - 110, hy);
      ctx.lineTo(hx - 152, hy);
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(hx - 110, 6);
      ctx.lineTo(hx + 30, hy);
      ctx.stroke();
      ctx.fillStyle = '#3c5568';
      ctx.fillRect(hx - 126, hy - 2, 32, 22);
      ctx.fillRect(hx - 160, hy - 4, 14, 26);
      // Chain links, then the iron ball with a highlight.
      ctx.strokeStyle = '#9aa4b5';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(prop.points[0].x, prop.points[0].y);
      for (let i = 1; i < prop.points.length - 1; i += 1) {
        ctx.lineTo(prop.points[i].x, prop.points[i].y);
      }
      ctx.stroke();
      const ball = prop.ball;
      ctx.fillStyle = '#3a4152';
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, prop.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(ball.x - 9, ball.y - 10, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawCart(ctx, game) {
  const cart = game.cart;
  if (!cart) return;
  const { rear, front, bodyRear, bodyFront } = cart;
  ctx.save();
  // Chassis: a wooden flatbed with a little flag.
  ctx.fillStyle = '#b07a3f';
  ctx.beginPath();
  ctx.moveTo(bodyRear.x - 6, bodyRear.y - 4);
  ctx.lineTo(bodyFront.x + 6, bodyFront.y - 4);
  ctx.lineTo(bodyFront.x + 6, bodyFront.y + 10);
  ctx.lineTo(bodyRear.x - 6, bodyRear.y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#7d5426';
  ctx.lineWidth = 2;
  ctx.stroke();
  // The load: a crate strapped on the bed.
  const midX = (bodyRear.x + bodyFront.x) / 2;
  const midY = (bodyRear.y + bodyFront.y) / 2;
  ctx.fillStyle = '#c98f4e';
  ctx.fillRect(midX - 12, midY - 22, 24, 18);
  ctx.strokeStyle = '#7d5426';
  ctx.strokeRect(midX - 12, midY - 22, 24, 18);
  // Flag on the back.
  ctx.strokeStyle = '#39415e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bodyRear.x - 4, bodyRear.y - 4);
  ctx.lineTo(bodyRear.x - 4, bodyRear.y - 26);
  ctx.stroke();
  ctx.fillStyle = COLORS.accent;
  ctx.beginPath();
  ctx.moveTo(bodyRear.x - 4, bodyRear.y - 26);
  ctx.lineTo(bodyRear.x + 12, bodyRear.y - 21);
  ctx.lineTo(bodyRear.x - 4, bodyRear.y - 16);
  ctx.closePath();
  ctx.fill();
  // Wheels with spokes.
  for (const wheel of [rear, front]) {
    ctx.fillStyle = '#22252e';
    ctx.beginPath();
    ctx.arc(wheel.x, wheel.y, wheel.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a93a8';
    ctx.beginPath();
    ctx.arc(wheel.x, wheel.y, 5, 0, Math.PI * 2);
    ctx.fill();
    const spin = game.time * 4 + (wheel === rear ? 0 : 1.3);
    ctx.strokeStyle = '#8a93a8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wheel.x + Math.cos(spin) * 10, wheel.y + Math.sin(spin) * 10);
    ctx.lineTo(wheel.x - Math.cos(spin) * 10, wheel.y - Math.sin(spin) * 10);
    ctx.stroke();
  }
  ctx.restore();
}

/** The beam the player is dragging right now: a ghost line + cost readout. */
function drawGhost(ctx, game) {
  const ghost = game.ghost;
  if (!ghost || !ghost.from) return;
  const mat = MATERIALS[ghost.material];
  ctx.save();
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = ghost.valid ? mat.light : COLORS.danger;
  ctx.lineWidth = mat.width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ghost.from.x, ghost.from.y);
  ctx.lineTo(ghost.to.x, ghost.to.y);
  ctx.stroke();
  ctx.setLineDash([]);
  // Cost tag at the midpoint.
  const mx = (ghost.from.x + ghost.to.x) / 2;
  const my = (ghost.from.y + ghost.to.y) / 2 - 16;
  ctx.font = 'bold 13px system-ui, sans-serif';
  const label = ghost.valid ? `$${ghost.cost}` : 'too far';
  const w = ctx.measureText(label).width + 14;
  ctx.fillStyle = 'rgba(29, 36, 56, 0.9)';
  ctx.beginPath();
  ctx.roundRect(mx - w / 2, my - 11, w, 22, 6);
  ctx.fill();
  ctx.fillStyle = ghost.valid ? '#ffd9a0' : '#ff8a7a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, mx, my + 1);
  ctx.restore();
}

/** On-canvas banners: the mode line and the stress warning. */
function drawBanners(ctx, game) {
  const { width } = WORLD;
  ctx.save();
  ctx.textAlign = 'center';
  if (game.mode === 'test') {
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(29, 36, 56, 0.85)';
    const label = 'TESTING — hold your breath…';
    const w = ctx.measureText(label).width + 24;
    ctx.beginPath();
    ctx.roundRect(width / 2 - w / 2, 64, w, 28, 8);
    ctx.fill();
    ctx.fillStyle = '#ffd9a0';
    ctx.fillText(label, width / 2, 79);
  }
  const stress = game.bridge.maxStress();
  if (game.mode === 'test' && stress > 0.55) {
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(120, 20, 12, 0.9)';
    const label = stress > 0.85 ? 'IT IS ABOUT TO SNAP!' : 'The bridge is groaning…';
    const w = ctx.measureText(label).width + 24;
    ctx.beginPath();
    ctx.roundRect(width / 2 - w / 2, 100, w, 28, 8);
    ctx.fill();
    ctx.fillStyle = '#ffd9a0';
    ctx.fillText(label, width / 2, 115);
  }
  ctx.restore();
}
