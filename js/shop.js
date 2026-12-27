// Ecrã do material: de manhã, o mestre gasta o seu dinheiro. Cada compra pede dois toques.
import { UPGRADES } from './upgrades.js';
import { formatNumber } from './hud.js';

const $ = (id) => document.getElementById(id);
const element = (tag, className, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

/** onBuy: comprou-se alguma coisa. */
export function createShop(upgrades, player, onBuy) {
  const dialog = $('shop');
  let sure = null; // à espera do segundo toque

  const rows = UPGRADES.map(({ id, icon, name, says, price }) => {
    const row = element('li', 'hire-post');
    const about = element('span', 'hire-about');
    about.append(element('b', '', name), element('small', '', says));
    const button = element('button', 'shop-buy');
    button.type = 'button';
    button.addEventListener('click', () => {
      if (sure !== id) sure = id;
      else {
        sure = null;
        if (upgrades.buy(id, player)) onBuy();
      }
      refresh();
    });
    row.append(element('span', 'hire-icon', icon), about, button);
    $('shop-list').append(row);
    return { id, name, price, button };
  });

  function refresh() {
    $('shop-money').textContent = `Tens ${formatNumber(player.money)} Kz`;
    for (const { id, name, price, button } of rows) {
      const owned = upgrades.has(id);
      button.disabled = owned || player.money < price;
      button.textContent = owned ? '✓ Tens' : sure === id ? 'COMPRAR?' : `${formatNumber(price)} Kz`;
      button.classList.toggle('sure', sure === id);
      button.classList.toggle('owned', owned);
      button.setAttribute('aria-label', `${name}: ${button.textContent}`);
    }
  }

  $('shop-close').addEventListener('click', () => dialog.close());
  $('day-shop').addEventListener('click', () => {
    sure = null;
    refresh();
    dialog.showModal();
    dialog.scrollTop = 0;
  });
}
