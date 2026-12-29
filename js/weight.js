// Peso e calado: quanto cada barco afunda e aderna com o que leva, e o que isso lhe tira no andar, no leme e no combustível.
// O normal da arte é sair da boia com 11 homens, os bidões cheios e a rede seca.
import { BOX_KG } from './fish.js';

export const MAN = 75;          // kg de um homem com a roupa
const LITRE = 0.75;      // kg de um litro de gasolina
const NET = 1000;        // kg da rede seca, com boias, chumbos e argolas
const WET = 1.4;         // quanto pesa mais, molhada
const RIG = 90;          // kg do gerador e das luzes de uma cuba
const USUAL = { men: 11, fuel: 360 };
const SINK = { arte: 0.1, dourado: 0.11, cuba: 0.45 }; // m que afunda por tonelada
export const STIFF = 5000;      // kg·m de um lado para adernar 1 rad
const LEVEL = -2.1;      // m: com os 11 homens de folga ela está a direito, que o material e a areia compensam os que vão a estibordo
const SLOW = 0.1;        // por tonelada a mais: velocidade que se perde
const LAZY = 0.14;       // e resposta do motor e do leme
const HUNGRY = 0.2;      // e combustível que se gasta a mais
const LIGHTEST = -0.6;   // t: mais leve do que isto já não anda mais

/** O que o peso a mais (t) tira ao barco: 1 é o normal. */
const toll = (tons) => {
  const t = Math.max(LIGHTEST, tons);
  return { pace: 1 - SLOW * t, turn: 1 - LAZY * t, burn: 1 + HUNGRY * t };
};

/**
 * A arte. men: quantos vão a bordo; fuel: litros; net: parte da rede a bordo; wet: já foi à água;
 * water: litros de água que embarcou; port: metros de cada homem do convés para bombordo, somados.
 * Devolve sink (m), list (rad para bombordo), pace, turn e burn.
 */
export function weighArte({ men, fuel, net, wet, port, water }) {
  const kg = (men - USUAL.men) * MAN + (fuel - USUAL.fuel) * LITRE + NET * (net * (wet ? WET : 1) - 1) + water;
  return { kg, sink: (kg / 1000) * SINK.arte, list: ((port - LEVEL) * MAN) / STIFF, ...toll(kg / 1000) };
}

/** O dourado. boxes: caixas de peixe; net: parte da rede que leva. O normal dele é vazio. */
export function weighDourado({ boxes, net }) {
  const tons = (boxes * BOX_KG + net * NET * WET) / 1000;
  return { sink: tons * SINK.dourado, ...toll(tons) };
}

/** Uma cuba. sets: quantos geradores, com as luzes, leva (0, 1 ou 2). load: t de gente a mais. */
export const weighCuba = (sets, load = 0) => ({ sink: ((sets * RIG) / 1000 + load) * SINK.cuba, pace: 1 - 0.12 * sets });
