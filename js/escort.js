// O dourado a navegar sozinho, com motor e leme dele: acompanha a arte a uma certa distância, sem cabo nenhum entre os dois. Vê-a virar e só depois vira, demora a ganhar e a perder andamento e escorrega nas curvas. Só contas, sem 3D.
// Rumo 0 = +z, a crescer para +x.
import { createHelm } from './helm.js';

// ===== VALORES PARA AFINAR =====
/** lado e atras: m da arte ao lugar dele, para estibordo e para a popa; maislado e maisatras: m a mais por cada vez que os barcos crescem na vista de cima; repara: por segundo, a dar pela curva da arte;
 * chega: m/s por cada m que lhe falta; pressa: m/s a mais do que ela, no máximo, e longe: de onde vem de longe; folga: m do lugar em que não se mexe, com a arte parada e a andar;
 * ganha e perde: m/s², o motor a puxar e a água a travá-lo; motor: por segundo, a acertar o andamento; re: m/s, no máximo, à ré; roda: força no leme por cada rad, e amansa: o que tira conforme já vai a virar;
 * adivinha: s à frente a que ele olha, e foge: m/s com que se desvia; largo: m de água entre os dois cascos, no mínimo; afasta: m/s que os homens o empurram com as mãos, encostado. */
export const ESCOLTA = { lado: 11, atras: 13, maislado: 7, maisatras: 2, repara: 0.55, chega: 0.24, pressa: 2.6, longe: [70, 12], folga: [8, 2.5], ganha: 0.9, perde: 0.75, motor: 0.7, re: 1.4, roda: 1.5, amansa: 1.1, adivinha: 1.8, foge: 2.6, largo: 3, afasta: 0.7 };
// ===============================

const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
const JUMP = 8; // m numa só imagem: a arte mudou de sítio, não navegou

/** O lugar dele, visto da arte: { side, ahead }. swell: vezes que os barcos se veem maiores. */
export const stationOf = (swell = 1) => ({ side: ESCOLTA.lado + ESCOLTA.maislado * (swell - 1), ahead: -ESCOLTA.atras - ESCOLTA.maisatras * (swell - 1) });

