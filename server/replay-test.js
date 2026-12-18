// Exercise real branch geometry and imperfect landings, without a DOM or renderer.
global.window = { addEventListener() {} };
global.Image = class {};
global.requestAnimationFrame = () => 1;
require('../game.js');
require('../leaderboard.js');

const runs = [];
for (const seed of [1, 0xffffffff, 12345, 7890976, 2849978457]) {
  const powers = [];
  const ranks = Object.create(window.EndlessRanks.prototype);
  Object.assign(ranks, { seed, run: { ticket: 'test' } });
  const game = new window.FrogJump({ getContext() {}, getBoundingClientRect() { return {}; } },
    { onLanding: event => powers.push(event.rawPower) });
  game.setEndless(true);
  for (let i = 0; i <= 150; i++) {
    const direction = ['left', 'forward', 'right'][Math.floor(ranks.random() * 3)];
    game.setBranches([{ id: 1, direction, sizeRoll: ranks.random() }]);
    game.selectBranch(1);
    const pad = game.selectedBranch;
    const distance = Math.hypot(pad.x - game.frog.x, pad.y - game.frog.y);
    const power = i === 150 ? 0 : (distance - 25 + Math.sin(i) * 11) / 237;
    game.readPower = () => power;
    if (!game.press() || !game.release()) throw new Error('blocked');
    const flight = game.flight;
    Object.assign(game.frog, flight.end);
    game.finishFlight(flight);
    if (game.splash) break;
  }
  if (game.score !== 150 || powers.length !== 151) throw new Error('unexpected result');
  runs.push({ seed, score: game.score, powers });
}
process.stdout.write(JSON.stringify(runs));
