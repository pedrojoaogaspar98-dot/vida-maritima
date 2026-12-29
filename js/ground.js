// De que é feito o fundo do mar e o risco de a rede lá engatar. Areia perto da praia; mais fora, areia com manchas de pedra; muito fundo, lodo.
// O fundo é sempre o mesmo: quem o conhece sabe onde não deve arrear. Lê-se na sonda.
import { here } from './bases.js';
import { NET_HEIGHT } from './reach.js';
import { seabedAt } from './shoal.js';

export const [MUD, SAND, MIXED, ROCK] = [0, 1, 2, 3];
const BEACH = -215;   // x: daqui para a praia é só areia
const MUDDY = 42;     // m de fundura: daqui para baixo, sem pedra, é lodo
const EDGE = 0.13;    // largura da faixa de areia com pedra à volta de cada mancha

// Quanto do risco da tabela conta mesmo, em cada fundo: com a tabela inteira, a rede prendia em lanços a mais.
const SHARE = [0.35, 0.35, 0.6, 0.75]; // lodo, areia, misto, pedra

// Risco por cerco: m dos chumbos ao fundo (até este valor) e, para lodo ou areia, misto e pedra, de quanto a quanto.
const RISKS = [
  [0, [0.1, 0.2], [0.45, 0.65], [0.75, 0.95]],
  [2, [0.05, 0.1], [0.2, 0.35], [0.4, 0.6]],
  [4, [0.03, 0.06], [0.08, 0.15], [0.15, 0.25]],
  [Infinity, [0.01, 0.03], [0.02, 0.05], [0.03, 0.08]],
];
const CLEAR = 12;     // m acima do fundo: já não há risco nenhum
const WORST = 0.25;   // parte da rede que conta: a que está em pior sítio
const TORN = 1.5;     // vezes, com a rede já rasgada
const HASTE = 1;      // vezes a mais, largada com toda a pressa

/** Dureza do fundo neste sítio: MUD, SAND, MIXED ou ROCK. */
export function groundAt(x, z) {
  if (x < BEACH) {
    const along = z + here.shift;
    const bumps = (Math.sin(x / 31 + 1.7 * Math.sin(along / 83)) + Math.sin(along / 36 + 1.3 * Math.sin(x / 64 + 2))) / 2;
    if (bumps > here.rock + EDGE) return ROCK;
    if (bumps > here.rock) return MIXED;
  }
  return seabedAt(x, z) > MUDDY ? MUD : SAND;
}

function riskAt({ x, z }, spared) {
  const above = seabedAt(x, z) - NET_HEIGHT;
  if (above > CLEAR) return [0, 0];
  const [, soft, mixed, rock] = RISKS.find(([to]) => above <= to);
  const ground = groundAt(x, z);
  return spared && ground < MIXED ? [0, 0] : [soft, soft, mixed, rock][ground].map((risk) => risk * SHARE[ground]);
}

/** points: por onde passam os chumbos. torn: rede já rasgada; hurry: pressa com que se largou, de 0 a 1; spared: este lanço já teve o seu azar, e só a pedra prende. Devolve { risk, depth }: depth, a fundura do pior sítio, que é onde ela agarra. */
export function snagRisk(points, { torn, hurry, spared }) {
  const worst = points.map((point) => ({ point, risk: riskAt(point, spared) })).sort((a, b) => b.risk[1] - a.risk[1]).slice(0, Math.ceil(points.length * WORST));
  const [low, high] = [0, 1].map((i) => worst.reduce((sum, { risk }) => sum + risk[i], 0) / Math.max(1, worst.length));
  const risk = (low + (high - low) * Math.random()) * (torn ? TORN : 1) * (1 + HASTE * hurry);
  const depth = worst.length ? seabedAt(worst[0].point.x, worst[0].point.z) : Infinity;
  return { risk: Math.min(0.95, risk), depth };
}
