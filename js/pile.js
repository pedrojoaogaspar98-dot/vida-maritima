// Monte de peixe dentro de um barco: cresce com as caixas, em altura e para os lados, até encher o interior de ponta a ponta.
import { HOLD_Y, closestSection, widthAt } from './arte.js';
import { FULL_BOXES } from './fish.js';

export const DUMP = { x: 0.56, z: 0.33 }; // onde o salabardo despeja
/** O interior do dourado. middle: z do meio do monte; aft e fore: m daí até à popa e à proa, com ele cheio; start: o mesmo, com quase nada; top: m para onde a altura tende; heavy: caixas, quanto maior mais devagar sobe; full: caixas que o enchem; dump: onde o salabardo despeja. */
const HOLD = { middle: 0.3, aft: 2.6, fore: 2.35, start: 0.35, top: 1.0, heavy: 50, full: FULL_BOXES, dump: DUMP };
const [ALONG, ACROSS] = [29, 13]; // pontos do pano que dá corpo ao monte
const REDRAW = 0.12;          // s: refazer o monte em todos os fotogramas pesa num telemóvel
const GOLDEN = 0.6180339887;

const clamp01 = (n) => Math.max(0, Math.min(1, n));
const mix = (a, b, k) => a + (b - a) * k;
const chance = (seed) => {
  const r = Math.sin(seed * 91.7 + 3.1) * 43758.5453;
  return r - Math.floor(r);
};

