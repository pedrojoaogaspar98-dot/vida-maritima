// A Loja: de manhã, o mestre pede ao dono o que faz falta à rapa. Não compra nada: o dono aceita e paga, ou recusa e diz porquê (ver asking.js).
// Só letras: cada peça mostra o nome e o preço, e pode pedir-se sempre, mesmo o que já há. O estado das peças não se diz.
import { FALTA } from './afinar.js';
import { UPGRADES } from './upgrades.js';
import { PARTS, NEW_NET } from './parts.js';
import { BIG_PRICE, CAN_PRICE, MOST_CANS } from './tanks.js';
import { HULLS } from './hulls.js';
import { BOATS } from './shipyard.js';
import { leftOf } from './rapa.js';
import { formatNumber } from './hud.js';
import { watchScroll } from './scrolls.js';

const $ = (id) => document.getElementById(id);
const element = (tag, className, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};
const COUNTERS = ['net', 'engine', 'winch', 'lights', 'wood'];

/** job: o dono e o que ele responde. onBuy: mudou o material. onTanks: mudaram os bidões. */
export function createShop({ job, upgrades, parts, faults, ledger, tanks, engine, winch, hulls, shipyard, onBuy, onTanks }) {
  const [dialog, list, reply] = ['shop', 'shop-list', 'shop-reply'].map($);
  const rows = [];
  const shade = watchScroll(list);
  let said = null; // a última resposta do dono: { yes, words }

  /**
   * Uma linha do balcão. look(): { price, need, have }. need: a falta que faz, de 0 a 1. have: porque não vale a pena pedir ('ja', 'obra' ou 'casco').
   * give(): o dono paga e o material entra no barco. of: o barco de que é, se nem todas as rapas o têm.
   */
  function addRow(counter, { id, name, of = null }, look, give) {
    const row = element('li', 'shop-row');
    const price = element('span', 'shop-price');
    const button = element('button', 'shop-buy', 'PEDIR');
    button.type = 'button';
    button.setAttribute('aria-label', `Pedir: ${name}`);
    button.addEventListener('click', () => {
      said = job.ask(`${counter}-${id}`, { ...look(), cash: ledger.cash });
      if (said.yes && give()) onBuy();
      refresh();
    });
    row.append(element('b', '', name), price, button);
    list.append(row);
    const exists = { dourado: () => job.rapa.dourado, cubas: () => job.rapa.cubas.length > 0 }[of] ?? (() => true);
    rows.push({ exists, counter, row, price, look });
  }

  /** A linha de uma máquina nova (ver wear.js), que também dá para sempre o material com o nome do balcão (ver upgrades.js). */
  function addNew(counter, machine, name, then = () => {}) {
    addRow(counter, { id: 'new', name }, () => ({ price: machine.price, need: FALTA.maquinaNova * (1 - leftOf(machine)), have: upgrades.has(counter) && machine.fresh && 'ja' }), () => {
      if (!machine.replace(ledger)) return false;
      upgrades.gain(counter);
      then();
      return true;
    });
  }
  function addWorn(counter, machine) {
    for (const part of machine.parts) {
      addRow(counter, part, () => {
        const left = machine.left(part);
        return { price: part.price, need: 1 - left, have: left === 1 && 'ja' };
      }, () => machine.change(part, ledger));
    }
  }

  for (const part of PARTS) {
    addRow('net', part, () => ({ price: part.price, need: FALTA.pecasDaRede[Math.min(parts.count(part.id), FALTA.pecasDaRede.length - 1)], have: parts.full(part.id) && 'ja' }), () => parts.buy(part.id, ledger));
  }
  // O preço da rede nova é o das peças que faltam na lobá.
  addRow('net', { id: 'new', name: 'Rede nova' }, () => ({ price: parts.short(NEW_NET), need: FALTA.redeNova + FALTA.redePorRasgo * faults.net, have: upgrades.has('net') && 'ja' }), () => {
    if (!parts.form(NEW_NET, ledger)) return false;
    upgrades.gain('net');
    faults.mend('net');
    return true;
  });
  addWorn('engine', engine);
  addRow('engine', { id: 'can', name: 'Bidão de 20 L' }, () => ({ price: CAN_PRICE, need: tanks.cans ? FALTA.melhoria : FALTA.reserva, have: tanks.cans >= MOST_CANS && 'ja' }), () => {
    if (!tanks.buyCan(ledger)) return false;
    onTanks();
    return true;
  });
  addRow('engine', { id: 'big', name: 'Bidões de 80 L' }, () => ({ price: BIG_PRICE, need: FALTA.melhoria, have: tanks.owned && 'ja' }), () => {
    if (!tanks.buyBig(ledger)) return false;
    onTanks();
    return true;
  });
  for (const upgrade of UPGRADES.filter(({ counter }) => counter)) {
    addRow(upgrade.counter, upgrade, () => ({ price: upgrade.price, need: FALTA.melhoria, have: upgrades.has(upgrade.id) && 'ja' }), () => upgrades.buy(upgrade.id, ledger));
  }
  addNew('engine', engine, 'Motor novo');
  addWorn('winch', winch);
  addNew('winch', winch, 'Guincho novo', () => faults.mend('winch'));
  // Carpintaria: conserta-se um casco todo, ou só o que o dinheiro do dono dá.
  for (const hull of HULLS) {
    addRow('wood', { id: hull.id, name: `Consertar ${hull.name}`, of: hull.id }, () => {
      const offer = hulls.offer(hull, ledger.cash);
      return offer ? { price: offer.price, need: FALTA.casco * (100 - hulls.left(hull.id)) } : { price: hulls.least(hull), need: 0, have: 'casco' };
    }, () => hulls.mend(hull, ledger));
  }
  for (const boat of BOATS) {
    addRow('wood', { id: `new-${boat.id}`, name: boat.name, of: boat.id }, () => ({
      price: boat.price, need: FALTA.barcoNovo * (100 - hulls.left(boat.id)), have: hulls.isNew(boat.id) ? 'ja' : shipyard.left(boat.id) ? 'obra' : false,
    }), () => shipyard.order(boat, ledger));
  }

  function refresh() {
    reply.textContent = said ? `${job.rapa.owner}: “${said.words}”` : `O dono é ${job.rapa.owner}.`;
    reply.className = said ? (said.yes ? 'yes' : 'no') : '';
    for (const { price, look } of rows) price.textContent = `${formatNumber(look().price)} Kz`;
  }

  function show(counter) {
    said = null;
    for (const id of COUNTERS) $(`shop-${id}`).setAttribute('aria-pressed', String(id === counter));
    $('shop-lights').hidden = !job.rapa.cubas.length; // as luzes são das cubas
    for (const row of rows) row.row.hidden = row.counter !== counter || !row.exists();
    refresh();
    // A lista mostra só linhas inteiras: o resto vê-se a correr com o dedo.
    list.style.maxHeight = '';
    const row = list.querySelector('li:not([hidden])');
    const gap = parseFloat(getComputedStyle(list).rowGap);
    const step = row.offsetHeight + gap;
    list.style.maxHeight = `${Math.floor((list.clientHeight + gap) / step) * step - gap}px`;
    list.scrollTop = 0;
    shade();
  }

  for (const id of COUNTERS) $(`shop-${id}`).addEventListener('click', () => show(id));
  $('shop-close').addEventListener('click', () => dialog.close());
  $('day-shop').addEventListener('click', () => {
    dialog.showModal();
    show(COUNTERS[0]);
  });
}