/** boat: { x, z, heading, speed }, que se muda. */
export function createEscort(boat) {
  const helm = createHelm(ESCOLTA.longe[1]);
  let course = 0;  // o rumo da arte, como ele já o viu
  let seen = null; // onde ela estava na imagem anterior
  let pace = { x: 0, z: 0 }; // m/s a que ela anda

  /** Do casco de outro barco ao dele, no sítio mais chegado: para que lado fica ele e a quantos m. by: m que ele se mexeu entretanto; half: m do meio dele à ponta. */
  function between({ x, z, heading = 0, half: long = 0 }, [bx, bz], half) {
    let best = [0, 1, Infinity];
    const [os, oc, s, c] = [Math.sin(heading), Math.cos(heading), Math.sin(boat.heading), Math.cos(boat.heading)];
    for (const k of [-1, -0.5, 0, 0.5, 1]) {
      const [px, pz] = [boat.x + bx + s * half * k - x, boat.z + bz + c * half * k - z];
      const along = clamp(px * os + pz * oc, -long, long);
      const [dx, dz] = [px - os * along, pz - oc * along];
      const gap = Math.hypot(dx, dz);
      if (gap < best[2]) best = [dx / (gap || 1), dz / (gap || 1), gap];
    }
    return best;
  }

  /** Leme, motor e água: want, m/s para onde quer ir; turn: rad que lhe falta virar. */
  function drive(dt, want, turn, { pull, answer }) {
    const rudder = want < 0 ? 0 : clamp(turn * ESCOLTA.roda - helm.spin * ESCOLTA.amansa, -1, 1);
    const missing = want - boat.speed;
    const power = clamp(missing * ESCOLTA.motor, -ESCOLTA.perde, ESCOLTA.ganha * pull);
    boat.heading += helm.steer(dt, { rudder, speed: boat.speed, power: clamp(want / 4, -1, 1), engine: want !== 0, turn: answer });
    boat.speed += (power - helm.drag(boat.speed) * boat.speed) * dt;
    const way = boat.heading - helm.slip;
    boat.x += Math.sin(way) * boat.speed * dt;
    boat.z += Math.cos(way) * boat.speed * dt;
    boat.rudder = rudder;
  }

  return {
    helm,
    /** Já ao pé da arte, no lugar dele e à mesma pressa. */
    place(arte, swell) {
      const { side, ahead } = stationOf(swell);
      const [sin, cos] = [Math.sin(arte.heading), Math.cos(arte.heading)];
      Object.assign(boat, { x: arte.x + side * cos + ahead * sin, z: arte.z - side * sin + ahead * cos, heading: arte.heading, speed: Math.max(0, arte.speed ?? 0) });
      this.meet(arte);
    },
    /** Começa a acompanhá-la daqui. */
    meet(arte) {
      course = arte.heading;
      seen = null;
      pace = { x: Math.sin(arte.heading) * (arte.speed ?? 0), z: Math.cos(arte.heading) * (arte.speed ?? 0) };
      helm.spin = helm.slip = 0;
    },
    /** A direito para um rumo, a esta pressa. */
    head(dt, heading, speed, boatIs) { drive(dt, speed * Math.max(0.3, Math.cos(wrap(heading - boat.heading))), wrap(heading - boat.heading), boatIs); },
    /**
     * Até um sítio, sozinho: goal: { x, z }; pace: m/s; near: m a que começa a abrandar. shun e size: como em keep e m do meio dele à ponta. Desvia-se para estibordo de quem vem de frente e, com o caminho fechado, abranda e espera.
     */
    go(dt, { goal, pace, near = 14, shun = [], half = 4.2, pull = 1, answer = 1 }) {
      if (dt <= 0) return;
      const [dx, dz] = [goal.x - boat.x, goal.z - boat.z];
      const far = Math.hypot(dx, dz) || 1e-6;
      const hurry = pace * clamp(far / near, 0, 1);
      const to = { x: (dx / far) * hurry, z: (dz / far) * hurry };
      const [hs, hc] = [Math.sin(boat.heading), Math.cos(boat.heading)];
      let slow = 1;
      for (const other of shun) {
        const { vx = 0, vz = 0, room } = other;
        if (Math.hypot(other.x - boat.x, other.z - boat.z) > (other.half ?? 0) + half + 4 * room + 12) continue;
        const [ax, az, gap] = between(other, [0, 0], half);
        const later = ESCOLTA.adivinha * 2;
        const soon = between(other, [later * (boat.speed * hs - vx), later * (boat.speed * hc - vz)], half)[2];
        const crowd = clamp((1.8 * room - Math.min(gap, soon)) / (0.8 * room), 0, 1.6);
        if (!crowd) continue;
        const [ahead, side] = [-(ax * hs + az * hc), -(ax * hc - az * hs)]; // onde ele fica, visto daqui
        const way = side > 0.35 ? -1 : 1; // à direita, passa-se pela esquerda dele; de frente, para estibordo
        const turn = Math.max(0, ahead) * crowd * ESCOLTA.foge;
        to.x += ax * crowd * ESCOLTA.foge * 0.7 + hc * way * turn;
        to.z += az * crowd * ESCOLTA.foge * 0.7 - hs * way * turn;
        slow = Math.min(slow, 1 - 0.55 * clamp(ahead, 0, 1) * Math.min(1, crowd));
      }
      const want = Math.min(Math.hypot(to.x, to.z), pace * slow);
      const turn = want > 0.25 ? wrap(Math.atan2(to.x, to.z) - boat.heading) : 0;
      drive(dt, want <= 0.25 ? 0 : want * Math.max(0.25, Math.cos(turn)), turn, { pull, answer });
    },
    /**
     * arte: { x, z, heading, speed }. spot: { x, z }, onde espera durante o lanço, ou null: acompanha-a. shun: [{ x, z, room }], o que tem de contornar, e a quantos m. swell: ver stationOf.
     * pull e answer: força do motor e resposta ao leme, com o que leva; top: parte da velocidade que o casco ainda dá.
     */
    keep(dt, { arte, spot = null, shun = [], swell = 1, pull = 1, answer = 1, top = 1 }) {
      if (dt <= 0) return;
      const moved = seen ? { x: arte.x - seen.x, z: arte.z - seen.z } : { x: pace.x * dt, z: pace.z * dt };
      if (Math.hypot(moved.x, moved.z) > JUMP) { // mudou de sítio: ele também
        boat.x += moved.x;
        boat.z += moved.z;
      } else {
        const ease = 1 - Math.exp(-3 * dt);
        pace.x += (moved.x / dt - pace.x) * ease;
        pace.z += (moved.z / dt - pace.z) * ease;
      }
      seen = { x: arte.x, z: arte.z };
      course += wrap(arte.heading - course) * (1 - Math.exp(-ESCOLTA.repara * dt));
      const { side, ahead } = stationOf(swell);
      const [sin, cos] = [Math.sin(course), Math.cos(course)];
      const goal = spot ?? { x: arte.x + side * cos + ahead * sin, z: arte.z - side * sin + ahead * cos };
      const going = spot ? { x: 0, z: 0 } : pace;
      const run = Math.hypot(going.x, going.z);
      const [dx, dz] = [goal.x - boat.x, goal.z - boat.z];
      const far = Math.hypot(dx, dz) || 1e-6;
      // O que lhe falta junta-se ao andar da arte: é isso que lhe dá o rumo e a pressa.
      const free = ESCOLTA.folga[0] + (ESCOLTA.folga[1] - ESCOLTA.folga[0]) * clamp(run / 2, 0, 1);
      const [hs, hc] = [Math.sin(boat.heading), Math.cos(boat.heading)];
      const astern = (dx * hs + dz * hc) / far < -0.1; // o lugar ficou para trás: deixa-a passar, em vez de dar a volta
      let hurry = Math.min(Math.max(0, far - free) * ESCOLTA.chega, far > ESCOLTA.longe[0] ? ESCOLTA.longe[1] : ESCOLTA.pressa + 0.06 * far);
      if (astern && far < 45) hurry = Math.min(hurry, 0.75 * run);
      const to = { x: going.x + (dx / far) * hurry, z: going.z + (dz / far) * hurry };
      // Nunca em cima da arte nem de uma cuba largada. Conta também onde vão estar daqui a pouco.
      let crowd = 0;
      const later = (v) => v * ESCOLTA.adivinha;
      const own = [boat.speed * hs, boat.speed * hc];
      for (const other of [{ ...arte, half: 4.5 * swell, room: (2.65 + ESCOLTA.largo) * swell, vx: pace.x, vz: pace.z }, ...shun]) {
        const { vx = 0, vz = 0, room } = other;
        const [ax, az, gap] = between(other, [0, 0], 4.2 * swell);
        const soon = between(other, [later(own[0] - vx), later(own[1] - vz)], 4.2 * swell)[2];
        const near = clamp((1.6 * room - Math.min(gap, soon)) / (0.6 * room), 0, 1.5);
        if (!near) continue;
        crowd = Math.max(crowd, near);
        to.x += ax * near * ESCOLTA.foge;
        to.z += az * near * ESCOLTA.foge;
        if (gap >= room) continue;
        const push = Math.min((room - gap) * 1.5, ESCOLTA.afasta + Math.max(0, vx * ax + vz * az) + 5 * Math.max(0, room - ESCOLTA.largo * 0.6 * swell - gap)) * dt;
        boat.x += ax * push;
        boat.z += az * push;
      }
      const want = Math.min(Math.hypot(to.x, to.z), ESCOLTA.longe[1] * top);
      const turn = want > 0.35 ? wrap(Math.atan2(to.x, to.z) - boat.heading) : 0;
      if (want <= 0.35) drive(dt, 0, 0, { pull, answer });
      else if (Math.abs(turn) > 1.9 && crowd > 0 && run < 2.5) drive(dt, -Math.min(ESCOLTA.re, want), 0, { pull, answer }); // a arte vem para cima dele: à ré
      else drive(dt, want * Math.max(0.2, Math.cos(turn)), turn, { pull, answer });
    },
  };
}
