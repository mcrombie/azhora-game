// Plain language:
//   Advance the independent campaign one day at a time and expose its player actions.
// Technical role:
//   Own the shared state, seeded random stream and sequence of daily changes. Supply narrow
//   callbacks to setup, planning and encounter modules. Keep replay on the same public
//   interface.

// One step is one campaign day. State and seeded randomness stay independent of UI time.
export { createAuthoredCampaign } from './authored-campaign.js';
import { attachCommander, fieldCommanders, recordCommander, recoverCommanders } from './army-commanders.js';
import { isAlive, isMoving, stationed, defendingStrength, inflictLosses } from './forces.js';
import { reserveReinforcements } from './reinforcements.js';
import { createFoodSystem, foodCombatFactor } from './food.js';
import { initializeHousing } from './housing.js';
import { createRoadsideInterception } from './roadside-interception.js';
export { normalizeSeed } from './campaign-setup.js';
import { prepareCampaign } from './campaign-setup.js';
import { createOrderPlanner } from './campaign-orders.js';
import { createHeroCommands } from './hero-commands.js';
import { createEncounterResolver } from './encounter-results.js';
import { applyOpeningOrders } from './opening-orders.js';
import { restoreCampaign } from './campaign-replay.js';

const copy = (value) => JSON.parse(JSON.stringify(value));
export function createCampaign(definition, seed = definition.defaultSeed) {
  const { scenario, state, regions, rules, battleDays, entryRadius, travel } = prepareCampaign(
    definition,
    seed
  );
  const atWar = (a, b) => scenario.wars.some((w) => w.includes(a) && w.includes(b) && a !== b);
  const factionName = (id) => scenario.factions.find((f) => f.id === id).short;
  function random() {
    state.rng = (state.rng + 0x6d2b79f5) >>> 0;
    let t = state.rng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function emit(type, fields = {}) {
    const event = { ...fields, id: state.nextEvent++, day: state.day, type };
    state.events.push(event);
    return event;
  }
  const food = createFoodSystem(scenario, state, emit);
  const roadside = createRoadsideInterception({ state, scenario, emit, destroy, victory });
  initializeHousing(scenario, state);
  if (food) state.version = 4;
  const effectiveDefense = (region) =>
    state.regions[region].garrison * foodCombatFactor(state.regions[region].food) +
    stationed(state, region, state.regions[region].owner).reduce(
      (n, a) => n + a.strength * foodCombatFactor(a.supply),
      0
    );
  const activeBattle = (region) =>
    state.engagements.find((e) => e.region === region && e.status === 'active');
  function raise(owner, region, strength, guard = false) {
    const id = state.nextArmy++,
      army = {
        id,
        name: `${factionName(owner)} ${guard ? regions.get(region).name + ' Guard' : 'Army'} ${id}`,
        owner,
        origin: region,
        strength,
        region,
        from: region,
        to: region,
        status: 'ready',
        kind: 'hold',
        departed: null,
        arrives: null,
        readyOn: null,
        route: null,
        reason: 'Holding friendly territory.',
        battles: 0,
      };
    attachCommander(state, army, scenario.commanders);
    food?.armyInit(army, region);
    state.armies.push(army);
    return army;
  }
  function destroy(army, reason) {
    if (army.commander && !['slain', 'captured'].includes(army.commander.status))
      army.commander.status = 'captured';
    Object.assign(army, {
      strength: 0,
      status: 'destroyed',
      region: null,
      arrives: null,
      readyOn: null,
      reason,
    });
  }
  function settle(army, region, recover = false) {
    Object.assign(army, {
      region,
      status: recover ? 'recovering' : 'ready',
      arrives: null,
      readyOn: recover ? state.day + rules.armyRecoveryDays : null,
    });
    army.reason = recover
      ? 'Regrouping after battle. Cannot march until recovery ends.'
      : 'Holding friendly territory; available for another order.';
  }
  function march(army, from, to, kind, reason, marchDays = null) {
    food?.pack(army, from);
    const route = travel(from, to);
    if (marchDays !== null)
      Object.assign(route, {
        days: marchDays,
        distanceDays: marchDays,
        terrainDays: 0,
        crossingDays: 0,
        authoredOpening: true,
        name: 'Prepared opening approach to ' + regions.get(to).name,
      });
    Object.assign(army, {
      from,
      to,
      region: null,
      kind,
      status: kind === 'retreat' ? 'retreating' : 'marching',
      departed: state.day,
      arrives: state.day + route.days,
      readyOn: null,
      route,
      reason,
    });
    emit(kind === 'retreat' ? 'retreat' : 'march', { army: copy(army), reason });
  }
  function retreat(army, from, preferred = null) {
    if (!army.strength) {
      destroy(army, 'Lost in battle.');
      return null;
    }
    const destinations = regions
      .get(from)
      .neighbors.filter((id) => state.regions[id].owner === army.owner)
      .sort(
        (a, b) =>
          Number(b === preferred) - Number(a === preferred) ||
          travel(from, a).days - travel(from, b).days ||
          a.localeCompare(b)
      );
    const to = destinations[0];
    if (!to) {
      const strength = army.strength;
      emit('surrender', {
        armyId: army.id,
        name: army.name,
        faction: army.owner,
        region: from,
        strength,
        reason: 'No adjacent friendly territory remains; neutral borders are closed.',
      });
      destroy(army, 'Surrendered: no friendly retreat route.');
      return null;
    }
    march(army, from, to, 'retreat', 'Withdrawing to friendly territory to regroup.');
    return { armyId: army.id, name: army.name, strength: army.strength, from, to, arrives: army.arrives };
  }
  let completingBattleUntil = null;
  function victory() {
    // Tactical casualties are already recorded, but their battle is not over
    // strategically until its deadline. Do not declare victory halfway through
    // that interval if the player routed the last remaining enemy force.
    if (completingBattleUntil !== null && state.day < completingBattleUntil) return;
    for (const faction of scenario.wars[0]) {
      const enemy = scenario.wars[0].find((id) => id !== faction);
      if (
        !Object.values(state.regions).some((r) => r.owner === enemy) &&
        !state.armies.some((a) => a.owner === enemy && isAlive(a))
      ) {
        state.winner = faction;
        emit('victory', { faction });
        return;
      }
    }
  }
  function battle(army, hero = null, engagement = null) {
    const attackingArmies = engagement
      ? engagement.attackingIds.map((id) => state.armies.find((a) => a.id === id))
      : [army];
    const region = army.to,
      attackOrigin = army.from,
      target = state.regions[region],
      defender = target.owner,
      defenders = defendingStrength(state, region),
      attackers = attackingArmies.reduce((n, a) => n + a.strength, 0);
    const defendingArmies = stationed(state, region, defender),
      defendingIds = defendingArmies.map((a) => a.id),
      garrison = { strength: target.garrison };
    const attackPower = food
      ? attackingArmies.reduce((n, a) => n + a.strength * foodCombatFactor(a.supply), 0)
      : attackers;
    const defensePower = food ? effectiveDefense(region) : defenders;
    const baseChance =
      attackPower + defensePower ? attackPower / (attackPower + defensePower * rules.defenseBonus) : 0;
    const blocked = hero?.objective?.blocked ?? 0;
    const withoutAttackers =
        attackPower +
        (hero?.objective?.targetFaction === army.owner
          ? blocked * (attackers ? attackPower / attackers : 1)
          : 0),
      withoutDefenders =
        defensePower +
        (hero?.objective?.targetFaction === defender
          ? blocked * (defenders ? defensePower / defenders : 1)
          : 0);
    const unassistedChance =
      withoutAttackers + withoutDefenders
        ? withoutAttackers / (withoutAttackers + withoutDefenders * rules.defenseBonus)
        : 0;
    const shift = hero?.objective
      ? 0
      : hero?.outcome === 'success'
        ? 0.2
        : hero?.outcome === 'defeat'
          ? -0.1
          : 0;
    const delta =
      shift * (hero?.faction === army.owner ? 1 : -1) +
      ((engagement?.morale?.[army.owner] ?? 0) - (engagement?.morale?.[defender] ?? 0)) / 200;
    // Caps cannot reverse the benefit when an overwhelming force already has
    // odds outside the 5-95% band. An empty defense is still captured normally.
    const chance =
      delta > 0
        ? Math.max(baseChance, Math.min(0.95, baseChance + delta))
        : delta < 0
          ? Math.min(baseChance, Math.max(0.05, baseChance + delta))
          : baseChance;
    const roll = random(),
      decisive = engagement?.rally?.outcome === 'success',
      captured =
        attackers > 0 &&
        (decisive ? engagement.rally.faction === army.owner : defenders === 0 || roll < chance);
    const attackLoss = captured
      ? Math.min(Math.max(0, attackers - 1), Math.ceil(defenders * (0.25 + random() * 0.25)))
      : Math.ceil(attackers * (0.4 + random() * 0.2));
    const defenseLoss = captured
      ? Math.ceil(defenders * (0.45 + random() * 0.2))
      : Math.min(Math.max(0, defenders - 1), Math.ceil(attackers * (0.3 + random() * 0.3)));
    inflictLosses(attackingArmies, attackLoss);
    for (const a of attackingArmies) a.battles++;
    inflictLosses([garrison, ...defendingArmies], defenseLoss);
    target.garrison = garrison.strength;
    for (const a of defendingArmies) a.battles++;
    const retreats = [],
      surrenderStart = state.events.length;
    if (captured) {
      target.owner = army.owner;
      target.garrison = 0;
      target.recovery = rules.recoveryDays;
      for (const a of defendingArmies) {
        const record = retreat(a, region);
        if (record) retreats.push(record);
      }
      if (garrison.strength) {
        const guard = raise(defender, region, garrison.strength, true);
        guard.battles = 1;
        defendingIds.push(guard.id);
        const record = retreat(guard, region);
        if (record) retreats.push(record);
      }
      for (const a of attackingArmies)
        if (a.strength) settle(a, region, true);
        else destroy(a, 'Lost in battle.');
      if (food) {
        target.food.readiness = 1;
        target.food.shortageDays = 0;
        target.food.recruitCredit = 0;
      }
    } else {
      for (const a of defendingArmies)
        if (a.strength) settle(a, region, true);
        else destroy(a, 'Lost defending ' + regions.get(region).name + '.');
      for (const a of attackingArmies) {
        const record = retreat(a, region, a.from);
        if (record) retreats.push(record);
      }
    }
    if (engagement?.commanders) {
      for (const [side, c] of Object.entries(engagement.commanders))
        if (c.status !== 'slain') {
          const host = state.armies.find((a) => a.id === c.armyId);
          if (!host.strength || host.status === 'destroyed') {
            c.status = 'captured';
            host.commander.status = 'captured';
          } else if (c.status === 'active' && host.status === 'retreating')
            recordCommander(state, engagement, side, { hp: c.hp, outcome: 'routed' });
        }
    }
    target.lastBattle = state.day;
    const surrendered = state.events
      .slice(surrenderStart)
      .filter((e) => e.type === 'surrender')
      .map((e) => ({ armyId: e.armyId, strength: e.strength, faction: e.faction }));
    return emit('battle', {
      region,
      from: attackOrigin,
      armyId: army.id,
      armyName: army.name,
      attackingIds: attackingArmies.map((a) => a.id),
      engagementId: engagement?.id ?? null,
      defendingIds,
      attacker: army.owner,
      defender,
      attackers,
      defenders,
      chance,
      roll,
      captured,
      ...(food ? { attackPower, defensePower } : {}),
      attackLoss,
      defenseLoss,
      retreats,
      surrendered,
      ...(engagement?.commanders
        ? { commanders: copy(engagement.commanders), morale: copy(engagement.morale ?? {}) }
        : {}),
      ...(rules.reattackDelayDays ? { reattackOn: state.day + rules.reattackDelayDays } : {}),
      survivors: defendingStrength(state, region),
      defenseBonus: rules.defenseBonus,
      baseChance,
      unassistedChance,
      hero,
      ...(decisive ? { resolution: 'rally-rout', rally: copy(engagement.rally) } : {}),
    });
  }
  function arrive(army) {
    const region = army.to,
      target = state.regions[region];
    if (target.owner === army.owner) {
      const recovering = army.kind === 'retreat';
      settle(army, region, recovering);
      if (activeBattle(region)) {
        army.status = 'engaged';
        army.readyOn = null;
        army.reason = 'Defending the ongoing battle.';
        const b = activeBattle(region);
        roadside.applyMorale(army, b);
        if (scenario.commanders) b.commanders = { ...fieldCommanders(state, b), ...b.commanders };
      }
      emit('arrive', { army: copy(army), region });
      return;
    }
    if (army.kind === 'retreat') {
      retreat(army, region);
      return;
    }
    if (!atWar(army.owner, target.owner)) throw Error('An army reached neutral territory.');
    if (battleDays) {
      let engagement = activeBattle(region);
      const starting = !engagement;
      if (!engagement) {
        engagement = {
          id: `battle-${state.engagements.length + 1}`,
          region,
          attacker: army.owner,
          defender: target.owner,
          attackingIds: [],
          started: state.day,
          endsOn: state.day + battleDays,
          status: 'active',
          location: copy(regions.get(region).battlefield),
          heroResult: null,
        };
        if (regions.get(region).rallyAssault) engagement.rally = { status: 'locked' };
        if (entryRadius !== null)
          Object.assign(engagement, {
            entryRadius,
            participation: {
              faction: null,
              intercept: { status: 'available', totalGuards: 3, stopped: 0, escaped: 0, blocked: 0 },
            },
          });
        state.engagements.push(engagement);
        for (const a of stationed(state, region, target.owner)) {
          a.status = 'engaged';
          a.readyOn = null;
          a.reason = 'Defending the ongoing battle.';
        }
      } else
        emit('battle-reinforced', {
          battleId: engagement.id,
          armyId: army.id,
          strength: army.strength,
          region,
        });
      engagement.attackingIds.push(army.id);
      army.status = 'engaged';
      army.region = null;
      army.arrives = null;
      army.reason = `Fighting in ${regions.get(region).name} until day ${engagement.endsOn}.`;
      roadside.applyMorale(army, engagement);
      if (scenario.commanders)
        engagement.commanders = { ...fieldCommanders(state, engagement), ...engagement.commanders };
      if (starting && regions.get(region).interceptionStrength)
        engagement.reinforcements = reserveReinforcements(
          state,
          engagement,
          regions.get(region).interceptionStrength
        );
      if (starting) emit('battle-start', { engagement: copy(engagement) });
      return;
    }
    if (
      state.hero.watching &&
      !state.hero.journey &&
      state.hero.region === region &&
      state.hero.readyOn <= state.day
    ) {
      state.pending = {
        id: `${state.day}:${army.id}`,
        day: state.day,
        region,
        armyId: army.id,
        attacker: army.owner,
        defender: target.owner,
        attackers: army.strength,
        defenders: defendingStrength(state, region),
      };
      emit('encounter', state.pending);
      return;
    }
    battle(army);
  }
  const { plan } = createOrderPlanner({
    scenario,
    state,
    regions,
    rules,
    travel,
    atWar,
    activeBattle,
    food,
    effectiveDefense,
  });
  function step(days = 1) {
    if (!Number.isInteger(days) || days < 1 || days > 10000)
      throw Error('Advance between 1 and 10000 whole days.');
    for (let i = 0; i < days && !state.winner && !state.pending; i++) {
      state.day++;
      recoverCommanders(state);
      food?.tick();
      if (food)
        for (const army of state.armies)
          if (!army.strength && army.status !== 'destroyed')
            destroy(army, 'Lost to prolonged supply shortages.');
      if (state.hero.journey?.arrives <= state.day) {
        state.hero.region = state.hero.journey.to;
        state.hero.journey = null;
        emit('hero-arrive', { region: state.hero.region });
      }
      for (const r of scenario.regions) {
        const current = state.regions[r.id];
        if (activeBattle(r.id)) continue;
        if (current.recovery) {
          current.recovery--;
          continue;
        }
        if (current.garrison < rules.garrisonCap)
          current.garrison = Math.min(
            rules.garrisonCap,
            current.garrison + (food ? food.recruits(r.id, r.recruits) : r.recruits)
          );
      }
      if (food)
        for (const army of state.armies)
          if (isAlive(army) && !isMoving(army) && army.region) food.pack(army, army.region);
      for (const a of state.armies)
        if (a.status === 'recovering' && a.readyOn <= state.day) {
          a.status = 'ready';
          a.readyOn = null;
          a.reason = 'Recovered and available for orders.';
          emit('recovered', { armyId: a.id, name: a.name, region: a.region });
        }
      for (const engagement of state.engagements.filter(
        (e) => e.status === 'active' && e.endsOn <= state.day
      )) {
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
      }
      const due = state.armies.filter((a) => isMoving(a) && a.arrives <= state.day);
      for (let n = due.length - 1; n > 0; n--) {
        const j = Math.floor(random() * (n + 1));
        [due[n], due[j]] = [due[j], due[n]];
      }
      state.arrivals = due.map((a) => a.id);
      finishDay();
      food?.closeDay();
    }
    return snapshot();
  }
  // Preserve the remaining arrival order while a local encounter owns the clock.
  function finishDay() {
    while (state.arrivals.length && !state.pending) {
      const id = state.arrivals.shift(),
        army = state.armies.find((a) => a.id === id);
      if (isMoving(army) && army.arrives <= state.day) arrive(army);
    }
    if (state.pending) return;
    victory();
    if (state.winner) {
      food?.closeDay();
      return;
    }
    if (rules.autonomousOrders !== false && (state.day - 1) % rules.decisionEvery === 0) {
      // Both factions plan before either order mutates the state.
      const orders = scenario.wars[0].map(plan).filter(Boolean);
      for (const order of orders) {
        state.regions[order.from].garrison -= order.levy;
        const army = order.armyId
          ? state.armies.find((a) => a.id === order.armyId)
          : raise(order.owner, order.from, 0);
        food?.muster(army, order.from, army.strength, order.levy);
        army.strength += order.levy;
        if (order.supplyPlan) army.supplyPlan = copy(order.supplyPlan);
        if (order.wait) {
          food.pack(army, order.from);
          army.reason = order.reason;
          emit('army-hold', {
            armyId: army.id,
            name: army.name,
            region: order.from,
            reason: order.reason,
            action: order.supplyPlan.action,
          });
        } else march(army, order.from, order.to, order.kind, order.reason, order.marchDays ?? null);
      }
    }
    food?.closeDay();
  }
  const {
    heroTravel,
    watchBattles,
    setBattleTiming,
    locateHero,
    joinBattle,
    chooseFieldBattle,
    chooseDuel,
    chooseAssault,
  } = createHeroCommands({ scenario, state, regions, rules, travel, emit, copy });
  const { resolveEncounter } = createEncounterResolver({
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
  });

  // Other fronts keep moving while the local battle plays out. Victory waits
  // for the scheduled deadline, even if the selected side has already won.
  function advanceToDeadline(day) {
    completingBattleUntil = day;
    try {
      if (day > state.day) step(day - state.day);
    } finally {
      completingBattleUntil = null;
    }
  }
  function reinforce(region, amount = 80) {
    if (state.pending) return { ok: false, reason: 'Resolve the local encounter first.' };
    if (state.winner)
      return { ok: false, reason: 'This war has ended. Reset to try another intervention.' };
    const target = state.regions[region];
    if (!target || !scenario.wars[0].includes(target.owner))
      return { ok: false, reason: 'Choose a region held by one of the two leagues.' };
    if (!Number.isInteger(amount) || amount < 1 || amount > 500)
      return { ok: false, reason: 'Reinforcements must be between 1 and 500.' };
    target.garrison += amount;
    const command = { day: state.day, type: 'reinforce', region, amount, faction: target.owner };
    state.commands.push(command);
    emit('intervention', command);
    return { ok: true };
  }
  function snapshot() {
    return copy(state);
  }
  // Developer/encounter integration seam. No scenery or caller can edit stock
  // directly. Conditions, blockades and policies go through validated replay.
  function foodAction(action) {
    if (!food || state.pending || state.winner)
      return {
        ok: false,
        reason: 'Food actions need an active food scenario without a pending encounter.',
      };
    const result = food.command(action);
    if (!result.ok) return result;
    const command = { type: 'food-action', day: state.day, action: copy(action) };
    state.commands.push(command);
    emit('food-action', { action: copy(action) });
    return result;
  }
  applyOpeningOrders({
    scenario,
    state,
    regions,
    rules,
    battleDays,
    travel,
    atWar,
    activeBattle,
    food,
    raise,
    march,
    arrive,
  });
  emit('opening', { factions: [...scenario.wars[0]] });
  return {
    step,
    reinforce,
    heroTravel,
    locateHero,
    joinBattle,
    interceptArmy: roadside.interceptArmy,
    watchBattles,
    setBattleTiming,
    chooseFieldBattle,
    chooseAssault,
    chooseDuel,
    resolveEncounter,
    foodAction,
    snapshot,
  };
}

// A saved experiment is a seed + ordered commands + final day. Replaying goes
// through the same public actions as the UI, including multiple actions on a day.
export function replayCampaign(scenario, checkpoint) {
  return restoreCampaign(createCampaign, scenario, checkpoint);
}
