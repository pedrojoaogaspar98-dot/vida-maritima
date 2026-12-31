// Rede de cerco na água: cortina de malha por zonas, boias, argolas, boia de ponta e os cabos até à arte.
import { ALAR, SINAIS } from './torrent.js';
import { GUN, SEINE, boatMaterials, gunBar, portRail } from './arte.js';
import { createStrands } from './gear.js';
import { ALTURA_REDE } from './yield.js';

export const LENGTH = SEINE.length; // m
export const RINGS = SEINE.rings;
const STEP = 2;                  // m de rede entre dois pontos
const COUNT = LENGTH / STEP + 1;
const SLACKEN = 50;              // pontos de cada lado que vão atrás das pontas da rede, no fecho
const ROWS = 8;                  // da tralha das boias à do chumbo
const SINK = 26;                 // s até o chumbo chegar ao fundo da rede
const SPREAD = 2.5;              // s em que fica aberta à superfície, com as boias, antes de o chumbo a levar
const SPREAD_WIDTH = 7;          // m de pano aberto à superfície
const BELLY = 1.7;               // m de barriga: a rede leva folga, nunca é uma parede
const CORK_GAP = 1.25;           // m entre boias
const RING_FALL = 0.9;           // s da pistola à água
const BAG_DEEP = 2.4;            // m do saco, quando só resta ele na água
// Nas medidas do barco: por onde a rede sai e onde ficam os cabos.
const EXIT_Z = -0.75;            // zona de trabalho: por aqui se fecha e se ala
const RUN_Z = -1.95;             // por aqui sai a rede, encostada ao cunho
const WINCH_HEADS = [[0.76, 1.57, 0.87], [0.68, 1.57, 1.28]]; // os dois cabeços do guincho, um para cada cabo
const WINCH_HOLD = [0.44, 1.23, 0.56];

// O molho das argolas a bordo: em cima da divisão da proa, a bombordo, enfiadas na artinida.
const BUNCH = { from: -0.66, to: -1.08, y: 1.27, z: 0.74 };

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
const clamp01 = (n) => Math.max(0, Math.min(1, n));
const ringAt = (r) => (r * LENGTH) / (RINGS - 1); // m de rede onde vai cada argola, da cabeça à ponta
const smooth = (t) => t * t * (3 - 2 * t);
const mix = (a, b, k) => a + (b - a) * k;
/** Parte da altura a que já desceu o chumbo, tantos segundos depois de sair. */
const sinkAt = (age) => 1 - Math.exp((-3 * Math.max(0, age - SPREAD)) / SINK);

