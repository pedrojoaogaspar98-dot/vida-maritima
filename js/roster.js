// Tripulação da rapa toda (arte, dourado e chatas da luz): quantos são, quantos vão em cada função e o que isso muda na faina.
// Quem decide o número é o jogo: a produção recente do mestre, a fama dele e o estado da embarcação.
import { safeNumber } from './save.js';

// ---- NÚMEROS PARA AFINAR ----
export const TRIPULACAO_MIN = 15;
export const TRIPULACAO_MAX = 25;
export const PASSO_POR_SAIDA = 1;      // homens que entram ou saem, no máximo, de uma saída para a outra
export const PESO_PRODUCAO = 0.8;      // quanto conta cada coisa, de 0 a 1: as três somam 1
export const PESO_FAMA = 0.1;
export const PESO_ESTADO = 0.1;
export const PRODUCAO_CHEIA = 100;     // caixas por saída, em média, que já é pescar muito
export const MEMORIA_PRODUCAO = 0.35;  // quanto pesa a última saída na média: mais alto, esquece mais depressa
export const FAMA_CHEIA = 3;           // nome feito
export const ESTADO_CHEIO = 3;         // embarcação nova
// Total a partir do qual a função ganha mais um homem; o mesmo total duas vezes, mais dois. O que não está aqui vai para os marinheiros na rede.
export const PASSAGENS = {
  rings: [18],        // arguleiro: passa a 2 com 18 homens ao todo
  chata: [20, 20],    // chateiro: 2, um em cada chata; com 20 passam logo a 4, dois em cada, nunca 3
  stern: [21],        // popeiro
  engine: [22],       // contramestre
  winch: [23],        // guincheiro
  boatman: [24],      // lancheiro
};
// -----------------------------

/** As funções, pela ordem em que se mostram. least: quantos são com pouca gente. */
export const POSTS = [
  { id: 'master', name: 'Mestre', least: 1 },
  { id: 'engine', name: 'Contramestre', least: 1 },
  { id: 'rings', name: 'Arguleiro', least: 1 },
  { id: 'boatman', name: 'Lancheiro', least: 1 },
  { id: 'winch', name: 'Guincheiro', least: 1 },
  { id: 'stern', name: 'Popeiro', least: 1 },
  { id: 'chata', name: 'Chateiro', least: 2 },
  { id: 'net', name: 'Marinheiros na rede' },
];

const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
const inRange = (n) => clamp(Math.round(n), TRIPULACAO_MIN, TRIPULACAO_MAX);

/** Quantos vão em cada função, com este total. A soma é sempre o total. */
export function crewFor(total) {
  const counts = {};
  let left = total;
  for (const { id, least } of POSTS) {
    if (id !== 'net') left -= counts[id] = least + (PASSAGENS[id] ?? []).filter((from) => total >= from).length;
  }
  return { ...counts, net: left };
}

/** O total que a rapa pede. caught: caixas por saída, em média; fame e condition: de 0 a 3. */
export function crewWanted({ caught, fame, condition }) {
  const pull = PESO_PRODUCAO * clamp(caught / PRODUCAO_CHEIA, 0, 1) + PESO_FAMA * clamp(fame / FAMA_CHEIA, 0, 1) + PESO_ESTADO * clamp(condition / ESTADO_CHEIO, 0, 1);
  return inRange(TRIPULACAO_MIN + (TRIPULACAO_MAX - TRIPULACAO_MIN) * pull);
}

const LEAST = crewFor(TRIPULACAO_MIN).net;                    // na rede, com pouca gente: a faina normal
const SPAN = Math.max(1, crewFor(TRIPULACAO_MAX).net - LEAST); // e quantos mais, com a tripulação cheia

