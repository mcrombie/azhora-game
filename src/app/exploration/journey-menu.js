// Plain language:
//   Show the new journey and Continue choices available for each save.
// Technical role:
//   Resolve chapter saves asynchronously, prioritize a pending Stillroom arrival, and route
//   older campaigns through the allegiance check.

import { presentContinue } from './launcher-presentation.js';
import { storeFor } from './launch-stores.js';
import {
  savedCampaignCommitment,
  legacyCampaignSidesConflict,
  isCampaignSide,
  isUnbriefedTowerCheckpoint,
} from './campaign-allegiance.js';

export function bindJourneyMenu({ storage, arrival, start, allegianceMenu, combatMenu, presentation }) {
  async function chooseCampaign(id, data = null) {
    // New journeys begin in the timeless tower. Taleth asks for allegiance in
    // person; an undecided checkpoint returns to that same explorable opening.
    if (!data || isUnbriefedTowerCheckpoint(data))
      return start(id, data, {
        adventureClock: id === 'war' && !data ? true : null,
        campaignSide: data?.campaignSide ?? null,
      });
    if (isCampaignSide(data?.campaignSide)) return start(id, data, { campaignSide: data.campaignSide });
    let commitment = null;
    if (data) {
      const factory = data.fullCampaign
        ? (await import('../../experiments/day-night/opening-war.js')).createAdventureWar
        : data.sharedOpening !== undefined
          ? (await import('../../experiments/day-night/opening-war.js')).createOpeningWar
          : (await import('./world-war.js')).createWorldWar;
      const state = factory(data).snapshot();
      if (legacyCampaignSidesConflict(data, state)) return allegianceMenu.show({ id, data, legacy: true });
      if (state.winner && !data.afterlife?.death) return start(id, data);
      commitment = savedCampaignCommitment(data, state);
    }
    allegianceMenu.show({ id, data, commitment });
  }
  for (const button of document.querySelectorAll('[data-start-mode]'))
    button.onclick = () =>
      button.dataset.startMode === 'combat'
        ? combatMenu.show()
        : ['war', 'food-world'].includes(button.dataset.startMode)
          ? chooseCampaign(button.dataset.startMode)
          : start(button.dataset.startMode);
  for (const button of document.querySelectorAll('[data-continue-mode]')) {
    const id = button.dataset.continueMode;
    storeFor(id, storage)
      .then((store) => {
        const saved = store.read();
        presentContinue(button, !!(saved.ok && saved.data), presentation);
        if (id === 'war' && arrival.read()) {
          presentContinue(button, true, presentation);
          button.textContent = 'Continue journey';
          document.querySelector('[data-save-note="war"]').textContent =
            'Saved in the Spirit and Time Realm. Completed preparation is kept.';
          button.onclick = () => start('war', null, { adventureClock: true, arrivalSaved: arrival.read() });
          return;
        }
        if (!saved.ok) document.querySelector(`[data-save-note="${id}"]`).textContent = saved.reason;
        else if (id === 'war' && saved.data)
          document.querySelector('[data-save-note="war"]').textContent = [
            'lizeem-adventure-food-v1',
            'lizeem-adventure-food-v2',
            'lizeem-adventure-food-v3',
            'lizeem-adventure-food-v4',
          ].includes(saved.data.simulation.scenario)
            ? 'Saved campaign: reviewed countryside, food economy and adventure clock.'
            : 'Earlier campaign saved. Continue keeps its original rules; Begin Lizeemi War starts with farms and food supplies.';
        button.onclick = () =>
          ['war', 'food-world'].includes(id) ? chooseCampaign(id, saved.data) : start(id, saved.data);
      })
      .catch(() => {
        document.querySelector(`[data-save-note="${id}"]`).textContent = 'This save is unavailable.';
      });
  }
}
