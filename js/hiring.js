// Ecrã de contratação: antes de preparar a arte, escolhe-se quantos vão em cada posto.
import { CREW_SHARE, POSTS } from './roster.js';

const $ = (id) => document.getElementById(id);
const element = (tag, className, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

/** onConfirm: chamado com a tripulação escolhida e guardada. */
export function createHiring(roster, onConfirm) {
  const dialog = $('hiring');
  const rows = POSTS.map((post) => {
    const row = element('li', 'hire-post');
    const about = element('span', 'hire-about');
    const says = element('small', '');
    about.append(element('b', '', post.name), says);
    const count = element('output', 'hire-count');
    row.append(element('span', 'hire-icon', post.icon), about);
    const buttons = post.min === post.max ? [] : [[-1, '−', 'Menos um'], [1, '+', 'Mais um']].map(([by, sign, label]) => {
      const button = element('button', 'hire-change', sign);
      button.type = 'button';
      button.setAttribute('aria-label', `${label}: ${post.name}`);
      button.addEventListener('click', () => {
        roster.change(post.id, by);
        refresh();
      });
      return button;
    });
    if (buttons.length) row.append(buttons[0], count, buttons[1]);
    else row.append(element('span', 'hire-fixed', 'fixo'), count);
    $('hire-list').append(row);
    return { post, says, count, buttons };
  });

  function refresh() {
    for (const { post, says, count, buttons } of rows) {
      const n = roster.counts[post.id];
      count.textContent = n;
      says.textContent = post.says[n - post.min];
      if (!buttons.length) continue;
      buttons[0].disabled = n === post.min;
      buttons[1].disabled = n === post.max;
    }
    const { haulTime, tidyTime } = roster.effects;
    $('hire-total').textContent = roster.total;
    $('hire-haul').textContent = `${haulTime} s`;
    $('hire-tidy').textContent = `arrumar: ${tidyTime} s`;
    $('hire-share').textContent = `${CREW_SHARE}%`;
    $('hire-each').textContent = `${(CREW_SHARE / roster.people).toFixed(1).replace('.', ',')}% a cada um`;
  }

  dialog.addEventListener('cancel', (event) => event.preventDefault()); // só se sai a confirmar
  $('hire-confirm').addEventListener('click', () => {
    roster.save();
    dialog.close();
    onConfirm?.();
  });
  refresh();
  return { open() { if (!dialog.open) dialog.showModal(); } };
}
