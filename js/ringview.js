// Vista de aproximação e de cerco: ao chegar ao peixe e enquanto a rede sai, vê-se de cima a fervura do cardume, o caminho de espuma da arte, a água a correr
// e o tamanho da rede, num círculo tracejado. O jogo nunca diz se a posição é boa: isso lê-se no mar, e a tripulação só comenta no fim (ver verdict.js).
import { boilOf, createShimmer } from './shimmer.js';

// ===== VALORES PARA AFINAR =====
/** A câmara. alto: m acima da água; atras: m para trás do meio (inclina a vista); sobe: m que o meio sobe no ecrã, por causa da sonda;
 * folga: m da arte ao meio, no máximo, para nunca ficar atrás da sonda, e largo: m até ao cardume a partir dos quais a câmara sobe, para caberem os dois;
 * arte e cerco: 0 centra no cardume, 1 na arte, a chegar ao peixe e com a rede a sair; roda: por segundo, a vista a seguir a proa; pressa: por segundo, a chegar lá; volta: a mesma, ao pegar a boia. */
export const CAMARA = { alto: 108, atras: 40, sobe: 10, arte: 0.75, cerco: 0.42, folga: 16, largo: 55, roda: 0.6, pressa: 1.1, volta: 1.2 };
/** Metros da arte ao cardume: a que a vista se aproxima, antes da safa, e a que se afasta outra vez; circulo: a que aparece o tamanho da rede. */
export const PERTO = { entra: 85, sai: 110, circulo: 64 };
/** Vezes que a arte cresce: a chegar ao peixe e com a rede a sair. */
export const ARTE = { chegar: 2, cercar: 1.6 };
/** Metros a que anda o cimo do cardume: até ao primeiro a fervura vê-se toda; do segundo para baixo, só o resto. */
export const FUNDURA = { nitida: 7, some: 17, resto: 0.2 };
/** A sombra por baixo da fervura: nunca tapa nada. */
export const SOMBRA = 0.3;
/** O susto. dura: s até desaparecer; foge: m/s para longe da arte. */
export const SUSTO = { dura: 2.6, foge: 9 };
/** A espuma atrás da arte. dura: s; largo: m, ao nascer e a mais no fim; forca: quanto se vê; cheia: m/s a que fica toda branca. */
export const ESPUMA = { dura: 9, largo: [1.5, 3.5], forca: 0.85, cheia: 2.5 };
/** Quanto se vê o círculo: sempre branco e fraco. */
export const GUIA = 0.4;
/** Os fios de água. forca: quanto se veem; vezes: quantas vezes mais depressa do que a corrente andam, para se notarem lá de cima. */
export const FIOS = { forca: 0.22, vezes: 4 };
/** Vezes que a boia da safa e as boias da rede crescem, para se verem lá de cima. */
export const BOIAS = { safa: 2.4, rede: 2.2 };
// ===============================

export const MARKS = 8; // troços de espuma que a água sabe desenhar (ver ocean.js)
const FADE = 1.2;       // s a aparecer e a desaparecer
const STERN = 4.2;      // m do meio da arte à popa

const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
const chase = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

/** Quanto se vê a fervura de um cardume com o cimo a esta fundura, de 0 a 1. */
export const sightOf = ({ depth }) => 1 - (1 - FUNDURA.resto) * clamp((depth - FUNDURA.nitida) / (FUNDURA.some - FUNDURA.nitida), 0, 1);

