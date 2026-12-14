// Plain language:
//   Show collection progress on the current skill page.
// Technical role:
//   Render the learned skill from current activity views. The adventure supplies the DOM
//   factory and live skill modules when the page opens.

import { TASTING_TERMS } from '../../content/quests/wine/wine.js';
import { observeRange } from '../../gameplay/skills/birding/birding.js';

// The collection logs, which used to sit under every skill at once and now belong to their own skill's page.
export function appendSkillLog(
  card,
  skill,
  { skillEl, geology, archaeology, wine, cooking, vineyard, botany, mycology, fishing, birding }
) {
  const el = skillEl;
  if (skill.id === 'geology' && skill.learned) {
    const view = geology.view(),
      list = el('ul', 'bird-list');
    for (const entry of view.entries) {
      const li = el(
        'li',
        entry.found ? 'seen' : 'unseen',
        entry.found
          ? `${entry.name}${entry.count > 1 ? ` \u00b7 found ${entry.count} times` : ''}`
          : entry.name
      );
      li.append(el('small', '', entry.detail));
      list.append(li);
    }
    card.append(el('h3', '', `Stones named \u00b7 ${view.foundCount} / ${view.total}`), list);
  }
  for (const [id, module, label] of [
    ['archaeology', archaeology, 'Finds written up'],
    ['wine', wine, 'Wines tasted'],
    ['cooking', cooking, 'Recipes known'],
  ])
    if (skill.id === id && skill.learned) {
      const view = module.view(),
        list = el('ul', 'bird-list');
      for (const entry of view.entries) {
        const done = entry.found ?? entry.tasted ?? entry.known;
        const li = el(
          'li',
          done ? 'seen' : 'unseen',
          entry.made ? `${entry.name} \u00b7 made ${entry.made}` : entry.name
        );
        li.append(el('small', '', entry.detail));
        list.append(li);
      }
      card.append(
        el(
          'h3',
          '',
          `${label} \u00b7 ${view.foundCount ?? view.tastedCount ?? view.knownCount} / ${view.total}`
        ),
        list
      );
      // The words for what is in the glass arrive as the wine skill levels (src/content/quests/wine/wine.js).
      if (id === 'wine' && view.terms?.length) {
        const words = el('ul', 'bird-list');
        for (const term of view.terms) {
          const li = el('li', 'seen', term.name);
          li.append(el('small', '', term.what));
          words.append(li);
        }
        card.append(
          el('h3', '', `Words for it \u00b7 ${view.terms.length} / ${TASTING_TERMS.length}`),
          words
        );
      }
      // Preserve vineyard notes from older saves; advanced viticulture will live under Farming.
      if (id === 'wine' && vineyard.met) {
        const rows = vineyard.view(),
          walked = el('ul', 'bird-list');
        for (const block of rows.blocks) {
          const li = el('li', block.walked ? 'seen' : 'unseen', block.name);
          li.append(
            el(
              'small',
              '',
              block.walked ? 'Recorded on a previous vineyard visit.' : `A ${block.colour} block.`
            )
          );
          walked.append(li);
        }
        card.append(el('h3', '', `Rows walked \u00b7 ${rows.walkedCount} / ${rows.total}`), walked);
      }
      if (view.task) card.append(el('p', 'skill-task', `${view.task.title}: ${view.task.detail}`));
    }
  if (skill.id === 'botany' && skill.learned) {
    const view = botany.view(),
      list = el('ul', 'bird-list');
    for (const entry of view.entries) {
      const li = el(
        'li',
        entry.found ? 'seen' : 'unseen',
        entry.found
          ? `${entry.name}${entry.count > 1 ? ` \u00b7 found ${entry.count} times` : ''}${entry.warning ? ' \u00b7 leave it' : ''}`
          : entry.name
      );
      li.append(el('small', '', entry.detail));
      list.append(li);
    }
    card.append(el('h3', '', `Plants named \u00b7 ${view.foundCount} / ${view.total}`), list);
  }
  if (skill.id === 'mycology' && skill.learned) {
    const view = mycology.view(),
      list = el('ul', 'bird-list');
    for (const entry of view.entries) {
      const li = el(
        'li',
        entry.found ? 'seen' : 'unseen',
        entry.found
          ? `${entry.name}${entry.count > 1 ? ` · found ${entry.count} times` : ''}${entry.warning ? ' · leave it' : ''}`
          : entry.name
      );
      li.append(el('small', '', entry.detail));
      list.append(li);
    }
    card.append(el('h3', '', `Mushrooms named · ${view.foundCount} / ${view.total}`), list);
  }
  if (skill.id === 'fishing' && skill.learned) {
    const view = fishing.view(),
      list = el('ul', 'bird-list');
    for (const entry of view.entries) {
      const li = el(
        'li',
        entry.caught ? 'seen' : 'unseen',
        entry.caught ? `${entry.name}${entry.count > 1 ? ` · ${entry.count} landed` : ''}` : entry.name
      );
      li.append(el('small', '', entry.detail));
      list.append(li);
    }
    card.append(el('h3', '', `Fish landed · ${view.caughtCount} / ${view.total}`), list);
  }
  if (skill.id === 'birding') {
    const view = birding.view();
    if (view.met)
      card.append(
        el(
          'p',
          'skill-xp',
          `Observation range ${observeRange(skill.level)} m · B to observe · a new kind of bird is worth experience`
        )
      );
    const list = el('ul', 'bird-list');
    for (const entry of view.entries) {
      const li = el(
        'li',
        entry.seen ? 'seen' : 'unseen',
        entry.seen ? `${entry.name}${entry.count > 1 ? ` · seen ${entry.count} times` : ''}` : entry.name
      );
      li.append(el('small', '', entry.detail));
      list.append(li);
    }
    card.append(el('h3', '', `Birds of Drent · ${view.seenCount} / ${view.total}`), list);
    if (view.task) card.append(el('p', 'skill-task', `${view.task.title}: ${view.task.detail}`));
  }
}
