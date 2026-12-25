// Contas da faina: quanto se vendeu, quanto toca a cada tripulante e o que fica para o dono.
import { sayBoxes } from './fish.js';
import { formatNumber } from './hud.js';
import { CREW_SHARE } from './roster.js';

const $ = (id) => document.getElementById(id);
const kwanzas = (n) => `${formatNumber(n)} Kz`;

/** onEndDay: depois das contas, o jogador acaba o dia em vez de voltar ao mar. */
export function createAccounts(roster, player, onEndDay) {
  const dialog = $('accounts');

  function line(words, amount, className = '') {
    const row = document.createElement('li');
    row.className = className;
    const value = document.createElement('b');
    value.textContent = amount;
    row.append(words, value);
    return row;
  }

  $('accounts-end').addEventListener('click', () => dialog.close());
  $('accounts-day').addEventListener('click', () => {
    dialog.close();
    onEndDay();
  });
  return {
    get open() { return dialog.open; },
    /** sales: [{ name, boxes, paid }], pela ordem em que se vendeu. */
    settle(sales) {
      const total = sales.reduce((sum, { paid }) => sum + paid, 0);
      const { crew, each, owner } = roster.split(total);
      player.money += owner;
      $('accounts-sales').replaceChildren(...sales.map(({ name, boxes, paid }) => line(`${name} · ${sayBoxes(boxes)}`, formatNumber(paid))));
      $('accounts-split').replaceChildren(
        line('Total vendido', kwanzas(total)),
        line(`Tripulação (${CREW_SHARE}%)`, kwanzas(crew)),
        line(`Cada um dos ${roster.people}`, kwanzas(each), 'minor'),
        line(`Dono (${100 - CREW_SHARE}%)`, kwanzas(owner), 'owner'),
      );
      dialog.showModal();
      dialog.scrollTop = 0;
    },
  };
}
