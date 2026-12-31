// A patrulha de dia: quando é que o cardume se mostra, quanto se lê do mar conforme o andamento, e a zona de que se fala na praia.
// Só contas e números. Nada disto se diz ao jogador: quem vai devagar e atento vê, quem vai distraído passa ao lado. De noite, só o ritmo com que a água ferve (ver methods.js).

// ===== VALORES PARA AFINAR =====
/** Como o cardume se mostra, em s: sossego, só com sinais fracos; junta, as aves a juntar antes de a água ferver; ferve, pequena e breve; fica, as aves ainda por lá. */
export const RITMO = { sossego: [12, 28], junta: [5, 8], ferve: [3, 6], fica: [3, 5] };
/** A fervura grande e clara. parte: das vezes que ferve; dura: s. */
export const CLARA = { parte: 0.08, dura: [9, 14] };
/** Tamanho e força da fervura pequena, em parte da grande. */
export const PEQUENA = { tamanho: 0.45, forca: 0.6 };
/** O mesmo depois de a sonda dar com ele: vê-se sempre um pouco, para se poder cercar. */
export const CONFIRMADO = { tamanho: 0.7, forca: 0.45 };
/** Quanto se lê do mar e da sonda. bem e mal: nós até onde se lê tudo e a partir dos quais se lê o mínimo; resto: esse mínimo; pressa: por segundo, a mudar. */
export const LEITURA = { bem: 4.5, mal: 12, resto: 0.3, pressa: 0.5 };
/** A zona do rumor, em milhas. erro: quanto o meio dela foge do que se conta; anda: milhas por hora que se desloca; cheia e fim: até onde há o peixe do costume e onde já só há o resto; largo: rad para cada lado, no pesqueiro. */
export const ZONA = { erro: 1.2, anda: 0.3, cheia: 2.5, fim: 5.5, resto: 0.4, largo: 0.4 };
// ===============================

const KNOT = 1.943844;
const clamp01 = (n) => Math.max(0, Math.min(1, n));
const mix = (a, b, k) => a + (b - a) * k;
const between = ([from, to]) => from + (to - from) * Math.random();

/** Quanto se lê do mar a este andamento, em m/s: de LEITURA.resto a 1. */
export const readAt = (speed) => mix(1, LEITURA.resto, clamp01((Math.abs(speed) * KNOT - LEITURA.bem) / (LEITURA.mal - LEITURA.bem)));

/** O cardume a mostrar-se e a sumir. boil: força da fervura; size: tamanho dela; birds: quanto as aves se juntam e mergulham; todos de 0 a 1. */
export function createShowing() {
  const ORDER = ['sossego', 'junta', 'ferve', 'fica'];
  let pace = RITMO;
  let at = 0;
  let left = between(RITMO.sossego) * Math.random();
  let clear = false;
  const showing = {
    boil: 0,
    size: PEQUENA.tamanho,
    birds: 0,
    /** Outro cardume, com o seu ritmo. */
    reset() {
      at = 0;
      left = between(pace.sossego) * Math.random();
      showing.boil = showing.birds = 0;
    },
    /** ritmo: o de dia ou o do escuro (ver methods.js), onde nunca ferve em grande. */
    update(dt, ritmo = RITMO) {
      if (ritmo !== pace) {
        pace = ritmo;
        at = 0;
        left = between(pace.sossego) * Math.random();
      }
      left -= dt;
      if (left <= 0) {
        at = (at + 1) % ORDER.length;
        if (ORDER[at] === 'junta') clear = pace === RITMO && Math.random() < CLARA.parte;
        left = between(ORDER[at] === 'ferve' && clear ? CLARA.dura : pace[ORDER[at]]);
      }
      const name = ORDER[at];
      const want = name === 'ferve' ? (clear ? 1 : PEQUENA.forca) : 0;
      if (name === 'ferve') showing.size = clear ? 1 : PEQUENA.tamanho;
      showing.boil += Math.max(-dt / 1.2, Math.min(dt / 0.8, want - showing.boil));
      showing.birds = name === 'sossego' ? 0 : 1;
    },
  };
  return showing;
}

/** O meio da zona a esta hora, em milhas a leste (x) e a norte (z) da boia. seed: a do dia; course: rumo do rumor, de 0 (norte) a 8 (sul) pelo oeste; hour: horas do relógio. */
export function zoneOf({ seed, course, miles, hour }) {
  const pick = (n) => { const r = Math.sin(seed * 9187.3 + n * 78.233) * 43758.5453; return r - Math.floor(r); };
  const [off, to] = [2 * Math.PI * pick(1), 2 * Math.PI * pick(2)];
  const far = ZONA.erro * Math.sqrt(pick(3));
  const gone = ZONA.anda * Math.max(0, hour - 6);
  const way = (course * Math.PI) / 8;
  return { x: -Math.sin(way) * miles + Math.sin(off) * far + Math.sin(to) * gone, z: Math.cos(way) * miles + Math.cos(off) * far + Math.cos(to) * gone };
}

/** Quanto peixe se encontra aqui, comparado com o meio da zona: de ZONA.resto a 1. at: milhas da boia, como a zona. */
export const plentyAt = (zone, at) => mix(1, ZONA.resto, clamp01((Math.hypot(zone.x - at.x, zone.z - at.z) - ZONA.cheia) / (ZONA.fim - ZONA.cheia)));
