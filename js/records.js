// Os registos do jogador: os contadores que se veem na Carreira. Contam desde o princípio do jogo e guardam-se com ele (ver save.js, em records).
import { safeNumber } from './save.js';

export const LANCOS_MINIMOS = 3; // lanços com peixe a partir dos quais já se diz onde se rende mais

const NONE = 'Ainda sem registo';
/** De cada maneira de contar as caixas: as opções e o que se diz da que rende mais. */
const WAYS = {
  period: { day: 'Rendes mais de dia', night: 'Rendes mais de noite' },
  found: { sonar: 'Encontras mais pela sonda', light: 'Encontras mais pela luz', eye: 'Encontras mais a olho' },
  course: { south: 'Rendes mais para sul', north: 'Rendes mais para norte' },
};
const COUNTS = ['lances', 'boxes', 'good', 'full', 'dragged', 'streak', 'bestStreak', 'failed', 'failing', 'worstFailing', 'today'];

/** saved: o que se guardou. */
export function createRecords(saved) {
  const count = (n) => Math.floor(safeNumber(n, 0, 1e9, 0));
  const kept = Object.fromEntries(COUNTS.map((id) => [id, count(saved?.[id])]));
  const by = Object.fromEntries(Object.entries(WAYS).map(([way, words]) => [way, Object.fromEntries(Object.keys(words).map((id) => [id, count(saved?.by?.[way]?.[id])]))]));
  let out = saved?.out === true; // já se saiu hoje para o mar
  const owners = Array.isArray(saved?.owners) ? saved.owners.filter((name) => typeof name === 'string') : [];

  /** A que rende mais em caixas; com empate ou pouco registo, nada se diz. */
  function best(way) {
    const [first, second] = Object.entries(by[way]).sort((a, b) => b[1] - a[1]);
    return kept.good < LANCOS_MINIMOS || first[1] === second[1] ? NONE : WAYS[way][first[0]];
  }

  return {
    /** Largou-se a boia: conta como dia de saída. */
    sail() { out = true; },
    /** Acabou um lanço. boxes: caixas trazidas; night: saída da noite; found: 'sonar', 'light' ou 'eye'; south: foi para sul da boia. */
    lance({ boxes, night, found, south }) {
      kept.lances += 1;
      if (!(boxes > 0)) return;
      kept.good += 1;
      kept.boxes += boxes;
      kept.today += boxes;
      by.period[night ? 'night' : 'day'] += boxes;
      if (found in by.found) by.found[found] += boxes;
      by.course[south ? 'south' : 'north'] += boxes;
    },
    /** A cuba ou o dourado chegou ao limite de caixas. */
    fill() { kept.full += 1; },
    /** O saco ficou cheio, a arrastar. */
    drag() { kept.dragged += 1; },
    /** Passou a trabalhar para este dono. */
    hire(owner) { if (owners.at(-1) !== owner) owners.push(owner); },
    /** Acabou o dia. Sem se ter saído, não conta nem quebra nada. */
    endDay() {
      if (!out) return;
      if (kept.today > 0) {
        kept.streak += 1;
        kept.failing = 0;
      } else {
        kept.failed += 1;
        kept.failing += 1;
        kept.streak = 0;
      }
      kept.bestStreak = Math.max(kept.bestStreak, kept.streak);
      kept.worstFailing = Math.max(kept.worstFailing, kept.failing);
      kept.today = 0;
      out = false;
    },
    /** O que se mostra: secções com linhas de nome e valor. */
    get sections() {
      return [
        ['Feitos', [
          ['Vezes que encheu a cuba', kept.full],
          ['Vezes que arrastou pejada', kept.dragged],
          ['Lanços', kept.lances],
          ['Caixas apanhadas', kept.boxes],
          ['Rapas onde trabalhou', owners.join(', ') || NONE],
        ]],
        ['Sequência', [
          ['Dias seguidos a vir com peixe', kept.streak],
          ['Maior sequência com peixe', kept.bestStreak],
          ['Dias de falha', kept.failed],
          ['Pior sequência de falhas', kept.worstFailing],
        ]],
        ['Como pescas', [
          ['Período', best('period')],
          ['Como encontras o peixe', best('found')],
          ['Rumo', best('course')],
        ]],
      ];
    },
    get state() { return { ...kept, by: structuredClone(by), out, owners: [...owners] }; },
  };
}
