// Plain language:
//   Apply the outcome of a local encounter to the wider campaign.
// Technical role:
//   Reconcile pending stages, changes in strength and food accounting. Delegate time
//   advancement to the same day loop that runs unattended play.

import { recordCommander, shiftBattleMorale, validateCommanderReport } from './army-commanders.js';
import { continueInterception, rallyGuardCount, removeRallyGuards } from './battle-stages.js';
import { finishChampionDuel } from './champion-duel.js';
import { encounterDamageBudget } from './encounter-damage.js';
import { interceptReinforcements } from './reinforcements.js';

export function createEncounterResolver({
  state,
  rules,
  battleDays,
  food,
  roadside,
  battle,
  emit,
  finishDay,
  victory,
  step,
  advanceToDeadline,
  copy,
}) {
  function resolveEncounter(id, faction, outcome, reason = null, stopped = null, progress = null) {
    const result = resolveEncounterMutation(id, faction, outcome, reason, stopped, progress);
    // Immediate battles may destroy a supplied army or provision a retreat.
    // Reconcile that stock without producing food or spending another minute.
    // Earlier food scenarios retain their original scheduled accounting.
    if (result.ok && state.localBattleTiming) food?.closeDay();
    return result;
  }
  function resolveEncounterMutation(id, faction, outcome, reason, stopped, progress) {
    const pending = state.pending;
    if (pending?.kind === 'roadside')
      return roadside.resolve(id, faction, outcome, reason, stopped, progress);
    if (pending?.id === id && pending.duel?.status === 'accepted')
      return resolveDuel(pending, faction, outcome, reason, stopped, progress);
    if (pending?.id === id && pending.participation)
      return resolveParticipation(pending, faction, outcome, reason, stopped, progress);
    if (pending?.id === id && pending.stage === 'rally')
      return resolveRally(pending, faction, outcome, reason, stopped);
    if (
      !pending ||
      pending.id !== id ||
      !['success', 'defeat', 'withdraw'].includes(outcome) ||
      ((outcome !== 'withdraw' || stopped > 0) &&
        ![pending.attacker, pending.defender].includes(faction)) ||
      (outcome === 'withdraw' && !(stopped > 0) && faction !== null)
    )
      return { ok: false, reason: 'Invalid or already resolved encounter.' };
    const engagement = pending.battleId ? state.engagements.find((e) => e.id === pending.battleId) : null;
    if (
      stopped !== null &&
      (!engagement?.reinforcements ||
        !Number.isInteger(stopped) ||
        stopped < 0 ||
        stopped > 3 ||
        (outcome === 'success' ? stopped !== 3 : stopped === 3))
    )
      return { ok: false, reason: 'Invalid stopped-soldier count.' };
    if (
      reason !== null &&
      (!engagement?.reinforcements ||
        !(
          outcome === 'success'
            ? ['vanguard-broken']
            : outcome === 'defeat'
              ? ['runner-arrived', 'driven-back', 'time-expired']
              : ['withdrew']
        ).includes(reason))
    )
      return { ok: false, reason: 'Invalid interception explanation.' };
    const enemy = faction === pending.attacker ? pending.defender : pending.attacker;
    if (
      engagement?.reinforcements &&
      (outcome !== 'withdraw' || stopped > 0) &&
      !engagement.reinforcements[enemy]?.strength
    )
      return { ok: false, reason: 'No enemy reinforcement squad is available.' };
    const objective = engagement?.reinforcements
      ? interceptReinforcements(state, engagement, faction, outcome, stopped)
      : null;
    const command = {
      type: 'hero-result',
      day: state.day,
      id,
      faction,
      outcome,
      ...(reason ? { reason } : {}),
      ...(stopped !== null ? { stopped } : {}),
    };
    state.commands.push(command);
    state.pending = null;
    state.hero.readyOn = state.day + 3;
    if (objective?.blocked)
      emit('reinforcements-intercepted', {
        battleId: pending.battleId,
        region: pending.region,
        faction: objective.targetFaction,
        strength: objective.blocked,
      });
    emit('hero-result', {
      ...command,
      region: pending.region,
      battleId: pending.battleId ?? null,
      ...(objective ? { objective } : {}),
    });
    if (engagement) {
      engagement.heroResult = {
        faction,
        outcome,
        ...(reason ? { reason } : {}),
        ...(objective ? { objective } : {}),
      };
      if (engagement.rally) {
        engagement.rally = { status: faction ? 'available' : 'declined', faction };
        if (faction) state.hero.readyOn = state.day;
      }
      return { ok: true };
    }
    battle(
      state.armies.find((a) => a.id === pending.armyId),
      outcome === 'withdraw' ? null : { faction, outcome }
    );
    finishDay();
    return { ok: true };
  }
  function resolveDuel(pending, faction, outcome, reason, stopped, progress) {
    const b = state.engagements.find((e) => e.id === pending.battleId && e.status === 'active');
    if (
      !b ||
      stopped !== 0 ||
      (progress !== null &&
        (typeof progress !== 'object' ||
          Array.isArray(progress) ||
          Object.keys(progress).some((k) => k !== 'escaped') ||
          (progress.escaped ?? 0) !== 0))
    )
      return { ok: false, reason: 'A duel cannot award soldier casualties.' };
    const result = finishChampionDuel(state, b, faction, outcome, reason);
    if (!result.ok) return result;
    if (b.commanders) {
      if (outcome === 'success') recordCommander(state, b, b.duel.enemy, { hp: 1, outcome: 'routed' });
      else shiftBattleMorale(b, faction, 10);
    }
    const command = {
      type: 'hero-result',
      day: state.day,
      id: pending.id,
      faction,
      outcome,
      reason,
      stopped: 0,
    };
    state.commands.push(command);
    state.pending = null;
    state.hero.readyOn = state.day;
    emit('hero-result', {
      ...command,
      region: b.region,
      battleId: b.id,
      objective: result.objective,
      phaseComplete: true,
    });
    if (outcome !== 'withdraw') advancePhase(b, false);
    return { ok: true };
  }
  // v6 battlefield visits are resumable. Legacy scenario commands above retain
  // their original one-shot meaning so existing saves replay unchanged.
  function resolveParticipation(pending, faction, outcome, reason, stopped, progress) {
    const engagement = state.engagements.find((e) => e.id === pending.battleId && e.status === 'active');
    if (!engagement) return { ok: false, reason: 'This battle has already ended.' };
    const escaped = progress?.escaped ?? 0,
      rally = pending.stage === 'rally',
      remaining = rally ? pending.rally.guards : pending.participation.guards;
    const count = stopped ?? (outcome === 'success' ? remaining : 0);
    const allied = rally && pending.rally.style === 'allied',
      lost = progress?.alliesLost ?? 0,
      routed = progress?.routed ?? 0,
      damage = progress?.allyDamage ?? 0;
    if (
      (progress !== null &&
        (typeof progress !== 'object' ||
          Array.isArray(progress) ||
          Object.keys(progress).some(
            (k) =>
              ![
                ...(allied ? ['escaped', 'alliesLost', 'routed', 'allyDamage'] : ['escaped']),
                ...(rally && engagement.commanders ? ['commanders'] : []),
              ].includes(k)
          ))) ||
      !Number.isInteger(lost) ||
      lost < 0 ||
      lost > (allied ? pending.rally.allied.totalAllies - pending.rally.allied.lost : 0) ||
      !Number.isInteger(routed) ||
      routed < 0 ||
      routed > count ||
      !Number.isFinite(damage) ||
      damage < 0 ||
      damage > encounterDamageBudget(rules, remaining, engagement.commanders, faction) ||
      !Number.isInteger(escaped) ||
      escaped < 0 ||
      !Number.isInteger(count) ||
      count < 0 ||
      count + escaped > remaining ||
      (rally && escaped)
    )
      return { ok: false, reason: 'Invalid remaining-soldier count.' };
    if (reason === 'declined') {
      if (
        outcome !== 'withdraw' ||
        faction !== null ||
        count ||
        escaped ||
        lost ||
        routed ||
        damage ||
        progress?.commanders
      )
        return { ok: false, reason: 'Invalid battlefield refusal.' };
      state.commands.push({
        type: 'hero-result',
        day: state.day,
        id: pending.id,
        faction: null,
        outcome: 'withdraw',
        reason: 'declined',
        stopped: 0,
      });
      state.pending = null;
      return { ok: true };
    }
    const reasons = rally
      ? { success: ['rally-secured'], defeat: ['driven-back', 'time-expired'], withdraw: ['withdrew'] }
      : {
          success: ['vanguard-broken'],
          defeat: ['runner-arrived', 'driven-back', 'time-expired'],
          withdraw: ['withdrew'],
        };
    if (
      !reasons[outcome] ||
      (reason !== null && !reasons[outcome].includes(reason)) ||
      ![pending.attacker, pending.defender].includes(faction) ||
      (engagement.participation.faction && engagement.participation.faction !== faction) ||
      (outcome === 'success' && (count !== remaining || escaped))
    )
      return { ok: false, reason: 'Invalid or already resolved battlefield phase.' };
    if (
      rally &&
      engagement.commanders &&
      !validateCommanderReport(engagement, progress?.commanders, faction, outcome)
    )
      return {
        ok: false,
        reason: 'Face the army commander and record their fate before claiming this battle.',
      };
    const enemy = faction === pending.attacker ? pending.defender : pending.attacker;
    if (!rally && engagement.reinforcements && !engagement.reinforcements[enemy]?.strength)
      return { ok: false, reason: 'No enemy reinforcement squad is available.' };
    const command = {
      type: 'hero-result',
      day: state.day,
      id: pending.id,
      faction,
      outcome,
      ...(reason ? { reason } : {}),
      stopped: count,
      ...(progress !== null
        ? {
            progress: {
              escaped,
              ...(allied ? { alliesLost: lost, routed, allyDamage: damage } : {}),
              ...(rally && engagement.commanders ? { commanders: copy(progress.commanders ?? {}) } : {}),
            },
          }
        : {}),
    };
    state.commands.push(command);
    state.pending = null;
    state.hero.readyOn = state.day;
    engagement.participation.faction = faction;
    if (rally) {
      for (const [side, report] of Object.entries(progress?.commanders ?? {}))
        recordCommander(state, engagement, side, report);
      const result = removeRallyGuards(state, engagement, faction, count - routed);
      let alliesRemoved = 0;
      if (allied) {
        alliesRemoved = removeRallyGuards(state, engagement, enemy, lost).removed;
        engagement.rally.allied.lost += lost;
        engagement.rally.allied.routed += routed;
        engagement.rally.allied.damage += damage;
      }
      Object.assign(engagement.rally, {
        stopped: (engagement.rally.stopped ?? 0) + count,
        removed: (engagement.rally.removed ?? 0) + result.removed,
        enemy,
      });
      const complete = outcome !== 'withdraw';
      if (complete) Object.assign(engagement.rally, { status: 'finished', outcome, reason });
      emit('rally-result', {
        ...command,
        battleId: engagement.id,
        region: engagement.region,
        removed: result.removed,
        ...(allied ? { alliesRemoved } : {}),
        enemy,
        remaining: rallyGuardCount(engagement),
        phaseComplete: complete,
      });
      if (complete) advancePhase(engagement, true);
      return { ok: true };
    }
    const phase = engagement.participation.intercept;
    const objective = engagement.reinforcements
      ? continueInterception(state, engagement, faction, count, escaped)
      : null;
    if (!objective) {
      phase.stopped += count;
      phase.escaped += escaped;
    }
    const complete =
      outcome !== 'withdraw' || (!!engagement.rally && phase.stopped + phase.escaped === phase.totalGuards);
    engagement.heroResult = {
      faction,
      outcome,
      ...(reason ? { reason } : {}),
      ...(objective ? { objective } : {}),
    };
    if (objective?.removed)
      emit('reinforcements-intercepted', {
        battleId: engagement.id,
        region: engagement.region,
        faction: enemy,
        strength: objective.removed,
      });
    emit('hero-result', {
      ...command,
      region: engagement.region,
      battleId: engagement.id,
      ...(objective ? { objective } : {}),
      phaseComplete: complete,
    });
    if (complete) {
      phase.status = 'finished';
      if (engagement.rally) {
        const totalGuards = rallyGuardCount(engagement);
        engagement.rally = { status: 'available', faction, totalGuards, stopped: 0, removed: 0 };
      }
      if (outcome !== 'withdraw') advancePhase(engagement, !engagement.rally);
    }
    return { ok: true };
  }
  function advancePhase(engagement, final) {
    if (state.localBattleTiming === 'scheduled') {
      if (!final) return;
      // Preserve the recorded tactical result while ordinary campaign steps
      // carry every other army, battle and food ledger to this battle's end.
      advanceToDeadline(engagement.endsOn);
      return;
    }
    if (state.localBattleTiming === 'immediate') {
      if (!final) return;
      // An elapsed-time rehearsal records this field at the current instant.
      // Never run daily recruitment, unrelated marches or new army orders here.
      if (engagement.reinforcements)
        for (const squad of Object.values(engagement.reinforcements))
          if (['approaching', 'partially-intercepted'].includes(squad.status)) squad.status = 'joined';
      const result = battle(
        state.armies.find((a) => a.id === engagement.attackingIds[0]),
        engagement.heroResult?.outcome === 'withdraw' && !engagement.heroResult.objective?.blocked
          ? null
          : engagement.heroResult,
        engagement
      );
      Object.assign(engagement, {
        status: 'resolved',
        resolvedOn: state.day,
        resultId: result.id,
        captured: result.captured,
      });
      victory();
      return;
    }
    const target = final
      ? engagement.endsOn
      : Math.min(engagement.endsOn - 1, engagement.started + Math.max(1, Math.floor(battleDays / 2)));
    if (target > state.day) step(target - state.day);
  }
  function resolveRally(pending, faction, outcome, reason, stopped) {
    const engagement = state.engagements.find((e) => e.id === pending.battleId && e.status === 'active');
    const validReason = {
      success: ['rally-secured'],
      defeat: ['driven-back', 'time-expired'],
      withdraw: ['withdrew'],
    };
    if (
      !engagement ||
      engagement.rally?.status !== 'available' ||
      !validReason[outcome]?.includes(reason) ||
      !Number.isInteger(stopped) ||
      stopped < 0 ||
      stopped > pending.rally.guards ||
      (outcome === 'success' && stopped !== pending.rally.guards) ||
      (outcome === 'withdraw' && !stopped ? faction !== null : faction !== pending.rally.faction)
    )
      return { ok: false, reason: 'Invalid or already resolved rally assault.' };
    const side = pending.rally.faction,
      { enemy, removed } = removeRallyGuards(state, engagement, side, stopped);
    const command = {
      type: 'hero-result',
      day: state.day,
      id: pending.id,
      faction,
      outcome,
      reason,
      stopped,
    };
    state.commands.push(command);
    state.pending = null;
    state.hero.readyOn = state.day + 3;
    engagement.rally = { status: 'finished', faction: side, outcome, reason, stopped, removed, enemy };
    emit('rally-result', {
      ...command,
      battleId: engagement.id,
      region: engagement.region,
      removed,
      enemy,
    });
    if (outcome === 'success') {
      for (const squad of Object.values(engagement.reinforcements))
        if (['approaching', 'partially-intercepted'].includes(squad.status)) squad.status = 'joined';
      const result = battle(
        state.armies.find((a) => a.id === engagement.attackingIds[0]),
        engagement.heroResult,
        engagement
      );
      Object.assign(engagement, {
        status: 'resolved',
        resolvedOn: state.day,
        resultId: result.id,
        captured: result.captured,
      });
      victory();
    }
    return { ok: true };
  }
  return { resolveEncounter };
}
