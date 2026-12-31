// A venda na praia: quem veio, conforme a hora e o peixe de que se deu notícia por telefone, a que preço se fecha e quem leva o quê.
// Decide-se tudo de uma vez, quando a cena começa. O jogador não entra em nada disto.
import { BOX_KG, SPECIES } from './fish.js';

const clamp01 = (n) => Math.max(0, Math.min(1, n));
const mix = (a, b, k) => a + (b - a) * k;
const round = (n, step) => Math.round(n / step) * step;
const whole = (from, to, random) => Math.floor(mix(from, to + 1, random()));

/** Gente na praia a cada hora do dia, de 0 a 1, sem ninguém a chamar: [hora, parte]. */
const HOURS = [[0, 0.12], [4, 0.25], [5.5, 0.6], [7, 1], [10, 0.9], [13, 0.5], [16, 0.85], [18.5, 0.75], [21, 0.35], [24, 0.12]];
const CALLED = { boxes: 80, brings: 0.6 };  // caixas para a chamada mexer com toda a gente, e parte dos que faltavam que ela traz
const PEOPLE = [5, 14];                     // clientes na meia-lua, da mais pequena à cheia
export const FULL = 0.62;                   // daqui para cima, a meia-lua está cheia
export const THIN = 0.38;                   // daqui para baixo, está pequena
const TIRED = 6;                            // horas fora de água a partir das quais o peixe chega cansado
const PRIZED = ['grande', 'caxuxu', 'pescada', 'corvina', 'garoupa', 'choco', 'peixao'];
// Onde fica o preço, dentro do intervalo de cada espécie (de 0 a 1).
const PRICE = { base: 0.52, crowd: 0.5, prized: 0.14, small: -0.12, tired: -0.25, luck: 0.15 };
const BASIN = [1, 20];                      // caixas que leva uma peixeira
const CAR = 15;                             // caixas, no mínimo, que leva um carro
const LADIES = 4;                           // peixeiras que compram, no máximo

/** Quantos ficam na fila da frente da meia-lua. */
export const frontOf = (people) => Math.ceil(people * (people > 7 ? 0.55 : 1));
/** Peixeiras que podem comprar: senhoras da frente (em cada três pessoas, duas são senhoras), com outra livre para as ajudar. */
const ladiesOf = (people) => {
  const among = (n) => n - Math.floor(n / 3);
  return Math.min(LADIES, among(frontOf(people)), among(people) - 1);
};

/** Quanta gente há a esta hora, de 0 a 1, com esta quantidade anunciada. */
export function crowdAt(hour, boxes) {
  const h = hour % 24;
  const next = HOURS.findIndex(([at]) => at >= h && at > 0);
  const [[from, few], [to, many]] = [HOURS[next - 1], HOURS[next]];
  const usual = mix(few, many, (h - from) / (to - from));
  const call = clamp01(boxes / CALLED.boxes);
  return clamp01(usual * (0.75 + 0.25 * call) + (1 - usual) * CALLED.brings * call);
}

/** Reparte n caixas por estas pessoas, cada uma com pelo menos uma e no máximo most. */
function share(n, people, most, random) {
  const parts = Array(people).fill(1);
  const wants = parts.map(() => 0.3 + random());
  for (let left = n - people; left > 0; left -= 1) {
    let best = -1;
    parts.forEach((part, i) => { if (part < most && (best < 0 || part / wants[i] < parts[best] / wants[best])) best = i; });
    parts[best] += 1;
  }
  return parts;
}

/** Quem leva quantas: primeiro as peixeiras, depois os carros, que levam mais. */
function shareOut(total, people, crowd, random) {
  let cars = total < CAR ? 0 : total < 20 ? Number(random() < 0.4) : total >= 70 && random() < crowd ? 2 : 1;
  let toCars = cars ? Math.max(CAR * cars, Math.round(total * (cars === 2 ? mix(0.65, 0.85, random()) : mix(0.5, 0.75, random())))) : 0;
  const most = ladiesOf(people - cars);
  toCars = Math.max(toCars, cars ? total - most * BASIN[1] : 0);
  if (toCars >= total) [cars, toCars] = [1, total];
  if (cars === 2 && toCars < 2 * CAR) cars = 1;
  const rest = total - toCars;
  const ladies = rest ? Math.max(Math.ceil(rest / BASIN[1]), Math.min(most, rest, Math.ceil(rest / whole(4, 12, random)))) : 0;
  const first = cars === 2 ? Math.max(CAR, Math.min(toCars - CAR, Math.round(toCars * mix(0.5, 0.65, random())))) : toCars;
  return [
    ...share(rest, ladies, BASIN[1], random).map((boxes) => ({ car: false, boxes })),
    ...(cars ? [{ car: true, boxes: first }] : []),
    ...(cars === 2 ? [{ car: true, boxes: toCars - first }] : []),
  ];
}

/**
 * boxes: caixas de cada espécie; hour: a que se chega; age: horas que o peixe tem fora de água.
 * Devolve crowd (0 a 1), people, tired, main (a espécie que mais vem), talk (como corre a conversa) e agreed (Kz por caixa), deals ([{ car, boxes }]) e total (Kz).
 */
export function openMarket({ boxes, hour, age }, random = Math.random) {
  const here = SPECIES.filter(({ id }) => boxes[id] > 0).sort((a, b) => boxes[b.id] - boxes[a.id]);
  const [main] = here;
  const total = here.reduce((sum, { id }) => sum + boxes[id], 0);
  const crowd = crowdAt(hour, total);
  const people = Math.round(mix(...PEOPLE, crowd));
  const tired = age >= TIRED;
  const prized = PRIZED.includes(main.id);
  const talk = main.dryOnly || tired ? 'queda' : crowd < THIN ? 'fraca' : prized ? 'disputa' : 'normal';
  const k = clamp01(PRICE.base + PRICE.crowd * (crowd - 0.5) + (prized ? PRICE.prized : main.dryOnly ? PRICE.small : 0) + (tired ? PRICE.tired : 0) + PRICE.luck * (random() * 2 - 1));
  /** Kz por caixa desta espécie, com o que se acordou. */
  const priceOf = ({ price: [low, high], perKg }) => (perKg ? round(mix(low, high, k), 50) * BOX_KG : round(mix(low, high, k), 500));
  // Um preço só por caixa: com espécies misturadas, vale a média das caixas que vêm.
  const agreed = round(here.reduce((sum, species) => sum + boxes[species.id] * priceOf(species), 0) / total, 500);
  return {
    crowd, people, tired, main, talk, agreed,
    deals: shareOut(total, people, crowd, random),
    total: agreed * total,
  };
}
