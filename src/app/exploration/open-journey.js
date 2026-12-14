// Plain language:
//   Turn a menu selection or saved journey into a playable session.
// Technical role:
//   Load optional chapters and the Stillroom on demand, select the clock and storage, then hand
//   off to startExploration. Keep arrival progress until the first full save succeeds.

import { automaticExploreLoading } from './launcher-presentation.js';
import { chooseLoadingMode } from '../startup/loading-choice.js';
import { arrivalStore, PRACTICE_KEY } from './training/arrival-progress.js';
import { MODES } from './modes.js';
import { storeFor } from './launch-stores.js';
import { needsArrival, useAdventureClock } from './launch-request.js';

const $ = (id) => document.getElementById(id);

export async function openJourney({
  id,
  data,
  options,
  params,
  storage,
  arrival,
  presentation,
  soundtrack,
  onCombatMenu,
}) {
  const {
    combatExercise = null,
    autoplaySide = null,
    lookoutPreview = false,
    openingClock = false,
    campaignSide = null,
    arrivalSaved = null,
  } = options;
  const selection = MODES[id];
  if (id === 'oremindi' && !data)
    data = (await import('../../content/chapters/oremindi/checkpoint.js')).newOremindiSave();
  if (id === 'yunethre' && !data)
    data = (await import('../../content/chapters/yunethre/checkpoint.js')).newYunethreSave();
  const newArrival = needsArrival(id, data, options, params);
  if (newArrival) {
    $('loading-message').textContent = 'Opening the Spirit and Time Realm...';
    const { runStillroomArrival } = await import('./training/arrival.js');
    await runStillroomArrival({ saved: arrivalSaved, store: arrival, soundtrack });
    arrivalStore(storage, PRACTICE_KEY).save(arrival.read());
    $('loading-screen').hidden = false;
    $('loading-message').textContent = 'Entering the tower in Minora...';
  }
  const loadingMode =
    id === 'explore'
      ? (automaticExploreLoading(presentation) ??
        (await chooseLoadingMode({
          search: location.search,
          ids: { status: 'loading-message', loading: 'loading-screen' },
        })))
      : 'fast';
  const begun = performance.now();
  if (id === 'explore')
    $('loading-help').textContent =
      loadingMode === 'full'
        ? 'Full loading · Preparing all supported regions before you begin.'
        : 'Preparing your starting area can take about a minute. Nearby places will then load as you travel.';
  if (lookoutPreview)
    data = (await import('../../dev/tools/lizeem-lookout-preview.js')).createUnattendedLookout();
  const adventureClock = newArrival || useAdventureClock(id, data, options, params);
  const store = await storeFor(id, storage, options);
  const { startExploration } = await import('./exploration.js');
  const launch =
    params.get('test') === '1' && params.get('fixture') === 'canerd' && id === 'explore'
      ? { ...selection, start: (await import('../../content/regions/canerd/canerd-world.js')).CANERD.gate }
      : selection;
  const session = await startExploration({
    saved: id === 'explore' ? data : data?.exploration,
    warSaved: ['war', 'food-world'].includes(id) ? data : null,
    warMode: ['war', 'food-world'].includes(id),
    chapterSaved: ['yunethre', 'oremindi'].includes(id) ? data : null,
    hearthfallSaved: id === 'hearthfall' ? data : null,
    launch,
    store,
    begun,
    loadingMode,
    combatExercise,
    autoplaySide,
    lookoutPreview,
    openingClock,
    adventureClock,
    soundtrack,
    campaignSide: data?.campaignSide ?? campaignSide,
    fromStillroom: newArrival,
    onCombatMenu,
  });

  if (newArrival) {
    const result = session.save();
    if (result.ok) arrival.clear();
  }
  return session;
}