const VERTEX = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec2 vUV;
varying float vY;
varying vec2 vAt;
void main() {
  vec4 p = world * vec4(position, 1.0);
  vUV = uv;
  vY = p.y;
  vAt = p.xz;
  gl_Position = viewProjection * p;
}`;

// uv: metros ao longo da rede e altura, de 0 (boias) a 1 (chumbo).
const FRAGMENT = `
#extension GL_OES_standard_derivatives : enable
precision highp float;
varying vec2 vUV;
varying float vY;
varying vec2 vAt;
uniform vec3 lantern;   // as lanternas da arte: x, z e força
uniform float wet;      // 1: vista através da água
uniform float paid;     // m de rede já largada
uniform float hauled;   // m de rede já alada
uniform float dim;      // 1 de dia, menos de noite
void main() {
  if (wet > 0.5 && (vUV.x > paid || vUV.x < hauled)) discard;
  // Asas e corpo de malha aberta; saco, na ponta de fecho, de malha apertada e reforçada.
  float bag = step(264.0, vUV.x);
  float size = mix(vUV.x < 84.0 ? 0.95 : 0.75, 0.42, bag);
  vec2 p = vec2(vUV.x, vUV.y * ${ALTURA_REDE.toFixed(1)}) / size;
  float blur = fwidth(p.x) + fwidth(p.y);
  // Longe, a malha verdadeira não se distingue: fica um fio em cada dois, ou em cada quatro ou oito, para se ler na mesma.
  float every = blur < 0.24 ? 1.0 : blur < 0.48 ? 2.0 : blur < 0.96 ? 4.0 : 8.0;
  vec2 d = abs(fract(vec2(p.x + p.y, p.x - p.y) / every + 0.5) - 0.5);
  float thread = (mix(0.055, 0.09, bag) + blur * 0.5) / every;
  bool line = min(d.x, d.y) < thread;
  bool seam = abs(fract(vUV.x / 25.0 + 0.5) - 0.5) * 25.0 < 0.1 + blur * 0.3;  // emendas reforçadas
  bool lead = vUV.y > 0.975;
  if (!line && !seam && !lead) discard;
  vec3 color = mix(vec3(0.05, 0.06, 0.07), vec3(0.42, 0.10, 0.19), max(bag, step(92.0, vUV.x) * step(vUV.x, 159.0)));
  if (vUV.y < 0.13) color = vec3(0.12, 0.52, 0.36);
  if (seam) color = vec3(0.62, 0.55, 0.38);
  if (lead) color = vec3(0.55, 0.58, 0.60);
  if (wet > 0.5) color = mix(vec3(0.19, 0.35, 0.42), color, 0.85 * exp(min(vY, 0.0) * 0.15));
  // À tona, o fio molhado brilha: é assim que se vê a malha acabada de sair.
  color = mix(color, vec3(0.70, 0.78, 0.78), 0.42 * smoothstep(-1.6, -0.3, vY));
  vec2 off = vAt - lantern.xy;
  gl_FragColor = vec4(color * (dim + lantern.z * vec3(1.5, 1.25, 0.85) * exp(-dot(off, off) / 260.0)), 1.0);
}`;

function createSheet(scene, name, across, rows, wet) {
  const material = new BABYLON.ShaderMaterial(name, scene, { vertexSource: VERTEX, fragmentSource: FRAGMENT }, {
    attributes: ['position', 'uv'], uniforms: ['world', 'viewProjection', 'wet', 'paid', 'hauled', 'dim', 'lantern'],
  });
  material.backFaceCulling = false;
  material.setFloat('wet', wet ? 1 : 0);
  material.setFloat('paid', 0);
  material.setFloat('hauled', 0);
  material.setFloat('dim', 1);
  material.setVector3('lantern', v3(0, 0, 0));
  if (wet) {
    // A água desenha-se primeiro e é opaca: a cortina só aparece onde fica por baixo dela.
    material.depthFunction = BABYLON.Constants.GREATER;
    material.disableDepthWrite = true;
  }
  const positions = new Float32Array(across * rows * 3);
  const uvs = new Float32Array(across * rows * 2);
  const indices = [];
  for (let i = 0; i < across - 1; i++) {
    for (let r = 0; r < rows - 1; r++) {
      const a = i * rows + r;
      indices.push(a, a + 1, a + rows, a + 1, a + rows + 1, a + rows);
    }
  }
  const mesh = new BABYLON.Mesh(name, scene);
  const data = new BABYLON.VertexData();
  Object.assign(data, { positions, indices, uvs });
  data.applyToMesh(mesh, true);
  mesh.material = material;
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.setEnabled(false);
  return { mesh, material, positions, uvs, flush() { mesh.updateVerticesData('position', positions); mesh.updateVerticesData('uv', uvs); } };
}

/** Muitas peças iguais, cada uma com a sua posição. */
function createSwarm(mesh, count) {
  const buffer = new Float32Array(count * 16);
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.thinInstanceSetBuffer('matrix', buffer, 16, false);
  mesh.setEnabled(false);
  const [scale, turn, at, matrix] = [v3(1, 1, 1), new BABYLON.Quaternion(), v3(0, 0, 0), new BABYLON.Matrix()];
  return {
    mesh,
    put(i, x, y, z, size = 1, yaw = 0, pitch = 0) {
      scale.setAll(size);
      BABYLON.Quaternion.RotationYawPitchRollToRef(yaw, pitch, 0, turn);
      BABYLON.Matrix.ComposeToRef(scale, turn, at.set(x, y, z), matrix);
      matrix.copyToArray(buffer, i * 16);
    },
    flush() { mesh.thinInstanceBufferUpdated('matrix'); },
  };
}

function plain(scene, name, hex, glow = 0) {
  const material = new BABYLON.StandardMaterial(name, scene);
  material.diffuseColor = BABYLON.Color3.FromHexString(hex);
  material.emissiveColor = material.diffuseColor.scale(glow);
  material.specularColor = BABYLON.Color3.Black();
  return material;
}

/** Tem de ser criada logo a seguir ao mar e antes dos barcos, para a cortina se ver através da água. */
export function createSeine(scene, ocean) {
  const curtain = createSheet(scene, 'seine-curtain', COUNT, ROWS, true);
  const stream = createSheet(scene, 'seine-stream', 9, 8, false);
  const cork = BABYLON.MeshBuilder.CreateSphere('seine-cork', { diameterX: 0.3, diameterY: 0.3, diameterZ: 0.5, segments: 5 }, scene);
  cork.material = plain(scene, 'seine-cork', '#f0c022', 0.25);
  const corks = createSwarm(cork, Math.floor(LENGTH / CORK_GAP));
  const ringMesh = BABYLON.MeshBuilder.CreateTorus('seine-ring', { diameter: 0.2, thickness: 0.035, tessellation: 12 }, scene);
  ringMesh.material = plain(scene, 'seine-ring', '#c9ced2', 0.2);
  const rings = createSwarm(ringMesh, RINGS);

  const nodes = Array.from({ length: COUNT }, () => ({ x: 0, z: 0, age: -1 }));
  const drawn = Array.from({ length: COUNT }, () => ({ x: 0, z: 0 })); // já com o aperto do fecho
  const falls = new Array(RINGS).fill(-1); // s desde que a argola saiu da pistola
  let boat = null;
  let straps = null;
  let lines = null;
  let thrown = -1;
  let world = null;
  const local = (x, y, z) => BABYLON.Vector3.TransformCoordinates(v3(x, y, z), world);
  let reeled = 0;    // seine.heads do instante anterior
  let doorZ = RUN_Z; // por onde passa a rede agora
  const exit = () => {
    const rail = portRail(doorZ);
    return local(rail.x - 0.55, 0, doorZ);
  };

  const seine = {
    /** De noite a rede vê-se menos. lantern: as lanternas da arte, { x, z, power }. */
    setNight(k, { x, z, power } = { x: 0, z: 0, power: 0 }) {
      for (const { material } of [curtain, stream]) {
        material.setFloat('dim', 1 - 0.65 * k);
        material.setVector3('lantern', v3(x, z, power));
      }
    },
    /** Por onde a rede passa à superfície, só a que está na água: um ponto em cada quatro. */
    get outline() { return drawn.filter((_, i) => i % 4 === 0 && nodes[i].age >= 0 && i * STEP >= seine.haul * LENGTH); },
    nodes,
    grow: 1,           // vezes que as boias crescem, vistas de cima
    paid: 0,           // m largados
    pulls: [0, 0],     // quanto do cabo de fechar já entrou, por cada ponta
    haul: 0,           // parte da rede já alada
    stowed: 0,         // 1: as argolas estão a bordo, num molho, e a artinida amarrada ao guincho
    bunch: RINGS,      // argolas que ainda estão no molho
    cova: 0,           // 1: saco aberto entre os dois cascos
    /** O que resta do cerco: meio, meia-largura, meio comprimento e distância do meio da arte ao lado de fora. */
    loop: { x: 0, z: 0, a: 0, b: 0, outer: 0 },
    gap: 0,            // m a que a corrente deixou as pontas uma da outra
    closed: false,     // o cabo da safa está no guincho
    heads: 0,          // parte do cabo da safa que já entrou; em 1, as cubas (as duas cabeças da rede) estão a bordo
    tow: false,        // a rede acabou e a ponta vai a reboque
    /** Cabeça da rede: a ponta que saiu primeiro, presa à boia pelo rabicho. */
    get head() { return nodes[0]; },
    /** A outra ponta, a última a sair, presa ao serrador (serrador.js). */
    get tail() { return nodes[COUNT - 1]; },
    /** Leva essa ponta para aqui; a rede que está ao pé vai atrás dela. */
    pullTail(x, z) {
      Object.assign(nodes[COUNT - 1], { x, z });
      for (let i = COUNT - 2; i > 0; i--) {
        const [node, next] = [nodes[i], nodes[i + 1]];
        const apart = Math.hypot(node.x - next.x, node.z - next.z);
        if (apart <= STEP) break;
        node.x = next.x + ((node.x - next.x) * STEP) / apart;
        node.z = next.z + ((node.z - next.z) * STEP) / apart;
      }
    },
    get ringsOut() { return falls.filter((t) => t >= 0).length; },
    get out() { return thrown >= 0; },

    attach(owner) {
      boat = owner;
      const mats = boatMaterials(scene);
      const point = Array.from({ length: 6 }, () => v3(0, -5, 0));
      straps = createStrands(scene, null, mats.hawser, 0.016, Array.from({ length: RINGS }, () => point), 4);
      const long = Array.from({ length: 14 }, () => v3(0, 0.5, 0));
      lines = createStrands(scene, boat.root, mats.hawser, 0.022, [long, long], 6);
      lines.hold = createStrands(scene, boat.root, mats.rope, 0.02, [long], 6);
      for (const s of [straps, lines, lines.hold]) s.mesh.setEnabled(false);
    },

    /** "Arreia!": a cabeça da rede vai à água, longe da hélice. A boia já lá está (safa.js). */
    begin() {
      world = boat.root.computeWorldMatrix(true);
      thrown = 0;
      doorZ = RUN_Z;
      seine.paid = 0;
      seine.pulls = [0, 0];
      seine.closed = seine.tow = false;
      seine.gap = seine.heads = reeled = 0;
      seine.haul = seine.cova = seine.stowed = 0;
      seine.bunch = RINGS;
      falls.fill(-1);
      const at = local(-4.2, 0, RUN_Z - 0.4);
      for (const node of nodes) Object.assign(node, { x: at.x, z: at.z, age: -1 });
      nodes[0].age = 0;
      for (const part of [curtain, stream, corks, rings, lines, lines.hold]) part.mesh.setEnabled(true);
    },

    /** Larga mais rede, ao ritmo do casco. */
    pay(metres) {
      const before = seine.paid;
      seine.paid = Math.min(LENGTH, before + metres);
      const at = exit();
      for (let i = Math.floor(before / STEP) + 1; i <= Math.floor(seine.paid / STEP); i++) {
        const back = (seine.paid - i * STEP);
        Object.assign(nodes[i], {
          x: at.x - Math.sin(boat.heading) * back, z: at.z - Math.cos(boat.heading) * back, age: 0,
        });
      }
      // Cada argola cai com o seu troço de chumbo.
      falls.forEach((t, r) => { if (t < 0 && seine.paid >= ringAt(r) - 0.01) falls[r] = 0; });
    },

    /** Meio do cerco. */
    center() {
      const out = nodes.filter((n) => n.age >= 0);
      return { x: out.reduce((s, n) => s + n.x, 0) / out.length, z: out.reduce((s, n) => s + n.z, 0) / out.length };
    },

    /** Está este ponto dentro do cerco? */
    contains(x, z) {
      const line = nodes.filter((n) => n.age >= 0);
      const at = exit();
      line.push(at);
      let inside = false;
      for (let i = 0, j = line.length - 1; i < line.length; j = i++) {
        const [a, b] = [line[i], line[j]];
        if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
      }
      return inside;
    },

    clear() {
      thrown = -1;
      boat.winch.roped = false;
      seine.paid = seine.haul = seine.cova = 0;
      seine.closed = seine.tow = false;
      seine.gap = seine.heads = reeled = 0;
      seine.pulls = [0, 0];
      falls.fill(-1);
      for (const part of [curtain, stream, corks, rings, straps, lines, lines.hold]) part.mesh.setEnabled(false);
    },

    update(dt, current) {
      if (thrown < 0) return;
      thrown += dt;
      if (seine.closed) doorZ += (EXIT_Z - doorZ) * (1 - Math.exp(-1.2 * dt));
      world = boat.root.computeWorldMatrix(true);
      const at = exit();
      for (const node of nodes) {
        if (node.age < 0) {
          node.x = at.x;
          node.z = at.z;
        } else {
          node.age += dt;
          node.x += current.x * dt;
          node.z += current.z * dt;
        }
      }
      if (seine.closed) {
        // As cubas vêm com o cabo da safa e, a bordo, a rede ao pé delas encosta à arte.
        const step = reeled >= 1 ? 1 - Math.exp(-0.8 * dt) : (seine.heads - reeled) / (1 - reeled);
        reeled = seine.heads;
        for (let i = 0; i < 9; i++) {
          const k = (1 - i / 9) * step;
          for (const node of [nodes[i], nodes[COUNT - 1 - i]]) {
            if (node.age < 0) continue;
            node.x += (at.x - node.x) * k;
            node.z += (at.z - node.z) * k;
          }
        }
        // O resto vai atrás, sem a rede esticar: as boias ficam seguidas até à arte.
        for (const side of [(i) => i, (i) => COUNT - 1 - i]) {
          for (let i = 1; i < SLACKEN; i++) {
            const [node, before] = [nodes[side(i)], nodes[side(i - 1)]];
            const apart = Math.hypot(node.x - before.x, node.z - before.z);
            if (node.age < 0 || apart <= 1.1 * STEP) continue;
            node.x = before.x + ((node.x - before.x) * 1.1 * STEP) / apart;
            node.z = before.z + ((node.z - before.z) * 1.1 * STEP) / apart;
          }
        }
      }
      const pull = (seine.pulls[0] + seine.pulls[1]) / 2;
      nodes.forEach((node, i) => {
        drawn[i].x = mix(node.x, at.x, 0.22 * smooth(pull));
        drawn[i].z = mix(node.z, at.z, 0.22 * smooth(pull));
      });
      if (seine.haul > 0) shrink(current);
      drawCurtain(at, current);
      drawCorks(current);
      drawRings(dt, at);
      drawStream(at);
      drawLines();
    },
  };

  /** Metros que a correnteza arrasta a rede enquanto se ala: só ao longo da arte. Nem para baixo do casco, nem para fora, que é por onde vem o barco buscar o peixe. */
  function sweep({ x, z, speed, force }, haul) {
    if (!force) return 0;
    return ((x * Math.sin(boat.heading) + z * Math.cos(boat.heading)) * ALAR.lado * force * (1 - haul)) / speed;
  }

  /** Alada, a rede encolhe para um saco redondo encostado a bombordo; na cova fica estreito e comprido. */
  function shrink(current) {
    const { haul, cova, loop } = seine;
    const left = LENGTH * (1 - haul);
    const round = haul > 0.9 ? 2.7 * mix(1, 0.15, (haul - 0.9) / 0.1) : Math.max(2.7, (0.85 * left) / (2 * Math.PI));
    loop.a = mix(round, Math.min(round, 1.35), cova);
    loop.b = mix(round, Math.min(round, 2.5), cova);
    loop.outer = 1.6 + 2 * loop.a + 0.25;
    const { grow } = boat; // vista de longe a arte está maior, mas o saco não
    const center = local(-1.6 - loop.a / grow, 0, EXIT_Z);
    loop.x = center.x;
    loop.z = center.z;
    const w = smooth(clamp01(haul / 0.2));
    const swept = sweep(current, haul);
    drawn.forEach((d, i) => {
      const angle = 2 * Math.PI * clamp01((i * STEP - LENGTH * haul) / Math.max(0.1, left));
      const far = (1 - Math.cos(angle)) / 2; // o que está longe da arte é que foge
      const p = local(-1.6 + (loop.a * (Math.cos(angle) - 1)) / grow, 0, EXIT_Z + (loop.b * Math.sin(angle) + far * swept) / grow);
      d.x = mix(d.x, p.x, w);
      d.z = mix(d.z, p.z, w);
    });
  }

  const pullAt = (k) => smooth(clamp01(mix(seine.pulls[0], seine.pulls[1], k)));

  function drawCurtain(at, current) {
    const { positions, uvs } = curtain;
    const bagged = smooth(clamp01(seine.haul / 0.2));
    const deep = mix(ALTURA_REDE, BAG_DEEP, smooth(clamp01(seine.haul / 0.85)));
    const under = { x: mix(at.x, seine.loop.x, bagged), z: mix(at.z, seine.loop.z, bagged) }; // onde o fundo se junta
    for (let i = 0; i < COUNT; i++) {
      const [a, b] = [drawn[Math.max(0, i - 1)], drawn[Math.min(COUNT - 1, i + 1)]];
      const run = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const [nx, nz] = [(b.z - a.z) / run, -(b.x - a.x) / run]; // para fora do cerco
      const { age } = nodes[i];
      const sunk = sinkAt(age);
      // Primeiro saem as boias e o pano abre-se à superfície, para dentro do cerco; depois é que o chumbo o leva.
      const flat = SPREAD_WIDTH * clamp01(age / SPREAD) * (1 - sunk) ** 1.6;
      const f = pullAt(i / (COUNT - 1));
      const { x, z } = drawn[i];
      const surface = ocean.heightAt(x, z) - 0.12;
      const room = clamp01((Math.hypot(x - at.x, z - at.z) - 1) / 9) * (1 - bagged); // encostada à arte não faz barriga, para não passar por baixo do casco
      for (let r = 0; r < ROWS; r++) {
        const v = r / (ROWS - 1);
        const belly = BELLY * sunk * room * Math.sin(Math.PI * Math.min(1, v * 0.85)) * (1 + 0.25 * Math.sin(i * 0.7));
        const gather = f * v ** 1.5; // o fundo corre para junto da arte
        const o = (i * ROWS + r) * 3;
        positions[o] = mix(x + nx * (belly - v * flat) + current.x * 4 * v * sunk * room, under.x, gather);
        positions[o + 1] = mix(surface - v * deep * sunk, mix(-0.5 - v, -deep * v, bagged), gather);
        positions[o + 2] = mix(z + nz * (belly - v * flat) + current.z * 4 * v * sunk * room, under.z, gather);
        const u = (i * ROWS + r) * 2;
        uvs[u] = i * STEP;
        uvs[u + 1] = v;
      }
    }
    curtain.material.setFloat('paid', seine.paid);
    curtain.material.setFloat('hauled', seine.haul * LENGTH);
    curtain.flush();
  }

  function drawCorks({ x: toX, z: toZ, force = 0 }) {
    const down = Math.atan2(toX, toZ); // para onde a correnteza as deita
    const total = Math.floor(LENGTH / CORK_GAP);
    for (let c = 0; c < total; c++) {
      const s = (c + 0.5) * CORK_GAP;
      if (s > seine.paid || s < seine.haul * LENGTH) {
        corks.put(c, 0, -50, 0, 0);
        continue;
      }
      const i = Math.min(COUNT - 2, Math.floor(s / STEP));
      const k = s / STEP - i;
      const [a, b] = [drawn[i], drawn[i + 1]];
      const [x, z] = [mix(a.x, b.x, k), mix(a.z, b.z, k)];
      const line = Math.atan2(b.x - a.x, b.z - a.z);
      const turn = Math.atan2(Math.sin(down - line), Math.cos(down - line)) * Math.min(1, 2 * force);
      corks.put(c, x, ocean.heightAt(x, z) + 0.07 - 0.5 * SINAIS.afunda * force, z, (c % 9 === 4 ? 1.35 : 1.1) * seine.grow, line + turn, -SINAIS.deita * force * (0.8 + 0.2 * Math.sin(thrown * 2 + c)));
    }
    corks.flush();
  }

  /** Argolas: saem da ponta da pistola para a água, afundam com o chumbo e, no fecho, juntam-se ao bordo. */
  function drawRings(dt, at) {
    const tip = gunBar(GUN.tip);
    const show = seine.pulls[0] + seine.pulls[1] > 0.02;
    straps.mesh.setEnabled(show && (!seine.stowed || seine.bunch === RINGS));
    const door = portRail(EXIT_Z + 0.5);
    for (let r = 0; r < RINGS; r++) {
      // As que já foram para a pistola são as de gear.js.
      if (falls[r] < 0 || r >= seine.bunch) {
        rings.put(r, 0, -50, 0, 0);
        if (show) straps.set(r, Array.from({ length: 6 }, () => v3(at.x, -6, at.z)));
        continue;
      }
      const splash = falls[r] < RING_FALL && falls[r] + dt >= RING_FALL;
      falls[r] += dt;
      const fall = clamp01(falls[r] / RING_FALL);
      const top = local(tip.x, tip.y, tip.z);
      const f = pullAt(ringAt(r) / LENGTH);
      const node = drawn[Math.min(COUNT - 1, Math.round(ringAt(r) / STEP))];
      const sunk = sinkAt(falls[r]);
      const low = { x: mix(node.x, at.x, f), y: mix(-ALTURA_REDE * sunk, -1, f), z: mix(node.z, at.z, f) };
      let place = v3(mix(top.x, at.x, fall), mix(top.y, 0, fall) + 0.5 * Math.sin(Math.PI * fall), mix(top.z, at.z, fall));
      if (splash) seine.onSplash?.(place.x, place.z);
      if (fall === 1) place = v3(low.x, low.y, low.z);
      const lift = smooth(clamp01((f - 0.8) / 0.2));
      if (lift > 0) {
        const side = local(-1.62 - 0.05 * (r % 2), 1.02 - 0.0076 * Math.abs(r - (RINGS - 1) / 2), -0.95 + r * 0.036);
        place = BABYLON.Vector3.Lerp(place, side, lift);
      }
      // Uma a uma, por cima da borda, para o molho.
      const inside = smooth(clamp01(seine.stowed * 2 - r / (RINGS - 1)));
      if (inside > 0) {
        const home = local(mix(BUNCH.from, BUNCH.to, r / (RINGS - 1)), BUNCH.y - 0.075 + 0.012 * Math.sin(r * 2.7), BUNCH.z + 0.012 * Math.sin(r * 1.9));
        place = BABYLON.Vector3.Lerp(place, home, inside);
        place.y += 0.4 * Math.sin(Math.PI * inside);
      }
      rings.put(r, place.x, place.y, place.z, mix(seine.grow, 1, f), boat.heading + (Math.PI / 2) * inside, Math.PI / 2);
      if (!show) continue;
      const foot = v3(mix(low.x, at.x, 0.4) + 0.25 * Math.sin(r * 2.1), -0.4, low.z + 0.25 * Math.cos(r * 1.7));
      // Os cabos delas passam por cima da borda e, com a rede alada, ficam no monte.
      const aboard = smooth(clamp01(8 * (seine.haul / 0.9 - ringAt(r) / LENGTH)));
      const over = local(door.x - 0.03, door.y + 0.06, door.z - 0.25 + r * 0.012);
      const heap = local(-0.5 + 0.35 * Math.sin(r * 2.3), mix(0.45, 1.06, seine.haul), -0.35 - 0.5 * Math.abs(Math.sin(r * 1.7)));
      straps.set(r, Array.from({ length: 6 }, (_, i) => {
        const p = BABYLON.Vector3.Lerp(place, foot, i / 5);
        p.y -= 0.12 * Math.sin((Math.PI * i) / 5);
        if (!inside) return p;
        const out = i <= 3 ? BABYLON.Vector3.Lerp(place, over, i / 3) : BABYLON.Vector3.Lerp(over, foot, (i - 3) / 2);
        if (i === 1 || i === 2) out.y -= 0.05;
        if (i === 4) out.addInPlace(over.subtract(local(door.x + 0.12, door.y + 0.06, door.z - 0.25 + r * 0.012)));
        const low = BABYLON.Vector3.Lerp(place, heap, i / 5);
        low.y -= 0.1 * Math.sin((Math.PI * i) / 5);
        return BABYLON.Vector3.Lerp(p, BABYLON.Vector3.Lerp(out, low, aboard), inside);
      }));
    }
    rings.flush();
    if (show) straps.flush();
  }

  /** Pano a correr do monte para a água, por cima da borracha: boias para a popa, chumbo para a proa. */
  function drawStream(at) {
    const hauling = seine.haul > 0 && seine.haul < 1;
    const running = hauling || (!seine.closed && !seine.tow && seine.paid < LENGTH);
    const metre = hauling ? LENGTH * seine.haul : seine.paid;
    stream.mesh.setEnabled(running);
    if (!running) return;
    const { positions, uvs } = stream;
    const profile = [[-0.35, 0.92], [-0.75, 1.08], [-1.02, 1.27], [-1.2, 1.36], [-1.42, 1.28], [-1.55, 0.95], [-1.65, 0.5], [-1.72, 0.1], [-1.78, -0.25]];
    profile.forEach(([x, y], i) => {
      for (let r = 0; r < 8; r++) {
        const v = r / 7;
        const spread = mix(1.5, 0.95, i / 8);
        const slide = metre * 1.3 + i * 1.7 + r;
        const p = local(x + 0.03 * Math.sin(slide * 2), y + 0.05 * Math.abs(Math.sin(slide + r * 2.3)) + 0.02, doorZ - spread / 2 + v * spread);
        if (i === 8) p.y = Math.min(p.y, ocean.heightAt(at.x, at.z) - 0.15);
        positions.set([p.x, p.y, p.z], (i * 8 + r) * 3);
        uvs.set([metre + 1.4 - i * 0.35, v * 0.35 + (v > 0.95 ? 0.65 : 0)], (i * 8 + r) * 2);
      }
    });
    stream.flush();
  }

  const path = (points, count) => {
    const smoothPath = BABYLON.Curve3.CreateCatmullRomSpline(points.map((p) => v3(...p)), 8).getPoints();
    return Array.from({ length: count }, (_, i) => smoothPath[Math.round((i / (count - 1)) * (smoothPath.length - 1))]);
  };

  /** Cabo de fechar, da borda à água e depois ao guincho; ponta de caça, segura a bordo. */
  function drawLines() {
    // Enquanto a rede sai, a artinida vai com as argolas; só depois fica à borda.
    lines.mesh.setEnabled(seine.stowed > 0 ? seine.bunch > 0 : seine.haul === 0 && (seine.closed || seine.paid >= LENGTH));
    boat.winch.roped = seine.closed && lines.mesh.isEnabled();
    lines.hold.mesh.setEnabled(seine.haul < 1);
    const gun = portRail(0); // logo à ré da ponta da pistola
    const hauling = seine.heads >= 1; // a artinida só vai ao guincho com as cubas a bordo
    const through = [gun.x, gun.y + 0.07, 0];
    const outside = [gun.x - 0.4, hauling ? 1.02 : 0.1, hauling ? -0.45 : -0.5];
    const toWinch = [WINCH_HEADS[0], [0.1, 1.46, 0.6], [-0.8, 1.44, 0.42], through, [gun.x - 0.1, gun.y + 0.06, -0.16], outside];
    const second = [WINCH_HEADS[1], [0.12, 1.48, 0.9], [-0.7, 1.45, 0.5], [gun.x, gun.y + 0.06, 0.32], [gun.x - 0.42, 1.0, 0.4]];
    const slack = [through, [gun.x - 0.12, gun.y + 0.05, -0.16], [gun.x - 0.3, 0.9, -0.3], [gun.x - 0.38, 0.4, -0.42], outside];
    // Amarrada: de cada cabeço (side: 0 ou 1) a uma ponta do molho, com pouca folga.
    const tie = clamp01(seine.stowed * 2 - 1);
    const tied = (end, side) => [WINCH_HEADS[side], [0.1, 1.4, side ? 0.92 : 0.8], [-0.4, 1.3, BUNCH.z + 0.05 * side], [BUNCH.from, BUNCH.y, BUNCH.z], [end, BUNCH.y - 0.01, BUNCH.z]];
    const lay = (points, end, side) => {
      const before = path(points, 14);
      return tie ? path(tied(end, side), 14).map((p, i) => BABYLON.Vector3.Lerp(before[i], p, smooth(tie))) : before;
    };
    lines.set(0, lay(hauling ? toWinch : slack, BUNCH.to, 0));
    lines.set(1, lay(hauling ? second : slack, BUNCH.from - 0.1, 1));
    lines.flush();
    const end = seine.closed ? [[-0.6, 1.3, -0.35], [-1.25, 1.4, doorZ], [-1.7, 0.6, doorZ]] : [[0.1, 0.85, 0.1], [-0.2, 0.8, -0.3]];
    if (seine.closed && seine.heads < 1) {
      // O cabo da safa, do guincho à cuba que ainda vem na água.
      const { x, y, z } = BABYLON.Vector3.TransformCoordinates(v3(drawn[0].x, ocean.heightAt(drawn[0].x, drawn[0].z) + 0.05, drawn[0].z), world.clone().invert());
      if (x < -2) end.splice(2, 1, [mix(-1.6, x, 0.3), mix(1.2, y, 0.75), mix(doorZ, z, 0.3)], [x, y, z]);
    }
    lines.hold.set(0, path([seine.closed && seine.heads < 1 ? WINCH_HEADS[0] : WINCH_HOLD, ...end], 14));
    lines.hold.flush();
  }

  return seine;
}
