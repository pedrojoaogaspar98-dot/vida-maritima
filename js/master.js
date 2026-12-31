// O mestre da arte. A navegar vai sentado no seu banco, à proa, e dá o rumo com o braço. Da safa ao fim da alagem está
// de pé, à frente do banco, e acompanha cada passo: aponta a volta, manda puxar, manda parar, marca o ritmo da alagem.
import { createPerson, createWorker, onKnee, OUTFITS } from './crew.js';
import { fuseParts } from './puppets.js';

const SPOT = { x: -0.3, z: 3.17 }; // m: onde fica de pé, ao lado do cabo do mastro
const EASE = 6;                    // rapidez com que muda de gesto
const GLANCE = [6, 2.4];           // s: de quanto em quanto tempo olha para a rede a sair, e durante quanto

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
const clamp01 = (n) => Math.max(0, Math.min(1, n));

// Mãos nas medidas dele: direita, altura a partir dos pés, frente.
const HIP = [0.25, 0.98, 0.06];
const onHip = (side) => [side * HIP[0], HIP[1], HIP[2]];

/** Cada gesto: para onde está virado (0: proa; negativo: bombordo), o corpo e as mãos, esquerda e direita. */
const GESTURES = {
  /** A ver, de mãos na cintura. */
  watch: () => ({ turn: -1.9, lean: 0.04, hands: [onHip(-1), onHip(1)] }),
  /** Braço no ar: é agora. */
  signal: (t) => ({ turn: -2.5, lean: 0, hands: [onHip(-1), [0.24, 1.9 + 0.08 * Math.sin(t * 7), 0.16]] }),
  /** Na volta: o braço para bombordo mostra a curva, mais aberto ou mais apertado, e de vez em quando olha para a rede a sair. */
  set: (t, steer) => (t % GLANCE[0] < GLANCE[1]
    ? { turn: -2.7, lean: 0.06, hands: [onHip(-1), [0.3, 1.32 + 0.05 * Math.sin(t * 4), 0.5]] }
    : { turn: -0.5, lean: 0.05, hands: [[-0.42 + 0.2 * steer, 1.42 + 0.04 * Math.sin(t * 3), 0.38 + 0.12 * steer], onHip(1)] }),
  /** De noite, na volta: a lanterna na mão direita, virada para a abertura do cerco (ver torch.js). */
  light: (t, steer, aim) => ({ turn: aim, lean: 0.08, hands: [onHip(-1), [0.12, 1.42 + 0.02 * Math.sin(t * 2), 0.52]] }),
  /** Aponta a boia, à popa, por bombordo. */
  grab: (t) => ({ turn: -2.5, lean: 0.12, hands: [onHip(-1), [0.16, 1.4 + 0.05 * Math.sin(t * 6), 0.55]] }),
  /** Mão à roda no ar: puxa! */
  purse: (t) => ({ turn: -2.75, lean: 0.03, hands: [onHip(-1), [0.26 + 0.12 * Math.cos(t * 6), 1.82, 0.2 + 0.12 * Math.sin(t * 6)]] }),
  /** Os dois braços no ar: pára! */
  stop: (t) => ({ turn: -2.6, lean: 0, hands: [-1, 1].map((side) => [side * (0.3 + 0.12 * Math.sin(t * 9)), 1.78, 0.24]) }),
  /** Marca o ritmo aos homens que alam. */
  haul: (t) => {
    const beat = Math.sin(t * 5);
    return { turn: -2.7, lean: 0.12 + 0.08 * beat, hands: [-1, 1].map((side) => [side * 0.17, 1.22 + 0.2 * beat, 0.42 - 0.1 * beat]) };
  },
  /** O dourado ao lado: conta as salabardadas. */
  side: (t) => ({ turn: -1.75, lean: 0.06, hands: [onHip(-1), [0.12, 1.3 + 0.07 * Math.sin(t * 3), 0.52]] }),
  /** Manda arrumar, a apontar de um lado ao outro. */
  tidy: (t) => ({ turn: -2.95 + 0.25 * Math.sin(t * 1.1), lean: 0.06, hands: [onHip(-1), [0.2, 1.2, 0.5]] }),
};

