// Plain language:
//   Keep each journey in its own folder and share preferences between journeys.
// Technical role:
//   Resolve only fixed slot keys. The launcher may inspect every slot, but only the active mode
//   can replace a game. Earlier versions of the war save remain readable for migration.

const path = require('node:path');
const { createCheckpointStore } = require('./checkpoint-store.cjs');

const personal = { limit: 8192, reason: 'Invalid personal record.' };
const slots = new Map([
  ['azhora-exploration-v1', { folder: 'exploration', mode: 'explore' }],
  ['azhora-lizeem-world-v1', { folder: 'lizeem-world', readOnly: true }],
  ['azhora-lizeem-world-v2', { folder: 'lizeem-world-v2', readOnly: true }],
  ['azhora-lizeem-world-v3', { folder: 'lizeem-world-v3', mode: 'war' }],
  ['azhora-lizeem-food-world-v1', { folder: 'lizeem-food-world-v1', mode: 'food-world' }],
  ['azhora-yunethre-v1', { folder: 'yunethre', mode: 'yunethre' }],
  ['azhora-oremindi-v1', { folder: 'oremindi', mode: 'oremindi' }],
  ['azhora-hearthfall-v1', { folder: 'hearthfall', mode: 'hearthfall' }],
  ['azhora-sound-v1', { folder: 'sound', limit: 256, reason: 'Invalid sound preferences.' }],
  [
    'azhora-stillroom-arrival-v1',
    { folder: 'stillroom-arrival', mode: 'war', limit: 4096, reason: 'Invalid Stillroom checkpoint.' },
  ],
  ['azhora-stillroom-practice-v1', { folder: 'stillroom-practice', ...personal }],
  ['azhora-bird-life-list-v1', { folder: 'bird-life-list', ...personal }],
  ['azhora-tree-life-list-v1', { folder: 'tree-life-list', ...personal }],
]);
const modes = new Set(['combat', ...Array.from(slots.values(), (slot) => slot.mode).filter(Boolean)]);
const denied = 'This mode cannot write that save slot.';

function createExplorationSaves({ root, memoryOnly = false }) {
  const stores = new Map();
  for (const [key, { folder }] of slots) {
    const directory = path.join(root, 'saves', folder);
    stores.set(key, createCheckpointStore({ directory, memoryOnly }));
  }

  function handle(sender, contents, operation, key, value) {
    const slot = slots.get(key);
    if (!contents || sender !== contents || !slot || !['get', 'set'].includes(operation)) {
      return { ok: false, reason: denied };
    }
    if (operation === 'set') {
      if (slot.readOnly) return { ok: false, reason: denied };
      if (slot.mode) {
        const mode = new URL(sender.getURL()).searchParams.get('mode');
        // The original desktop shell treats an absent or unknown mode as Explore.
        const active = modes.has(mode) ? mode : 'explore';
        if (active !== slot.mode) return { ok: false, reason: slot.reason ?? denied };
      }
      if (slot.limit && (typeof value !== 'string' || value.length > slot.limit)) {
        return { ok: false, reason: slot.reason };
      }
    }
    return stores.get(key).handle(operation, 'azhora-road-checkpoint-v1', value);
  }
  return { handle, interceptionStore: stores.get('azhora-lizeem-world-v3') };
}

module.exports = { createExplorationSaves };
