// Plain language:
//   Connect the public and developer menus to the selected game.
// Technical role:
//   Choose the storage bridge and presentation, guard against double starts, handle chapter
//   continuation and show recovery controls when loading fails.

import { launcherPresentation, presentLauncher } from './launcher-presentation.js';
import { installLoadingLore } from './loading-lore.js';
import { installLoadingFeedback } from './loading-feedback.js';
import { createExplorationAudio } from './audio-host.js';
import { createCombatTestingMenu } from './combat-testing.js';
import { createCampaignAllegianceMenu } from './campaign-allegiance-menu.js';
import { arrivalStore } from './training/arrival-progress.js';
import { continuationMode, loadChapterContinuation } from './chapter-continuation.js';
import { automaticLaunch, sessionUrl } from './launch-request.js';
import { storeFor } from './launch-stores.js';
import { bindJourneyMenu } from './journey-menu.js';
import { openJourney } from './open-journey.js';

const $ = (id) => document.getElementById(id);
const storage = window.azhoraExplorationStorage ?? window.localStorage;
const arrival = arrivalStore(storage);
const soundtrack = createExplorationAudio({ storage });
const params = new URLSearchParams(location.search);
const presentation = launcherPresentation(location.search);
presentLauncher(document, presentation);
const loadingFeedback = installLoadingFeedback(document);
let starting = false,
  combatSession = null;
const allegianceMenu = createCampaignAllegianceMenu({
  choose: ({ id, data, side }) =>
    start(id, data, { adventureClock: id === 'war' && !data ? true : null, campaignSide: side }),
  back: (request) => {
    allegianceMenu.hide();
    $('start-screen').hidden = false;
    document
      .querySelector(`[data-${request?.data ? 'continue' : 'start'}-mode="${request?.id ?? 'war'}"]`)
      ?.focus();
  },
});
const combatMenu = createCombatTestingMenu({
  choose: (exercise) => {
    if (combatSession) {
      combatMenu.hide();
      combatSession.practice.start(exercise);
    } else start('combat', null, { combatExercise: exercise });
  },
  back: () => {
    if (combatSession) {
      const url = new URL(location.href);
      url.searchParams.delete('mode');
      url.searchParams.delete('war');
      url.searchParams.set('menu', '1');
      location.href = url.href;
      return;
    }
    combatMenu.hide();
    $('start-screen').hidden = false;
    $('new-combat-testing').focus();
  },
});

async function start(id, data = null, options = {}) {
  if (starting) return;
  starting = true;
  combatMenu.hide();
  allegianceMenu.hide();
  $('start-screen').hidden = true;
  $('loading-screen').hidden = false;

  history.replaceState(null, '', sessionUrl(location.href, id, options));
  document.querySelector('#loading-screen h1').textContent =
    id === 'combat' ? 'Opening the combat camp.' : 'Opening the world.';
  $('loading-help').textContent =
    id === 'combat'
      ? 'Prepare once, then retry or switch exercises immediately.'
      : 'The country is prepared as you explore.';
  $('loading-message').textContent =
    id === 'hearthfall'
      ? 'Preparing Feradom...'
      : id === 'combat'
        ? 'Preparing Minora combat camp...'
        : 'Preparing Minora...';
  installLoadingLore(id);
  try {
    const session = await openJourney({
      id,
      data,
      options,
      params,
      storage,
      arrival,
      presentation,
      soundtrack,
      onCombatMenu: () => combatMenu.show(),
    });
    if (id === 'combat') combatSession = session;
  } catch (error) {
    loadingFeedback.fail();
    soundtrack.bind(() => ({ mode: 'loading' }));
    console.error(error);
    window.__EXPLORATION_ERROR__ = String(error.stack || error);
    $('loading-message').textContent = 'The world could not open: ' + error.message;
    const retry = document.createElement('button');
    retry.textContent = 'Return to main menu';
    retry.onclick = () => {
      const target = new URL(location.href);
      target.searchParams.delete('test');
      target.searchParams.delete('mode');
      target.searchParams.delete('autoplay');
      target.searchParams.delete('preview');
      location.href = target.href;
    };
    $('loading-message').after(retry);
  }
}

bindJourneyMenu({ storage, arrival, start, allegianceMenu, combatMenu, presentation });
const continuingChapter = continuationMode(location.search);
if (continuingChapter) {
  const next = await loadChapterContinuation(continuingChapter, storage);
  if (next.ok) {
    const url = new URL(location.href);
    url.searchParams.delete('continuation');
    history.replaceState(null, '', url);
    start(next.mode, next.data);
  } else document.getElementById('start-note').textContent = next.reason;
}
for (const button of document.querySelectorAll('[data-watch-war]'))
  button.onclick = () => {
    const url = new URL(location.href);
    url.searchParams.delete('menu');
    url.searchParams.delete('war');
    url.searchParams.set('mode', 'war');
    url.searchParams.delete('preview');
    url.searchParams.set('autoplay', button.dataset.watchWar);
    location.href = url.href;
  };
for (const button of document.querySelectorAll('[data-lookout-preview]'))
  button.onclick = () => {
    const url = new URL(location.href);
    for (const key of ['menu', 'war', 'autoplay']) url.searchParams.delete(key);
    url.searchParams.set('mode', 'war');
    url.searchParams.set('preview', 'unattended-lookout');
    location.href = url.href;
  };
for (const button of document.querySelectorAll('[data-opening-clock]'))
  button.onclick = () => {
    const url = new URL(location.href);
    for (const key of ['menu', 'war', 'autoplay']) url.searchParams.delete(key);
    url.searchParams.set('mode', 'war');
    url.searchParams.set('preview', 'shared-clock-opening');
    location.href = url.href;
  };

const request = automaticLaunch(location.search, continuingChapter);
if (request) {
  const { id, options, readSave } = request;
  const saved = readSave ? (await storeFor(id, storage)).read() : null;
  if (id === 'combat') combatMenu.show();
  else start(id, saved?.ok ? saved.data : null, options);
}
