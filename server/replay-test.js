// Exercise real branch geometry and imperfect landings, without a DOM or renderer.
global.window = { addEventListener() {} };
global.Image = class {};
global.requestAnimationFrame = () => 1;
const assert = require('node:assert/strict');
require('../game.js');
require('../leaderboard.js');

const runs = [];
assert.deepEqual([0,1,2,3,4,5,6,7].map(window.FrogJump.endlessPoints), [0,1,3,6,10,15,20,25]);
for (const seed of [1, 0xffffffff, 12345, 7890976, 2849978457]) {
  const powers = [];
  const ranks = Object.create(window.EndlessRanks.prototype);
  Object.assign(ranks, { seed, run: { ticket: 'test' } });
  const game = new window.FrogJump({ getContext() {}, getBoundingClientRect() { return {}; } },
    { onLanding: event => powers.push(event.rawPower) });
  game.setEndless(true);
  game.startTrail(() => ranks.random());
  const [width, height] = [[340, 456], [1100, 342], [310, 260], [708, 704], [1300, 290]][runs.length];
  Object.assign(game, { width, height });
  game.frameCamera(1);
  const scale = game.sceneScale();
  for (let i = 0; i <= 150; i++) {
    const pad = game.selectedBranch;
    const previous = game.currentPad;
    const preview = game.path.ahead[1];
    assert.ok(Math.abs(pad.x - previous.x) >= 92 && Math.abs(pad.x - previous.x) > Math.abs(pad.y - previous.y));
    assert.equal(game.path.ahead.length, 4);
    assert.ok(game.path.past.length >= 1 && game.path.past.length <= 3);
    for (const leaf of [game.path.past[0], previous, pad, preview]) {
      const left = width / 2 + (leaf.x - game.camera.x) * scale;
      const top = height * .69 + (leaf.y - game.camera.y) * scale;
      assert.ok(left - leaf.rx * scale >= 0 && left + leaf.rx * scale <= width);
      assert.ok(top - leaf.ry * scale >= 0 && top + leaf.ry * scale <= height);
    }
    // Only the golden leaf should count as a landing.
    assert.ok(game.landingAt(preview).radius > 1);
    let guide = 0;
    const stack = [];
    game.ctx = {
      globalAlpha: 1,
      save() { stack.push(this.globalAlpha); },
      restore() { this.globalAlpha = stack.pop(); },
      beginPath() {}, ellipse() {}, fill() {}, stroke() {},
    };
    game.drawAim = () => { guide = game.ctx.globalAlpha; };
    const distance = Math.hypot(pad.x - game.frog.x, pad.y - game.frog.y);
    const power = i === 150 ? 0 : (distance - 25 + Math.sin(i) * 11) / 237;
    game.readPower = () => power;
    assert.ok(game.press());
    game.drawTrailGuide(scale);
    assert.equal(guide, [1, .72, .42][i] ?? 0);
    assert.ok(game.release());
    while (game.flight || game.pan || game.landing) {
      const startY = game.camera.y;
      game.update(16, 0);
      assert.ok(Math.abs(game.camera.y - startY) < 4, 'camera discontinuity');
    }
    if (game.splash) break;
    assert.equal(game.path.past[0], previous);
    assert.equal(game.currentPad, pad);
    assert.equal(game.selectedBranch, preview);
  }
  if (game.score !== 150 || powers.length !== 151) throw new Error('unexpected result');
  runs.push({ seed, score: game.score, points: window.FrogJump.endlessPoints(game.score), powers });
  game.ctx = null;
  game.setEndless(false);
  game.reset();
  assert.equal(game.path, null);
  assert.equal(game.setBranches([{id: 'choice', direction: 'forward', label: '选项'}]), true);
  assert.equal(game.branches[0].x, 0);
}
process.stdout.write(JSON.stringify(runs));
