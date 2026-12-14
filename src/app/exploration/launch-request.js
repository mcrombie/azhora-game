// Plain language:
//   Decode direct links, previews and rehearsals before a world loads.
// Technical role:
//   Keep the URL precedence and mode flags independent of the DOM. A menu or pending chapter
//   continuation takes priority over automatic launches.

import { launchMode } from './modes.js';
import { rehearsalSide } from './rehearsal-store.js';
import { campaignSideFromSearch } from './campaign-allegiance.js';

export function automaticLaunch(search, continuingChapter) {
  const params = new URLSearchParams(search);
  if (continuingChapter || params.has('menu')) return null;
  const preview = params.get('preview');
  if (preview === 'adventure-war') {
    return { id: 'war', options: { adventureClock: true, campaignSide: campaignSideFromSearch(search) } };
  }
  if (preview === 'shared-clock-opening') {
    return { id: 'war', options: { openingClock: true, campaignSide: campaignSideFromSearch(search) } };
  }
  if (preview === 'unattended-lookout') return { id: 'war', options: { lookoutPreview: true } };
  const autoplaySide = rehearsalSide(search);
  if (autoplaySide) return { id: 'war', options: { autoplaySide } };
  const { id } = launchMode(search);
  if (params.has('test'))
    return { id, readSave: true, options: { campaignSide: campaignSideFromSearch(search) } };
  return id === 'combat' ? { id } : null;
}

export function sessionUrl(href, id, { autoplaySide, lookoutPreview, openingClock }) {
  const url = new URL(href);
  for (const key of ['continuation', 'war', 'menu']) url.searchParams.delete(key);
  if (!autoplaySide) url.searchParams.delete('autoplay');
  if (!lookoutPreview && !openingClock) url.searchParams.delete('preview');
  url.searchParams.set('mode', id);
  return url;
}

export function needsArrival(id, data, { autoplaySide, lookoutPreview, openingClock }, params) {
  return (
    id === 'war' &&
    !data &&
    !autoplaySide &&
    !lookoutPreview &&
    !openingClock &&
    !(params.has('test') && params.get('fixture') === 'tower')
  );
}

export function useAdventureClock(id, data, options, params) {
  // The explicit choice wins. A resumed legacy save keeps its original clock.
  const { adventureClock, openingClock, autoplaySide, lookoutPreview } = options;
  return (
    adventureClock ??
    (id === 'war' &&
      !openingClock &&
      !autoplaySide &&
      !lookoutPreview &&
      (data?.fullCampaign === true || (!data && !params.has('test'))))
  );
}
