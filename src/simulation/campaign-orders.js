// Plain language:
//   Choose a faction order from its available regions and forces.
// Technical role:
//   Compare frontiers, transfers and supply estimates against current state. The day loop
//   applies the chosen order.

import { foodCombatFactor } from './food.js';
import { defendingStrength, isAlive, isMoving, stationed } from './forces.js';
import { offensiveRecoveryUntil } from './offensive-recovery.js';
import { assessSupplyOrder, chooseSupplyOrder, supplyOrderReason } from './supply-planning.js';

export function createOrderPlanner({
  scenario,
  state,
  regions,
  rules,
  travel,
  atWar,
  activeBattle,
  food,
  effectiveDefense,
}) {
  function available(region, faction) {
    const home = state.regions[region];
    if (home.owner !== faction || home.recovery || activeBattle(region)) return null;
    const local = stationed(state, region, faction).filter(
        (a) => !a.openingGuard || state.day >= a.readyOn
      ),
      army = local
        .filter((a) => a.status === 'ready')
        .sort((a, b) => b.strength - a.strength || a.id - b.id)[0];
    if (
      !army &&
      (local.length ||
        state.armies.filter((a) => isAlive(a) && a.owner === faction).length >= rules.maxRaisedArmies)
    )
      return null;
    const levy = Math.max(0, Math.floor((home.garrison - rules.reserve) * 0.8)),
      strength = (army?.strength ?? 0) + levy;
    return strength >= 20
      ? { owner: faction, from: region, armyId: army?.id ?? null, levy, strength }
      : null;
  }
  function plan(faction) {
    const opening = state.day === 1 ? scenario.openingOrders?.find((o) => o.faction === faction) : null;
    if (opening) {
      const ready = available(opening.from, faction);
      if (ready) {
        const order = {
          ...ready,
          to: opening.to,
          kind: 'attack',
          marchDays: opening.marchDays,
          reason:
            'A prepared vanguard advances on ' +
            regions.get(opening.to).name +
            '; the opening march reaches the frontier in ' +
            opening.marchDays +
            ' days.',
        };
        if (rules.supplyPlanning) {
          const assessed = assessSupplyOrder(
            scenario,
            state,
            { ...order, score: 1 },
            travel(order.from, order.to)
          );
          // Authored opening orders remain explicit scenario commitments.
          assessed.wait = false;
          assessed.waitExhausted = false;
          assessed.supplyPlan = {
            day: state.day,
            action: 'attack',
            target: order.to,
            forecast: assessed.supplyPlan.forecast,
          };
          assessed.reason =
            'Prepared opening order. ' + supplyOrderReason(assessed, regions.get(order.to).name);
          return assessed;
        }
        return order;
      }
    }
    const options = [];
    for (const r of scenario.regions) {
      const ready = available(r.id, faction);
      if (!ready) continue;
      for (const to of r.neighbors) {
        if (
          !atWar(faction, state.regions[to].owner) ||
          state.day < offensiveRecoveryUntil(state, to, faction)
        )
          continue;
        const defenders = defendingStrength(state, to),
          inbound = state.armies
            .filter((a) => (isMoving(a) || a.status === 'engaged') && a.to === to && a.owner === faction)
            .reduce((n, a) => n + a.strength, 0);
        const existing = state.armies.find((a) => a.id === ready.armyId);
        const power = food
          ? (existing?.strength ?? 0) * foodCombatFactor(existing?.supply) +
            ready.levy * foodCombatFactor(state.regions[r.id].food)
          : ready.strength;
        const ratio =
            power / ((food ? effectiveDefense(to) : defenders) * rules.defenseBonus + inbound + 1),
          route = travel(r.id, to);
        if (ratio >= 0.72)
          options.push({
            ...ready,
            to,
            kind: 'attack',
            score: ratio / (1 + route.days * 0.12),
            reason: `Exposed frontier: ${ready.strength} attacking vs ${defenders} defending; ${route.days}-day route. Shorter routes rank higher.`,
          });
      }
    }
    if (rules.supplyPlanning && options.length) {
      const order = chooseSupplyOrder(scenario, state, options, travel);
      order.reason = supplyOrderReason(order, regions.get(order.to).name);
      return order;
    }
    options.sort((a, b) => b.score - a.score || a.from.localeCompare(b.from) || a.to.localeCompare(b.to));
    if (options.length) return options[0];
    for (const r of scenario.regions) {
      const ready = available(r.id, faction);
      if (!ready || ready.strength < 30 || r.neighbors.some((n) => atWar(faction, state.regions[n].owner)))
        continue;
      const to = r.neighbors
        .filter(
          (n) =>
            state.regions[n].owner === faction &&
            regions.get(n).neighbors.some((id) => atWar(faction, state.regions[id].owner))
        )
        .sort(
          (a, b) =>
            defendingStrength(state, a) - defendingStrength(state, b) ||
            travel(r.id, a).days - travel(r.id, b).days ||
            a.localeCompare(b)
        )[0];
      if (to) {
        const order = {
          ...ready,
          to,
          kind: 'transfer',
          reason: 'Reinforce the weakest adjacent friendly frontier from the rear.',
        };
        if (rules.supplyPlanning) {
          const assessed = assessSupplyOrder(scenario, state, { ...order, score: 1 }, travel(r.id, to));
          assessed.reason = supplyOrderReason(assessed, regions.get(to).name);
          return assessed;
        }
        return order;
      }
    }
    return null;
  }
  return { plan };
}
