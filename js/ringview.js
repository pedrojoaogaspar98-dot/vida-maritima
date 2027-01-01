// Vista de cima, desde que a arte deixa a boia até se pegar a da safa: a navegar, a procurar, ao chegar ao peixe e enquanto a rede sai. Vê-se a fervura do cardume, o caminho de espuma da arte, a água a correr
// e o cardume a nadar. Não há círculo nem guia nenhuma. O jogo nunca diz se a posição é boa: isso lê-se no mar, e a tripulação só comenta no fim (ver verdict.js).
// Com o 👁, o jogador passa para a proa, onde vai o mestre, e vê o horizonte, as aves e a água a ferver ao longe. O jogo nunca muda de vista por causa do peixe.
import { SINAIS } from './torrent.js';
import { boilOf, createShimmer } from './shimmer.js';
import { createSpray } from './spray.js';

// ===== VALORES PARA AFINAR =====
/** A câmara. alto: m acima da água; atras: m para trás do meio (inclina a vista); sobe: m que o meio sobe no ecrã, por causa da sonda;
 * folga: m da arte ao meio, no máximo, para nunca ficar atrás da sonda, e largo: m até ao cardume a partir dos quais a câmara sobe, para caberem os dois;
 * arte e cerco: 0 centra no cardume, 1 na arte, a chegar ao peixe e com a rede a sair; roda: por segundo, a vista a seguir a proa; pressa: por segundo, a chegar lá; volta: a mesma, ao pegar a boia. */
export const CAMARA = { alto: 108, atras: 62, sobe: 10, arte: 0.75, cerco: 0.42, folga: 16, largo: 55, roda: 0.6, pressa: 1.1, volta: 1.2 };
/** A navegar e a procurar, com peixe por perto ou não, para a vista não o denunciar: alto e atras, m da câmara à arte (60 graus de inclinação); lado: rad que ela fica para estibordo da popa, para se ver o costado. */
export const NAVEGAR = { alto: 48, atras: 30, lado: 0.62 };
/** O mesmo de noite: mais perto, com a arte grande e alumiada (ver lantern.js). Muda aos poucos com o escuro. */
export const NOITE = { alto: 31, atras: 22.5 };
/** Com cubas em fila atrás da arte, a vista chega-se para a popa e sobe, para elas não ficarem atrás da sonda. chega: parte do comprimento da fila; sobe: vezes a distância, por cada 10 m de fila. De dia e de noite. */
export const REBOQUE = { chega: [0.3, 0.42], sobe: [0.03, 0.14] };
/** O mesmo com o dourado atrás, por cada barco que vai no comboio (ele e as cubas). chega: m; sobe: vezes a distância. */
export const COMBOIO = { chega: [3.5, 4.5], sobe: [0.05, 0.14] };
/** A arrear: de perto, por trás da arte e atrás da curva, para se ver a rede a sair e, em frente, o resto da volta. longe: m da câmara à arte; inclina: rad abaixo do horizonte; lado: rad que ela olha para bombordo da proa;
 * bombordo e popa: m que o meio do ecrã se chega para a rede; roda: por segundo, a vista a seguir a proa; abre: rad de alto. O 👁 mostra o cerco todo, de cima. */
export const ARREAR = { longe: 29, inclina: 0.5, lado: 0.62, bombordo: 7.5, popa: 2.5, roda: 1.4, pressa: 2.6, abre: 0.9 };
/** Da proa, sem mastro nem cabos à frente: alto, m acima da linha de água, os olhos do mestre de pé; frente: m do meio da arte para diante; desce: m que o olhar baixa, a 20 m; abre: rad que a vista abarca (menos aproxima o que está longe); ar: quanto fica da neblina; segue: por segundo, a câmara a ir com a arte, e abana: quanto do balanço se sente. */
export const PROA = { alto: 2.95, frente: 1.5, desce: 2.5, abre: 0.62, ar: 0.5, segue: 14, abana: 0.55 };
/** Metros da arte ao cardume: a que se começa a ver a fervura, e a que se deixa de ver. */
export const PERTO = { entra: 115, sai: 135 };
/** Vezes que a arte cresce: a navegar e com a rede a sair. */
export const ARTE = { navegar: 2.2, cercar: 1.6 };
/** Metros a que anda o cimo do cardume: até ao primeiro a fervura vê-se toda; do segundo para baixo, só o resto. */
export const FUNDURA = { nitida: 7, some: 17, resto: 0.2 };
/** A sombra por baixo da fervura: nunca tapa nada. */
export const SOMBRA = 0.3;
/** O susto. dura: s até desaparecer; foge: m/s para longe da arte. */
export const SUSTO = { dura: 2.6, foge: 9 };
/** O rasto, a abrir em leque atrás da arte. dura: s até se apagar; largo: m do meio à beira, ao nascer e a mais no fim; forca: quanto se vê; cheia: m/s a que fica todo branco. */
export const ESPUMA = { dura: 10, largo: [1.6, 12], forca: 1, cheia: 2.5 };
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

