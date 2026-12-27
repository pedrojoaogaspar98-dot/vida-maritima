// Contas da faina: o que se vendeu e o que entra na conta do jogador, que é o mestre.
import { sayBoxes } from './fish.js';
import { formatNumber } from './hud.js';

const $ = (id) => document.getElementById(id);
const kwanzas = (n) => `${formatNumber(n)} Kz`;

/** onClose(endDay): depois das contas, o jogador volta ao mar ou acaba o dia. */
export function createAccounts(roster, player, onClose) {
  const dialog = $('accounts');

  function line(words, amount, className = '') {
    const row = document.createElement('li');
    row.className = className;
    const value = document.createElement('b');
    value.textContent = amount;
    row.append(words, value);
    return row;
  }

  for (const [id, endDay] of [['accounts-end', false], ['accounts-day', true]]) {
    $(id).addEventListener('click', () => {
      dialog.close();
      onClose(endDay);
    });
  }
  return {
    get open() { return dialog.open; },
    /** sales: [{ paid }]: o que se vendeu. left: caixas por vender; com peixe a bordo o dia não acaba. waiting: as que
     * ainda estão no saco, à espera do dourado. */
    settle(sales, left, waiting = 0) {
      const total = sales.reduce((sum, { paid }) => sum + paid, 0);
      const income = roster.masterShare(total);
      player.money += income;
      $('accounts-split').replaceChildren(
        line('Venda do peixe', kwanzas(total)),
        line('A tua parte de mestre', `+${kwanzas(income)}`, 'owner'),
      );
      if (left > 0) $('accounts-split').append(line('Ainda por vender hoje', sayBoxes(left)));
      if (waiting > 0) $('accounts-split').append(line('No saco, à espera do dourado', sayBoxes(waiting)));
      $('accounts-day').hidden = left > 0 || waiting > 0;
      dialog.showModal();
      dialog.scrollTop = 0;
    },
  };
}
