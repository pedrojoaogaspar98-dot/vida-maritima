// A fama do mestre e o respeito que os donos lhe têm: duas medidas de 0 a 100, com nome, e o que cada lanço lhes faz.
import { FAMA, LANCO, RESPEITO } from './afinar.js';

const MOST = 100;
export const keepIn = (n) => Math.max(0, Math.min(MOST, Math.round(n * 10) / 10));
const nameOf = (names, value) => names.reduce((at, name, i) => (value >= name.desde ? i : at), 0);

/** Em que nome vai a fama: 0, 1, 2 ou 3. */
export const fameLevel = (fame) => nameOf(FAMA.nomes, fame);
export const fameName = (fame) => FAMA.nomes[fameLevel(fame)].nome;
export const respectName = (respect) => RESPEITO.nomes[nameOf(RESPEITO.nomes, respect)].nome;

/** Como correu um lanço, para a cuba que se tem: 'bom', 'normal' ou 'fraco'. */
export function gradeOf(boxes, cuba) {
  const share = boxes / cuba;
  return share >= LANCO.bom ? 'bom' : share > LANCO.fraco ? 'normal' : 'fraco';
}

/** O que um lanço dá ou tira: { fame, respect }. harmed: rasgou-se a rede ou avariou-se o guincho. */
export function worthOf(boxes, cuba, harmed) {
  const grade = gradeOf(boxes, cuba);
  const [least, most] = FAMA.sobeLanceBom;
  const over = Math.min(1, (boxes / cuba - LANCO.bom) / (1 - LANCO.bom));
  const fame = { bom: least + (most - least) * over, normal: FAMA.sobeLanceNormal, fraco: FAMA.sobeLanceFraco }[grade];
  const respect = { bom: RESPEITO.sobeLanceBom, normal: RESPEITO.sobeLanceNormal, fraco: -RESPEITO.desceLanceFraco }[grade];
  return { fame: fame - (harmed ? FAMA.desceEstrago : 0), respect: respect - (harmed ? RESPEITO.desceEstrago : 0) };
}