/** swarm: peixes de um só molde, com put, flush e show; count: quantos são. space: ver HOLD. */
export function createPile(swarm, count, parent, { middle: MIDDLE, aft: AFT, fore: FORE, start, top: TOP, heavy: HEAVY, full: FULL, dump } = HOLD) {
  const scene = parent.getScene();
  swarm.mesh.parent = parent;
  swarm.show(0);

  const body = new BABYLON.Mesh('fish-pile', scene);
  const positions = new Float32Array(ALONG * ACROSS * 3);
  const indices = [];
  const colors = [];
  for (let i = 0; i < ALONG; i++) {
    for (let c = 0; c < ACROSS; c++) {
      const shade = 0.75 + 0.35 * chance(i * 31 + c);
      colors.push(0.42 * shade, 0.5 * shade, 0.55 * shade, 1);
      if (i === ALONG - 1 || c === ACROSS - 1) continue;
      const a = i * ACROSS + c;
      indices.push(a, a + 1, a + ACROSS, a + 1, a + ACROSS + 1, a + ACROSS);
    }
  }
  const normals = new Float32Array(positions.length);
  const data = new BABYLON.VertexData();
  Object.assign(data, { positions, indices, normals, colors });
  data.applyToMesh(body, true);
  const material = new BABYLON.StandardMaterial('fish-pile', scene);
  material.specularColor = new BABYLON.Color3(0.35, 0.35, 0.35);
  material.backFaceCulling = false;
  body.material = material;
  body.parent = parent;
  body.isPickable = false;
  body.alwaysSelectAsActiveMesh = true;
  body.setEnabled(false);

  let wait = 0;   // s desde o último desenho
  let drawn = 0;  // cocuruto já desenhado
  let load = 0;   // caixas a bordo
  let bump = 0;   // m do cocuruto que o último despejo deixou, até a pá o espalhar
  let shown = 0;  // caixas que o monte mostra: vai atrás, a assentar

  /** Altura e comprimentos do monte com estas caixas. */
  function shapeOf(boxes) {
    const share = clamp01(boxes / FULL);
    const grown = clamp01(share * 1.7) ** 0.6; // já vai de ponta a ponta antes de estar cheio; daí em diante só sobe
    return { height: TOP * (1 - Math.exp(-Math.min(boxes, FULL) / HEAVY)), aft: mix(start, AFT, grown), fore: mix(start, FORE, grown), flat: share * share };
  }

  /** Corte do monte em z: altura no meio e meia-largura até ao casco. */
  function sliceAt({ height, aft, fore, flat }, z) {
    const far = (z - MIDDLE) / (z < MIDDLE ? aft : fore);
    const rise = height * mix(Math.max(0, 1 - far * far) ** 0.95, 1 - 0.2 * Math.min(1, Math.abs(far)) ** 4, flat); // cheio, fica quase raso
    return { rise, half: Math.max(0.05, widthAt(closestSection(z), HOLD_Y + 0.12 + rise * 0.5) - 0.07) };
  }
  /** Cocuruto onde o salabardo despeja. */
  const bumpAt = (x, z) => bump * Math.exp(-((x - dump.x) ** 2 + (z - dump.z) ** 2) / 0.09);
  const drop = (u, flat) => 1 - mix(0.5, 0.14, flat) * u * u; // mais baixo junto às bordas

  function draw() {
    const on = shown > 0.2;
    body.setEnabled(on);
    swarm.show(on ? Math.round(count * Math.min(1, 0.12 + (shown * 3.6) / FULL)) : 0);
    if (!on) return;
    const shape = shapeOf(shown);
    const zAt = (k) => MIDDLE + (k < 0 ? k * shape.aft : k * shape.fore);
    for (let i = 0; i < ALONG; i++) {
      const z = zAt((i / (ALONG - 1)) * 2 - 1);
      const { rise, half } = sliceAt(shape, z);
      for (let c = 0; c < ACROSS; c++) {
        const u = (c / (ACROSS - 1)) * 2 - 1;
        positions.set([u * half, HOLD_Y + 0.01 + rise * drop(u, shape.flat) * 0.96 + bumpAt(u * half, z), z], (i * ACROSS + c) * 3);
      }
    }
    BABYLON.VertexData.ComputeNormals(positions, indices, normals);
    body.updateVerticesData('position', positions);
    body.updateVerticesData('normal', normals);
    // Peixes deitados à superfície, cada um inclinado com o monte.
    for (let i = 0; i < count; i++) {
      const z = zAt((((i * GOLDEN) % 1) * 2 - 1) * 0.99);
      const { rise, half } = sliceAt(shape, z);
      let u = (chance(i) * 2 - 1) * 0.93;
      // Um peixe tem 40 cm: encostado ao casco não o pode furar.
      const room = Math.max(0.05, widthAt(closestSection(z), HOLD_Y + rise * drop(u, shape.flat)) - 0.2);
      u = Math.max(-1, Math.min(1, (u * Math.min(half, room)) / half));
      const near = sliceAt(shape, z + 0.1).rise;
      swarm.put(i, u * half, HOLD_Y + 0.05 + rise * drop(u, shape.flat) + bumpAt(u * half, z) + 0.035 * chance(i + 700), z,
        chance(i + 90) * 6.3, 0.35 * (chance(i + 7) - 0.5) - 0.3 * Math.max(-1, Math.min(1, (near - rise) * 10)), 1.25 + 0.5 * chance(i + 33));
    }
    swarm.flush();
  }

  return {
    setLoad(boxes) {
      if (boxes > load) bump = Math.min(0.3, bump + 0.17);
      load = boxes;
    },
    get bump() { return bump; },
    /** Ponta do monte para o lado da popa, onde trabalha a pá. */
    get aft() { return MIDDLE - shapeOf(shown).aft; },
    /** A pá espalha o que está amontoado. */
    spread(dt) { bump *= Math.exp(-1.5 * dt); },
    /** Altura do monte por cima do fundo, neste ponto do barco. */
    topAt(x, z) {
      const shape = shapeOf(shown);
      const { rise, half } = sliceAt(shape, z);
      return shown > 0.2 ? HOLD_Y + rise * drop(Math.max(-1, Math.min(1, x / half)), shape.flat) : HOLD_Y;
    },
    update(dt) {
      if (Math.abs(load - shown) < 0.02 && Math.abs(bump - drawn) < 0.002) return;
      wait += dt;
      if (wait < REDRAW) return;
      drawn = bump;
      shown += (load - shown) * (1 - Math.exp(-2.5 * wait));
      wait = 0;
      draw();
    },
  };
}
