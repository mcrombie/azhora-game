// Plain language:
//   Handle the hero’s travel, observations and choices before an encounter.
// Technical role:
//   Validate each command against the current campaign. Record accepted choices in the ordered
//   command log for replay.

import { fieldCommanders } from './army-commanders.js';
import { availableBattleStage, rallyGuardCount } from './battle-stages.js';
import { canOfferChampionDuel } from './champion-duel.js';
import { beginFieldBattle, canEnterFieldBattle, fieldBattleFormation } from './field-battle.js';
import { defendingStrength } from './forces.js';

export function createHeroCommands({ scenario, state, regions, rules, travel, emit, copy }) {
  function heroTravel(to) {
    if (scenario.heroTracking === 'world')
      return { ok: false, reason: 'Hero travel is controlled by movement in the world.' };
    if (state.winner || state.pending || state.hero.journey)
      return { ok: false, reason: 'Finish the current journey or encounter first.' };
    const from = state.hero.region;
    if (!regions.get(from).neighbors.includes(to))
      return { ok: false, reason: 'Choose a neighboring region.' };
    const route = travel(from, to);
    state.hero.journey = { from, to, departed: state.day, arrives: state.day + route.days, route };
    const command = { type: 'hero-travel', day: state.day, to };
    state.commands.push(command);
    emit('hero-travel', { ...state.hero.journey });
    return { ok: true };
  }
  function watchBattles(enabled) {
    if (typeof enabled !== 'boolean' || state.pending || state.winner)
      return { ok: false, reason: 'Cannot change encounter settings now.' };
    state.hero.watching = enabled;
    state.commands.push({ type: 'hero-watch', day: state.day, enabled });
    return { ok: true };
  }
  // Opt old elapsed-clock saves into the corrected rule without rewriting the
  // outcomes of earlier battles in their command replay. This is one-way and
  // may also be chosen while a saved local encounter is pending.
  function setBattleTiming(timing) {
    if (timing !== 'scheduled' || !['immediate', 'scheduled'].includes(state.localBattleTiming))
      return { ok: false, reason: 'Only an elapsed campaign can adopt scheduled battle completion.' };
    if (state.localBattleTiming === timing) return { ok: true };
    state.localBattleTiming = timing;
    state.commands.push({ type: 'battle-timing', day: state.day, timing });
    return { ok: true };
  }
  // The exploration adapter reports region crossings. This entry point is only
  // enabled for world-driven scenarios; it cannot move a map-only hero for free.
  function locateHero(region) {
    if (scenario.heroTracking !== 'world' || (region !== null && !regions.has(region)))
      return { ok: false, reason: 'Invalid world hero location.' };
    if (state.pending) return { ok: false, reason: 'Resolve the local encounter before moving.' };
    if (state.hero.region === region) return { ok: true };
    state.hero.region = region;
    state.hero.journey = null;
    state.commands.push({ type: 'hero-location', day: state.day, region });
    emit('hero-location', { region });
    return { ok: true };
  }
  function joinBattle(id, position) {
    const engagement = state.engagements.find((e) => e.id === id && e.status === 'active');
    const stage = engagement && availableBattleStage(engagement);
    if (
      state.pending ||
      !stage ||
      engagement.endsOn <= state.day ||
      state.hero.readyOn > state.day ||
      state.hero.region !== engagement.region ||
      !Number.isFinite(position?.x) ||
      !Number.isFinite(position?.z) ||
      Math.hypot(position.x - engagement.location.x, position.z - engagement.location.z) >
        (engagement.entryRadius ?? (stage === 'rally' ? 45 : 24))
    )
      return { ok: false, reason: 'Reach the active battlefield before it ends, while ready to help.' };
    state.pending = {
      id: stage === 'rally' ? engagement.id + ':rally' : engagement.id,
      battleId: engagement.id,
      ...(engagement.rally || engagement.participation ? { stage } : {}),
      ...(engagement.participation
        ? {
            entryRadius: engagement.entryRadius,
            participation: {
              faction: engagement.participation.faction,
              ...engagement.participation.intercept,
              guards: Math.max(
                0,
                engagement.participation.intercept.totalGuards -
                  engagement.participation.intercept.stopped -
                  engagement.participation.intercept.escaped
              ),
            },
          }
        : {}),
      ...(stage === 'rally'
        ? {
            rally: {
              faction: engagement.rally.faction,
              guards: rallyGuardCount(engagement),
              blocked: engagement.heroResult?.objective?.blocked ?? 0,
              ...(rules.assaultSupportGap !== undefined
                ? {
                    supportAllies: Math.min(
                      3,
                      Math.max(
                        0,
                        rallyGuardCount(engagement) +
                          (engagement.duel?.moraleGuards ?? 0) -
                          rules.assaultSupportGap
                      )
                    ),
                  }
                : {}),
              ...(engagement.participation
                ? {
                    stopped: engagement.rally.stopped ?? 0,
                    totalGuards: engagement.rally.totalGuards,
                    ...(engagement.rally.style ? { style: engagement.rally.style } : {}),
                    ...(engagement.rally.allied ? { allied: copy(engagement.rally.allied) } : {}),
                  }
                : {}),
            },
          }
        : {}),
      day: state.day,
      region: engagement.region,
      armyId: engagement.attackingIds[0],
      attacker: engagement.attacker,
      defender: engagement.defender,
      attackers: engagement.attackingIds.reduce(
        (n, id) => n + state.armies.find((a) => a.id === id).strength,
        0
      ),
      defenders: defendingStrength(state, engagement.region),
      endsOn: engagement.endsOn,
      ...(engagement.reinforcements ? { reinforcements: copy(engagement.reinforcements) } : {}),
    };
    if (scenario.commanders) {
      engagement.commanders = { ...fieldCommanders(state, engagement), ...engagement.commanders };
      state.pending.commanders = copy(engagement.commanders);
      state.pending.morale = copy(engagement.morale ?? {});
    }
    if (stage === 'rally' && engagement.rally.direct)
      Object.assign(state.pending.rally, { direct: true, supportAllies: engagement.rally.supportAllies });
    if (canEnterFieldBattle(engagement)) state.pending.fieldBattleAvailable = true;
    if (stage === 'intercept' && canOfferChampionDuel(state, engagement, rules.championDuel))
      state.pending.duelAvailable = true;
    if (engagement.duel) state.pending.duel = copy(engagement.duel);
    state.commands.push({
      type: 'join-battle',
      day: state.day,
      id,
      position: { x: position.x, z: position.z },
    });
    emit('encounter', state.pending);
    return { ok: true };
  }
  function chooseFieldBattle(id, faction) {
    const p = state.pending,
      b = p && state.engagements.find((e) => e.id === p.battleId);
    if (p?.id !== id || !canEnterFieldBattle(b) || ![p.attacker, p.defender].includes(faction))
      return { ok: false, reason: 'Join the current battlefield before committing to another opening.' };
    beginFieldBattle(b, p, faction);
    state.commands.push({ type: 'field-battle', day: state.day, id, faction });
    return { ok: true };
  }
  function chooseDuel(id, faction, fieldBattle = false) {
    const p = state.pending,
      b = p && state.engagements.find((e) => e.id === p.battleId);
    if (p?.id !== id || !b || p.stage !== 'intercept' || ![p.attacker, p.defender].includes(faction))
      return { ok: false, reason: 'Choose a side at the current battlefield.' };
    if (b.duel)
      return b.duel.status === 'accepted' && b.duel.faction === faction
        ? { ok: true }
        : { ok: false, reason: 'This challenge has already been spent.' };
    if (b.commanders && b.commanders[faction === b.attacker ? b.defender : b.attacker]?.status !== 'active')
      return { ok: false, reason: 'The opposing army has no active commander to challenge.' };
    if (!canOfferChampionDuel(state, b, rules.championDuel))
      return { ok: false, reason: 'No champion challenge is available here.' };
    if (typeof fieldBattle !== 'boolean' || (fieldBattle && !canEnterFieldBattle(b)))
      return { ok: false, reason: 'This field battle has already begun.' };
    b.duel = {
      status: 'accepted',
      faction,
      enemy: faction === b.attacker ? b.defender : b.attacker,
      ...(fieldBattle ? { fieldBattle: fieldBattleFormation(p, faction) } : {}),
      ...(b.commanders ? { armyCommander: true } : {}),
    };
    p.duel = copy(b.duel);
    b.participation.faction = p.participation.faction = faction;
    state.commands.push({
      type: 'champion-duel',
      day: state.day,
      id,
      faction,
      ...(fieldBattle ? { fieldBattle: true } : {}),
    });
    return { ok: true };
  }
  function chooseAssault(id, style) {
    const p = state.pending,
      b = p && state.engagements.find((e) => e.id === p.battleId && e.status === 'active');
    if (
      p?.id !== id ||
      !p.participation ||
      !p.rally ||
      !b ||
      !['solo', 'allied'].includes(style) ||
      (b.commanders && style !== 'allied')
    )
      return { ok: false, reason: 'Choose a style for the current final assault.' };
    if (b.rally.style)
      return b.rally.style === style
        ? { ok: true }
        : { ok: false, reason: 'Resume this assault in its original style.' };
    if ((b.rally.stopped ?? 0) > 0 && style !== 'solo')
      return { ok: false, reason: 'An existing solo assault must resume without replacement allies.' };
    b.rally.style = p.rally.style = style;
    if (style === 'allied')
      b.rally.allied = p.rally.allied = {
        totalAllies: p.rally.supportAllies ?? 3,
        lost: 0,
        routed: 0,
        damage: 0,
      };
    state.commands.push({ type: 'assault-style', day: state.day, id, style });
    return { ok: true };
  }
  return {
    heroTravel,
    watchBattles,
    setBattleTiming,
    locateHero,
    joinBattle,
    chooseFieldBattle,
    chooseDuel,
    chooseAssault,
  };
}