export function createRingView({ scene, boat, ocean, search, seine, safa }) {
  const { shoal } = search;
  const shimmer = createShimmer(scene, ocean);
  const spray = createSpray(scene, boat, ocean);
  const master = scene.getMeshByName('master');
  let phase = '';      // '', mar (ainda sem nada na água), safa ou cerco
  let fore = false;    // da proa
  let bare = false;    // sem o mastro à frente
  let air = 1;         // quanta neblina há
  let settled = 0;     // s desde que se mudou de vista
  let share = 0;       // quanto da vista já se vê, de 0 a 1
  let shown = 0;       // quanto se vê do cardume
  let scatter = 0;     // quanto o peixe se espalhou
  let yaw = 0;         // para onde é o cimo do ecrã
  let astern = 0;      // o mesmo, a arrear: segue sempre a proa
  let tail = 0;        // m de cubas atrás da arte, a mudar aos poucos
  let convoy = 0;      // barcos no comboio: o dourado e as cubas que leva
  let middle = null;   // para onde se olha: o cardume ou, sem ele, onde a rede daria a volta
  let last = { x: 0, z: 0 }; // onde estava o cardume na imagem anterior
  let flight = null;   // o peixe a fugir: { x, z, way, age }
  let scares = search.scares;
  let wake = [];       // por onde a popa passou: { x, z, age, force }
  let time = 0;

  /** O caminho da popa fica em espuma; quanto mais depressa, mais comprido. */
  function foam(dt) {
    const { stream } = ocean;
    for (const mark of wake) {
      mark.age += dt;
      if (stream) { // numa noite de correnteza, a água leva a espuma
        mark.x += stream.x * SINAIS.corre * dt;
        mark.z += stream.z * SINAIS.corre * dt;
      }
    }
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
    /** Se se vê da proa. */
    get fore() { return fore; },
    /** 👁: de cima para a proa, ou ao contrário. */
    swap() { fore = !fore; settled = 0; },

    /** stage: 'livre', 'safa', 'cerco' ou 'outra'; 'fechado', com a volta fechada; sailing: largou da boia; ready: pode largar-se a safa; center: onde a rede dá a volta; clear: quanto a água deixa ver.; wide: a fechar e a alar, quanto da rede ainda está largada (ver closeview.js) */
    update(dt, { stage, sailing, ready, center, clear, wide }) {
      time += dt;
      bolt(dt);
      settled += dt;
      const near = !flight && ready && search.sighted(shown > 0 ? PERTO.sai : PERTO.entra);
      const next = stage === 'safa' || stage === 'cerco' ? stage : stage === 'livre' && sailing ? 'mar' : '';
      if (!next || stage === 'cerco') fore = false; // a cercar é preciso ver de cima
      if (next && !phase) {
        yaw = boat.heading;
        middle = null;
        wake = [];
      }
      phase = next;
      astern = stage === 'cerco' ? astern + wrap(boat.heading - astern) * (1 - Math.exp(-ARREAR.roda * dt)) : yaw;
      share = clamp(share + (phase && !fore ? dt : -dt) / FADE, 0, 1);
      const seen = phase !== '' && !flight && (stage === 'livre' ? near : search.within(PERTO.sai));
      shoal.roam = seen || phase === 'cerco' || phase === 'safa' || stage === 'fechado';
      if (!flight) shown = clamp(shown + (seen ? dt : -dt) / FADE, 0, 1);
      tail = chase(tail, boat.tail, 1.2, dt);
      convoy = chase(convoy, boat.convoy ?? 0, 1.2, dt);
      if (phase) {
        const at = flight ?? (seen ? shoal : center);
        middle = middle ? { x: chase(middle.x, at.x, 1.2, dt), z: chase(middle.z, at.z, 1.2, dt) } : { x: at.x, z: at.z };
        if (stage !== 'cerco') yaw += wrap(boat.heading - yaw) * (1 - Math.exp(-CAMARA.roda * dt)); // ao arrear, fica assim
      }
      if (!flight) last = { x: shoal.x, z: shoal.z };
      scatter = chase(scatter, flight ? 1 : 0.6 * shoal.alarm, flight ? 2.5 : 0.8, dt);
      safa.grow = 1 + (BOIAS.safa - 1) * share;
      seine.grow = 1 + (BOIAS.rede - 1) * Math.max(share, wide);
      boat.grow = chase(boat.grow, phase && !fore ? (phase === 'cerco' ? ARTE.cercar : ARTE.navegar) : 1 + (ARTE.cercar - 1) * wide, 2.5, dt);
      if (Math.abs(boat.grow - 1) < 0.004 && !phase && !wide) boat.grow = 1;

      const { boil, size } = search.mood; // de dia, quase sempre só a sombra; a fervura aparece e some
      const full = boilOf({ boxes: shoal.boxes * search.drawn, radius: shoal.radius });
      const [dots, spread] = [Math.round(full.dots * size ** 1.5), full.radius * size];
      const school = {
        ...last, ...(flight && { x: flight.x, z: flight.z }), radius: spread, dots, scatter, time, stride: shoal.stride,
        strength: (phase ? 1 : share) * shown * sightOf(shoal) * Math.max(0.55, clear) * (flight ? 1 - (flight.age / SUSTO.dura) ** 2 : shoal.surface),
      };
      spray.update(phase !== '' && fore, ocean.dusk.night); // de cima, a espuma é a do rasto e a do casco
      const inside = fore && settled > 1.2; // vê-se pelos olhos do mestre: nem ele nem o homem da proa tapam o mar
      if (master) master.isVisible = !inside;
      boat.deckhands.look(inside);
      if (inside !== bare) {
        bare = inside;
        boat.bare(bare);
      }
      if (fore || air < 1) {
        air = clamp(air + (fore ? -dt : dt) / 1.5, PROA.ar, 1);
        ocean.setAir(air);
      }
      shimmer.show({ ...school, strength: school.strength * boil }, boat, ocean.dusk);
      ocean.showRing({
        share,
        school: { ...school, radius: full.radius, strength: share * school.strength * SOMBRA * search.mood.stain },
        wake: share > 0 ? foam(dt) : [],
      });
    },

    /** Donde a câmara vê; null: não é com ela. whole: a arrear, o cerco todo de cima, em vez da arte de perto. */
    view(whole) {
      if (!phase || !middle) return null;
      const { x: bx, z: bz } = boat.position;
      if (phase === 'cerco' && !whole) {
        const [s, c] = [Math.sin(astern), Math.cos(astern)];
        const [x, z] = [bx - c * ARREAR.bombordo - s * ARREAR.popa, bz + s * ARREAR.bombordo - c * ARREAR.popa];
        const from = astern - ARREAR.lado;
        const back = ARREAR.longe * Math.cos(ARREAR.inclina);
        return {
          eye: [x - Math.sin(from) * back, ARREAR.longe * Math.sin(ARREAR.inclina), z - Math.cos(from) * back],
          aim: [x, 0, z],
          pace: ARREAR.pressa,
          fov: ARREAR.abre,
        };
      }
      if (fore) {
        // Vai com a arte: chega lá devagar e depois não se atrasa. O balanço sente-se só em parte, para não enjoar.
        const [s, c] = [Math.sin(boat.heading), Math.cos(boat.heading)];
        const { x: pitch, z: roll } = boat.root.rotation;
        const up = boat.position.y + PROA.alto * boat.grow;
        const [ahead, side] = [PROA.frente * boat.grow, roll * PROA.abana * 4];
        return {
          eye: [bx + s * ahead - c * side, up - pitch * ahead, bz + c * ahead + s * side],
          aim: [bx + s * (ahead + 20), up - PROA.desce - pitch * 20 * PROA.abana, bz + c * (ahead + 20)],
          pace: CAMARA.pressa + (PROA.segue - CAMARA.pressa) * clamp((settled - 1) / 2, 0, 1) ** 2,
          fov: PROA.abre,
          look: true,
        };
      }
      const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
      if (phase === 'mar') {
        const from = yaw - NAVEGAR.lado;
        const now = (day, night) => day + (night - day) * ocean.dusk.night;
        const up = 1 + now(...COMBOIO.sobe) * convoy + (now(...REBOQUE.sobe) * tail) / 10;
        const [high, back] = ['alto', 'atras'].map((k) => now(NAVEGAR[k], NOITE[k]) * up);
        const lag = tail * now(...REBOQUE.chega) + now(...COMBOIO.chega) * convoy;
        const [x, z] = [bx - sin * lag, bz - cos * lag];
        return {
          eye: [x - Math.sin(from) * back, high, z - Math.cos(from) * back],
          aim: [x, 0, z],
          pace: CAMARA.pressa * 1.6,
        };
      }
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