/** bench: ponto do banco onde se senta; footAt e standAt: altura do piso, sentado e de pé. */
export function createMaster(scene, parent, { bench, footAt, standAt }) {
  const frame = new BABYLON.TransformNode('master', scene); // parado na origem: as medidas são as do barco
  const seated = createPerson(scene, frame, OUTFITS.master, {
    seat: bench.add(v3(0, 0.1, 0)),
    feet: [-0.27, 0.27].map((x) => v3(x, footAt + 0.085, bench.z + 0.42)),
  });
  const upright = createWorker(scene, frame, 'master', {});
  const all = [...seated.meshes, ...upright.meshes];
  const fused = fuseParts(scene, 'master', all, parent);
  const hand = v3(SPOT.x, standAt + 1.4, SPOT.z); // a direita, nas medidas do barco
  let time = 0;
  let now = null;   // o gesto em que está, de pé; null: sentado
  let drawn = null; // rumo desenhado, sentado
  upright.holder.scaling.setAll(0);
  upright.stand(SPOT.x, standAt, SPOT.z);

  /** Aponta com o braço para o lado para onde manda virar; a direito, tem as mãos nos joelhos. */
  function direct(rudder) {
    if (rudder === drawn) return;
    drawn = rudder;
    const rotation = [0.08, rudder * 0.35, 0];
    const amount = clamp01((Math.abs(rudder) - 0.08) / 0.5);
    const pointing = amount * amount * (3 - 2 * amount);
    seated.pose(rotation, seated.knees.map((knee, i) => {
      const side = i ? 1 : -1;
      if (side * rudder <= 0) return onKnee(knee);
      const out = seated.shoulderAt(i, rotation).add(v3(side * 0.42, 0.06, 0.36));
      return BABYLON.Vector3.Lerp(onKnee(knee), out, pointing);
    }));
    fused.sync(0, all.length);
  }

  function act(dt, gesture, steer, aim) {
    time += dt;
    const goal = GESTURES[gesture](time, steer, aim);
    // Levanta-se do banco: começa dobrado, com as mãos nos joelhos.
    now ??= { turn: 0, lean: 0.85, hands: [[-0.14, 0.6, 0.3], [0.14, 0.6, 0.3]] };
    const k = 1 - Math.exp(-EASE * dt);
    now.turn += Math.atan2(Math.sin(goal.turn - now.turn), Math.cos(goal.turn - now.turn)) * k;
    now.lean += (goal.lean - now.lean) * k;
    now.hands = now.hands.map((hand, i) => hand.map((n, axis) => n + (goal.hands[i][axis] - n) * k));
    const [sin, cos] = [Math.sin(now.turn), Math.cos(now.turn)];
    upright.face(now.turn);
    const [left, right] = now.hands.map(([aside, up, ahead]) => v3(
      SPOT.x + aside * cos + ahead * sin, standAt + up, SPOT.z - aside * sin + ahead * cos));
    upright.reach(left, right, now.lean);
    hand.copyFrom(right);
    fused.sync(0, all.length);
  }

  return {
    meshes: [fused.mesh],
    /** Onde tem a mão direita, de pé. */
    hand,
    /** gesture: um dos gestos de cima; null: sentado no banco. rudder: para onde manda virar, de -1 a 1. aim: rad da proa para onde aponta a lanterna. */
    update(dt, gesture, rudder, aim) {
      if (Boolean(gesture) !== Boolean(now)) {
        seated.holder.scaling.setAll(gesture ? 0 : 1);
        upright.holder.scaling.setAll(gesture ? 1 : 0);
        drawn = null;
      }
      if (gesture) act(dt, gesture, rudder, aim);
      else {
        now = null;
        direct(rudder);
      }
    },
  };
}
