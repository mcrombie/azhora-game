// Plain language:
//   Choose the correct save slot for each journey.
// Technical role:
//   Resolve optional chapter stores only when requested. Keep rehearsals in memory even when a
//   desktop storage bridge is available.

import { explorationStore } from './checkpoint.js';
import { worldWarStore } from './war-checkpoint.js';
import { FOOD_WORLD_KEY } from '../food-world/scenario.js';

import { createRehearsalStore } from './rehearsal-store.js';
import { COMBAT_TEST_STORE } from './combat-testing.js';

export async function storeFor(id, storage, { autoplaySide, lookoutPreview, openingClock } = {}) {
  if (autoplaySide || lookoutPreview || openingClock) return createRehearsalStore();
  if (id === 'oremindi')
    return (await import('../../content/chapters/oremindi/checkpoint.js')).oremindiStore(storage);
  if (id === 'yunethre')
    return (await import('../../content/chapters/yunethre/checkpoint.js')).yunethreStore(storage);
  if (id === 'food-world') return worldWarStore(storage, FOOD_WORLD_KEY);
  if (id === 'combat') return COMBAT_TEST_STORE;
  if (id === 'hearthfall')
    return (await import('../../experiments/hearthfall/checkpoint.js')).hearthfallStore(storage);
  return id === 'war' ? worldWarStore(storage) : explorationStore(storage);
}
