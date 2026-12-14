// Plain language:
//   Check that desktop saves stay separated between game modes.
// Technical role:
//   Exercise the IPC policy through an in-memory checkpoint store and a fake window. No player
//   profile is opened.

const test = require('node:test');
const assert = require('node:assert/strict');
const { createExplorationSaves } = require('../scripts/exploration-saves.cjs');
function fixture() {
  const { handle } = createExplorationSaves({ root: __dirname, memoryOnly: true });
  function request(mode, key, operation = 'set', value = '{}') {
    const contents = { getURL: () => 'http://localhost/?mode=' + mode };
    return handle(contents, contents, operation, 'azhora-' + key, value);
  }
  return { request, handle };
}
test('all journeys can inspect checkpoints but only their own current slot accepts writes', () => {
  const { request } = fixture();
  const slots = {
    war: 'lizeem-world-v3',
    explore: 'exploration-v1',
    hearthfall: 'hearthfall-v1',
    'food-world': 'lizeem-food-world-v1',
    yunethre: 'yunethre-v1',
    oremindi: 'oremindi-v1',
  };
  for (const [owner, key] of Object.entries(slots)) {
    for (const mode of [...Object.keys(slots), 'combat']) {
      assert.equal(request(mode, key, 'set', JSON.stringify(mode)).ok, mode === owner);
    }
  }
  for (const [owner, key] of Object.entries(slots)) {
    assert.equal(request('combat', key, 'get').value, JSON.stringify(owner));
  }
  for (const key of ['lizeem-world-v1', 'lizeem-world-v2']) {
    assert.ok(request('explore', key, 'get').ok);
    assert.ok(!request('war', key).ok);
  }
  assert.ok(request('', 'exploration-v1').ok);
});
test('preferences, arrival progress and personal records retain their individual bounds', () => {
  const { request } = fixture();
  for (const [key, max] of [
    ['sound-v1', 256],
    ['stillroom-arrival-v1', 4096],
    ['stillroom-practice-v1', 8192],
    ['bird-life-list-v1', 8192],
    ['tree-life-list-v1', 8192],
  ]) {
    const value = JSON.stringify('a'.repeat(max - 2));
    assert.ok(request('war', key, 'set', value).ok);
    assert.ok(!request('war', key, 'set', value + ' ').ok);
    assert.equal(request('explore', key, 'get').value, value);
    assert.equal(request('combat', key).ok, key !== 'stillroom-arrival-v1');
  }
});
test('another sender, unknown slots and deletion requests are rejected', () => {
  const { request, handle } = fixture();
  const sender = { getURL: () => 'http://localhost/?mode=war' };
  assert.ok(!handle(sender, {}, 'get', 'azhora-sound-v1').ok);
  assert.ok(!request('war', 'not-a-slot').ok);
  assert.ok(!request('war', 'lizeem-world-v3', 'remove').ok);
});

const { desktopLaunch } = require('../scripts/exploration-launch.cjs');
test('the desktop launcher keeps developer fixtures separate from normal journeys', () => {
  const launch = (...flags) => new URLSearchParams(desktopLaunch(flags).query);
  assert.equal(launch().toString(), 'launcher=developer');
  assert.equal(launch('--hearthfall').get('menu'), '1');
  assert.equal(launch('--world-war', '--smoke-test').get('fixture'), 'tower');
  assert.equal(launch('--world-war', '--smoke-test', '--stillroom-door-checks').get('fixture'), null);
  assert.equal(
    launch('--world-war', '--smoke-test', '--campaign-autoplay-checks', '--east-side').get('autoplay'),
    'east'
  );
  assert.equal(launch('--smoke-test', '--weather-checks').get('fixture'), 'canerd');
  assert.equal(launch('--smoke-test', '--yunethre', '--world-war').get('mode'), 'yunethre');
});
