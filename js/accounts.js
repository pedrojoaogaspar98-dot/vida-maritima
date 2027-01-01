// Contas da faina: o dinheiro da venda em cima da mesa e cada saída pela ordem do caderno (ledger.js), em três passos: despesas, direitos e divisão do que resta. O jogador é o mestre.
import { formatNumber } from './hud.js';
import { BOATMEN, CREW_SHARE, MANAGERS, MASTER, OFFICERS } from './ledger.js';
import { watchScroll } from './scrolls.js';

const FIRST = 500; // ms até sair a primeira conta da mesa
const EACH = 750;  // ms entre uma e a seguinte
const $ = (id) => document.getElementById(id);
const kwanzas = (n) => `${formatNumber(n)} Kz`;

/** onClose(choice): depois das contas, o jogador volta ao mar ('sea'), descansa e volta mais tarde ('rest') ou acaba o dia ('day'). canRest(): ainda dá tempo? */
export function createAccounts(ledger, player, canRest, onClose) {
  const [dialog, title, table, list, next, ways, mine, share, shares] = ['accounts', 'accounts-title', 'accounts-table', 'accounts-list', 'accounts-next', 'accounts-ways', 'accounts-mine', 'share', 'share-list'].map($);
  const check = watchScroll(list);
  let steps = [];  // [{ name, rows }]
  let at = 0;
  let timer = 0;
  let waiting = []; // as linhas que ainda não saíram: [linha, o que fica na mesa]

  function line(words, amount, className = '') {
    const row = document.createElement('li');
    row.className = className;
    const value = document.createElement('b');
    value.textContent = amount;
    row.append(words, value);
    return row;
  }

  function reveal() {
    clearTimeout(timer);
    const [row, left] = waiting.shift();
    row.classList.remove('due');
    row.scrollIntoView({ block: 'nearest' });
    table.textContent = kwanzas(left);
    if (waiting.length) timer = setTimeout(reveal, EACH);
  }

  function hurry() {
    while (waiting.length) reveal();
    clearTimeout(timer);
  }

  function show(step) {
    hurry();
    at = step;
    const { name, from, rows } = steps[at];
    title.textContent = name;
    table.textContent = kwanzas(from);
    let left = from;
    waiting = [];
    list.replaceChildren(...rows.map(({ words, amount, takes = 0, kind = '' }) => {
      const row = line(words, takes ? `−${kwanzas(takes)}` : amount, kind);
      left -= takes;
      if (kind !== 'sale') {
        row.classList.add('due');
        waiting.push([row, left]);
      }
      return row;
    }));
    const last = at === steps.length - 1;
    next.hidden = last;
    ways.hidden = mine.hidden = !last;
    list.scrollTop = 0;
    check();
    if (waiting.length) timer = setTimeout(reveal, FIRST);
  }

  next.addEventListener('click', (event) => {
    event.stopPropagation();
    show(at + 1);
    title.focus({ preventScroll: true });
  });
  dialog.addEventListener('click', hurry); // um toque mostra logo o resto
  dialog.addEventListener('cancel', (event) => event.preventDefault());
  mine.addEventListener('click', () => share.showModal());
  $('share-back').addEventListener('click', () => share.close());

  for (const [id, choice] of [['accounts-end', 'sea'], ['accounts-rest', 'rest'], ['accounts-day', 'day']]) {
    $(id).addEventListener('click', () => {
      hurry();
      dialog.close();
      onClose(choice);
    });
  }

  return {
    get open() { return dialog.open; },
    /** Voltar às mesmas contas, já feitas. */
    again: () => dialog.showModal(),
    /** sale: o que se vendeu ({ paid, boxes, lit }). unsold: o que ficou por vender, em where, dito a olho; com ele o dia não acaba. */
    settle({ paid, boxes, lit }, unsold = '', where = 'No saco, à espera do dourado') {
      const sum = ledger.settle(paid, boxes, lit);
      player.money += sum.income;
      const { rights } = sum;
      const out = (words, takes) => ({ words, takes });
      const gone = (rows) => rows.filter(({ takes }) => takes > 0); // só aparece o que saiu mesmo
      steps = [
        { name: 'Despesas', from: sum.total, rows: [
          { words: 'Venda do peixe', amount: kwanzas(sum.total), kind: 'sale' },
          ...gone(sum.expenses.map(({ name, amount, paid: takes }) => out(amount ? `${name}, ${amount} L` : name, takes))),
        ] },
        { name: 'Direitos', from: sum.net, rows: gone([
          out('Guincho, uma caixa', rights.winch),
          out(`Mestre, ${MASTER}%`, rights.master),
          out(`Lancheiros, ${BOATMEN}%`, rights.boatmen),
          out('Homens da luz', rights.light),
          out('Guincheiro e popeiro', rights.winchmen),
          out('Rabuteiros', rights.tail),
        ]) },
        { name: 'Divisão do resto', from: sum.clear, rows: [
          ...gone([
            out('Dívida ao dono', sum.repaid),
            out(`Marinheiros, ${CREW_SHARE}%`, sum.crew),
            out(`Dono, ${100 - CREW_SHARE}%`, sum.owner),
          ]),
          ...[
            [`Gerentes, ${MANAGERS}% dos ${100 - CREW_SHARE}%`, sum.managers],
            [`Oficiais, ${OFFICERS}% dos ${CREW_SHARE}%`, sum.officers],
            [`Cada um dos ${sum.men}`, sum.each],
          ].filter(([, n]) => n > 0).map(([words, n]) => ({ words, amount: kwanzas(n), kind: 'within' })),
          ...(sum.debt > 0 ? [{ words: 'Dívida que falta', amount: kwanzas(sum.debt), kind: 'within' }] : []),
          ...(unsold ? [{ words: where, amount: unsold, kind: 'within' }] : []),
        ] },
      ];
      shares.replaceChildren(
        line(`Dos ${MASTER}%`, kwanzas(sum.mine.rights)),
        line(`Dos ${CREW_SHARE}%`, kwanzas(sum.mine.crew)),
        line(`Nos ${OFFICERS}% dos ${CREW_SHARE}%`, kwanzas(sum.mine.officers), 'within'),
        line('Como marinheiro', kwanzas(sum.mine.man), 'within'),
      );
      $('share-sum').textContent = kwanzas(sum.income);
      $('share-all').textContent = kwanzas(player.money);
      const busy = Boolean(unsold);
      $('accounts-day').hidden = busy;
      $('accounts-rest').hidden = busy || !canRest();
      dialog.showModal();
      show(0);
    },
  };
}
