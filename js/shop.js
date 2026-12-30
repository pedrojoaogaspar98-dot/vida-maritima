// A Loja: de manhã, o mestre pede e o dono paga, do que põe de lado para o barco. Um balcão para cada coisa.
import { UPGRADES } from './upgrades.js';
import { PARTS, NEW_NET, sayParts } from './parts.js';
import { TEARS } from './faults.js';
import { formatNumber } from './hud.js';

const $ = (id) => document.getElementById(id);
const element = (tag, className, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};
const COUNTERS = ['net', 'engine', 'winch', 'lights'];

/** onBuy: mudou o material. */
export function createShop({ upgrades, parts, faults, ledger, onBuy }) {
  const [dialog, list, money, note] = ['shop', 'shop-list', 'shop-money', 'shop-note'].map($);
  let sure = null; // à espera do segundo toque
  const rows = [];

  /** Uma linha do balcão. look(): { text, small, off, owned, count, says }. act(): o que o toque faz. */
  function addRow(counter, { icon, name, says, wide = false }, look, act) {
    const row = element('li', wide ? 'hire-post shop-wide' : 'hire-post');
    const about = element('span', 'hire-about');
    const [title, small] = [element('b', '', name), element('small', '', says)];
    about.append(title, small);
    const count = element('span', 'hire-count');
    const button = element('button', 'shop-buy');
    button.type = 'button';
    button.addEventListener('click', () => {
      act();
      refresh();
    });
    row.append(element('span', 'hire-icon', icon), about, count, button);
    list.append(row);
    rows.push({ counter, row, name, small, count, button, look });
  }
  /** O preço, ou quanto falta ao dono. */
  const cost = (price) => (ledger.cash < price
    ? { text: `${formatNumber(price)} Kz`, small: `faltam ${formatNumber(price - ledger.cash)}`, off: true }
    : { text: `${formatNumber(price)} Kz` });
  /** O que é caro e fica para sempre pede dois toques. */
  const twice = (id, act) => () => {
    const again = sure === id;
    sure = again ? null : id;
    if (again && act()) onBuy();
  };

  // Peças da rede: cada toque compra uma.
  for (const part of PARTS) {
    addRow('net', part,
      () => ({ ...(parts.full(part.id) ? { text: 'Cheio', off: true } : cost(part.price)), count: `×${parts.count(part.id)}` }),
      () => {
        sure = null;
        if (parts.buy(part.id, ledger)) onBuy();
      });
  }
  addRow('net', { icon: '🕸️', name: 'Rede nova', says: '', wide: true }, () => {
    if (upgrades.has('net')) return { text: '✓ Já há', off: true, owned: true, says: 'Rasga metade das vezes' };
    const have = PARTS.map(({ id, name }) => `${name.split(' ')[0]} ${Math.min(parts.count(id), NEW_NET[id])}/${NEW_NET[id]}`).join(' · ');
    return { text: sure === 'net' ? 'FORMAR?' : 'FORMAR', off: !parts.has(NEW_NET), says: `Rasga metade das vezes. ${have}` };
  }, twice('net', () => {
    if (!parts.take(NEW_NET)) return false;
    upgrades.gain('net');
    faults.mend('net');
    return true;
  }));
  for (const upgrade of UPGRADES.filter(({ counter }) => counter)) {
    const { id, price } = upgrade;
    addRow(upgrade.counter, upgrade, () => {
      if (upgrades.has(id)) return { text: '✓ Já há', off: true, owned: true };
      return sure === id ? { text: 'PEDIR?' } : cost(price);
    }, twice(id, () => upgrades.buy(id, ledger)));
  }

  function refresh() {
    money.textContent = `O dono tem ${formatNumber(ledger.cash)} Kz para o barco`;
    for (const { name, small, count, button, look } of rows) {
      const now = look();
      button.disabled = Boolean(now.off);
      button.replaceChildren(now.text, ...(now.small ? [element('small', '', now.small)] : []));
      button.classList.toggle('sure', now.text.endsWith('?'));
      button.classList.toggle('owned', Boolean(now.owned));
      button.setAttribute('aria-label', [name, now.text, now.small].filter(Boolean).join(': '));
      if (now.says) small.textContent = now.says;
      count.hidden = !now.count;
      count.textContent = now.count ?? '';
    }
    note.textContent = faults.net ? `${TEARS[faults.net]}. Na lobá gasta: ${sayParts(parts.mends(faults.net))}.` : '';
    note.hidden = !faults.net || $('shop-net').ariaPressed !== 'true';
  }

  function show(counter) {
    sure = null;
    for (const id of COUNTERS) $(`shop-${id}`).setAttribute('aria-pressed', String(id === counter));
    for (const row of rows) row.row.hidden = row.counter !== counter;
    refresh();
    list.scrollTop = 0;
  }

  for (const id of COUNTERS) $(`shop-${id}`).addEventListener('click', () => show(id));
  $('shop-close').addEventListener('click', () => dialog.close());
  $('day-shop').addEventListener('click', () => {
    dialog.showModal();
    show(COUNTERS[0]);
  });
}
