// Contas da faina: a venda, as despesas, a dívida e a divisão, pela ordem do caderno (ledger.js). O jogador é o mestre.
import { sayBoxes } from './fish.js';
import { formatNumber } from './hud.js';
import { CREW_SHARE, MASTER } from './ledger.js';

const $ = (id) => document.getElementById(id);
const kwanzas = (n) => `${formatNumber(n)} Kz`;

/** onClose(choice): depois das contas, o jogador volta ao mar ('sea'), descansa e volta mais tarde ('rest') ou acaba o dia ('day'). canRest(): ainda dá tempo? */
export function createAccounts(ledger, player, canRest, onClose) {
  const dialog = $('accounts');

  function line(words, amount, className = '') {
    const row = document.createElement('li');
    row.className = className;
    const value = document.createElement('b');
    value.textContent = amount;
    row.append(words, value);
    return row;
  }

  for (const [id, choice] of [['accounts-end', 'sea'], ['accounts-rest', 'rest'], ['accounts-day', 'day']]) {
    $(id).addEventListener('click', () => {
      dialog.close();
      onClose(choice);
    });
  }
  return {
    get open() { return dialog.open; },
    /** sales: [{ paid }]: o que se vendeu. left: caixas por vender; com peixe a bordo o dia não acaba. waiting: as que
     * ainda estão no saco, à espera do dourado. */
    settle(sales, left, waiting = 0) {
      const sum = ledger.settle(sales.reduce((all, { paid }) => all + paid, 0));
      player.money += sum.income;
      const cost = (words, amount) => (amount > 0 ? [line(words, `−${kwanzas(amount)}`)] : []);
      $('accounts-costs').replaceChildren(
        line('Venda do peixe', kwanzas(sum.total), 'total'),
        ...cost(`Combustível, ${sum.litres} L`, sum.fuel),
        ...cost('Lanternas e pilhas', sum.lanterns),
        ...cost(`Caixas novas, ${sum.boxes}`, sum.crates),
        ...cost('Homens do dourado, 5%', sum.dourado),
        ...cost(`Mestre, ${MASTER}%`, sum.master),
        ...cost('Homens das cubas', sum.cubas),
        ...cost('Homem do guincho', sum.winch),
      );
      $('accounts-split').replaceChildren(
        line('Fica', kwanzas(sum.clear), 'total'),
        ...cost('Dívida paga ao dono', sum.repaid),
        ...(sum.debt > 0 ? [line('Dívida que falta', kwanzas(sum.debt))] : []),
        line(`Marinheiros, ${CREW_SHARE}%`, kwanzas(sum.crew)),
        line(`Cada um dos ${sum.men}`, kwanzas(sum.each)),
        line('Dono do barco', kwanzas(sum.owner)),
        ...(left > 0 ? [line('Ainda por vender hoje', sayBoxes(left))] : []),
        ...(waiting > 0 ? [line('No saco, à espera do dourado', sayBoxes(waiting))] : []),
        line('Para ti, mestre', `+${kwanzas(sum.income)}`, 'owner'),
        line('Tens ao todo', kwanzas(player.money)),
      );
      const busy = left > 0 || waiting > 0;
      $('accounts-day').hidden = busy;
      $('accounts-rest').hidden = busy || !canRest();
      dialog.showModal();
      dialog.scrollTop = 0;
    },
  };
}
