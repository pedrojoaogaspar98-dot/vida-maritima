// Vista de cerco: na safa e enquanto a rede sai, vê-se de cima o cardume debaixo da água, por onde ele andou, a rede já largada, o círculo que serve de guia
// e a água a correr. A mancha é aproximada, como no mar: quem dá a fundura certa é a sonda.
import { tierOf } from './yield.js';

// ===== VALORES PARA AFINAR =====
/** A câmara. alto: m acima da água; atras: m para trás do meio (inclina a vista); sobe: m que o meio sobe no ecrã, por causa da sonda;
 * arte: 0 centra no cardume, 1 na arte; pressa: por segundo, a chegar lá; volta: a mesma, ao pegar a boia. */
export const CAMARA = { alto: 92, atras: 40, sobe: 9, arte: 0.42, pressa: 1.1, volta: 1.2 };
/** Metros da arte ao cardume: a que a vista se aproxima, antes da safa, e a que se afasta outra vez. */
export const PERTO = { entra: 62, sai: 95 };
/** A mancha. tamanho: vezes o raio do cardume; escura: quanto escurece a água, com ele à superfície; aberta: quanto alarga no fundo; turva: o que ainda se vê em água barrenta. */
export const MANCHA = { tamanho: 0.8, escura: 0.45, aberta: 0.2, turva: 0.3 };
/** Metros a que anda o meio do cardume: até ao primeiro vê-se todo e definido; do segundo para baixo quase não se vê. */
export const FUNDURA = { nitida: 6, some: 20, resto: 0.06 };
/** Quanto a mancha é fechada em cada escalão da nuvem da sonda, de 0 (rala, aos bocados) a 1. */
export const DENSA = { solto: 0.1, ralo: 0.35, medio: 0.7, denso: 1 };
/** O rasto. dura: s até desaparecer; passo: s entre marcas; largo: comparado com a mancha; estica: vezes mais comprido do que o caminho verdadeiro, senão ficava tapado pela mancha; forca: comparado com a mancha. */
export const RASTO = { dura: 104, passo: 13, largo: 0.36, estica: 2.6, forca: 0.7 };
/** O círculo de guia. raio: m, do menor ao maior; forca: quanto se vê; atraso: por segundo, a seguir o cardume. */
export const GUIA = { raio: [38, 50], forca: 0.75, atraso: 0.8 };
/** Os fios de água. forca: quanto se veem; vezes: quantas vezes mais depressa do que a corrente andam, para se notarem lá de cima. */
export const FIOS = { forca: 0.22, vezes: 4 };
/** Vezes que a boia da safa e as boias da rede crescem, para se verem lá de cima. */
export const BOIAS = { safa: 2.4, rede: 2.2 };
// ===============================

export const MARKS = 8; // marcas do rasto que a água sabe desenhar (ver ocean.js)
const FADE = 1.2;       // s a aparecer e a desaparecer

const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
const chase = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

/** Quanto se vê um cardume a esta fundura, de 0 a 1. */
export const sightOf = ({ depth, belly }) => {
  const k = clamp(((depth + belly) / 2 - FUNDURA.nitida) / (FUNDURA.some - FUNDURA.nitida), 0, 1);
  return 1 - (1 - FUNDURA.resto) * k;
};

