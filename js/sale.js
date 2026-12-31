// A venda na praia, com o dourado na beira. Quem vende é o gerente: chama os compradores e recolhe os valores.
// Todo o peixe se vende no dia em que é pescado: o que ninguém quis vai ao preço mais baixo.
import { BOX_KG, SPECIES, sayBoxes } from './fish.js';
import { formatNumber } from './hud.js';
import { openMarket } from './market.js';

const DEMAND = [['▼ procura fraca', 'low'], ['● procura normal', ''], ['▲ procura boa', 'high']];

const $ = (id) => document.getElementById(id);
const element = (tag, className, ...content) => {
  const node = document.createElement(tag);
  node.className = className;
  node.append(...content);
  return node;
};
const kwanzas = (n) => `${formatNumber(n)} Kz`;

const ARRIVE = 1.6; // s a ver a beira antes de o gerente abrir as contas

/** yard: a gente e as caixas na areia. canSell: a arte está livre? late(): horas a mais no mar, que os compradores não esperam. onSold([{ name, boxes, paid }], left): vão fechar-se as contas, com left caixas ainda a bordo. */
export function createSale({ hold, dourado, yard, canSell, late, onSold }) {
  const dialog = $('sale');
  const skip = $('btn-skip');
  const [button, manager, fishList, buyerList, sum, end] = ['btn-sale', 'sale-manager', 'sale-fish', 'sale-buyers', 'sale-sum', 'sale-end'].map($);
  const back = $('sale-back'); // só enquanto não se vendeu nada; depois fecham-se as contas
  let market = null; // muda a cada chegada do dourado
  let landed = true;
  let stage = 'closed'; // closed, arriving, dealing, unloading
  let time = 0;
  let before = 0;       // caixas a bordo ao abrir a venda
  let sales = [];

  function say(words) { manager.textContent = words; }

  /** O mesmo comprador pode levar mais de uma vez. */
  function record(name, boxes, paid) {
    const before = sales.find((sale) => sale.name === name);
    if (!before) sales.push({ name, boxes, paid });
    else {
      before.boxes += boxes;
      before.paid += paid;
    }
  }

  function sellTo(buyer) {
    const deal = market.offer(buyer, hold.boxes);
    for (const { id, n } of deal.lines) hold.remove(id, n);
    buyer.left -= deal.count;
    buyer.bought = (buyer.bought ?? 0) + deal.count;
    record(buyer.name, deal.count, deal.total);
    say(`Gerente: recebi ${kwanzas(deal.total)} por ${sayBoxes(deal.count)}.`);
    refresh();
  }

  function sellByKilo(id, name) {
    const n = hold.boxes[id];
    const paid = market.haggleTotal(id, n);
    hold.remove(id, n);
    record(name, n, paid);
    say(`Gerente: ${name.toLowerCase()} vendido por ${kwanzas(paid)}.`);
    refresh();
  }

  function sellRest() {
    const { lines, count, total } = market.rest(hold.boxes);
    for (const { id, n } of lines) hold.remove(id, n);
    record('Resto', count, total);
    refresh();
    say(`Gerente: despachei o resto por ${kwanzas(total)}. Já não há peixe a bordo.`);
  }

  function actionButton(className, label, onClick, ...content) {
    const node = element('button', className, ...content);
    node.type = 'button';
    if (label) node.setAttribute('aria-label', label);
    node.addEventListener('click', onClick);
    return node;
  }

  function fishCard({ id, name }) {
    const [words, tone] = DEMAND[market.demandOf(id)];
    return element('li', 'sale-kind', element('b', '', `${hold.boxes[id]} `, element('i', '', name)), element('small', tone, words));
  }

  function buyerCard(buyer) {
    const deal = market.offer(buyer, hold.boxes);
    const about = element('span', 'sale-about', element('b', '', buyer.name), element('small', '', buyer.says));
    const names = deal.lines.map(({ id, n, price }) => `${n} ${SPECIES.find((s) => s.id === id).name.toLowerCase()} a ${formatNumber(price)}`);
    about.append(element('small', 'sale-lines', deal.count ? names.join(' · ') : buyer.bought ? `Já levou ${sayBoxes(buyer.bought)}` : 'Não quer este peixe'));
    const card = element('li', 'sale-buyer', element('span', 'sale-icon', buyer.icon), about);
    if (deal.count) {
      card.append(actionButton('sale-yes', `Vender a: ${buyer.name}`, () => sellTo(buyer), `${deal.count} cx`, element('b', '', formatNumber(deal.total)), 'VENDER'));
    } else card.classList.add('done');
    return card;
  }

  /** Só aparece quando já ninguém quer o que sobra. */
  function restCard() {
    const { lines, count, total } = market.rest(hold.boxes);
    const names = lines.map(({ id, n }) => `${n} ${SPECIES.find((s) => s.id === id).name.toLowerCase()}`);
    const about = element('span', 'sale-about', element('b', '', 'O resto'), element('small', '', 'Ninguém mais quis: preço mais baixo'), element('small', 'sale-lines', names.join(' · ')));
    return element('li', 'sale-buyer', element('span', 'sale-icon', '📦'), about,
      actionButton('sale-yes', 'Vender o resto', sellRest, `${count} cx`, element('b', '', formatNumber(total)), 'VENDER'));
  }

  function haggleCard({ id, name }) {
    const haggle = market.haggles[id];
    const kilos = hold.boxes[id] * BOX_KG;
    const about = element('span', 'sale-about', element('b', '', `${name}: ${kilos} kg`), element('small', '', haggle.says));
    if (haggle.buyer) about.append(element('small', 'sale-lines', `Oferece ${formatNumber(haggle.offer)} Kz/kg · costuma ir a ${formatNumber(market.usual(id))}`));
    const card = element('li', 'sale-buyer', element('span', 'sale-icon', '🤝'), about);
    if (!haggle.buyer) {
      card.classList.add('done');
      return card;
    }
    const ask = actionButton('sale-ask', `Pedir mais pelo ${name}`, () => {
      haggle.ask();
      refresh();
    }, 'PEDIR MAIS');
    const yes = actionButton('sale-yes', `Aceitar a oferta pelo ${name}`, () => sellByKilo(id, name), element('b', '', formatNumber(market.haggleTotal(id, hold.boxes[id]))), 'ACEITAR');
    card.append(element('span', 'sale-two', ask, yes));
    return card;
  }

  function refresh() {
    const here = SPECIES.filter(({ id }) => hold.boxes[id] > 0);
    fishList.replaceChildren(...here.map(fishCard));
    const unwanted = here.length > 0 && !market.wanted(hold.boxes);
    buyerList.replaceChildren(...(unwanted ? [restCard()] : []), ...here.filter(({ perKg }) => perKg).map(haggleCard), ...market.buyers.map(buyerCard));
    $('sale-left').textContent = sayBoxes(hold.fish);
    sum.textContent = kwanzas(sales.reduce((all, { paid }) => all + paid, 0));
    back.hidden = sales.length > 0;
    end.parentElement.hidden = !sales.length;
    if (!here.length) say('Gerente: está tudo vendido!');
  }

  /** ashore: a ver a beira, sem comandos no ecrã. */
  function go(next) {
    stage = next;
    time = 0;
    skip.hidden = next !== 'unloading';
    document.body.classList.toggle('ashore', next !== 'closed');
  }

  function close() {
    dialog.close();
    if (!sales.length) {
      yard().hide();
      go('closed');
      return;
    }
    const left = hold.fish;
    go('unloading');
    yard().unload(before - left, (k) => dourado.setLoad(before + (left - before) * k), () => {
      go('closed');
      onSold(sales, left);
      sales = [];
    });
  }

  button.addEventListener('click', () => {
    if (button.hidden || stage !== 'closed') return;
    button.hidden = true;
    before = hold.fish;
    yard().show(market.buyers.map(({ id }) => id));
    go('arriving');
  });

  function start() {
    go('dealing');
    const best = SPECIES.filter(({ id }) => hold.boxes[id] > 0).sort((a, b) => market.demandOf(b.id) - market.demandOf(a.id))[0];
    if (market.gone) say(`Gerente: já é tarde, ${market.gone === 1 ? 'um comprador foi-se' : `${market.gone} compradores foram-se`} embora.`);
    else say(market.demandOf(best.id) === 2 ? `Gerente: hoje há boa procura de ${best.name.toLowerCase()}.` : 'Gerente: hoje há pouca procura, mas vende-se.');
    refresh();
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  skip.addEventListener('click', () => { if (stage === 'unloading') yard().skip(); });
  for (const leave of [back, end]) leave.addEventListener('click', close);
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    close();
  });

  return {
    get open() { return stage !== 'closed'; },
    update(dt) {
      time += dt;
      if (stage === 'arriving' && time > ARRIVE) start();
      const arrived = dourado.moored;
      if (arrived && !landed) market = null;
      landed = arrived;
      const ready = stage === 'closed' && arrived && hold.fish > 0 && canSell();
      if (ready) market ??= openMarket(late());
      if (button.hidden === ready) button.hidden = !ready;
      if (ready && button.dataset.boxes !== String(hold.fish)) {
        button.dataset.boxes = hold.fish;
        button.textContent = `💰 VENDER ${hold.fish} cx`;
      }
    },
  };
}
