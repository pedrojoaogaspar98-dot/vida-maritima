// Contas da faina: a venda, as despesas, a dívida e a divisão, pela ordem do caderno (ledger.js). O jogador é o mestre.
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
    /** Voltar às mesmas contas, já feitas. */
    again: () => dialog.showModal(),
    /** paid: o que se vendeu. waiting: o que ficou por vender, em where, dito a olho; com ele o dia não acaba. */
    settle(paid, waiting = '', where = 'No saco, à espera do dourado') {
      const sum = ledger.settle(paid);
      player.money += sum.income;
      const cost = (words, amount) => (amount > 0 ? [line(words, `−${kwanzas(amount)}`)] : []);
      $('accounts-costs').replaceChildren(
        line('Venda do peixe', kwanzas(sum.total), 'total'),
        ...cost(`Combustível, ${sum.litres} L`, sum.fuel),
        ...cost('Lanternas e pilhas', sum.lanterns),
        ...cost(`Caixas novas, ${sum.boxes}`, sum.crates),
        ...cost('Homens do dourado, 5%', sum.dourado),
        ...cost(`Mestre, ${MASTER}%`, sum.master),
      );
      $('accounts-split').replaceChildren(
        line('Fica', kwanzas(sum.clear), 'total'),
        ...cost('Dívida paga ao dono', sum.repaid),
        ...(sum.debt > 0 ? [line('Dívida que falta', kwanzas(sum.debt))] : []),
        line(`Marinheiros, ${CREW_SHARE}%`, kwanzas(sum.crew)),
        line(`Cada um dos ${sum.men}`, kwanzas(sum.each)),
        line('Dono do barco', kwanzas(sum.owner)),
        ...(waiting ? [line(where, waiting)] : []),
        line('Para ti, mestre', `+${kwanzas(sum.income)}`, 'owner'),
        line('Tens ao todo', kwanzas(player.money)),
      );
      const busy = Boolean(waiting);
      $('accounts-day').hidden = busy;
      $('accounts-rest').hidden = busy || !canRest();
      dialog.showModal();
      dialog.scrollTop = 0;
    },
  };
}
