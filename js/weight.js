// Peso e calado: quanto cada barco afunda e aderna com o que leva, e o que isso lhe tira no andar, no leme e no combustível.
// O normal da arte é sair da boia com 11 homens, os bidões cheios e a rede seca.
import { BOX_KG } from './fish.js';

export const MAN = 75;          // kg de um homem com a roupa
const LITRE = 0.75;      // kg de um litro de gasolina
const NET = 1000;        // kg da rede seca, com boias, chumbos e argolas
const WET = 1.4;         // quanto pesa mais, molhada
const RIG = 90;          // kg do gerador e das luzes de uma cuba
const USUAL = { men: 11, fuel: 360 };
const SINK = { arte: 0.1, dourado: 0.2, cuba: 0.45 }; // m que afunda por tonelada
const CUBA_FULL = 1.25;  // t que a cuba cheia de peixe parece levar: a borda fica quase rente à água, sem a deixar entrar
/** O casco da cuba, face ao da arte: mais estreito do que ela e do que o dourado, baixo e com pouco mais de meio comprimento (4,9 por 1,8 m, 0,9 de alto). float: altura a que flutua vazia, nas medidas do casco. */
export const CUBA = { wide: 0.64, high: 0.52, long: 0.56, float: 0.34 };
const CUBA_SLOW = 0.4;   // parte da ginga que perde, cheia
const TOWED = 0.55;      // o que custa a rebocar cada tonelada de peixe, face a levá-la dentro
const BOW = 1.15;        // m do meio da arte ao peixe que leva na proa
const STIFF_LONG = 12000; // kg·m de um lado para mergulhar 1 rad a proa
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
 * water: litros de água que embarcou; bow: caixas de peixe na proa; towed: caixas que vão nas cubas a reboque dela; port: metros de cada homem do convés para bombordo, somados.
 * Devolve sink (m), list (rad para bombordo), trim (rad que a proa mergulha), pace, turn e burn.
 */
export function weighArte({ men, fuel, net, wet, port, water, bow = 0, towed = 0 }) {
  const kg = (men - USUAL.men) * MAN + (fuel - USUAL.fuel) * LITRE + NET * (net * (wet ? WET : 1) - 1) + water + bow * BOX_KG;
  return { kg, sink: (kg / 1000) * SINK.arte, list: ((port - LEVEL) * MAN) / STIFF, trim: (bow * BOX_KG * BOW) / STIFF_LONG, ...toll((kg + towed * BOX_KG * TOWED) / 1000) };
}

/** O dourado. boxes: caixas de peixe; net: parte da rede que leva. O normal dele é vazio. */
export function weighDourado({ boxes, net }) {
  const tons = (boxes * BOX_KG + net * NET * WET) / 1000;
  return { sink: tons * SINK.dourado, ...toll(tons) };
}

/** Uma cuba. sets: quantos geradores, com as luzes, leva (0, 1 ou 2). load: t de gente a mais. fish: parte cheia de peixe, de 0 a 1. */
export const weighCuba = (sets, load = 0, fish = 0) => ({ sink: ((sets * RIG) / 1000 + load + fish * CUBA_FULL) * SINK.cuba, pace: (1 - 0.12 * sets) * (1 - CUBA_SLOW * fish) });

/** Um barco a assentar no peso novo: desce ou sobe, passa um pouco e volta. state: { at, v }. Devolve onde está. */
export function settleTo(state, target, dt) {
  const step = Math.min(dt, 0.05);
  state.v += ((target - state.at) * 9 - state.v * 3) * step;
  state.at += state.v * step;
  return state.at;
}
