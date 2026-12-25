// Tripulação contratada da arte: quantos vão em cada posto, o que isso muda na faina e a parte que levam nas contas.
// O mínimo de cada posto é obrigatório. O dourado tem os seus 4 e não entra aqui.

export const POSTS = [
  { id: 'master', icon: '🧭', name: 'Mestre', min: 1, max: 1, says: ['Dá o rumo'] },
  { id: 'engine', icon: '⚙️', name: 'Motor', min: 1, max: 2, says: ['Resposta normal', 'Mais rápido: +40%'] },
  { id: 'winch', icon: '🪢', name: 'Guincho', min: 1, max: 1, says: ['Puxa os cabos'] },
  { id: 'rings', icon: '⭕', name: 'Argolas', min: 1, max: 2, says: ['Fecho normal', 'Fecho mais limpo'] },
  { id: 'net', icon: '🕸️', name: 'Rede e safa', min: 6, max: 8, says: ['Alagem normal', 'Ala mais depressa', 'Ala muito depressa'] },
  { id: 'bow', icon: '👀', name: 'Proa e vigia', min: 1, max: 2, says: ['Vigia normal', 'Hélice mais segura'] },
];

const KEY = 'vida-maritima-tripulacao';
const BASE_SHARE = 40;  // % das contas para os marinheiros, com a tripulação mínima
const EXTRA_SHARE = 2;  // pontos por cada marinheiro a mais
const FEWEST = POSTS.reduce((sum, { min }) => sum + min, 0);

function load() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch { /* bloqueado ou estragado: vai a mínima */ }
  return Object.fromEntries(POSTS.map(({ id, min, max }) => {
    const n = Math.round(Number(saved?.[id]));
    return [id, n >= min && n <= max ? n : min];
  }));
}

export function createRoster() {
  const counts = load();
  const second = (id) => counts[id] > 1;
  return {
    counts,
    get total() { return Object.values(counts).reduce((sum, n) => sum + n, 0); },
    /** Percentagem das contas da faina que vai para os marinheiros. */
    get share() { return BASE_SHARE + EXTRA_SHARE * (this.total - FEWEST); },
    /** Muda um posto em um, sem sair do intervalo. */
    change(id, by) {
      const { min, max } = POSTS.find((post) => post.id === id);
      counts[id] = Math.max(min, Math.min(max, counts[id] + by));
    },
    save() {
      try { localStorage.setItem(KEY, JSON.stringify(counts)); } catch { /* fica só para esta sessão */ }
    },
    /** O que a tripulação muda na faina. */
    get effects() {
      const extra = counts.net - 6;
      return {
        haulTime: [26, 23, 20][extra],       // s a alar até o peixe ficar no saco
        tidyTime: [17, 15, 13][extra],       // s a arrumar o convés todo
        tear: [0.25, 0.18, 0.12][extra],     // parte do peixe que se perde se rasgar pano na alagem
        purseTime: second('rings') ? 10 : 12, // s a puxar cada ponta do cabo de fechar
        uneven: second('rings') ? 0.42 : 0.3, // diferença entre as pontas até o fecho entortar
        response: second('engine') ? 1.4 : 1, // rapidez do leme e do motor
        foul: second('bow') ? 2 : 2.7,        // m da própria rede: mais perto vai à hélice
        risks: {                              // quanto pesa o risco de cada falha (ver mishaps.js)
          argolas: second('rings') ? 0.5 : 1,
          amurada: second('bow') ? 0.5 : 1,
          ponta: second('bow') ? 0.5 : 1,
        },
      };
    },
  };
}
