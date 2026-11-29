# SPANSMITH — Bridgewright Sandbox

[![make.fun bounty](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/sendycrypto67-lgtm/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/sendycrypto67-lgtm/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

A physics sandbox bridge-builder game. Two cliffs face each other across a
chasm. You build a bridge from wood beams, steel beams and cables on a
budget, then send a little cart across it. If the bridge holds, you cross
and the next chasm is wider, the cart heavier. If it does not hold, the whole
thing comes down in a very satisfying way.

## How to play

- **Build**: drag from a bolt (or a joint) to lay a beam. Drag to empty
  space to plant a joint first. Wood is cheap and bendy, steel is dear and
  stiff, cable only pulls and never pushes. Triangles hold; flat decks sag.
- **Test**: press Space (or the Test bridge button) to send the cart across.
  Beams glow orange, then red, as they strain — and groan before they snap.
- **Score**: crossing pays a level bonus plus twice the budget you did not
  spend, plus a streak bonus for crossings in a row without a collapse.
- **Sandbox**: unlimited budget, drop balls, crates and a wrecking ball, and
  smash whatever you built.
- Keys: `1-7` tools, `Space` test, `R` rebuild, `M` mute, `Esc` close the
  result card.

## The tech

- A custom Verlet physics engine (`game/src/physics.js`): points, distance
  constraints, strain-based breaking, terrain collision. No libraries.
- Six crossings with widening gaps and heavier carts (`game/src/levels.js`).
- Synthesised WebAudio sounds, no audio files (`game/src/sound.js`).
- Deterministic screenshot scenes via `?shot=cover|build|collapse|sandbox`
  (`game/src/shots.js`): each one builds a real bridge with the game's own
  code and plays the physics forward, so every screenshot is the real game.

## Play it

```sh
node serve.ts
# open http://localhost:8080 in desktop Chrome
```

Static files only — `game/index.html` opens in desktop Chrome with no
network request and no build step.

## License

MIT. See [LICENSE](LICENSE).
