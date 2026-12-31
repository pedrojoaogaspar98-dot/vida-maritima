// Ecrã da tripulação: as funções e quantos vão em cada uma. Só mostra; quem decide o número é o jogo (ver roster.js).
import { POSTS } from './roster.js';
import { watchScroll } from './scrolls.js';

const $ = (id) => document.getElementById(id);
const element = (tag, text = '') => {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
};

/** onSeen: chamado ao seguir, com a tripulação do dia; open(then) diz o que vem a seguir. */
export function createHiring(roster, onSeen) {
  let next = null;
  const [dialog, list] = ['hiring', 'hire-list'].map($);
  const shadow = watchScroll(list);
  const total = $('hire-total');
  const rows = POSTS.map(({ id, name }) => {
    const [row, count] = [element('li'), element('b')];
    row.append(element('span', name), count);
    list.append(row);
    return { id, count };
  });

  dialog.addEventListener('cancel', (event) => event.preventDefault()); // só se sai a seguir
  $('hire-confirm').addEventListener('click', () => {
    dialog.close();
    onSeen?.();
    next?.();
  });
  return {
    open(then) {
      next = then;
      const { counts } = roster;
      for (const { id, count } of rows) {
        count.textContent = counts[id];
        count.classList.toggle('wide', counts[id] > 9);
      }
      total.textContent = roster.total;
      if (!dialog.open) dialog.showModal();
      list.scrollTop = 0;
      shadow();
    },
  };
}
