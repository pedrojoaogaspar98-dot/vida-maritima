// Contas da faina: só o que entra e o que sai da conta do jogador.
import { formatNumber } from './hud.js';
import { CREW_SHARE } from './roster.js';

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
    /** sales: [{ paid }]: o que se vendeu. */
    settle(sales) {
      const total = sales.reduce((sum, { paid }) => sum + paid, 0);
      const { crew, master, income } = roster.split(total);
      player.money += income;
      $('accounts-split').replaceChildren(
        line('Venda do peixe', `+${kwanzas(total)}`),
        line(`Marinheiros (${CREW_SHARE}%)`, `−${kwanzas(crew)}`),
        line('A tua parte de mestre', `+${kwanzas(master)}`),
        line('Entra na tua conta', kwanzas(income), 'owner'),
      );
      dialog.showModal();
      dialog.scrollTop = 0;
    },
  };
}