export function createRingView({ boat, ocean, search, seine, safa }) {
  const { shoal } = search;
  let phase = '';      // '', perto (ainda sem nada na água), safa ou cerco
  let share = 0;       // quanto da vista já se vê, de 0 a 1
  let shown = 0;       // e quanto se vê do cardume
  let yaw = 0;         // para onde é o cimo do ecrã
  let radius = GUIA.raio[1];
  let middle = null;   // o meio do cerco: o cardume ou, sem ele, onde a rede daria a volta
  let ring = null;     // o meio do círculo de guia, que segue o cardume com um instante de atraso
  let trail = [];      // { x, z, age }
  let since = 0;
  let flow = { x: 0, z: 0, speed: 0 };
  let origin = { x: 0, z: 0 };
  let run = 0;         // m que os fios já andaram

  function open() {
    yaw = boat.heading;
    middle = ring = null;
    radius = GUIA.raio[1];
  }

  /** O caminho que ele fez até aqui: já nadava antes de se olhar para ele. */
  function backtrack() {
    since = 0;
    const { x, z } = shoal.stride;
    trail = Array.from({ length: MARKS }, (_, i) => (MARKS - i) * RASTO.passo).map((age) => ({ x: shoal.x - x * age, z: shoal.z - z * age, age }));
  }

  function follow(dt) {
    since += dt;
    for (const mark of trail) mark.age += dt;
    if (since >= RASTO.passo) {
      since = 0;
      trail.push({ x: shoal.x, z: shoal.z, age: 0 });
    }
    trail = trail.filter(({ age }) => age < RASTO.dura).slice(-MARKS);
  }

  return {
    get on() { return phase !== ''; },
    /** O raio a que a rede devia sair, em m. */
    get radius() { return radius; },

    /** stage: 'livre', 'safa', 'cerco' ou 'outra'; ready: pode largar-se a safa; water: a corrente deste sítio; center: onde a rede dá a volta, sem peixe à vista; clear: quanto a água deixa ver. */
    update(dt, { stage, ready, water, center, clear }) {
      const near = search.sighted(phase ? PERTO.sai : PERTO.entra);
      const next = stage === 'safa' || stage === 'cerco' ? stage : stage === 'livre' && ready && near ? 'perto' : '';
      if (next && !phase) open();
      if (next && (!phase || (next === 'safa' && phase === 'perto'))) {
        flow = { ...water };
        origin = { x: boat.position.x, z: boat.position.z };
        run = 0;
      }
      if (Boolean(next) !== Boolean(phase)) document.body.classList.toggle('ringside', next !== '');
      phase = next;
      share = clamp(share + (phase ? dt : -dt) / FADE, 0, 1);
      const seen = phase !== '' && (stage === 'cerco' ? search.within(PERTO.sai) : near);
      shoal.roam = phase !== '';
      if (seen && shown === 0) backtrack();
      shown = clamp(shown + (seen ? dt : -dt) / FADE, 0, 1);
      if (phase) {
        const at = seen ? shoal : center;
        middle = middle ? { x: chase(middle.x, at.x, 1.2, dt), z: chase(middle.z, at.z, 1.2, dt) } : { x: at.x, z: at.z };
        if (seen) ring = ring ? { x: chase(ring.x, shoal.x, GUIA.atraso, dt), z: chase(ring.z, shoal.z, GUIA.atraso, dt) } : { x: shoal.x, z: shoal.z };
        if (stage !== 'cerco') { // a volta passa por onde a arte está; ao arrear, fica assim
          yaw += wrap(boat.heading - yaw) * (1 - Math.exp(-0.9 * dt));
          radius = ring ? clamp(Math.hypot(ring.x - boat.position.x, ring.z - boat.position.z), ...GUIA.raio) : GUIA.raio[1];
        }
      }
      if (shown > 0) follow(dt);
      run += FIOS.vezes * flow.speed * dt;
      safa.grow = 1 + (BOIAS.safa - 1) * share;
      seine.grow = 1 + (BOIAS.rede - 1) * share;

      const sight = sightOf(shoal);
      const wide = shoal.radius * MANCHA.tamanho * (1 + MANCHA.aberta * (1 - sight));
      const dark = MANCHA.escura * sight * Math.max(MANCHA.turva, clear) * shown * Math.max(0.15, shoal.surface);
      ocean.showRing({
        share,
        cloud: { dark, soft: 1 - sight, thick: DENSA[tierOf(shoal)], radius: wide },
        trail: trail.map(({ x, z, age }) => ({ x: shoal.x + (x - shoal.x) * RASTO.estica, z: shoal.z + (z - shoal.z) * RASTO.estica, radius: wide * RASTO.largo, strength: RASTO.forca * Math.sqrt(Math.max(0, 1 - age / RASTO.dura)) })),
        guide: { ...(ring ?? { x: 0, z: 0 }), radius, strength: ring ? GUIA.forca * shown : 0 },
        flow: { ...flow, origin, run, strength: FIOS.forca * share },
      });
    },

    /** Donde a câmara vê; null: não é com ela. */
    view() {
      if (!phase || !middle) return null;
      const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
      const mix = (a, b) => a + (b - a) * CAMARA.arte;
      const [x, z] = [mix(middle.x, boat.position.x), mix(middle.z, boat.position.z)];
      return {
        eye: [x - sin * (CAMARA.atras + CAMARA.sobe), CAMARA.alto, z - cos * (CAMARA.atras + CAMARA.sobe)],
        aim: [x - sin * CAMARA.sobe, 0, z - cos * CAMARA.sobe],
        pace: CAMARA.pressa,
      };
    },
  };
}