/** improve(efeitos): o que o material comprado acrescenta. standing(): { fame, condition } de agora. */
export function createRoster(improve = (effects) => effects, standing = () => ({ fame: 0, condition: 0 })) {
  let size = TRIPULACAO_MIN;
  let caught = 0;    // caixas por saída, em média
  let today = 0;     // caixas apanhadas nesta saída
  let out = false;   // já se saiu hoje
  let grounded = []; // de castigo em terra: dias que faltam a cada um, depois de hoje
  const total = () => Math.max(TRIPULACAO_MIN, size - grounded.length);
  const counts = () => crewFor(total());
  const second = (id) => counts()[id] > 1;
  return {
    get counts() { return counts(); },
    get total() { return total(); },
    /** Saiu-se ao mar com esta gente. */
    sail() { out = true; },
    /** Acabou um lanço, com estas caixas. */
    lance(boxes) { today += boxes; },
    /** Alguém fica de castigo: não vai ao mar nem entra na divisão das contas. Devolve a função que perde um homem, ou null se já se está no mínimo. */
    punish(days) {
      if (total() === TRIPULACAO_MIN) return null;
      const before = counts();
      grounded.push(days);
      const after = counts();
      return POSTS.find(({ id }) => after[id] < before[id]).name.toLowerCase();
    },
    /** Passou um dia. Se se saiu ao mar, a tripulação chega-se devagar à que a rapa pede agora. */
    nextDay() {
      grounded = grounded.map((left) => left - 1).filter((left) => left >= 0);
      if (!out) return;
      caught += (today - caught) * MEMORIA_PRODUCAO;
      size += clamp(crewWanted({ caught, ...standing() }) - size, -PASSO_POR_SAIDA, PASSO_POR_SAIDA);
      today = 0;
      out = false;
    },
    get state() { return { size, caught, today, out, grounded: [...grounded] }; },
    restore(saved) {
      // Nos jogos antigos só se guardava a gente da arte: faltam os 4 do dourado e os 4 das cubas.
      const old = saved?.counts ? Object.values(saved.counts).reduce((sum, n) => sum + (Number(n) || 0), 8) : TRIPULACAO_MIN;
      size = inRange(safeNumber(saved?.size, 0, 1000, old));
      caught = safeNumber(saved?.caught, 0, 1e6, 0);
      today = safeNumber(saved?.today, 0, 1e6, 0);
      out = saved?.out === true;
      grounded = (Array.isArray(saved?.grounded) ? saved.grounded : []).map((man) => Number(man?.left ?? man)).filter((left) => Number.isFinite(left) && left >= 0);
    },
    /** Quantos alam a rede à mão. */
    get haulers() { return counts().net + counts().rings; },
    /** Rapidez a coser a rede: 1 com o mínimo de homens nela. */
    get hands() { return counts().net / LEAST; },
    /** O que a tripulação muda na faina. */
    get effects() {
      const more = (counts().net - LEAST) / SPAN; // 0 com o mínimo na rede, 1 com todos
      return improve({
        haulTime: 26 - 6 * more,              // s a alar até o peixe ficar no saco
        tidyTime: 17 - 4 * more,              // s a arrumar o convés todo
        tear: 0.25 - 0.13 * more,             // parte do peixe que se perde se rasgar pano na alagem
        purseTime: second('rings') ? 10 : 12, // s a puxar cada ponta do cabo de fechar
        response: second('engine') ? 1.4 : 1, // rapidez do leme e do motor
        grip: second('stern') ? 0.8 : 1,      // quanto a ponta da rede anda com a corrente
        careful: second('rings') ? 0.5 : 1,   // quanto o arguleiro se engana (ver ringman.js)
        clumsy: second('stern') ? 0.6 : 1,    // quanto a boia escapa ao homem da popa (ver pickup.js)
        foul: second('stern') ? 2 : 2.7,      // m da própria rede: mais perto vai à hélice
        risks: {                              // quanto pesa o risco de cada falha (ver mishaps.js)
          argolas: second('rings') ? 0.5 : 1,
          amurada: second('stern') ? 0.5 : 1,
          ponta: second('stern') ? 0.5 : 1,
        },
      });
    },
  };
}