export function createRingView({ scene, boat, ocean, search, seine, safa, radius }) {
  const { shoal } = search;
  const shimmer = createShimmer(scene, ocean);
  const title = document.getElementById('stage-name');
  let phase = '';      // '', perto (ainda sem nada na água), safa ou cerco
  let share = 0;       // quanto da vista já se vê, de 0 a 1
  let shown = 0;       // quanto se vê do cardume
  let ringed = 0;      // e do círculo
  let scatter = 0;     // quanto o peixe se espalhou
  let yaw = 0;         // para onde é o cimo do ecrã
  let middle = null;   // para onde se olha: o cardume ou, sem ele, onde a rede daria a volta
  let last = { x: 0, z: 0 }; // onde estava o cardume na imagem anterior
  let flight = null;   // o peixe a fugir: { x, z, way, age }
  let scares = search.scares;
  let wake = [];       // por onde a popa passou: { x, z, age, force }
  let time = 0;
  let flow = { x: 0, z: 0, speed: 0 };
  let origin = { x: 0, z: 0 };
  let run = 0;         // m que os fios já andaram

  function name(words) {
    if (title.hidden !== !words) title.hidden = !words;
    if (words && title.textContent !== words) title.textContent = words;
  }

  /** O caminho da popa fica em espuma; quanto mais depressa, mais comprido. */
  function foam(dt) {
    for (const mark of wake) mark.age += dt;
    const stern = {
      x: boat.position.x - Math.sin(boat.heading) * STERN * boat.grow,
      z: boat.position.z - Math.cos(boat.heading) * STERN * boat.grow,
      age: 0,
      force: clamp(boat.speed / ESPUMA.cheia, 0, 1),
    };
    const newest = wake[wake.length - 1];
    if (!newest || newest.age >= ESPUMA.dura / (MARKS - 1)) wake.push(stern);
    wake = wake.filter(({ age }) => age < ESPUMA.dura).slice(-MARKS);
    return [...wake, stern].map(({ x, z, age, force }) => {
      const old = age / ESPUMA.dura;
      return { x, z, radius: ESPUMA.largo[0] + ESPUMA.largo[1] * old, strength: ESPUMA.forca * share * force * (1 - old) };
    });
  }

  /** Assustou-se: os brilhos espalham-se e fogem para longe da arte. */
  function bolt(dt) {
    if (search.scares !== scares) {
      scares = search.scares;
      if (phase && shown > 0.2) flight = { ...last, way: Math.atan2(last.x - boat.position.x, last.z - boat.position.z), age: 0 };
    }
    if (!flight) return;
    flight.age += dt;
    flight.x += Math.sin(flight.way) * SUSTO.foge * dt;
    flight.z += Math.cos(flight.way) * SUSTO.foge * dt;
    if (flight.age < SUSTO.dura) return;
    flight = null;
    shown = 0;
  }

  return {
    get on() { return phase !== ''; },

    /** stage: 'livre', 'safa', 'cerco' ou 'outra'; ready: pode largar-se a safa; water: a corrente deste sítio; center: onde a rede dá a volta; clear: quanto a água deixa ver. */
    update(dt, { stage, ready, water, center, clear }) {
      time += dt;
      bolt(dt);
      const near = !flight && search.sighted(phase ? PERTO.sai : PERTO.entra);
      const next = stage === 'safa' || stage === 'cerco' ? stage : stage === 'livre' && ready && (near || flight) ? 'perto' : '';
      if (next && !phase) {
        yaw = boat.heading;
        middle = null;
        wake = [];
      }
      if (next && (!phase || (next === 'safa' && phase === 'perto'))) {
        flow = { ...water };
        origin = { x: boat.position.x, z: boat.position.z };
        run = 0;
      }
      if (Boolean(next) !== Boolean(phase)) document.body.classList.toggle('ringside', next !== '');
      phase = next;
      share = clamp(share + (phase ? dt : -dt) / FADE, 0, 1);
      const seen = phase !== '' && !flight && (stage === 'cerco' ? search.within(PERTO.sai) : near);
      name(phase === 'cerco' ? 'A CERCAR' : seen || flight ? 'A CHEGAR AO PEIXE' : '');
      shoal.roam = phase !== '';
      if (!flight) shown = clamp(shown + (seen ? dt : -dt) / FADE, 0, 1);
      if (phase) {
        const at = flight ?? (seen ? shoal : center);
        middle = middle ? { x: chase(middle.x, at.x, 1.2, dt), z: chase(middle.z, at.z, 1.2, dt) } : { x: at.x, z: at.z };
        if (stage !== 'cerco') yaw += wrap(boat.heading - yaw) * (1 - Math.exp(-CAMARA.roda * dt)); // ao arrear, fica assim
      }
      // O círculo é só o tamanho da rede, onde ela vai cair. Nunca muda de cor.
      const close = stage === 'cerco' || (seen && search.within(PERTO.circulo));
      ringed = clamp(ringed + (phase && close ? dt : -dt) / FADE, 0, 1);

      if (!flight) last = { x: shoal.x, z: shoal.z };
      scatter = chase(scatter, flight ? 1 : 0.6 * shoal.alarm, flight ? 2.5 : 0.8, dt);
      run += FIOS.vezes * flow.speed * dt;
      safa.grow = 1 + (BOIAS.safa - 1) * share;
      seine.grow = 1 + (BOIAS.rede - 1) * share;
      boat.grow = chase(boat.grow, phase ? (phase === 'cerco' ? ARTE.cercar : ARTE.chegar) : 1, 2.5, dt);
      if (Math.abs(boat.grow - 1) < 0.004 && !phase) boat.grow = 1;

      const { dots, radius: wide } = boilOf({ boxes: shoal.boxes * search.drawn, radius: shoal.radius });
      const school = {
        ...last, ...(flight && { x: flight.x, z: flight.z }), radius: wide, dots, scatter, time,
        strength: share * shown * sightOf(shoal) * Math.max(0.55, clear) * (flight ? 1 - (flight.age / SUSTO.dura) ** 2 : shoal.surface),
      };
      shimmer.show(school, boat, ocean.dusk);
      ocean.showRing({
        share,
        school: { ...school, strength: school.strength * SOMBRA },
        wake: share > 0 ? foam(dt) : [],
        guide: { ...center, radius, strength: GUIA * ringed },
        flow: { ...flow, origin, run, strength: FIOS.forca * share },
      });
    },

    /** Donde a câmara vê; null: não é com ela. */
    view() {
      if (!phase || !middle) return null;
      const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
      const apart = Math.hypot(middle.x - boat.position.x, middle.z - boat.position.z);
      const far = clamp(apart / CAMARA.largo, 1, 1.6);
      const toBoat = Math.max(phase === 'cerco' ? CAMARA.cerco : CAMARA.arte, 1 - (CAMARA.folga * far) / Math.max(1, apart));
      const mix = (a, b) => a + (b - a) * toBoat;
      const [x, z] = [mix(middle.x, boat.position.x), mix(middle.z, boat.position.z)];
      return {
        eye: [x - sin * (CAMARA.atras + CAMARA.sobe) * far, CAMARA.alto * far, z - cos * (CAMARA.atras + CAMARA.sobe) * far],
        aim: [x - sin * CAMARA.sobe * far, 0, z - cos * CAMARA.sobe * far],
        pace: CAMARA.pressa,
      };
    },
  };
}
