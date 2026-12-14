// Plain language:
//   Protect direct links and existing journeys as the launcher changes.
// Technical role:
//   Check launch priority, clock and arrival decisions, browser history and rehearsal storage
//   without creating a renderer.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  automaticLaunch,
  sessionUrl,
  needsArrival,
  useAdventureClock,
} from '../src/app/exploration/launch-request.js';
import { storeFor } from '../src/app/exploration/launch-stores.js';

test('menus and pending continuations override even explicit previews', () => {
  const link = '?mode=combat&preview=shared-clock-opening&campaign-side=east&autoplay=west&test=1';
  assert.equal(automaticLaunch(link + '&menu=1'), null);
  assert.equal(automaticLaunch(link, 'yunethre'), null);
  assert.deepEqual(automaticLaunch(link), {
    id: 'war',
    options: { openingClock: true, campaignSide: 'east' },
  });
  assert.deepEqual(automaticLaunch('?test=1&autoplay=west'), {
    id: 'war',
    options: { autoplaySide: 'west' },
  });
  assert.deepEqual(automaticLaunch('?test=1&war=1'), {
    id: 'war',
    options: { campaignSide: null },
    readSave: true,
  });
  assert.deepEqual(automaticLaunch('?mode=combat'), { id: 'combat' });
  assert.equal(automaticLaunch('?mode=explore'), null);
});
test('a fresh journey visits the Stillroom while older saves keep their own campaign rules', () => {
  const base = new URLSearchParams();
  const tower = new URLSearchParams('test=1&fixture=tower');
  assert.ok(needsArrival('war', null, {}, base));
  assert.ok(!needsArrival('war', null, {}, tower));
  assert.ok(!needsArrival('war', {}, {}, base));
  assert.ok(useAdventureClock('war', null, {}, base));
  assert.ok(!useAdventureClock('war', null, {}, tower));
  assert.ok(!useAdventureClock('war', {}, {}, base));
  assert.ok(useAdventureClock('war', { fullCampaign: true }, {}, base));
  assert.ok(!useAdventureClock('war', { fullCampaign: true }, { adventureClock: false }, base));
  assert.ok(!useAdventureClock('food-world', null, {}, base));
});
test('previews and rehearsals never read or write a normal campaign slot', async () => {
  const storage = {
    getItem: () => assert.fail('persistent read'),
    setItem: () => assert.fail('persistent write'),
  };
  for (const options of [{ autoplaySide: 'east' }, { lookoutPreview: true }, { openingClock: true }]) {
    const params = new URLSearchParams();
    assert.ok(!needsArrival('war', null, options, params));
    assert.ok(!useAdventureClock('war', null, options, params));
    const store = await storeFor('war', storage, options);
    assert.equal(store.rehearsal, true);
    assert.equal(store.read().data, null);
  }
});
test('history removes stale menu and preview flags without losing unrelated query parameters', () => {
  const href =
    'https://example.invalid/?menu=1&continuation=war&war=1&autoplay=east&preview=unattended-lookout&load=fast#map';
  assert.equal(sessionUrl(href, 'explore', {}).href, 'https://example.invalid/?load=fast&mode=explore#map');
  assert.equal(sessionUrl(href, 'war', { autoplaySide: 'east' }).searchParams.get('autoplay'), 'east');
  assert.equal(
    sessionUrl(href, 'war', { lookoutPreview: true }).searchParams.get('preview'),
    'unattended-lookout'
  );
});
