// Plain language:
//   Choose the developer menu, game mode or check requested by the desktop shortcut.
// Technical role:
//   Build the loopback launch query in the original order. Several checks combine flags and the
//   renderer reads the first value for each key. Return the same flags for native check
//   dispatch.

function desktopLaunch(args) {
  const has = (flag) => args.includes('--' + flag);
  const any = (...flags) => flags.some(has);
  const test = has('smoke-test');
  const checks = {
    foodWorldTest: has('food-world'),
    warTest: has('world-war'),
    hearthfallTest: has('hearthfall'),
    combatTest: has('combat-testing'),
    yunethreTest: has('yunethre'),
    oremindiTest: has('oremindi'),
    exploreLoadingTest: has('explore-loading-checks'),
    scenarioReview: has('scenario-playthrough-review'),
    caricasRedesign: has('caricas-redesign-checks'),
    uguthTrainingReview: has('uguth-training-checks'),
    uguthMarkerReview: has('uguth-marker-checks'),
    doorReview: has('stillroom-door-checks'),
  };
  checks.arrivalTest =
    has('stillroom-arrival-checks') ||
    checks.doorReview ||
    checks.caricasRedesign ||
    checks.uguthMarkerReview ||
    checks.uguthTrainingReview;
  const parts = ['launcher=developer'];
  if (test) {
    parts.push('test=1');
    if (
      any(
        'combat-hero-visibility-checks',
        'campaign-map-time-checks',
        'field-battle-checks',
        'harbor-checks',
        'tree-observation-checks',
        'tree-scenery-review',
        'taleth-guidance-checks'
      )
    )
      parts.push('preview=adventure-war');
    if (checks.arrivalTest || checks.scenarioReview) parts.push('menu=1');
    else if (checks.exploreLoadingTest) parts.push('fixture=tower', 'menu=1');
    else if (any('canerd-life-checks', 'weather-checks')) parts.push('fixture=canerd', 'load=fast');
    else parts.push('fixture=tower', 'load=fast');
  }
  if (
    any(
      'campaign-allegiance-menu-checks',
      'tower-allegiance-checks',
      'tower-floors-checks',
      'guild-expansion-checks',
      'guild-bird-checks',
      'snero-window-checks',
      'army-marker-checks',
      'tower-training-checks',
      'unified-war-checks'
    )
  )
    parts.push('menu=1');
  if (any('campaign-directive-checks', 'minora-civic-checks'))
    parts.push('mode=war', 'preview=adventure-war', 'campaign-side=west');
  if (has('adventure-war-checks')) parts.push('mode=war', 'preview=adventure-war');
  if (has('opening-clock-checks')) parts.push('mode=war', 'preview=shared-clock-opening');
  if (
    any(
      'campaign-autoplay-checks',
      'autoplay-takeover-checks',
      'autoplay-modal-checks',
      'autoplay-realtime-checks',
      'autoplay-resilience-checks'
    )
  )
    parts.push(has('east-side') ? 'autoplay=east' : 'autoplay=west');
  if (
    any(
      'lookout-performance-checks',
      'lookout-preview-checks',
      'lookout-landscape-checks',
      'lookout-tour-checks',
      'lookout-life-checks'
    )
  )
    parts.push('preview=unattended-lookout');
  if (has('lookout-door-checks')) parts.push('preview=unattended-lookout');
  if (checks.oremindiTest) parts.push('mode=oremindi');
  else if (checks.yunethreTest) parts.push('mode=yunethre');
  else if (checks.foodWorldTest) parts.push('mode=food-world');
  else if (checks.combatTest) {
    parts.push('mode=combat');
    if (test) parts.push('menu=1');
  } else if (checks.hearthfallTest) {
    parts.push('mode=hearthfall');
    if (!test) parts.push('menu=1');
  } else if (checks.warTest) parts.push('war=1');
  return { test, query: parts.join('&'), checks };
}
module.exports = { desktopLaunch };
