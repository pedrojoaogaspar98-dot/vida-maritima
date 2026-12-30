// O motor da arte: há um só, e é aqui que se sabe onde ele está. Todas as cenas leem este estado; nenhuma faz outro motor nem guarda onde ele anda.
import { MOTOR_MOUNT, boatMaterials, buildOutboard } from './arte.js';

/** Onde pode estar. Só se passa ao estado do lado, para a frente (sair) ou para trás (guardar). */
export const LOBA = 'LOBA';               // em terra, na lobá
export const CUBA = 'CUBA';               // deitado na cuba, a caminho
export const A_CARREGAR = 'A_CARREGAR';   // nos braços de dois homens, entre a cuba e a arte
export const MONTADO = 'MONTADO';         // na popa da arte, pronto a trabalhar
const ORDER = [LOBA, CUBA, A_CARREGAR, MONTADO];

const GOLD = '#ffc21a';
const CORE = [0, 0, -0.4];                // o meio do motor, visto do aperto: é por aqui que se agarra

export function createMotor(scene) {
  const outboard = buildOutboard(scene, boatMaterials(scene), { folds: true });
  const { node } = outboard;
  const core = new BABYLON.Vector3(...CORE);
  let state = MONTADO;
  let gold = false;
  let stern = null;     // a arte
  let onMove = null;

  /** Põe-no aqui: at é onde fica o meio dele e turn como está virado, nas medidas de parent (null: o mundo). */
  function lay(parent, at, turn) {
    node.parent = parent;
    node.setEnabled(true);
    node.rotationQuaternion ??= new BABYLON.Quaternion();
    node.rotationQuaternion.copyFrom(turn);
    core.rotateByQuaternionToRef(turn, node.position);
    at.subtractToRef(node.position, node.position);
  }

  /** Dourado só enquanto o jogador lhe pode tocar. */
  function shine(on) {
    if (on === gold) return;
    gold = on;
    for (const mesh of outboard.parts()) {
      mesh.overlayColor = BABYLON.Color3.FromHexString(GOLD);
      mesh.overlayAlpha = 0.55;
      mesh.renderOverlay = on;
    }
  }

  function settle() {
    shine(false);
    const fitted = state === MONTADO;
    outboard.fold(!fitted);
    if (fitted) {
      node.parent = stern;
      node.rotationQuaternion = null;
      node.rotation.setAll(0);
      node.position.set(...MOTOR_MOUNT);
      node.setEnabled(true);
    } else for (const mesh of outboard.submerged) mesh.setEnabled(false);
    onMove?.(fitted);
  }

  const motor = {
    outboard,
    get state() { return state; },
    get fitted() { return state === MONTADO; },
    get gold() { return gold; },
    shine,
    /** A popa onde encaixa. moved(fitted): avisa a arte de que ele chegou ou saiu. */
    belongs(root, moved) {
      stern = root;
      onMove = moved;
      settle();
    },
    /** Ao abrir o jogo: já lá está, ou ainda está na lobá. */
    begin(where) {
      state = where;
      settle();
      if (state === LOBA) node.setEnabled(false); // com a lobá fechada não se vê
    },
    /** Passa ao estado do lado. Não salta nenhum. */
    to(next) {
      if (Math.abs(ORDER.indexOf(next) - ORDER.indexOf(state)) !== 1) throw new Error(`O motor não passa de ${state} para ${next}`);
      state = next;
      settle();
    },
    /** Vai até lá por todos os estados do caminho, um a um: é o que faz quem passa a cena à frente. */
    reach(target) {
      while (state !== target) motor.to(ORDER[ORDER.indexOf(state) + Math.sign(ORDER.indexOf(target) - ORDER.indexOf(state))]);
    },
    /** Quem o tem agora (where) põe-no no sítio. Se ele não estiver nesse estado, não acontece nada. */
    lay(where, parent, at, turn) { if (state === where && where !== MONTADO) lay(parent, at, turn); },
    /** O meio dele, no mundo, para se lhe tocar. */
    get centre() { return BABYLON.Vector3.TransformCoordinates(new BABYLON.Vector3(0, 0.3, CORE[2]), node.computeWorldMatrix(true)); },
  };
  return motor;
}
