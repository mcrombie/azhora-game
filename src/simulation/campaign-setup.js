// Plain language:
//   Prepare a fresh campaign without touching the authored scenario.
// Technical role:
//   Validate region links and scenario rules, normalize the seed, construct routes and create
//   the initial mutable state. The engine installs opening orders afterwards.

import { createRoutes } from './routes.js';

const copy = (value) => JSON.parse(JSON.stringify(value));
export function normalizeSeed(value) {
  if (typeof value !== 'number' && (typeof value !== 'string' || !/^\d+$/.test(value.trim())))
    throw new Error('Enter a whole-number seed.');
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 0xffffffff)
    throw new Error('Seed must be a whole number from 0 to 4294967295.');
  return n >>> 0;
}

export function prepareCampaign(definition, seed) {
  const scenario = copy(definition),
    regions = new Map(scenario.regions.map((r) => [r.id, r]));
  const factionIds = new Set(scenario.factions.map((f) => f.id));
  if (regions.size !== scenario.regions.length || !regions.size)
    throw Error('Scenario needs unique regions.');
  if (factionIds.size !== scenario.factions.length) throw Error('Scenario needs unique factions.');
  for (const r of regions.values()) {
    if (
      !factionIds.has(r.owner) ||
      !Number.isInteger(r.garrison) ||
      r.garrison < 0 ||
      !Number.isInteger(r.recruits) ||
      r.recruits < 0
    )
      throw Error('Invalid region: ' + r.id);
    if (new Set(r.neighbors).size !== r.neighbors.length || r.neighbors.includes(r.id))
      throw Error('Invalid region links.');
    for (const n of r.neighbors)
      if (!regions.get(n)?.neighbors.includes(r.id)) throw Error('Region links must be symmetric: ' + r.id);
  }
  if (
    scenario.wars.length !== 1 ||
    scenario.wars[0].length !== 2 ||
    new Set(scenario.wars[0]).size !== 2 ||
    scenario.wars[0].some((f) => !factionIds.has(f))
  )
    throw Error('This first core supports one two-sided war.');
  seed = normalizeSeed(seed);
  const rules = scenario.rules;
  for (const key of ['garrisonCap', 'decisionEvery', 'armyRecoveryDays', 'maxRaisedArmies'])
    if (!Number.isInteger(rules[key]) || rules[key] < 1) throw Error('Invalid rule: ' + key);
  for (const key of ['reserve', 'recoveryDays'])
    if (!Number.isInteger(rules[key]) || rules[key] < 0) throw Error('Invalid rule: ' + key);
  if (!Number.isFinite(rules.defenseBonus) || rules.defenseBonus <= 0)
    throw Error('Invalid defense bonus.');
  if (rules.autonomousOrders !== undefined && typeof rules.autonomousOrders !== 'boolean')
    throw Error('Invalid autonomous orders rule.');
  if (
    rules.localBattleTiming !== undefined &&
    !['immediate', 'scheduled'].includes(rules.localBattleTiming)
  )
    throw Error('Invalid local battle timing.');
  if (rules.supplyPlanning !== undefined && (rules.supplyPlanning !== 'endurance-v1' || !scenario.food))
    throw Error('Supply planning requires food and a supported planning version.');
  if (
    rules.assaultSupportGap !== undefined &&
    (!Number.isInteger(rules.assaultSupportGap) ||
      rules.assaultSupportGap < 0 ||
      rules.assaultSupportGap > 3)
  )
    throw Error('Invalid assault support gap.');
  if (
    rules.encounterSoldierHealth !== undefined &&
    (!Number.isSafeInteger(rules.encounterSoldierHealth) || rules.encounterSoldierHealth <= 0)
  )
    throw Error('Invalid encounter soldier health.');
  if (
    rules.reattackDelayDays !== undefined &&
    (!Number.isInteger(rules.reattackDelayDays) || rules.reattackDelayDays < 0)
  )
    throw Error('Invalid reattack delay.');
  const battleDays = rules.battleDays ?? 0;
  if (!Number.isInteger(battleDays) || battleDays < 0) throw Error('Invalid battle duration.');
  for (const r of regions.values())
    if (
      r.interceptionStrength !== undefined &&
      (!battleDays || !Number.isInteger(r.interceptionStrength) || r.interceptionStrength < 1)
    )
      throw Error('Invalid interception strength.');
  if (battleDays)
    for (const r of regions.values())
      if (
        scenario.wars[0].includes(r.owner) &&
        (!Number.isFinite(r.battlefield?.x) || !Number.isFinite(r.battlefield?.z))
      )
        throw Error('Battlefield location missing: ' + r.id);
  for (const r of regions.values())
    if (r.rallyAssault !== undefined && (r.rallyAssault !== true || !r.interceptionStrength))
      throw Error('Rally assault requires an interception.');
  const entryRadius = scenario.battlefieldEntryRadius ?? null;
  if (entryRadius !== null && (!battleDays || !Number.isFinite(entryRadius) || entryRadius <= 0))
    throw Error('Invalid battlefield entry radius.');
  for (const order of scenario.openingOrders ?? [])
    if (
      !scenario.wars[0].includes(order.faction) ||
      regions.get(order.from)?.owner !== order.faction ||
      !regions.get(order.from)?.neighbors.includes(order.to) ||
      regions.get(order.to)?.owner === order.faction ||
      !scenario.wars[0].includes(regions.get(order.to)?.owner) ||
      !Number.isInteger(order.marchDays) ||
      order.marchDays < 1
    )
      throw Error('Invalid opening army order.');
  if (
    new Set((scenario.openingOrders ?? []).map((o) => o.faction)).size !==
    (scenario.openingOrders ?? []).length
  )
    throw Error('Only one opening order per faction is allowed.');
  const travel = createRoutes(scenario);
  const state = {
    version: 3,
    scenario: scenario.id,
    seed,
    rng: seed,
    day: 0,
    winner: null,
    nextArmy: 1,
    nextEvent: 1,
    ...(rules.localBattleTiming ? { localBattleTiming: rules.localBattleTiming } : {}),
    hero: { ...scenario.hero, journey: null, watching: false, readyOn: 0 },
    pending: null,
    arrivals: [],
    engagements: [],
    regions: Object.fromEntries(
      scenario.regions.map((r) => [
        r.id,
        { owner: r.owner, garrison: r.garrison, recovery: 0, lastBattle: null },
      ])
    ),
    armies: [],
    events: [],
    commands: [],
  };

  return { scenario, state, regions, rules, battleDays, entryRadius, travel };
}
