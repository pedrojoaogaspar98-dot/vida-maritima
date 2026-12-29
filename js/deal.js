// Antes de sair, o mestre combina quanto recebem os homens das cubas e o do guincho. Sai da venda, como as outras despesas.
import { formatNumber } from './hud.js';

const STEP = 500;       // Kz
const REFUSALS = 2;     // depois disto já não baixam
const FLOOR = [0.7, 0.92]; // parte do que pedem que ainda aceitam, sem o dizer
export const CUBA_MEN = 2;     // em cada cuba
const GROUPS = [        // asks: Kz que cada homem pede, de dia e de noite
  { id: 'cubas', icon: '💡', name: 'Homens das cubas', men: 2 * CUBA_MEN, asks: [[6000, 9000], [9000, 13000]] },
  { id: 'winch', icon: '🪢', name: 'Homem do guincho', men: 1, asks: [[10000, 15000], [14000, 20000]] },
];

const $ = (id) => document.getElementById(id);
const between = (low, high) => low + Math.random() * (high - low);
const round = (n) => Math.round(n / STEP) * STEP;
const element = (tag, className, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

export function createDeal() {
  const dialog = $('deal');
  let next = null;

  const cards = GROUPS.map((group) => {
    const card = { group, men: group.men, ask: 0, floor: 0, offer: 0, refusals: 0, done: false };
    const button = (className, text, label, act) => {
      const node = element('button', className, text);
      node.type = 'button';
      node.setAttribute('aria-label', `${label}: ${group.name}`);
      node.addEventListener('click', () => { act(); draw(card); });
      return node;
    };
    const change = (by) => () => { card.offer = Math.max(STEP, Math.min(card.ask, card.offer + by)); };
    const about = element('span', 'hire-about');
    card.says = element('small', '');
    card.says.setAttribute('role', 'status');
    about.append(element('b', '', group.name), card.says);
    card.price = element('output', 'deal-price');
    card.less = button('hire-change', '−', 'Oferecer menos', change(-STEP));
    card.more = button('hire-change', '+', 'Oferecer mais', change(STEP));
    card.agree = button('shop-buy', 'COMBINAR', 'Combinar', () => propose(card));
    const row = element('li', 'hire-post');
    row.append(element('span', 'hire-icon', group.icon), about, card.less, card.price, card.more, card.agree);
    $('deal-list').append(row);
    return card;
  });

  function propose(card) {
    if (card.offer >= card.floor) card.done = true;
    else if (++card.refusals >= REFUSALS) {
      card.offer = card.ask;
      card.done = true;
    }
  }

  function draw(card) {
    const { men, ask, offer, refusals, done } = card;
    const per = men > 1 ? ' cada um' : '';
    card.price.textContent = formatNumber(offer);
    card.says.textContent = done ? (refusals >= REFUSALS ? 'Não baixam: fica o que pediram' : 'Combinado')
      : refusals ? 'É pouco. Sobe a oferta' : `${men > 1 ? 'Pedem' : 'Pede'} ${formatNumber(ask)} Kz${per}`;
    card.less.disabled = done || offer <= STEP;
    card.more.disabled = done || offer >= ask;
    card.agree.disabled = done;
    card.agree.classList.toggle('owned', done);
    card.agree.textContent = done ? '✓ Feito' : 'COMBINAR';
  }

  dialog.addEventListener('cancel', (event) => event.preventDefault());
  $('deal-go').addEventListener('click', () => {
    dialog.close();
    // Sem combinar, paga-se o que pediram.
    next(Object.fromEntries(cards.map(({ group, men, done, offer, ask }) => [group.id, (done ? offer : ask) * men])));
  });

  return {
    /** pay: quanto mais pedem, conforme a distância; cubas: quantas vão. then({ cubas, winch }): Kz combinados com cada grupo. */
    open({ night, pay, cubas }, then) {
      next = then;
      for (const card of cards) {
        card.men = card.group.id === 'cubas' ? cubas * CUBA_MEN : card.group.men;
        card.ask = card.offer = round(between(...card.group.asks[night ? 1 : 0]) * pay);
        card.floor = card.ask * between(...FLOOR);
        card.refusals = 0;
        card.done = false;
        draw(card);
      }
      dialog.showModal();
      dialog.scrollTop = 0;
    },
  };
}
