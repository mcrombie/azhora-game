// Plain language:
//   Reconstruct a saved campaign from its scenario, seed, command history and final day.
// Technical role:
//   Check scenario identity and command order before dispatch. Use the live public actions,
//   including multiple decisions on a single day, and reject impossible timelines.

const actions = new Map([
  ['reinforce', (campaign, command) => campaign.reinforce(command.region, command.amount)],
  ['hero-travel', (campaign, command) => campaign.heroTravel(command.to)],
  ['hero-watch', (campaign, command) => campaign.watchBattles(command.enabled)],
  [
    'hero-result',
    (campaign, command) =>
      campaign.resolveEncounter(
        command.id,
        command.faction,
        command.outcome,
        command.reason,
        command.stopped,
        command.progress
      ),
  ],
  ['hero-location', (campaign, command) => campaign.locateHero(command.region)],
  ['join-battle', (campaign, command) => campaign.joinBattle(command.id, command.position)],
  [
    'intercept-army',
    (campaign, command) => campaign.interceptArmy(command.id, command.faction, command.contact),
  ],
  ['assault-style', (campaign, command) => campaign.chooseAssault(command.id, command.style)],
  [
    'champion-duel',
    (campaign, command) => campaign.chooseDuel(command.id, command.faction, command.fieldBattle ?? false),
  ],
  ['field-battle', (campaign, command) => campaign.chooseFieldBattle(command.id, command.faction)],
  ['food-action', (campaign, command) => campaign.foodAction(command.action)],
  ['battle-timing', (campaign, command) => campaign.setBattleTiming(command.timing)],
]);

export function restoreCampaign(
  createCampaign,
  scenario,
  { seed, day, commands = [], scenario: scenarioId }
) {
  if (scenarioId && scenarioId !== scenario.id)
    throw Error('This experiment uses different scenario rules.');
  if (!Number.isInteger(day) || day < 0 || day > 10000) throw new Error('Invalid replay day.');
  const campaign = createCampaign(scenario, seed);
  let previous = 0;
  for (const command of commands) {
    const apply = actions.get(command.type);
    if (!apply || !Number.isInteger(command.day) || command.day < previous || command.day > day) {
      throw new Error('Invalid replay command.');
    }
    advanceTo(campaign, command.day, 'Command occurs after the war ended.');
    const result = apply(campaign, command);
    if (!result.ok) throw new Error(result.reason);
    previous = command.day;
  }
  advanceTo(campaign, day, 'Replay continues after the war ended.');
  return campaign;
}

function advanceTo(campaign, day, message) {
  const remaining = day - campaign.snapshot().day;
  if (remaining > 0) campaign.step(remaining);
  if (campaign.snapshot().day !== day) throw new Error(message);
}
