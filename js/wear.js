// Uma máquina da arte feita de peças que se gastam com as saídas ao mar (ver engine.js e winchparts.js). Gasta, uma peça nunca a pára.
import { safeNumber } from './save.js';

const TIRED = 0.5; // parte da vida a partir da qual já se pode trocar

/** parts: { id, name, short, price, lasts, ... }, com lasts em saídas ao mar. price: Kz da máquina nova. name: como se chama nas notícias. */
export function createWear({ name, parts, price }, saved) {
  const used = Object.fromEntries(parts.map(({ id }) => [id, Math.floor(safeNumber(saved?.[id], 0, 1e4, 0))]));
  const worn = ({ id, lasts }) => used[id] >= lasts;
  const pay = (cost, ledger) => {
    if (ledger.cash < cost) return false;
    ledger.ownerPays(cost);
    return true;
  };
  return {
    parts,
    price,
    /** Acabou uma saída ao mar. */
    wear() { for (const { id } of parts) used[id] += 1; },
    /** Quanto resta de uma peça, de 0 a 1. */
    left: ({ id, lasts }) => Math.max(0, 1 - used[id] / lasts),
    canChange: ({ id, lasts }) => used[id] >= lasts * TIRED,
    /** O que as peças gastas somam num efeito. */
    share: (kind) => parts.reduce((sum, part) => sum + (worn(part) ? part[kind] ?? 0 : 0), 0),
    /** Está tudo por estrear? */
    get fresh() { return parts.every(({ id }) => used[id] === 0); },
    /** O dono compra uma peça, se o dinheiro dele chega. */
    change(part, ledger) {
      if (!pay(part.price, ledger)) return false;
      used[part.id] = 0;
      return true;
    },
    /** O dono compra uma máquina nova. */
    replace(ledger) {
      if (!pay(price, ledger)) return false;
      for (const { id } of parts) used[id] = 0;
      return true;
    },
    /** Notícia para o cartão da manhã; '' se está tudo bom. */
    get news() {
      const names = parts.filter(worn).map((part) => part.short ?? part.name.toLowerCase());
      return names.length ? `${name} com peças gastas: ${names.join(', ')}.` : '';
    },
    get state() { return { ...used }; },
  };
}
