// Pedir ao dono: se ele aceita, e o que responde quando não. A chance sai toda de chanceOfYes; os números estão em afinar.js.
import { PEDIDOS, RESPEITO } from './afinar.js';

const clamp01 = (n) => Math.max(0, Math.min(1, n));
const REPLIES = {
  sim: ['Está bem, compra-se.', 'Tens razão, faz falta.', 'Vai lá buscar.'],
  caro: ['É caro demais.', 'Isso é muito dinheiro agora.'],
  serve: ['O que lá está ainda serve.', 'Ainda dá para trabalhar assim.'],
  peixe: ['Primeiro traz peixe.', 'Traz peixe e depois falamos.'],
  dinheiro: ['Agora não tenho. Primeiro traz peixe.'],
  ja: ['Isso já temos.', 'Já há isso a bordo.'],
  obra: ['Já está a ser feito.'],
  casco: ['O casco ainda está bom.'],
  insistir: ['Já te disse que não.', 'Outra vez? Não insistas.'],
};

/** Quanto pesa um preço, de 0 (barato) a 1 (muito caro). */
export const weightOf = (price) => clamp01(Math.log(Math.max(price, 1) / PEDIDOS.precoBarato) / Math.log(PEDIDOS.precoCaro / PEDIDOS.precoBarato));

/** A chance de o dono aceitar, de 0 a 1. fame e respect: de 0 a 100. need: a falta que a coisa faz, de 0 a 1. price: Kz. */
export function chanceOfYes({ fame, respect, need, price }) {
  const chance = PEDIDOS.base + (PEDIDOS.fama * fame) / 100 + (PEDIDOS.respeito * respect) / 100 + PEDIDOS.falta * clamp01(need) - PEDIDOS.preco * weightOf(price);
  return Math.max(PEDIDOS.minimo, Math.min(PEDIDOS.maximo, chance));
}

/** Porque é que recusa: 'dinheiro', 'caro', 'serve' ou 'peixe'. cash: Kz que ele tem para o barco. */
export function reasonFor({ need, price, cash }) {
  if (cash < price) return 'dinheiro';
  if (weightOf(price) >= PEDIDOS.caroDemais) return 'caro';
  return need < PEDIDOS.aindaServe ? 'serve' : 'peixe';
}

/** O respeito que se gasta quando ele aceita. */
export function creditFor(price) {
  const [least, most] = RESPEITO.descePedidoAceite;
  return least + (most - least) * weightOf(price);
}

export const reply = (reason, random = Math.random) => REPLIES[reason][Math.floor(random() * REPLIES[reason].length)];
