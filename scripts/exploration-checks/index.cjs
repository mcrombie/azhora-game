// Plain language:
//   Run one requested desktop check and record any failure.
// Technical role:
//   Preserve command-line priority across the native checks. Share the window, error collection
//   and readiness probe across groups.

const fs = require('node:fs');
const path = require('node:path');
const { checkChapters } = require('./chapters.cjs');
const { checkArrival } = require('./arrival.cjs');
const { checkTower } = require('./tower.cjs');
const { checkWorld } = require('./world.cjs');
const { checkClock } = require('./clock.cjs');
const { checkJourneys } = require('./journeys.cjs');

async function runExplorationChecks(options) {
  const { root, app, win, errors } = options;
  const dir = path.join(root, 'tests', 'artifacts');
  fs.mkdirSync(dir, { recursive: true });
  try {
    const waitReady = (timeout = 300000) =>
      win.webContents.executeJavaScript(
        `new Promise((resolve,reject)=>{const end=Date.now()+${timeout};const poll=()=>window.__EXPLORATION__?resolve():window.__EXPLORATION_ERROR__?reject(new Error(window.__EXPLORATION_ERROR__)):Date.now()>end?reject(new Error('Exploration did not initialize')):setTimeout(poll,100);poll();})`
      );
    const context = { ...options, dir, waitReady };
    if (await checkChapters(context)) return;
    if (await checkArrival(context)) return;
    if (await checkTower(context)) return;
    // The earlier fixtures can start from a menu. All remaining checks need a loaded world.
    await waitReady();
    if (await checkWorld(context)) return;
    if (await checkClock(context)) return;
    await checkJourneys(context);
  } catch (error) {
    console.error(error.stack);
    fs.writeFileSync(
      path.join(dir, 'exploration-failure.png'),
      (await win.webContents.capturePage()).toPNG()
    );
    if (process.argv.includes('--internal-review')) {
      const state = await win.webContents
        .executeJavaScript(
          'window.__EXPLORATION__ ? JSON.parse(JSON.stringify({state:window.__EXPLORATION__.state(),autoplay:window.__EXPLORATION__.campaignAutoplay?.state(),war:window.__EXPLORATION__.war?.state(),mountain:window.__OREMINDI_FIGHT_DEBUG__??null})) : null'
        )
        .catch(() => null);
      fs.writeFileSync(
        path.join(dir, 'internal-review-failure.json'),
        JSON.stringify({ error: String(error.stack), state, errors }, null, 2)
      );
    }
    app.exit(1);
  }
}

module.exports = { runExplorationChecks };
