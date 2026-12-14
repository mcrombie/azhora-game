// Plain language:
//   Place the forces already in motion at the start of a scenario.
// Technical role:
//   Use the live campaign’s garrisons, provisioning, marching and arrival functions. Keep the
//   authored order so IDs and the first events remain stable.

export function applyOpeningOrders({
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
}) {
  for (const initial of scenario.initialArmies ?? []) {
    const r = state.regions[initial.region];
    if (
      !r ||
      r.owner !== initial.faction ||
      !Number.isInteger(initial.strength) ||
      initial.strength < 1 ||
      initial.strength > r.garrison ||
      !Number.isInteger(initial.readyOn) ||
      initial.readyOn < 0
    )
      throw Error('Invalid initial army.');
    r.garrison -= initial.strength;
    const a = raise(initial.faction, initial.region, initial.strength);
    if (initial.readyOn > 0)
      Object.assign(a, {
        status: 'recovering',
        readyOn: initial.readyOn,
        openingGuard: true,
        reason: 'Holding the opening frontier.',
      });
  }
  // Authored battles already at their frontier when this scenario opens. They
  // use real garrison troops, packed provisions and the ordinary battle stages.
  // A new scenario ID keeps old command replays on their original opening.
  for (const opening of scenario.openingBattles ?? []) {
    const home = state.regions[opening.from],
      target = state.regions[opening.to];
    const startsOn = opening.startsOn ?? 0;
    if (!Number.isInteger(startsOn) || startsOn < 0) throw Error('Invalid opening battle time.');
    if (
      !battleDays ||
      !home ||
      !target ||
      home.owner !== opening.faction ||
      !atWar(home.owner, target.owner) ||
      !regions.get(opening.from).neighbors.includes(opening.to) ||
      activeBattle(opening.to) ||
      !Number.isInteger(opening.strength) ||
      opening.strength < 1 ||
      opening.strength > home.garrison - rules.reserve
    )
      throw Error('Invalid opening battle.');
    home.garrison -= opening.strength;
    const army = raise(opening.faction, opening.from, opening.strength);
    food?.pack(army, opening.from);
    // Later opening fronts use real marching troops, with ordinary supply,
    // interception and arrival handling. No extra army spawns at the deadline.
    if (startsOn) {
      march(army, opening.from, opening.to, 'attack', 'Advancing to the opening frontier.', startsOn);
      continue;
    }
    Object.assign(army, {
      from: opening.from,
      to: opening.to,
      region: null,
      kind: 'attack',
      departed: 0,
      arrives: 0,
      route: travel(opening.from, opening.to),
    });
    arrive(army);
  }
}
