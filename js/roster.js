// Tripulação contratada da arte: quantos vão em cada posto, o que isso muda na faina e a parte que levam nas contas.
// O mínimo de cada posto é obrigatório.

export const POSTS = [
  { id: 'master', icon: '🧭', name: 'Mestre', min: 1, max: 1, says: ['Dá o rumo'] },
  { id: 'engine', icon: '⚙️', name: 'Motor', who: 'do motor', min: 1, max: 2, says: ['Resposta normal', 'Mais rápido: +40%'] },
  { id: 'winch', icon: '🪢', name: 'Guincho', min: 1, max: 1, says: ['Puxa os cabos'] },
  { id: 'rings', icon: '⭕', name: 'Argolas', who: 'das argolas', min: 1, max: 2, says: ['Fecho normal', 'Fecho mais limpo'] },
  { id: 'net', icon: '🕸️', name: 'Rede e safa', who: 'da rede', min: 6, max: 8, says: ['Alagem normal', 'Ala mais depressa', 'Ala muito depressa'] },
  { id: 'bow', icon: '👀', name: 'Proa e vigia', who: 'da vigia', min: 1, max: 2, says: ['Vigia normal', 'Hélice mais segura'] },
];

const KEY = 'vida-maritima-tripulacao';
export const CREW_SHARE = 40; // % da venda para os marinheiros: arte, dourado e cubas, sejam quantos forem
const OFFICERS = 20;          // % da parte dos marinheiros: mestre, contramestre e arguleiros
const MASTER = 35;            // % da parte dos oficiais: o mestre, que é o jogador

function load() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch { /* bloqueado ou estragado: vai a mínima */ }
  return Object.fromEntries(POSTS.map(({ id, min, max }) => {
    const n = Math.round(Number(saved?.[id]));
    return [id, n >= min && n <= max ? n : min];
  }));
}

/** improve(efeitos): o que o material comprado acrescenta. */
export function createRoster(improve = (effects) => effects) {
  const counts = load();
  const second = (id) => counts[id] > 1;
  let grounded = []; // de castigo em terra: { id, left: dias depois de hoje }
  const away = (id) => grounded.filter((man) => man.id === id).length;
  const most = ({ id, max }) => max - away(id);
  return {
    counts,
    get total() { return Object.values(counts).reduce((sum, n) => sum + n, 0); },
    /**
     * De uma venda, em Kz: a parte do mestre, dentro dos 40% dos marinheiros, é a única que entra na conta do
     * jogador. O resto divide-se por dentro, sem se mostrar.
     */
    masterShare: (sale) => Math.round((sale * CREW_SHARE * OFFICERS * MASTER) / 1e6),
    /** Muda um posto em um, sem sair do intervalo. */
    change(id, by) {
      const post = POSTS.find((p) => p.id === id);
      counts[id] = Math.max(post.min, Math.min(most(post), counts[id] + by));
    },
    most,
    away,
    /** Quem está de castigo: não vai ao mar nem entra na divisão das contas. */
    get grounded() { return grounded; },
    /** Castiga alguém, sem deixar nenhum posto abaixo do mínimo. Devolve quem foi, ou null se não há folga. */
    punish(days) {
      const spare = POSTS.filter(({ id, min }) => counts[id] > min);
      if (!spare.length) return null;
      const { id, who } = spare[Math.floor(Math.random() * spare.length)];
      counts[id] -= 1;
      grounded.push({ id, who, left: days });
      return who;
    },
    /** Passou um dia: quem acabou o castigo volta ao seu posto. Devolve quem voltou. */
    nextDay() {
      for (const man of grounded) man.left -= 1;
      const back = grounded.filter(({ left }) => left < 0);
      grounded = grounded.filter(({ left }) => left >= 0);
      for (const { id } of back) this.change(id, 1);
      return back;
    },
    /** Quem vai em cada posto e quem está de castigo. */
    get state() { return { counts, grounded }; },
    restore(saved) {
      grounded = (Array.isArray(saved?.grounded) ? saved.grounded : [])
        .filter((man) => Number.isFinite(man?.left) && POSTS.some(({ id, min, max }) => id === man.id && max > min))
        .map(({ id, left }) => ({ id, left, who: POSTS.find((post) => post.id === id).who }));
      for (const post of POSTS) counts[post.id] = Math.max(post.min, Math.min(most(post), Math.round(Number(saved?.counts?.[post.id])) || post.min));
    },
    save() {
      try { localStorage.setItem(KEY, JSON.stringify(counts)); } catch { /* fica só para esta sessão */ }
    },
    /** O que a tripulação muda na faina. */
    get effects() {
      const extra = counts.net - 6;
      return improve({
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
      });
    },
  };
}
