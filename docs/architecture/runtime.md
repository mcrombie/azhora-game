# From the launcher to a saved campaign

The public browser page, the developer menu and the original adventure have different entry paths. A saved game belongs to its path and mode. Start by reproducing a problem through the same entry point.

## Which program is running?

| Entry | First code to inspect | Ownership |
| --- | --- | --- |
| Browser Story and Explore | [index.html](../../index.html) and [entry.js](../../src/app/exploration/entry.js) | Public presentation, Begin and Continue, browser storage |
| Desktop developer menu | [launch.cjs](../../scripts/launch.cjs) and [exploration-desktop.cjs](../../scripts/exploration-desktop.cjs) | Electron loopback server, fixed save slots, window lifecycle |
| Original adventure | [adventure.html](../../adventure.html), [boot.js](../../src/boot.js) and [main.js](../../src/main.js) | Drent and Solis quest runtime and its original checkpoint |
| Map-only experiments | [Lizeem walkthrough](lizeem-simulation.md) | Independent scenarios sharing the campaign API |

## Trace one Story session

1. [Launcher presentation](../../src/app/exploration/launcher-presentation.js) selects the visible choices. [Journey menu](../../src/app/exploration/journey-menu.js) reads compatible progress, including unfinished Stillroom preparation. [Launch request](../../src/app/exploration/launch-request.js) decodes direct links. A menu or pending chapter continuation takes priority over previews.
2. [Entry](../../src/app/exploration/entry.js) guards against a second start and handles loading failures. [Open journey](../../src/app/exploration/open-journey.js) runs any required arrival, chooses a clock and obtains the [mode store](../../src/app/exploration/launch-stores.js). It loads the playable world on demand. An arrival checkpoint is cleared only after the first successful game save.
3. [Exploration](../../src/app/exploration/exploration.js) connects scene, actors, input, world and campaign. [The camera rig](../../src/app/exploration/camera-rig.js) owns smoothing and framing. The session selects the speaker or target. Explore can run without a campaign.
4. A new Story uses [adventure time](../../src/experiments/day-night/opening-war.js). [World war](../../src/app/exploration/world-war.js) selects the scenario and creates or replays the [campaign](../../src/simulation/campaign.js). Older saves can select earlier clock rules. Keep elapsed seconds and fractional days outside the core.
5. Each campaign step uses a shared state and seeded random stream. [Setup](../../src/simulation/campaign-setup.js) validates a copy of the definition. [Opening orders](../../src/simulation/opening-orders.js) start the scenario. [Planning](../../src/simulation/campaign-orders.js) chooses orders, [hero commands](../../src/simulation/hero-commands.js) validate player choices and [encounter results](../../src/simulation/encounter-results.js) apply outcomes. The campaign owns the daily sequence and victory checks, including time spent reaching a scheduled deadline.
6. [War checkpoints](../../src/app/exploration/war-checkpoint.js) keep journey state alongside the simulation record. [Replay](../../src/simulation/campaign-replay.js) advances to the recorded day of each command and dispatches it through the same public actions. Keep same-day actions in order. Add a replay case and a round-trip check when adding a command.

## Task map

| If you need to change… | Start here | Check first |
| --- | --- | --- |
| A direct link, menu or rehearsal | [Launch request](../../src/app/exploration/launch-request.js) and [journey menu](../../src/app/exploration/journey-menu.js) | [Launch cases](../../tests/launch-request.test.js) |
| A desktop shortcut or test fixture | [Desktop launch](../../scripts/exploration-launch.cjs) and [check dispatch](../../scripts/exploration-checks/index.cjs) | [Desktop tests](../../tests/exploration-saves.test.cjs) and a native smoke run |
| Which desktop slot can be written | [Preload](../../scripts/exploration-preload.cjs), [save policy](../../scripts/exploration-saves.cjs) and [disk store](../../scripts/checkpoint-store.cjs) | [Desktop tests](../../tests/exploration-saves.test.cjs) |
| Campaign orders or food | [Planning](../../src/simulation/campaign-orders.js) and [food](../../src/simulation/food.js) | [Simulation](../../tests/lizeem-simulation.test.js) and [accounting](../../tests/campaign-food.test.js) |
| Time after a local battle | [Encounter results](../../src/simulation/encounter-results.js) and [campaign](../../src/simulation/campaign.js) | [Deadlines](../../tests/battle-deadline.test.js) |
| Original adventure collections or review shots | [Skill log](../../src/ui/skills/skill-log.js), [western views](../../src/dev/tools/west-review-spot.js) and [clouds](../../src/world/environment/clouds.js) | Original adventure smoke run and relevant visual fixture |

Desktop reads can inspect compatible slots before a mode starts. Writes require the active mode for game progress. The two earlier war slots are read-only. Personal records and sound preferences have their own limits. The browser uses local storage unless the desktop bridge is present. Rehearsals use temporary storage.

## Local verification

Run from the project root with the locked dependencies installed. Run native checks where Electron is available. Smoke launches use an isolated profile. The built browser checks exercise the contents of the generated public directory, so rebuild first.

~~~sh
npm run check:layout
npm run check:modules
npm run check:tests
node --test --test-isolation=none tests/launch-request.test.js tests/exploration-saves.test.cjs tests/lizeem-simulation.test.js tests/campaign-food.test.js tests/battle-deadline.test.js tests/supply-planning.test.js
npm run build:web
node scripts/launch.cjs --smoke-test --web-checks --portfolio-checks
node scripts/launch.cjs --exploration --smoke-test --internal-review
~~~

The inventory check verifies registration. Run the registered suite with `npm test` for broader coverage. The web build checks whether the cached lookout landscape still matches its source files. A local build alone says nothing about the revision running on the public site.
