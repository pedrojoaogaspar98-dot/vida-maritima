// Contas da faina: a venda, as despesas, a dívida e a divisão, pela ordem do caderno (ledger.js). O jogador é o mestre.
import { sayBoxes } from './fish.js';
import { formatNumber } from './hud.js';
import { CREW_SHARE, MASTER } from './ledger.js';

const $ = (id) => document.getElementById(id);
const kwanzas = (n) => `${formatNumber(n)} Kz`;

/** onClose(endDay): depois das contas, o jogador volta ao mar ou acaba o dia. */
export function createAccounts(ledger, player, onClose) {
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
      );
      $('accounts-day').hidden = left > 0 || waiting > 0;
      dialog.showModal();
      dialog.scrollTop = 0;
    },
  };
}
