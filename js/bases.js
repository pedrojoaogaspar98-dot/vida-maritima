// As praias onde a arte pode ter a base: 4 províncias, 3 praias em cada. Cada uma tem o seu fundo, a sua corrente e o seu peixe.
// O peixe anda de província em província ao longo do ano: muda todos os meses (4 semanas).

/** De norte para sul. */
export const PROVINCES = ['Zaire', 'Luanda', 'Cuanza Sul', 'Benguela'];

const MOUTH = { x: -70, z: -470, out: 240, along: 130 }; // m: mancha oval de água barrenta, da praia para fora
/**
 * slope: vezes a descida do fundo; shift: m, para as pedras e as covas não calharem nos mesmos sítios; rock: de -1 a 1, quanto mais baixo, mais pedra;
 * mouth: onde está a foz, ou null; line: x da linha de corrente, ou null; current: vezes a corrente; fish: vezes o peixe; taste: vezes que calha cada espécie;
 * city: tem cidade e guindaste à vista. words: como é, no ecrã.
 */
const PLAIN = { slope: 1, shift: 0, rock: 0.62, mouth: null, line: null, current: 1, fish: 1, taste: {}, city: false };
export const BASES = [
  { id: 'padrao', name: 'Ponta do Padrão', province: 0, words: 'foz grande, corrente', slope: 0.95, shift: 910, rock: 0.85, mouth: { x: -150, z: -470, out: 380, along: 230 }, current: 1.25, fish: 1.1, taste: { sardinha: 0.6, pescada: 1.6 } },
  { id: 'soyo', name: 'Soyo', province: 0, words: 'foz, fundo de areia', shift: 1370, rock: 0.8, mouth: { x: -100, z: -480, out: 300, along: 170 }, current: 1.15, fish: 1.05, taste: { pescada: 1.5, medio: 1.2 }, city: true },
  { id: 'nzeto', name: "N'Zeto", province: 0, words: 'mar baixo e calmo', slope: 0.85, shift: 1840, rock: 0.78, current: 0.8, fish: 0.95, taste: { caxuxu: 1.5 } },
  { id: 'ilha', name: 'Ilha de Luanda', province: 1, words: 'foz, pedra e corrente', mouth: MOUTH, line: -390, city: true },
  { id: 'mussulo', name: 'Mussulo', province: 1, words: 'areia, mar baixo', slope: 0.85, shift: 430, rock: 0.9, current: 0.8, fish: 0.95, taste: { miudo: 1.3, sardinha: 1.3 } },
  { id: 'ledo', name: 'Cabo Ledo', province: 1, words: 'pedra e mar fundo', slope: 1.15, shift: 2260, rock: 0.5, line: -420, fish: 1.1, taste: { caxuxu: 1.6, grande: 1.3 } },
  { id: 'amboim', name: 'Porto Amboim', province: 2, words: 'linha de corrente', slope: 1.05, shift: 2710, line: -360, current: 1.1, fish: 1.05, taste: { medio: 1.3, grande: 1.3 }, city: true },
  { id: 'quicombo', name: 'Quicombo', province: 2, words: 'foz, mar calmo', slope: 0.95, shift: 3190, rock: 0.75, mouth: { ...MOUTH, z: -430, out: 200 }, current: 0.85, taste: { sardinha: 1.3 } },
  { id: 'sumbe', name: 'Sumbe', province: 2, words: 'foz e pedra', shift: 3620, rock: 0.55, mouth: MOUTH, fish: 1.05, taste: { medio: 1.4 } },
  { id: 'morena', name: 'Praia Morena', province: 3, words: 'areia e corrente', shift: 4080, rock: 0.8, line: -410, fish: 1.05, taste: { sardinha: 1.6 }, city: true },
  { id: 'azul', name: 'Baía Azul', province: 3, words: 'abrigada, pouca corrente', slope: 1.05, shift: 4550, rock: 0.65, current: 0.7, fish: 0.95, taste: { sardinha: 1.3, grande: 1.2 } },
  { id: 'caotinha', name: 'Caotinha', province: 3, words: 'muita pedra, mar fundo', slope: 1.2, shift: 5010, rock: 0.42, fish: 1.15, taste: { caxuxu: 1.4, grande: 1.6 } },
].map((base) => ({ ...PLAIN, ...base }));
const FIRST = 'ilha';

const MONTH = 4;                        // semanas
const PEAK = [1, 2, 3, 2, 1, 0];        // província onde há mais peixe, mês a mês: desce a costa e volta a subir
const AWAY = [1.15, 1, 0.9, 0.8];       // vezes o peixe, conforme as províncias que há até lá
const [NEAR, PER_PROVINCE] = [20, 40];  // litros a mais numa mudança: dentro da província, e por cada província que se passa

/** Um número de 0 a 1 para cada praia, sempre o mesmo. */
export const seedOf = (id) => (BASES.findIndex((base) => base.id === id) + 0.5) / BASES.length;
export const findBase = (id) => BASES.find((base) => base.id === id) ?? null;
/** O mar onde a arte anda agora. É sempre o mesmo objeto. season: vezes o peixe, neste mês. miles: milhas da costa a que se pesca; out: as que a arte tem agora da costa. */
export const here = { ...findBase(FIRST), season: 1, miles: 10, out: 0 };

/** Vezes o peixe nesta província, nesta semana. */
export const seasonOf = (province, week) => AWAY[Math.abs(province - PEAK[Math.floor((week - 1) / MONTH) % PEAK.length])];

/** Onde está a base e para onde vai. week(): a semana de hoje. onEnter(): o mar mudou. */
export function createBases(week, saved, onEnter) {
  let to = null;          // para onde se vai hoje, ainda na boia
  let travelling = false; // já largou: o mar é o do destino, mas ainda não chegou
  let from = null;        // id da praia donde se partiu, em viagem
  let paid = false;       // a viagem ficou a meio, ao sair do jogo: o combustível dela já conta

  function enter(base) {
    Object.assign(here, base, { season: seasonOf(base.province, week()) });
    onEnter();
  }

  const bases = {
    get to() { return to; },
    get travelling() { return travelling; },
    /** Para onde vai, na boia ou já no mar; null se fica. */
    get bound() { return travelling ? here : to; },
    /** Uma viagem a meio não se guarda: ao voltar, a arte está na boia donde partiu, ainda com o mesmo destino. */
    get state() { return travelling && from ? { at: from, to: here.id, paid: true } : { at: here.id, to: to?.id ?? null, travelling, paid }; },
    litresTo: (base) => NEAR + PER_PROVINCE * Math.abs(base.province - here.province),
    /** A mesma praia desfaz a mudança. */
    choose(base) {
      if (base.id !== to?.id) paid = false;
      to = base.id === here.id ? null : base;
    },
    /** Mudou-se de rapa: já se está na base dela, sem viagem. */
    settle(id) {
      to = from = null;
      travelling = paid = false;
      enter(findBase(id));
    },
    /** De manhã: o peixe do mês pode ter mudado de província. */
    morning() { here.season = seasonOf(here.province, week()); },
    /** Largou a boia. Devolve os litros da viagem, ou null se não ia mudar. */
    depart() {
      if (!to) return null;
      const litres = paid ? 0 : bases.litresTo(to);
      const base = to;
      from = here.id;
      paid = false;
      to = null;
      travelling = true;
      enter(base);
      return litres;
    },
    arrive() {
      travelling = false;
      from = null;
    },
  };

  enter(findBase(saved?.at) ?? findBase(FIRST));
  to = findBase(saved?.to);
  if (to?.id === here.id) to = null;
  travelling = saved?.travelling === true;
  paid = Boolean(to) && saved?.paid === true;
  return bases;
}
