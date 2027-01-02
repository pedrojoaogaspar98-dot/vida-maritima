// Modelo 3D da arte: barco aberto da pesca artesanal, todo pintado e dividido em
// popa (motor, combustível), meio (rede) e proa (guincho, mastro, mestre, peixe).
// Só aparência; a condução está em boat.js.
import { createDeckhands } from './deckhands.js';
import { createMaster } from './master.js';
import { createMate } from './crew.js';
import { buildStock } from './cargo.js';
import { createGear } from './gear.js';
import { buildMast, createPiloPilo } from './mast.js';

const NAME = 'Estrela do Mar';
export const FLOOR_Y = 0.3;       // fundo do meio, onde está a rede
export const HOLD_Y = 0.08;       // espaços fundos da proa (peixe) e da popa (combustível)
const DECK_Y = 0.86;       // piso da popa, onde se senta quem leva o motor
const STRUCTURE_Y = 0.95;  // topo da divisão da popa
const BOW_STRUCTURE_Y = 1.09; // topo da divisão da proa, mais alta: a proa é um estrado elevado
export const STERN_BEARING_Y = STRUCTURE_Y + 0.065; // em cima da madeira da divisão da popa
const ROWS = 9;      // pontos da quilha à borda
const COLUMNS = 36;  // secções da popa à proa
const PLANKS = 8;
// Divisões que separam popa | meio | proa.
const STERN_WALL_Z = -2.95;
const BOW_WALL_Z = 0.75;
// Fim do piso da ponta da proa; daqui à divisão fica o espaço aberto do peixe.
const BOW_DECK_Z = 1.55;
// Topo da divisão e do piso da proa: a madeira do guincho assenta direta nos dois.
export const BOW_BEARING_Y = BOW_STRUCTURE_Y + 0.065;

// Onde a proa começa a subir: a 70% do comprimento.
export const RISE_Z = 1.59;
const STERN_Z = -4.5;
const TIP_Z = 4.2;
// Secções de controlo: z, meia-largura e altura da quilha.
const SECTIONS = [
  [STERN_Z, 1.24, -0.34],
  [-3.0, 1.33, -0.52],
  [-1.2, 1.38, -0.62],
  [0.4, 1.34, -0.60],
  [RISE_Z, 1.19, -0.49],
  [2.4, 0.98, -0.30],
  [3.4, 0.58, 0.00],
  [TIP_Z, 0.06, 0.30],
];
// Linha da borda: parte do comprimento, da popa à proa, e altura em % da altura do casco a meio.
const SHEER = [[0, 102], [0.25, 100], [0.5, 100], [0.7, 104], [0.85, 114], [0.95, 124], [1, 128]];
export const MID_RAIL = 1.16;    // borda a meio do barco
const MID_HEIGHT = 1.78;  // da quilha à borda, a meio do barco: é o 100
// Quanto a quilha recua em relação à borda, na ponta da proa e no painel de popa.
const BOW_RAKE = 1.1;
const STERN_RAKE = 0.22;
/** Altura a que o barco flutua: a água fica abaixo da origem do modelo. */
export const FLOAT_Y = 0.25;

// Corte quadrado no painel de popa, onde o motor encaixa (NOTCH.half: meia-largura).
export const STERN_PLANK = 0.36; // m: as duas tábuas largas da popa, nos dois barcos: a da divisão e a de diante do motor (fotografia real)
const NOTCH = { half: 0.4, sill: 0.46, front: -4.14 };

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);

/** Números pseudoaleatórios fixos, para o barco sair sempre igual. */
function createRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

/** Altura da borda em z: curva contínua que passa exatamente pelos pontos de SHEER, sem altos nem baixos entre eles. */
export const railAt = (() => {
  const zs = SHEER.map(([k]) => STERN_Z + k * (TIP_Z - STERN_Z));
  const ys = SHEER.map(([, height]) => MID_RAIL + (MID_HEIGHT * (height - 100)) / 100);
  const slopes = zs.slice(1).map((z, i) => (ys[i + 1] - ys[i]) / (z - zs[i]));
  const tangents = zs.map((_, i) => {
    const [before, after] = [slopes[i - 1] ?? slopes[i], slopes[i] ?? slopes[i - 1]];
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  return (z) => {
    const at = Math.max(zs[0], Math.min(TIP_Z, z));
    let i = 0;
    while (i < zs.length - 2 && at > zs[i + 1]) i++;
    const step = zs[i + 1] - zs[i];
    return BABYLON.Scalar.Hermite(ys[i], tangents[i] * step, ys[i + 1], tangents[i + 1] * step, (at - zs[i]) / step);
  };
})();

/** Uma medida das secções (0: z, 1: meia-largura, 2: quilha), em linha suave; k vai de 0 (popa) a 1 (proa). */
function measureAt(k, n) {
  const last = SECTIONS.length - 1;
  const i = Math.min(last - 1, Math.floor(k * last));
  const [a, b, c, d] = [SECTIONS[Math.max(0, i - 1)][n], SECTIONS[i][n], SECTIONS[i + 1][n], SECTIONS[Math.min(last, i + 2)][n]];
  return BABYLON.Scalar.Hermite(b, (c - a) / 2, c, (d - b) / 2, k * last - i);
}

function sectionAt(k) {
  const [z, beam, keel] = [measureAt(k, 0), measureAt(k, 1), measureAt(k, 2)];
  return { z, beam: Math.max(0.03, beam), rail: railAt(z), keel };
}

/** Inclinação das pontas: quanto avança ou recua em z o ponto à altura t desta secção. */
function rakeAt(z, t) {
  const bow = Math.max(0, Math.min(1, (z - RISE_Z) / (TIP_Z - RISE_Z))) ** 1.5;
  const stern = Math.max(0, Math.min(1, (-3.3 - z) / 1.2));
  return (1 - t) * (STERN_RAKE * stern - BOW_RAKE * bow);
}

// Fundo chato e bordas direitas, abertas para fora (fotografia real do utilizador). t: 0 no meio do fundo, CHINE.t na quina, 1 na borda.
const CHINE = { t: 0.25, beam: 0.6, rise: 0.025 };
const acrossAt = (t) => (t < CHINE.t ? (CHINE.beam * t) / CHINE.t : CHINE.beam + ((1 - CHINE.beam) * (t - CHINE.t)) / (1 - CHINE.t));
const heightAt = (t) => (t < CHINE.t ? (CHINE.rise * t) / CHINE.t : CHINE.rise + ((1 - CHINE.rise) * (t - CHINE.t)) / (1 - CHINE.t));
const shareAt = (h) => (h < CHINE.rise ? (CHINE.t * h) / CHINE.rise : CHINE.t + ((1 - CHINE.t) * (h - CHINE.rise)) / (1 - CHINE.rise));

/** Ponto do casco: t = 0 na quilha, 1 na borda. */
export function hullPoint(section, t, side, inset = 0) {
  const x = section.beam * acrossAt(t);
  const y = section.keel + (section.rail - section.keel) * heightAt(t);
  return v3(side * Math.max(0, x - inset), y + inset * (1 - t), section.z + rakeAt(section.z, t));
}

/** Meia-largura interior do casco à altura y, na posição z da secção. */
export function widthAt({ z, ...section }, y) {
  let s = { z, ...section };
  const share = () => shareAt(Math.max(0, Math.min(1, (y - s.keel) / (s.rail - s.keel))));
  let t = share();
  // Nas pontas, que são inclinadas, quem passa aqui a esta altura é uma secção vizinha.
  if (rakeAt(z, 0) !== 0) {
    for (let i = 0; i < 8; i++) {
      s = closestSection(z - rakeAt(s.z, t));
      t = share();
    }
  }
  return Math.max(0, s.beam * acrossAt(t) - 0.07);
}

const known = new Map(); // secções já calculadas: os cascos pedem muitas vezes as mesmas

/** Secção do casco exatamente em z (z cresce sempre da popa para a proa). Não se altera o que devolve. */
export function closestSection(z) {
  let section = known.get(z);
  if (!section) {
    if (known.size > 4000) known.clear();
    known.set(z, section = findSection(z));
  }
  return section;
}

function findSection(z) {
  let [low, high] = [0, 1];
  for (let i = 0; i < 24; i++) {
    const middle = (low + high) / 2;
    if (measureAt(middle, 0) < z) low = middle;
    else high = middle;
  }
  return sectionAt((low + high) / 2);
}

/** Altura do piso da ponta da proa: raso debaixo do guincho e do mastro, e daí a subir com a borda. */
export function bowDeckY(z) {
  return Math.max(BOW_BEARING_Y, closestSection(z).rail - 0.2);
}

/* ---------- Texturas ---------- */

function paint(scene, name, width, height, draw) {
  const texture = new BABYLON.DynamicTexture(name, { width, height }, scene, true);
  draw(texture.getContext(), width, height, createRandom(name.length * 7919));
  texture.update();
  texture.wrapU = texture.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE;
  texture.anisotropicFilteringLevel = 4;
  return texture;
}

/** Marcas leves e juntas entre tábuas, por cima da cor que já lá está. */
function drawPlanks(ctx, w, h, random, planks, strength) {
  for (let i = 0; i < h * 1.6; i++) {
    ctx.fillStyle = random() < 0.6
      ? `rgba(30,40,45,${random() * strength})`
      : `rgba(255,255,255,${random() * strength * 0.7})`;
    ctx.fillRect(random() * w - w * 0.2, random() * h, w * (0.08 + random() * 0.4), 1 + random() * 1.5);
  }
  for (let i = 0; i <= planks; i++) {
    const y = (i / planks) * h;
    ctx.fillStyle = 'rgba(20,28,34,.5)';
    ctx.fillRect(0, y - 1.5, w, 3);
    ctx.fillStyle = 'rgba(255,255,255,.16)';
    ctx.fillRect(0, y + 1.5, w, 2);
  }
}

function drawHullPaint(ctx, w, h, random, { mirrored = false, name = true } = {}) {
  ctx.fillStyle = '#2597a6';           // turquesa
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#17678a';           // faixa junto à borda e linha de água
  ctx.fillRect(0, h * 0.10, w, h * 0.10);
  ctx.fillRect(0, h * 0.52, w, h * 0.08);
  ctx.fillStyle = '#e4e2d6';           // filetes claros
  ctx.fillRect(0, h * 0.20, w, h * 0.018);
  ctx.fillRect(0, h * 0.502, w, h * 0.018);
  ctx.fillStyle = '#8b2c22';           // fundo vermelho
  ctx.fillRect(0, h * 0.60, w, h * 0.40);

  // Tinta nova, só com o brilho desigual do pincel. Sem madeira à vista.
  for (let i = 0; i < 180; i++) {
    const nearPlank = (Math.floor(random() * PLANKS) / PLANKS) * h;
    ctx.fillStyle = `rgba(255,255,255,${0.03 + random() * 0.08})`;
    ctx.fillRect(random() * w, nearPlank + (random() - 0.5) * 12, 6 + random() * 46, 1 + random() * 5);
  }
  drawPlanks(ctx, w, h, random, PLANKS, 0.16);

  if (!name) return;
  ctx.save();
  ctx.translate(w * 0.70, h * 0.36);
  if (mirrored) ctx.scale(-1, 1);
  ctx.fillStyle = '#f4efdf';
  ctx.font = `italic bold ${h * 0.19}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(NAME, 0, 0);
  ctx.restore();
}

function drawNet(ctx, w, h) {
  ctx.clearRect(0, 0, w, h);
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#fff';
  const step = w / 8;
  for (let i = -8; i <= 16; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step + h, h);
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step - h, h);
    ctx.stroke();
  }
}

/** Pintura do casco, igual nos dois barcos; o nome só vai na arte. */
export function paintHull(scene, id, width, options) {
  return paint(scene, `arte-hull-${id}`, width, 512, (ctx, w, h, random) => drawHullPaint(ctx, w, h, random, options));
}

/** Materiais dos barcos: criados uma vez e partilhados entre a arte e o dourado. */
const materials = new WeakMap();
export function boatMaterials(scene) {
  if (!materials.has(scene)) materials.set(scene, createMaterials(scene));
  return materials.get(scene);
}

function createMaterials(scene) {
  const plain = (name, hex, gloss = 0.05, texture = null) => {
    const m = new BABYLON.StandardMaterial(`arte-${name}`, scene);
    m.diffuseColor = BABYLON.Color3.FromHexString(hex);
    m.specularColor = new BABYLON.Color3(gloss, gloss, gloss);
    m.diffuseTexture = texture;
    return m;
  };
  const planks = paint(scene, 'arte-planks', 512, 512, (ctx, w, h, random) => {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    drawPlanks(ctx, w, h, random, 5, 0.12);
  });
  const netTexture = paint(scene, 'arte-net', 256, 256, drawNet);
  netTexture.hasAlpha = true;
  const net = plain('net', '#ffffff', 0.02, netTexture);
  net.backFaceCulling = false;
  const lettering = (text, color, width, size) => {
    const texture = paint(scene, `arte-text-${text}`, width, 128, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = color;
      ctx.font = `italic bold ${size}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, w / 2, h / 2);
    });
    texture.hasAlpha = true;
    return texture;
  };


  const underWater = (name, hex, glow, alpha) => {
    const m = plain(name, hex, 0);
    m.emissiveColor = BABYLON.Color3.FromHexString(glow);
    m.alpha = alpha;
    m.depthFunction = BABYLON.Constants.ALWAYS;
    m.disableDepthWrite = true;
    return m;
  };

  return {
    hullRight: plain('hull-right', '#ffffff', 0.08, paintHull(scene, 'right', 2048)),
    hullLeft: plain('hull-left', '#ffffff', 0.08, paintHull(scene, 'left', 2048, { mirrored: true })),
    transom: plain('transom', '#ffffff', 0.08, paintHull(scene, 'transom', 512, { name: false })),
    inside: plain('inside', '#35a3ad', 0.08, planks),
    floor: plain('floor', '#4b8f97', 0.05, planks),
    deck: plain('deck', '#1f86a0', 0.1, planks), // pisos, bancos e tábuas
    wall: plain('wall', '#3ba9b2', 0.08, planks),
    trim: plain('trim', '#17678a', 0.12),
    sandbag: plain('sandbag', '#c2ad83', 0.01),
    net,
    netCore: plain('net-core', '#ffffff', 0),
    hawser: plain('hawser', '#2f9e4f', 0.05), // retenida e cabos das argolas
    rope: plain('rope', '#b99a63'),
    lead: plain('lead', '#7b848b', 0.25),
    metal: plain('metal', '#7d858a', 0.35),
    rust: plain('rust', '#6b4a38', 0.1),
    rubber: plain('rubber', '#1b1b1c', 0.05),
    hose: plain('hose', '#161618', 0.35), // mangueira da borda, lisa
    motor: plain('motor', '#223f68', 0.45),
    power: plain('power', '#ffffff', 0.1, lettering('40', '#fff', 128, 118)),
    propeller: plain('propeller', '#f4f4f0', 0.3),
    propellerSubmerged: underWater('propeller-submerged', '#ffffff', '#73999e', 0.5),
    legSubmerged: underWater('leg-submerged', '#1c2a33', '#0c2a33', 0.45),
    motorTrim: plain('motor-trim', '#c9ced2', 0.4),
    engine: plain('engine', '#2f6b48', 0.25),
    red: plain('red', '#b3261e', 0.3),
    orange: plain('orange', '#e2641f', 0.15),
    yellow: plain('yellow', '#f2b51d', 0.18),
    white: plain('white', '#e9e6dd', 0.1),
    blue: plain('blue', '#1f5c9c', 0.2),
    mast: plain('mast', '#a4513c', 0.2), // ferro pintado
    green: plain('green', '#1f9a5b', 0.3),
    tarp: plain('tarp', '#27386b', 0.12),
  };
}

/* ---------- Construção ---------- */

/** Peças soltas agrupadas por material e fundidas no fim, para desenhar depressa. */
export function createWorkshop(scene) {
  const groups = new Map();
  const add = (mesh, material) => {
    if (!groups.has(material)) groups.set(material, []);
    groups.get(material).push(mesh);
    return mesh;
  };
  return {
    add,
    box(material, [w, h, d], [x, y, z], [rx, ry, rz] = [0, 0, 0]) {
      const mesh = BABYLON.MeshBuilder.CreateBox('part', { width: w, height: h, depth: d }, scene);
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx, ry, rz);
      return add(mesh, material);
    },
    cylinder(material, [top, bottom, height], [x, y, z], [rx, ry, rz] = [0, 0, 0], tessellation = 16) {
      const mesh = BABYLON.MeshBuilder.CreateCylinder('part', {
        diameterTop: top, diameterBottom: bottom, height, tessellation,
      }, scene);
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx, ry, rz);
      return add(mesh, material);
    },
    sphere(material, diameter, [x, y, z], segments = 8) {
      const mesh = BABYLON.MeshBuilder.CreateSphere('part', { diameter, segments }, scene);
      mesh.position.set(x, y, z);
      return add(mesh, material);
    },
    /** Caixa de cantos redondos; quanto menor a potência, mais quadrada. */
    rounded(material, [w, h, d], [x, y, z], power = 0.4) {
      const mesh = BABYLON.MeshBuilder.CreateSphere('part', { diameter: 2, segments: 12 }, scene);
      const squash = (n) => Math.sign(n) * Math.abs(n) ** power;
      const positions = mesh.getVerticesData('position').map((n, i) => squash(n) * [w, h, d][i % 3] / 2);
      const normals = [];
      BABYLON.VertexData.ComputeNormals(positions, mesh.getIndices(), normals);
      mesh.setVerticesData('position', positions);
      mesh.setVerticesData('normal', normals);
      mesh.position.set(x, y, z);
      return add(mesh, material);
    },
    ring(material, diameter, thickness, [x, y, z], [rx, ry, rz] = [0, 0, 0], tessellation = 20) {
      const mesh = BABYLON.MeshBuilder.CreateTorus('part', { diameter, thickness, tessellation }, scene);
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx, ry, rz);
      return add(mesh, material);
    },
    tube(material, path, radius, tessellation = 8) {
      return add(BABYLON.MeshBuilder.CreateTube('part', {
        path, radius, tessellation, cap: BABYLON.Mesh.CAP_ALL,
      }, scene), material);
    },
    /** Superfície por linhas de pontos, com u ao longo da linha e v entre linhas. */
    surface(material, rows, uScale = 1, vScale = 1, vRange = [0, 1]) {
      const uvs = rows.flatMap((row, r) => row.map((_, c) => new BABYLON.Vector2(
        (c / (row.length - 1)) * uScale,
        (vRange[0] + (r / (rows.length - 1)) * (vRange[1] - vRange[0])) * vScale)));
      return add(BABYLON.MeshBuilder.CreateRibbon('part', {
        pathArray: rows, uvs, sideOrientation: BABYLON.Mesh.DOUBLESIDE,
      }, scene), material);
    },
    /** Junta as peças de outra oficina, colocadas onde está o nó. */
    place(other, node) {
      const matrix = node.computeWorldMatrix(true);
      other.each((mesh, material) => {
        mesh.bakeCurrentTransformIntoVertices();
        mesh.bakeTransformIntoVertices(matrix);
        add(mesh, material);
      });
    },
    each(visit) {
      for (const [material, parts] of groups) parts.forEach((mesh) => visit(mesh, material));
    },
    finish(parent) {
      const meshes = [];
      for (const [material, parts] of groups) {
        const merged = BABYLON.Mesh.MergeMeshes(parts, true, true);
        merged.name = material.name;
        merged.material = material;
        merged.parent = parent;
        merged.isPickable = false;
        meshes.push(merged);
      }
      return meshes;
    },
  };
}

// Salto da proa: onde a borracha acaba, a borda sobe o dobro da grossura dela, numa rampa curta, e segue assim até à ponta.
export const BULWARK = { height: 0.27, ramp: 0.21 };
// Roda de proa vista de lado, em z e y: ponta, trás do topo, trás do pé e pé.
const STEM = { tip: [4.64, 2.07], top: [4.42, 2.07], heel: [3.09, 0.38], foot: [3.15, 0.26] };

/** Borda alta da proa, dos dois lados: tábua da cor do casco com uma madeira escura por cima. */
function buildBulwark(shop, mats) {
  const steps = [0, 0.5, 1, 1.02, ...Array.from({ length: 14 }, (_, i) => 1.02 + ((i + 1) / 14) * ((TIP_Z - RISE_Z) / BULWARK.ramp - 1.02))];
  const ribs = steps.map((k) => closestSection(RISE_Z + k * BULWARK.ramp));
  // Quanto mais perto da ponta, mais a tábua se inclina para a frente, com a roda de proa.
  const at = (s, side, inward, up) => {
    const lift = BULWARK.height * Math.min(1, (s.z - RISE_Z) / BULWARK.ramp) * up;
    const lean = Math.max(0, (s.z - RISE_Z) / (TIP_Z - RISE_Z)) ** 1.5 * 1.05;
    return v3(side * Math.max(0, s.beam + inward), s.rail + 0.08 + lift, s.z + lift * lean);
  };
  for (const side of [-1, 1]) {
    const line = (inward, up, drop = 0) => ribs.map((s) => at(s, side, inward, up).add(v3(0, -drop, 0)));
    shop.surface(side > 0 ? mats.hullRight : mats.hullLeft, [line(0.035, 0), line(0.035, 1)], 1, 1, [0.91, 0.99]);
    shop.surface(mats.inside, [line(-0.11, 0), line(-0.11, 1)], 2, 0.2);
    const [inTop, outTop, outLow, inLow] = [line(-0.14, 1, -0.005), line(0.06, 1, -0.005), line(0.06, 1, 0.07), line(-0.14, 1, 0.07)];
    for (const face of [[inTop, outTop], [outTop, outLow], [outLow, inLow], [inLow, inTop]]) shop.surface(mats.trim, face);
  }
}

/** Roda de proa inclinada, de topo direito, no seguimento da quilha. */
function buildStem(shop, mats, sections, drop = 0) {
  const corner = (side, [z, y]) => v3(side * 0.075, y, z);
  const { heel, foot } = STEM;
  // Mais baixa, encurta pela própria inclinação, para continuar encostada ao casco.
  const lean = (STEM.top[0] - heel[0]) / (STEM.top[1] - heel[1]);
  const [tip, top] = [STEM.tip, STEM.top].map(([z, y]) => [z - drop * lean, y - drop]);
  for (const side of [-1, 1]) shop.surface(mats.trim, [[corner(side, tip), corner(side, foot)], [corner(side, top), corner(side, heel)]]);
  for (const [from, to] of [[tip, foot], [tip, top], [top, heel], [heel, foot]]) {
    shop.surface(mats.trim, [[corner(-1, from), corner(1, from)], [corner(-1, to), corner(1, to)]]);
  }
  shop.tube(mats.trim, sections.filter((s) => s.z > RISE_Z).map((s) => hullPoint(s, 0, 1)).map((p) => v3(0, p.y + 0.045, p.z)), 0.05);
}

/**
 * Casco com fundos e divisões. Sem a divisão da proa, o interior fica todo aberto até ao pico. Sem o salto, a borda
 * da proa segue a direito. Com sternWall a null não há divisão nenhuma, só um piso. Sem motor, a popa é inteira.
 */
export function buildHull(shop, mats, { sternWall = STERN_WALL_Z, sternPlank, bowWall = true, bulwark = true, motor = true } = {}) {
  const sections = Array.from({ length: COLUMNS }, (_, i) => sectionAt(i / (COLUMNS - 1)));
  const heights = Array.from({ length: ROWS }, (_, r) => r / (ROWS - 1));

  for (const side of [-1, 1]) {
    // O fundo e a borda são folhas separadas, para a quina ficar viva.
    for (const [from, to] of [[0, CHINE.t], [CHINE.t, 1]]) {
      const part = heights.filter((t) => t >= from && t <= to);
      shop.surface(side > 0 ? mats.hullRight : mats.hullLeft, part.map((t) => sections.map((s) => hullPoint(s, t, side))), 1, 1, [from, to]);
      shop.surface(mats.inside, part.map((t) => sections.map((s) => hullPoint(s, t, side, 0.07))), 3, 1.4, [from, to]);
    }
    // Borda larga e plana, onde a tripulação fica de pé, e verdugo.
    buildRail(shop, mats, sections, side);
    shop.tube(mats.trim, sections.map((s) => hullPoint(s, 0.8, side, -0.02)), 0.035);
    // Cavernas à vista.
    for (let z = -3.8; z <= 3.1; z += 0.76) {
      const s = closestSection(z);
      shop.tube(mats.inside, [0.35, 0.5, 0.65, 0.8, 0.96].map((t) => hullPoint(s, t, side, 0.09)), 0.045);
    }
  }

  if (motor) buildTransom(shop, mats, sections[0]);
  else buildPlainTransom(shop, mats, sections[0]);

  buildStem(shop, mats, sections, bulwark ? 0 : BULWARK.height);
  if (bulwark) buildBulwark(shop, mats);

  // Fundos: mais baixos na popa e na proa, que são espaços de carga.
  const bottom = (from, to, y) => {
    const part = Array.from({ length: 10 }, (_, i) => closestSection(from + ((to - from) * i) / 9));
    const floor = shop.surface(mats.floor, [-1, 1].map((side) => part.map((s) => v3(side * widthAt(s, y), y, s.z))));
    // Tábuas direitas, da popa para a proa, seja qual for a curva do casco.
    const points = Array.from(floor.getVerticesData('position'));
    floor.setVerticesData('uv', points.flatMap((_, i) => (i % 3 ? [] : [points[i + 2] / 2.4, points[i] / 1.6])));
  };
  if (sternWall === null) {
    bottom(-4.3, 2.9, HOLD_Y);
    return;
  }
  bottom(-4.3, sternWall, HOLD_Y);
  if (bowWall) {
    bottom(sternWall, BOW_WALL_Z, FLOOR_Y);
    bottom(BOW_WALL_Z, 2.9, HOLD_Y); // espaço do peixe
  } else {
    bottom(sternWall, 2.9, HOLD_Y);
  }

  buildWall(shop, mats, sternWall, STRUCTURE_Y, sternPlank);
  if (bowWall) buildWall(shop, mats, BOW_WALL_Z, BOW_STRUCTURE_Y);
}

/** Borda de topo plano: quatro faces, para as arestas ficarem vivas. */
function buildRail(shop, mats, sections, side) {
  const corner = (inward, y) => sections.map((s) => v3(side * Math.max(0, s.beam + inward), s.rail + y, s.z));
  const [inTop, outTop, outLow, inLow] = [corner(-0.17, 0.085), corner(0.06, 0.085), corner(0.06, -0.01), corner(-0.17, -0.01)];
  for (const face of [[inTop, outTop], [outTop, outLow], [outLow, inLow], [inLow, inTop]]) shop.surface(mats.trim, face);
}

/** Painel de popa inteiro, sem corte para o motor. */
function buildPlainTransom(shop, mats, stern) {
  for (const [inset, material] of [[0, mats.transom], [0.09, mats.inside]]) {
    shop.surface(material, Array.from({ length: 9 }, (_, i) => [-1, 1].map((side) => {
      const p = hullPoint(stern, i / 8, side);
      p.z += inset;
      return p;
    })));
  }
  shop.box(mats.trim, [2 * stern.beam + 0.1, 0.1, 0.2], [0, stern.rail + 0.02, stern.z + 0.04]);
}

/** Painel de popa com um corte quadrado ao meio e a caixa onde o motor encaixa. */
function buildTransom(shop, mats, stern) {
  const { half, sill, front } = NOTCH;
  const sillT = shareAt((sill - stern.keel) / (stern.rail - stern.keel));
  const range = (from, to) => Array.from({ length: 7 }, (_, i) => from + ((to - from) * i) / 6);
  for (const [inset, material] of [[0, mats.transom], [0.09, mats.inside]]) {
    const edge = (t, side) => {
      const p = hullPoint(stern, t, side);
      p.z += inset;
      return p;
    };
    for (const [from, to] of [[0, CHINE.t], [CHINE.t, sillT]]) shop.surface(material, range(from, to).map((t) => [edge(t, -1), edge(t, 1)]), 1, 1, [from, to]);
    for (const side of [-1, 1]) {
      shop.surface(material, range(sillT, 1).map((t) => {
        const outer = edge(t, side);
        return [outer, v3(side * half, outer.y, outer.z)];
      }), 0.3, 1, [sillT, 1]);
    }
  }

  const top = stern.rail + 0.07;
  const width = stern.beam + 0.05 - half;
  for (const side of [-1, 1]) {
    // Borda da popa, interrompida pelo corte, e ombreiras do corte.
    shop.box(mats.trim, [width, 0.1, 0.2], [side * (half + width / 2), stern.rail + 0.02, stern.z + 0.04]);
    shop.box(mats.trim, [0.07, top - sill, 0.17], [side * (half + 0.035), (top + sill) / 2, stern.z + 0.045]);
    // Lados da caixa, para dentro do barco.
    shop.box(mats.wall, [0.05, DECK_Y - sill, front - stern.z], [side * (half + 0.025), (DECK_Y + sill) / 2, (front + stern.z) / 2]);
  }
  // Fundo e frente da caixa; o motor aperta na soleira do corte.
  shop.box(mats.wall, [half * 2 + 0.1, 0.04, front - stern.z], [0, sill - 0.02, (front + stern.z) / 2]);
  shop.box(mats.wall, [half * 2 + 0.1, DECK_Y - sill + 0.04, 0.05], [0, (DECK_Y + sill) / 2, front]);
  shop.box(mats.trim, [half * 2, 0.07, 0.17], [0, sill, stern.z + 0.045]);
  shop.box(mats.trim, [0.5, 0.4, 0.2], [0, sill - 0.2, stern.z + 0.075]); // calço do aperto, por o painel ser inclinado
}

/** Divisão a toda a largura, com a forma do casco e uma madeira grossa pregada em cima. */
function buildWall(shop, mats, z, top, plank = 0.24) {
  const section = closestSection(z);
  const levels = Array.from({ length: 7 }, (_, i) => HOLD_Y + ((top - HOLD_Y) * i) / 6);
  for (const offset of [-0.035, 0.035]) {
    shop.surface(mats.wall, levels.map((y) => [-1, 1].map((side) => v3(side * (widthAt(section, y) + 0.03), y, z + offset))));
  }
  // Mais larga, cresce para a popa: do outro lado está a rede.
  crossPlank(shop, mats.trim, mats, z - (plank - 0.24) / 2, top + 0.03, plank, 0.07);
}

/** Tábua atravessada de borda a borda, com os pregos à vista. */
export function crossPlank(shop, material, mats, z, y, depth, thickness = 0.045) {
  // Mede no topo mais estreito, para as pontas não saírem pelo casco.
  const half = Math.min(...[-0.5, 0.5].map((k) => widthAt(closestSection(z + k * depth), y))) + 0.04;
  shop.box(material, [half * 2, thickness, depth], [0, y, z]);
  for (const x of [-half + 0.1, half - 0.1]) {
    for (const dz of [-depth * 0.25, depth * 0.25]) {
      shop.cylinder(mats.metal, [0.025, 0.025, 0.012], [x, y + thickness / 2 + 0.004, z + dz], [0, 0, 0], 6);
    }
  }
}

// Rede: panagem em camadas atravessadas, no meio da arte. As boias ficam em faixa do lado da popa, porque são as
// primeiras a sair, e o chumbo em faixa do lado da proa. É feita ao espelho (ver createArte).
// Rede modelo: 334 m de comprimento, 26 m de altura (yield.js) e 39 argolas, uma a cada 4 braças (8,8 m). No barco vai toda dobrada.
export const FATHOM = 2.2; // m de uma braça
export const SEINE = { length: 334, rings: 39, strop: 2 * FATHOM }; // strop: cabo de cada argola, duas braças
export const NET = { from: STERN_WALL_Z + 0.06, to: 0.65, folds: 25, bag: 20, base: FLOOR_Y + 0.12 }; // bag: dobra onde começa o saco
const NET_PITCH = (NET.to - NET.from - 0.1) / NET.folds;
// Cores da malha: preta e bordô, com uma faixa verde junto às boias.
const NET_BLACK = ['#3b4048', '#15171b'];
const NET_RED = ['#a03350', '#4a1424'];
const NET_GREEN = ['#3fc08d', '#145542'];
const NET_GREEN_FOLDS = 5;     // faixa verde, debaixo das boias
const NET_RED_FOLDS = [9, 13]; // pano bordô, a meio da rede

const clamp01 = (n) => Math.max(0, Math.min(1, n));

/** Altura da dobra i em x. */
function foldHeight(x, i) {
  let height = 0.52 + 0.05 * Math.sin(i * 2.1) + 0.05 * Math.sin(x * 4 + i * 1.3) + 0.04 * Math.sin(x * 1.7 - i * 0.6);
  // Rede mole: altos e baixos largos, sem dobras iguais.
  height += 0.06 * Math.sin(x * 2.9 + i * 0.47) + 0.045 * Math.sin(x * 5.3 - i * 0.83 + 1);
  height *= 1 - 0.2 * Math.min(1, Math.abs(x / 1.25) ** 4);
  // Monte alto a meio, como pede uma rede tão comprida, e mais baixo junto às divisões e às bordas.
  const along = (2 * (i + 0.5)) / NET.folds - 1;
  height += 0.28 * (1 - along ** 4) * Math.max(0, 1 - (x / 1.1) ** 2);
  // Abaixo da borda, e mais baixo à proa, onde os homens trabalham com os pés metidos na rede.
  return height * 0.76 * (1 - 0.4 * clamp01((i - NET.folds + 9) / 6));
}

/** Topo da rede arrumada, para pousar cabos e boias, ainda ao espelho. */
export function netTop(x, z) {
  // A dobra mais alta à volta, porque cada uma se deita por cima das seguintes.
  const at = Math.floor((z - NET.from) / NET_PITCH);
  const heights = [-2, -1, 0, 1].map((n) => foldHeight(x, Math.max(0, Math.min(NET.folds - 1, at + n))));
  return NET.base + Math.max(...heights);
}

/** Tralha arrumada em faixa, de borda a borda por cima do monte, com uma peça (boia ou chumbo) a cada passo. Devolve o caminho do cabo. */
function buildNetBand(shop, { material, radius, from, to, rows, half, lift, step, piece }) {
  const ACROSS = 11;
  const corners = Array.from({ length: rows * ACROSS }, (_, i) => {
    const row = Math.floor(i / ACROSS);
    const k = (2 * (i % ACROSS)) / (ACROSS - 1) - 1;
    const x = half * (row % 2 ? -k : k) * (1 - 0.05 * Math.sin(row * 2.7));
    const z = from + ((to - from) * row) / (rows - 1) + 0.035 * Math.sin(x * 4.3 + row * 1.9);
    return v3(x, netTop(x, z) + lift, z);
  });
  const path = BABYLON.Curve3.CreateCatmullRomSpline(corners, 5).getPoints();
  shop.tube(material, path, radius);
  let walked = 0;
  let count = 0;
  for (let i = 1; i < path.length; i++) {
    walked += BABYLON.Vector3.Distance(path[i - 1], path[i]);
    if (walked < step) continue;
    walked = 0;
    piece(path[i].asArray(), count++, path[i].subtract(path[i - 1]).normalize());
  }
  return path;
}

/** Rede de cerco arrumada para largar: em camadas, a encher o meio. Devolve os nós das argolas no chumbo. */
function buildNet(shop, mats) {
  // Perfil de uma dobra: sobe, deita-se por cima da seguinte e volta para baixo.
  const fold = [[0, 0.3], [0.35, 0.72], [1, 0.9], [1.7, 1], [1.86, 0.97], [1.84, 0.9], [1.4, 0.76], [1, 0.3]];
  const ACROSS = 28;
  // Perto das divisões as dobras apertam-se, sem as atravessar.
  const squeeze = (z) => {
    const [middle, half] = [(NET.from + NET.to) / 2, (NET.to - NET.from) / 2];
    const over = Math.abs(z - middle) - (half - 0.12);
    return over > 0 ? middle + Math.sign(z - middle) * (half - 0.12 + 0.12 * Math.tanh(over / 0.12)) : z;
  };
  const layer = (material, color, lift, [u, v], [first, end]) => {
    const rows = [];
    for (let i = first; i < end; i++) {
      // A última dobra cai até ao fundo, porque ali o monte fica à vista.
      for (const [along, up] of i === NET.folds - 1 ? [...fold, [1.9, 0.2], [1.95, -0.3]] : fold) {
        const z = NET.from + 0.04 + (i + along) * NET_PITCH;
        const section = closestSection(z);
        rows.push(Array.from({ length: ACROSS }, (_, c) => {
          const k = (2 * c) / (ACROSS - 1) - 1;
          const y = NET.base + foldHeight(k * 1.2, i) * up + lift;
          const x = k * widthAt(section, y - lift);
          const wave = 0.075 * Math.sin(x * 2.6 + i * 0.9) + 0.035 * Math.sin(x * 6.1 + i * 2);
          return v3(x, y, squeeze(z + wave));
        }));
      }
    }
    const mesh = shop.surface(material, rows, u, v * (end - first));
    const { r, g, b } = BABYLON.Color3.FromHexString(color);
    mesh.setVerticesData('color', Array.from({ length: mesh.getTotalVertices() }, () => [r, g, b, 1]).flat());
  };
  const panel = ([thread, shade], mesh, folds) => {
    layer(mats.netCore, shade, 0, [1, 1], folds);
    layer(mats.net, thread, 0.012, mesh, folds);
  };
  const [open, tight] = [[3.8, 1.2], [8, 2.6]];
  const [redFrom, redTo] = NET_RED_FOLDS;
  panel(NET_GREEN, open, [0, NET_GREEN_FOLDS]);
  panel(NET_BLACK, open, [NET_GREEN_FOLDS, redFrom]);
  panel(NET_RED, open, [redFrom, redTo]);
  panel(NET_BLACK, open, [redTo, NET.bag]);
  // Saco: a ponta junto ao espaço do peixe, de malha mais apertada e forte.
  panel(NET_RED, tight, [NET.bag, NET.folds]);

  buildNetBand(shop, {
    material: mats.rope, radius: 0.014, from: NET.from + 0.16, to: NET.from + 0.74, rows: 4, half: 1.02, lift: 0.085, step: 0.215,
    // Flutuadores grandes e ovais, enfiados no cabo.
    piece: (at, i, along) => {
      const float = shop.sphere(i % 9 === 4 ? mats.white : mats.yellow, 0.135, at, 5);
      float.scaling.z = 1.5;
      float.rotation.set(-Math.asin(along.y), Math.atan2(along.x, along.z), 0);
    },
  });
  const leads = buildNetBand(shop, {
    material: mats.lead, radius: 0.012, from: NET.to - 0.85, to: NET.to - 0.4, rows: 4, half: 0.88, lift: 0.055, step: 0.09,
    piece: (at) => shop.sphere(mats.lead, 0.06, at, 2),
  });
  return Array.from({ length: SEINE.rings }, (_, i) => leads[Math.round(((i + 0.5) * (leads.length - 1)) / SEINE.rings)]);
}

/** Manilha e destorcedor entre dois cabos, virados para bordo ou ao comprido (along = 1 proa, -1 popa). */
export function buildShackle(shop, mats, at, along = 0) {
  const step = (d) => (along ? at.add(v3(0, 0, along * d)) : at.add(v3(d, 0, 0)));
  const quarter = Math.PI / 2;
  shop.ring(mats.motorTrim, 0.085, 0.022, at.asArray(), [0, 0, 0], 12);
  shop.cylinder(mats.motorTrim, [0.045, 0.045, 0.09], step(0.085).asArray(), along ? [quarter, 0, 0] : [0, 0, quarter], 10);
  shop.ring(mats.motorTrim, 0.07, 0.02, step(0.155).asArray(), along ? [0, 0, quarter] : [quarter, 0, 0], 12);
  return step(0.19);
}

// Reforço de madeira por cima da borda de estibordo.
const COAMING = 0.085;
function buildCoaming(shop, mats) {
  const ribs = Array.from({ length: 31 }, (_, i) => closestSection(-4.1 + (i / 30) * (RISE_Z + 4.1)));
  const line = (inward, up) => ribs.map((s) => v3(s.beam + inward, s.rail + 0.075 + up, s.z));
  const corners = [line(-0.12, 0), line(-0.12, COAMING), line(0.05, COAMING), line(0.05, 0)];
  for (let i = 0; i < 3; i++) shop.surface(mats.trim, [corners[i], corners[i + 1]]);
  for (const k of [0, ribs.length - 1]) shop.surface(mats.trim, [[corners[0][k], corners[1][k]], [corners[3][k], corners[2][k]]]);
}

/**
 * Passa-cabos de rolos em cima da borda, à altura e no enfiamento do cabeço do guincho.
 */
function buildFairlead(shop, mats, head) {
  const out = v3(Math.cos(WINCH.turn), 0, -Math.sin(WINCH.turn));   // do cabeço para a borda
  const fore = v3(Math.sin(WINCH.turn), 0, Math.cos(WINCH.turn));   // ao longo do eixo do cabeço
  const rail = closestSection(head.z + 0.07);
  const top = rail.rail + 0.08 + COAMING;
  const center = head.add(out.scale((rail.beam - 0.03 - head.x) / out.x));
  const at = (u, y, w) => {
    const p = center.add(out.scale(u)).add(fore.scale(w));
    return [p.x, top + y, p.z];
  };
  const turn = [0, WINCH.turn, 0];
  shop.box(mats.metal, [0.15, 0.025, 0.3], at(0, 0.005, 0), turn);
  for (const w of [-0.125, 0.125]) {
    for (const u of [-0.05, 0.05]) shop.cylinder(mats.motorTrim, [0.024, 0.024, 0.014], at(u, 0.022, w), [0, 0, 0], 6);
  }
  // Rolo deitado, que aguenta o peso do cabo, e dois rolos em pé, que o guiam.
  shop.cylinder(mats.motorTrim, [0.055, 0.055, 0.2], at(0, 0.047, 0), [Math.PI / 2, WINCH.turn, 0], 16);
  for (const w of [-0.075, 0.075]) {
    shop.box(mats.metal, [0.08, 0.06, 0.022], at(0, 0.04, w * 1.42), turn);
    shop.cylinder(mats.motorTrim, [0.05, 0.05, 0.08], at(0, 0.1, w), [0, 0, 0], 16);
    shop.cylinder(mats.metal, [0.075, 0.075, 0.018], at(0, 0.148, w), [0, 0, 0], 16);
  }
}

/** Corrente de elos entre dois pontos. */
function buildChain(shop, mats, from, to) {
  const links = Math.round(BABYLON.Vector3.Distance(from, to) / 0.04);
  const heading = Math.atan2(to.x - from.x, to.z - from.z);
  for (let i = 0; i <= links; i++) {
    const at = BABYLON.Vector3.Lerp(from, to, i / links);
    shop.ring(mats.metal, 0.05, 0.014, at.asArray(), [0, heading, i % 2 ? Math.PI / 2 : 0], 8);
  }
}

/** O mesmo ponto do outro lado do barco. */
export const mirror = (p) => new BABYLON.Vector3(-p.x, p.y, p.z);
/** Onde ficam presas as pontas da rede: junto ao guincho e na divisão da popa. */
export const NET_HOLDS = [
  { x: 0.44, y: BOW_BEARING_Y + 0.07, z: BOW_WALL_Z - 0.19 },
  { x: 0.34, y: STRUCTURE_Y + 0.085, z: STERN_WALL_Z + 0.06 },
];

/** As cubas, que são as duas cabeças da rede, vão debaixo do monte: só saem de lá os cabos, um para o guincho e outro para a popa. */
function buildNetLines(shop, netShop, mats, winch) {
  const matrix = winch.computeWorldMatrix(true);
  const onWinch = (x, y, z) => BABYLON.Vector3.TransformCoordinates(v3(x, y, z), matrix);
  const curve = (points) => BABYLON.Curve3.CreateCatmullRomSpline(points, 6).getPoints();
  const low = NET.base - 0.03;
  // À proa: o cabresto, a manilha e um cabo curto, cor de corda, seguro pelo guincho por corrente.
  const hold = NET_HOLDS[0];
  const joint = v3(-0.2, netTop(-0.2, NET.to - 0.3) + 0.05, NET.to - 0.26);
  for (const x of [-0.42, 0.06]) netShop.tube(mats.rope, curve([v3(x, low, NET.to - 0.5), v3(x * 0.9, netTop(x, NET.to - 0.42) + 0.03, NET.to - 0.42), joint]), 0.018);
  netShop.tube(mats.rope, curve([buildShackle(netShop, mats, joint, 1), v3(-0.34, 0.92, NET.to), mirror(hold)]), 0.02);
  buildChain(shop, mats, v3(hold.x, hold.y, hold.z), onWinch(-0.2, 0.08, -1.1));
  // À popa: sobe entre o monte e a divisão até à argola, onde se ata o rabicho da boia de safa.
  const cleat = NET_HOLDS[1];
  netShop.tube(mats.rope, curve([v3(-cleat.x, low, NET.from + 0.1), v3(-cleat.x, 0.8, NET.from), v3(-cleat.x, cleat.y - 0.02, cleat.z + 0.02), mirror(cleat)]), 0.02);
  shop.ring(mats.metal, 0.08, 0.02, [cleat.x, cleat.y, cleat.z], [0, 0, 0], 12);
}

/**
 * Caixa dos cabos, encostada à borda esquerda. Devolve o feitio do cabo arrumado lá dentro, por
 * camadas (de cima para baixo), e as medidas da caixa; o cabo é desenhado em gear.js.
 */
function buildCableBox(shop, mats) {
  const height = 0.42;
  const [aft, fore, inner] = [1.79, 2.34, -0.31];
  const y = Math.max(bowDeckY(aft), bowDeckY(fore));
  // O lado de fora acompanha a curva do casco.
  const outer = (z) => 0.07 - widthAt(closestSection(z), y);
  const corners = [[inner, aft], [inner, fore], [outer(fore), fore], [outer(aft), aft]];
  shop.surface(mats.deck, [[corners[3], corners[2]], [corners[0], corners[1]]]
    .map((row) => row.map(([x, z]) => v3(x, y + 0.012, z))));
  corners.forEach(([x, z], i) => {
    const [nx, nz] = corners[(i + 1) % 4];
    const length = Math.hypot(nx - x, nz - z);
    const turn = [0, Math.atan2(-(nz - z), nx - x), 0];
    const middle = [(x + nx) / 2, (z + nz) / 2];
    shop.box(mats.blue, [length, height, 0.03], [middle[0], y + height / 2, middle[1]], turn);
    shop.box(mats.trim, [length + 0.04, 0.035, 0.055], [middle[0], y + height, middle[1]], turn);
  });

  // Um só cabo em espiral, de parede a parede, em duas camadas iguais.
  const squash = (n) => Math.sign(n) * Math.abs(n) ** 0.3;
  const inside = (u, v) => {
    const at = (aft + fore) / 2 + (v * (fore - aft)) / 2;
    const half = (inner - outer(at)) / 2;
    return [inner - half + u * (half - 0.04), (aft + fore) / 2 + v * ((fore - aft) / 2 - 0.04)];
  };
  const [rounds, steps, end] = [6.5, 48, (-3 * Math.PI) / 4];
  const top = y + height + 0.01; // cheia: as voltas passam o rebordo, e o cabo vê-se de lado
  const layer = (level) => Array.from({ length: rounds * steps + 1 }, (_, i) => {
    const k = i / (rounds * steps);
    const angle = end + (1 - k) * rounds * 2 * Math.PI;
    const size = 0.06 + 0.94 * k;
    const [x, z] = inside(squash(Math.cos(angle)) * size, squash(Math.sin(angle)) * size);
    return v3(x, level, z);
  });
  const coil = [0, 0.045, 0.09].map((under) => layer(top - under));
  const last = coil[0][coil[0].length - 1];

  // Guia de metal no rebordo de ré, por onde o cabo corre quando a rede é largada.
  const rim = y + height + 0.018;
  shop.box(mats.metal, [0.14, 0.012, 0.07], [last.x - 0.012, rim + 0.002, aft]);
  for (const s of [-1, 1]) {
    shop.cylinder(mats.motorTrim, [0.024, 0.024, 0.1], [last.x - 0.012 + s * 0.05, rim + 0.05, aft], [0, 0, 0], 12);
  }
  return { coil, aft, fore, inner, outer: outer((aft + fore) / 2), floor: y, top, guide: v3(last.x - 0.012, rim + 0.035, aft) };
}

/** Piso da proa, de z até ao pico, com a travessa que o remata. */
export function buildBowFloor(shop, mats, from) {
  const rows = Array.from({ length: 16 }, (_, i) => {
    const z = from + ((3.75 - from) * i) / 15;
    const y = bowDeckY(z);
    const half = widthAt(closestSection(z), y) + 0.04;
    return [-1, -0.5, 0, 0.5, 1].map((n) => v3(n * half, y, z));
  });
  shop.surface(mats.deck, rows, 1.2, 1.7);
  crossPlank(shop, mats.trim, mats, from, bowDeckY(from) - 0.045, 0.07, 0.11);
}

const MAST_Z = 2.05;
const BENCH_Z = 2.73; // banco do mestre
const benchY = () => closestSection(BENCH_Z).rail;

/** Proa: piso só na ponta, com o mastro em cima e o banco do mestre à frente dele. */
function buildBow(shop, mats, rig) {
  buildBowFloor(shop, mats, BOW_DECK_Z); // do pico até logo atrás do mastro

  const { front, sides } = buildMast(rig, mats, MAST_Z, bowDeckY(MAST_Z));
  // Cabos: um da frente, atado ao pico, e um de cada lado, presos ao piso junto ao mastro.
  const stays = [[front, v3(0, 1.76, 4.11)]];
  shop.ring(mats.metal, 0.07, 0.018, [0, 1.74, 4.13], [0, 0, Math.PI / 2], 12);
  for (const [i, x] of [-0.255, 0.28].entries()) { // entre o mastro e a caixa dos cabos, e entre o mastro e o guincho
    const z = MAST_Z + 0.18;
    const deckY = bowDeckY(z);
    stays.push([sides[i], v3(x, deckY + 0.06, z)]);
    shop.ring(mats.metal, 0.07, 0.018, [x, deckY + 0.035, z], [Math.PI / 2, 0, 0], 12);
  }

  const box = buildCableBox(shop, mats);

  // Banco do mestre, à frente do mastro: tábua larga pregada de borda a borda.
  crossPlank(shop, mats.trim, mats, BENCH_Z, benchY(), 0.44, 0.06);
  return { stays, box };
}

// Guincho: na proa, lateral direita, encostado à curva da borda. Em fila, para a ponta da proa: o que puxa, o
// motor com a bateria e o depósito (fotografias reais do utilizador). As peças são
// desenhadas à volta da origem e colocadas aqui.
const WINCH = { x: 0.71, y: BOW_BEARING_Y + 0.038, z: 1.6, turn: -0.18, scale: 0.7, axis: 0.44, drumZ: -0.76, headZ: -1.06 };
const HEAD_AT = WINCH.drumZ - WINCH.headZ;  // do meio da caixa a cada cabeço
const SMOKE = { x: 0.42, y: 0.72, z: 0.2 }; // a ponta do escape
const TARP = { from: -0.36, to: 1.08 };     // a lona, ao comprido

/** Madeiras do guincho: assentam diretas na divisão da proa e no piso da ponta, sem pernas. */
function buildWinchFrame(shop, mats) {
  const wall = (BOW_WALL_Z - WINCH.z) / WINCH.scale;
  for (let i = 0; i < 4; i++) {
    const x = -0.24 + i * 0.16;
    shop.box(mats.deck, [0.145, 0.05, 2.56], [x, -0.025, -0.07]);
    for (const z of [wall, 1.12]) shop.cylinder(mats.metal, [0.03, 0.03, 0.014], [x, 0.006, z], [0, 0, 0], 6);
  }
}

/** Guincho-máquina: motor a gasóleo, tanque, bateria, escape, alavancas e apoios do tambor. */
function buildWinch(shop, mats) {
  buildWinchFrame(shop, mats);
  const y = WINCH.axis;
  const along = [Math.PI / 2, 0, 0];
  const curve = (...points) => BABYLON.Curve3.CreateCatmullRomSpline(points, 6).getPoints();

  // O que puxa: pé de ferro de base larga, aparafusado às madeiras, e a caixa redonda e azul ao meio, entre os dois cabeços.
  const at = WINCH.drumZ;
  shop.box(mats.metal, [0.56, 0.035, 0.5], [0, 0.018, at]);
  for (const x of [-0.23, 0.23]) for (const z of [-0.2, 0.2]) shop.cylinder(mats.motorTrim, [0.045, 0.045, 0.03], [x, 0.045, at + z], [0, 0, 0], 6);
  shop.cylinder(mats.metal, [0.2, 0.4, 0.26], [0, 0.16, at], [0, 0, 0], 4);
  shop.cylinder(mats.blue, [0.4, 0.4, 0.2], [0, y, at], along, 28);
  for (const z of [-0.1, 0.1]) {
    shop.cylinder(mats.blue, [0.45, 0.45, 0.03], [0, y, at + z], along, 28);
    shop.cylinder(mats.motorTrim, [0.16, 0.16, 0.07], [0, y, at + 1.3 * z], along, 16);
    for (let i = 0; i < 8; i++) shop.cylinder(mats.motorTrim, [0.03, 0.03, 0.045], [0.2 * Math.cos(i * Math.PI / 4), y + 0.2 * Math.sin(i * Math.PI / 4), at + z], along, 6);
  }
  // Em cima, a peça com a vareta que manda puxar e parar, e onde entram as mangueiras.
  shop.box(mats.motorTrim, [0.17, 0.1, 0.17], [0, y + 0.25, at]);
  shop.tube(mats.metal, [v3(-0.03, y + 0.28, at), v3(-0.12, y + 0.52, at)], 0.014);
  shop.sphere(mats.red, 0.06, [-0.125, y + 0.54, at], 8);

  // O motor, ao lado: baixo, assente entre as madeiras, com o volante.
  const x = 0.1;
  shop.box(mats.metal, [0.36, 0.05, 0.56], [x, 0.025, 0.12]);
  shop.box(mats.engine, [0.28, 0.24, 0.38], [x, 0.17, 0.1]);
  shop.box(mats.engine, [0.2, 0.13, 0.24], [x, 0.35, 0.12]);
  for (let i = 0; i < 4; i++) shop.box(mats.metal, [0.24, 0.012, 0.28], [x, 0.31 + i * 0.034, 0.12]);
  shop.cylinder(mats.metal, [0.38, 0.38, 0.06], [x, 0.23, 0.35], along, 28);
  shop.cylinder(mats.motorTrim, [0.29, 0.29, 0.065], [x, 0.23, 0.35], along, 24);
  shop.cylinder(mats.metal, [0.12, 0.12, 0.09], [x, 0.23, 0.35], along, 16);
  // A peça azul e redonda, virada para o guincho, e as duas mangueiras grossas que o fazem rodar.
  shop.cylinder(mats.blue, [0.22, 0.22, 0.14], [x, 0.2, -0.16], along, 20);
  shop.cylinder(mats.motorTrim, [0.09, 0.09, 0.05], [x, 0.2, -0.25], along, 12);
  for (const dx of [-0.05, 0.05]) {
    shop.tube(mats.rubber, curve(v3(x + dx, 0.3, -0.16), v3(x + dx, 0.46, -0.2), v3(dx + 0.06, y + 0.22, -0.42), v3(dx, y + 0.3, at + 0.17), v3(dx, y + 0.25, at + 0.08)), 0.026);
    for (const [px, py, pz] of [[x + dx, 0.3, -0.16], [dx, y + 0.25, at + 0.09]]) shop.cylinder(mats.motorTrim, [0.065, 0.065, 0.05], [px, py, pz], pz < -0.3 ? along : [0, 0, 0], 8);
  }
  // Escape curto, virado para fora do barco: é daqui que sai o fumo.
  shop.tube(mats.metal, curve(v3(x + 0.08, 0.36, 0.2), v3(x + 0.19, 0.38, 0.2), v3(SMOKE.x - 0.06, 0.52, 0.2), v3(SMOKE.x - 0.05, 0.64, 0.2), v3(SMOKE.x, SMOKE.y - 0.02, 0.2)), 0.026);
  shop.cylinder(mats.motorTrim, [0.09, 0.09, 0.15], [SMOKE.x - 0.055, 0.56, 0.2], [0, 0, 0], 14);

  // Bateria encostada ao motor, com os dois cabos que lhe dão o arranque.
  shop.box(mats.rubber, [0.16, 0.2, 0.3], [-0.19, 0.1, 0.1]);
  shop.box(mats.motorTrim, [0.165, 0.025, 0.305], [-0.19, 0.19, 0.1]);
  for (const [dz, material] of [[-0.09, mats.red], [0.09, mats.rubber]]) {
    shop.cylinder(mats.lead, [0.035, 0.04, 0.05], [-0.19, 0.22, 0.1 + dz], [0, 0, 0], 10);
    shop.tube(material, curve(v3(-0.19, 0.24, 0.1 + dz), v3(-0.14, 0.33, 0.1 + dz), v3(-0.07, 0.3, 0.1 + dz * 0.6), v3(-0.03, 0.2, 0.1 + dz * 0.5)), 0.014);
  }

  // Depósito do gasóleo logo a seguir ao motor: caixa arredondada com junta e tampa, e o tubo fino que o alimenta.
  shop.rounded(mats.red, [0.5, 0.29, 0.44], [0, 0.32, 0.72], 0.36);
  shop.rounded(mats.metal, [0.53, 0.03, 0.47], [0, 0.32, 0.72], 0.36);
  for (const s of [-0.16, 0.16]) shop.box(mats.metal, [0.05, 0.18, 0.38], [s, 0.09, 0.72]);
  shop.cylinder(mats.metal, [0.13, 0.13, 0.05], [-0.1, 0.48, 0.74]);
  shop.cylinder(mats.rubber, [0.1, 0.1, 0.03], [-0.1, 0.515, 0.74]);
  shop.tube(mats.rubber, curve(v3(-0.12, 0.22, 0.54), v3(-0.13, 0.12, 0.45), v3(-0.1, 0.16, 0.34), v3(-0.03, 0.26, 0.22)), 0.012);
}

/** Os dois cabeços, um de cada lado da caixa e no mesmo eixo: é neles que se enrolam os cabos. Giram juntos. */
function buildDrum(scene, mats) {
  const node = new BABYLON.TransformNode('winch-drum', scene);
  const shop = createWorkshop(scene);
  const along = [Math.PI / 2, 0, 0];
  shop.cylinder(mats.metal, [0.07, 0.07, 2 * HEAD_AT], [0, 0, 0], along);
  for (const z of [-HEAD_AT, HEAD_AT]) {
    shop.cylinder(mats.motorTrim, [0.17, 0.17, 0.2], [0, 0, z], along, 20);
    for (const s of [-1, 1]) {
      shop.cylinder(mats.motorTrim, s > 0 ? [0.27, 0.17, 0.05] : [0.17, 0.27, 0.05], [0, 0, z + s * 0.095], along, 22);
      shop.cylinder(mats.metal, [0.28, 0.28, 0.02], [0, 0, z + s * 0.13], along, 22);
    }
    // Porca e raios na face, para se ver que gira.
    const face = z + Math.sign(z) * 0.145;
    shop.cylinder(mats.metal, [0.08, 0.08, 0.03], [0, 0, face], along, 6);
    for (const k of [0, 1, 2]) shop.box(mats.motorTrim, [0.22, 0.025, 0.012], [0, 0, face], [0, 0, (k * Math.PI) / 3]);
  }
  return { node, meshes: shop.finish(node) };
}

/** As voltas de cabo nos dois cabeços, quando os cabos estão no guincho. */
function buildTurns(scene, mats, parent) {
  const shop = createWorkshop(scene);
  for (const z of [-HEAD_AT, HEAD_AT]) {
    shop.tube(mats.hawser, Array.from({ length: 65 }, (_, i) => {
      const angle = (i / 64) * 8 * Math.PI;
      return v3(0.105 * Math.cos(angle), WINCH.axis + 0.105 * Math.sin(angle), WINCH.drumZ + z - 0.065 + (0.13 * i) / 64);
    }), 0.018, 6);
  }
  return shop.finish(parent);
}

/** A lona que tapa o motor, a bateria e o depósito quando o guincho não faz falta. */
function buildTarp(scene, mats, parent) {
  const node = new BABYLON.TransformNode('winch-tarp', scene);
  node.parent = parent;
  node.position.z = TARP.to; // recolhe-se para a ponta da proa
  const shop = createWorkshop(scene);
  // Alturas ao comprido: o bico no escape, a cova entre o motor e o depósito e o depósito.
  const ridge = [[TARP.from, 0.08], [-0.22, 0.42], [0.16, 0.72], [0.45, 0.53], [0.72, 0.58], [0.95, 0.48], [TARP.to, 0.06]];
  const height = (z) => {
    const i = Math.max(1, ridge.findIndex(([at]) => at >= z));
    const [[z0, y0], [z1, y1]] = [ridge[i - 1], ridge[i]];
    return y0 + (y1 - y0) * ((z - z0) / (z1 - z0));
  };
  const rows = Array.from({ length: 29 }, (_, r) => {
    const z = TARP.from + ((TARP.to - TARP.from) * r) / 28;
    const top = height(z);
    return Array.from({ length: 21 }, (_, c) => {
      const u = c / 10 - 1; // de um lado ao outro
      const out = Math.abs(u);
      const fold = 0.022 * Math.sin(r * 1.7 + Math.sign(u) * 1.1) * Math.max(0, out - 0.35);
      const x = Math.sign(u) * Math.min(1, out * 1.55) * 0.31 + Math.sign(u) * (Math.max(0, out - 0.6) * 0.07 + fold);
      const drop = out < 0.6 ? 0.16 * (out / 0.6) ** 2 * top : 0.16 * top + ((out - 0.6) / 0.4) * (0.84 * top - 0.015);
      return v3(x, top - drop, z - TARP.to);
    });
  });
  shop.surface(mats.tarp, rows);
  const meshes = shop.finish(node);
  let off = 0; // 1: tirada
  return {
    meshes,
    update(dt, bare) {
      if (off === Number(bare)) return;
      off = bare ? Math.min(1, off + dt / 1.2) : Math.max(0, off - dt / 1.2);
      node.scaling.set(1, 1 - 0.5 * off, Math.max(0.02, 1 - off));
      node.setEnabled(off < 1);
    },
  };
}

/** Guincho completo fora do barco, para o conserto na lobá. */
export function buildWinchUnit(scene, mats) {
  const node = new BABYLON.TransformNode('winch-unit', scene);
  const shop = createWorkshop(scene);
  buildWinch(shop, mats);
  shop.finish(node);
  const drum = buildDrum(scene, mats);
  drum.node.parent = node;
  drum.node.position.set(0, WINCH.axis, WINCH.drumZ);
  return { node, drum: drum.node };
}

/** Fumo do escape; só sai quando o guincho trabalha. */
function createSmoke(scene, parent) {
  const texture = paint(scene, 'arte-smoke', 64, 64, (ctx, w) => {
    const glow = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    glow.addColorStop(0, 'rgba(255,255,255,.9)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.clearRect(0, 0, w, w);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, w);
  });
  texture.hasAlpha = true;
  const outlet = new BABYLON.Mesh('exhaust', scene);
  outlet.parent = parent;
  outlet.position.set(SMOKE.x, SMOKE.y, SMOKE.z);

  const smoke = new BABYLON.ParticleSystem('smoke', 70, scene);
  smoke.particleTexture = texture;
  smoke.emitter = outlet;
  smoke.minEmitBox = smoke.maxEmitBox = BABYLON.Vector3.Zero();
  smoke.blendMode = BABYLON.ParticleSystem.BLENDMODE_STANDARD;
  smoke.color1 = new BABYLON.Color4(0.22, 0.22, 0.23, 0.6);
  smoke.color2 = new BABYLON.Color4(0.36, 0.36, 0.37, 0.45);
  smoke.colorDead = new BABYLON.Color4(0.6, 0.62, 0.64, 0);
  smoke.addSizeGradient(0, 0.12);
  smoke.addSizeGradient(1, 0.95);
  smoke.minLifeTime = 0.9;
  smoke.maxLifeTime = 1.9;
  smoke.direction1 = v3(0.3, 1.1, -0.5);
  smoke.direction2 = v3(0.9, 1.7, 0.1);
  smoke.minEmitPower = 0.7;
  smoke.maxEmitPower = 1.2;
  smoke.gravity = v3(0.2, 0.25, 0);
  smoke.emitRate = 0;
  smoke.start();
  return smoke;
}

/** Seis bidões, três de cada lado, encostados ao motor. O do meio, a bombordo, é o que está em uso: longe das pernas de quem leva o motor. */
// O de trás fica mais ao centro, porque ali o fundo do casco aperta.
const FUEL = { xs: [0.39, 0.48, 0.5], zs: [-3.93, -3.555, -3.18], inUse: 1, top: HOLD_Y + 0.6, mouth: 0.08 };

/** O lugar de cada bidão na popa, três de cada lado. i: 0 junto ao motor, debaixo da tábua de trás; 2 junto à divisão. turn: com a boca para o meio. */
export const DRUMS = [-1, 1].flatMap((side) => FUEL.zs.map((z, i) => ({ side, i, at: [side * FUEL.xs[i], HOLD_Y, z], turn: side > 0 ? 0 : Math.PI })));
/** Os salva-vidas vão em cima do saco de areia, junto à borda. */
export const VESTS = (side) => ({ kind: 'vests', at: [side * 0.86, 0.66, -3.38], turn: Math.PI / 2 });
/** A sonda do mestre, na ponta de bombordo do banco dele. */
export const SONAR = () => ({ kind: 'sonar', at: [-0.53, benchY() + 0.03, BENCH_Z], turn: 0.5 });
/** Os bidões de 20 L de reserva. */
export const CANS = () => [0.17, 0.43].map((x) => [x, bowDeckY(2.72) + 0.02, 2.72]);

const TALL = 1.15; // vezes a altura: os de 80 L, que assim ainda cabem debaixo da tábua da popa

export const FOOTREST = { y: 0.52, z: -3.55 };

/** Popa: piso curto à frente do motor; o resto fica aberto, com os bidões à vista. drums: a oficina deles, se mudarem de tamanho. */
export function buildStern(shop, mats, { wide = false, drums = shop } = {}) {
  for (const side of [-1, 1]) {
    FUEL.zs.forEach((z, i) => {
      const x = side * FUEL.xs[i];
      const mouth = x - side * FUEL.mouth;
      drums.cylinder(mats.blue, [0.36, 0.38, 0.6], [x, HOLD_Y + 0.3, z], [0, 0, 0], 18);
      drums.ring(mats.blue, 0.37, 0.035, [x, HOLD_Y + 0.2, z]);
      drums.ring(mats.blue, 0.37, 0.035, [x, HOLD_Y + 0.42, z]);
      if (side < 0 && i === FUEL.inUse) {
        // Em uso: sem tampa, com a boca aberta por onde entra a mangueira.
        drums.cylinder(mats.rubber, [0.08, 0.08, 0.02], [mouth, FUEL.top, z]);
        drums.ring(mats.white, 0.09, 0.02, [mouth, FUEL.top + 0.012, z], [0, 0, 0], 14);
      } else {
        drums.cylinder(mats.white, [0.09, 0.09, 0.06], [mouth, FUEL.top + 0.02, z]);
      }
    });
  }

  // Apoio dos pés de quem leva o motor: uma tábua a meia altura, na abertura entre os bidões.
  shop.box(mats.trim, [0.56, 0.04, 0.3], [0, FOOTREST.y - 0.02, FOOTREST.z]);
  for (const side of [-1, 1]) {
    shop.box(mats.trim, [0.045, FOOTREST.y - 0.04 - HOLD_Y, 0.24], [side * 0.24, (FOOTREST.y - 0.04 + HOLD_Y) / 2, FOOTREST.z]);
  }

  // Piso: ladeia a caixa do motor e avança só duas tábuas, para os bidões ficarem à vista.
  const deckEnd = -3.815;
  const stern = SECTIONS[0][0];
  const beside = NOTCH.front - stern - 0.1;
  for (const side of [-1, 1]) {
    const edge = widthAt(closestSection(-4.3), DECK_Y) + 0.02;
    const width = edge - NOTCH.half - 0.02;
    shop.box(mats.deck, [width, 0.045, beside], [side * (edge - width / 2), DECK_Y, NOTCH.front - beside / 2]);
  }
  if (wide) {
    // Uma tábua larga à frente do corte; daí à divisão, o vão fundo fica aberto.
    crossPlank(shop, mats.trim, mats, NOTCH.front + STERN_PLANK / 2, DECK_Y + 0.004, STERN_PLANK, 0.065);
    return;
  }
  for (let z = NOTCH.front + 0.08; z < deckEnd; z += 0.165) crossPlank(shop, mats.deck, mats, z, DECK_Y, 0.155);
  crossPlank(shop, mats.trim, mats, deckEnd + 0.02, DECK_Y - 0.03, 0.06, 0.11);
}

// Só na popa, um de cada lado, entalados entre os bidões e o casco.
export const BALLAST = [-1, 1].map((side) => [side * 0.82, 0.4, -3.38, side * 0.06, side * 1.25]);

/** Sacos de areia, para equilibrar o peso: x, altura do piso, z, rotação e quanto tombam de lado. */
export function buildBallast(shop, mats, spots) {
  for (const [x, floor, z, turn, lean] of spots) buildSandbag(shop, mats, [x, floor + 0.12, z], turn, lean);
}

function buildSandbag(shop, mats, [x, y, z], turn, lean = 0) {
  const bag = BABYLON.MeshBuilder.CreateSphere('part', { diameter: 2, segments: 10 });
  const positions = bag.getVerticesData('position');
  const squash = (n) => Math.sign(n) * Math.abs(n) ** 0.6;
  for (let i = 0; i < positions.length; i += 3) {
    const [px, py, pz] = [positions[i], positions[i + 1], positions[i + 2]];
    positions[i] = squash(px) * 0.19;
    positions[i + 1] = squash(py) * 0.115 * (1 + 0.12 * Math.sin(pz * 5 + x * 9));
    positions[i + 2] = squash(pz) * 0.29;
  }
  const normals = [];
  BABYLON.VertexData.ComputeNormals(positions, bag.getIndices(), normals);
  bag.setVerticesData('position', positions);
  bag.setVerticesData('normal', normals);
  bag.position.set(x, y, z);
  bag.rotation.y = turn;
  shop.add(bag, mats.sandbag);
  // Boca atada.
  const tip = 0.3;
  shop.sphere(mats.sandbag, 0.1, [x + Math.sin(turn) * tip, y, z + Math.cos(turn) * tip], 6);
}

// Borda de trabalho: bombordo. A mangueira vai da popa até onde a proa começa a subir. Da popa para a proa: o cunho,
// a borda livre por onde sai a rede, a pistola com as argolas e, mais à frente, a caixa dos cabos.
const CLEAT = 1.1; // m de altura do cunho
export const WORK_RAIL = { from: -4.32, to: RISE_Z, cleatZ: -2.74 };
// Pistola: os dois pés, metidos em buracos da borracha, e a ponta solta, virada para a popa. rings: onde vão a primeira e a última argola.
export const GUN = { feet: [1.16, 0.86], tip: 0, height: 0.19, radius: 0.016, rings: [0.76, 0.06] };
export const HOSE = { half: 0.135, height: 0.03, lip: 0.105 }; // a mangueira abraça a borda, que tem 0,23 de largo

/** Meio da borda de bombordo, em cima da madeira. */
export function portRail(z) {
  const s = closestSection(z);
  return v3(0.055 - s.beam, s.rail + 0.085, z);
}

/** Mangueira grossa, cortada ao comprido e pregada na borda: a rede desliza por cima sem prender. */
function buildRailHose(shop, mats) {
  const { from, to } = WORK_RAIL;
  const rows = Array.from({ length: 49 }, (_, i) => {
    const base = portRail(from + ((to - from) * i) / 48);
    const arch = Array.from({ length: 15 }, (_, c) => {
      const angle = Math.PI * (1 - c / 14);
      return base.add(v3(Math.cos(angle) * HOSE.half, Math.sin(angle) * HOSE.height, 0));
    });
    const lip = (x) => base.add(v3(x, -HOSE.lip, 0));
    return [lip(-HOSE.half), ...arch, lip(HOSE.half)];
  });
  shop.surface(mats.hose, rows);
  // Topos: a espessura da borracha.
  for (const row of [rows[0], rows[rows.length - 1]]) {
    shop.surface(mats.hose, [row, row.map((p) => v3(p.x, Math.min(p.y, portRail(p.z).y - 0.06), p.z))]);
  }
  // Pregos só do lado de dentro.
  for (let z = from + 0.12; z < to; z += 0.34) {
    shop.cylinder(mats.metal, [0.026, 0.026, 0.01], portRail(z).add(v3(HOSE.half + 0.002, -0.04, 0)).asArray(), [0, 0, Math.PI / 2], 8);
  }
}

/** Ponto da barra da pistola, direita e por cima da borracha. */
export function gunBar(z) {
  const [from, to] = [portRail(GUN.feet[0]), portRail(GUN.tip)];
  return BABYLON.Vector3.Lerp(from, to, (GUN.feet[0] - z) / (GUN.feet[0] - GUN.tip)).add(v3(0, HOSE.height + GUN.height, 0));
}

/** Pistola: barra de metal ao comprido da borda, segura por dois pés metidos na borracha. As argolas enfiam-se pela ponta solta. */
function buildGun(shop, mats) {
  const { feet: [fore, aft], tip, height, radius } = GUN;
  const down = (z, y) => gunBar(z).add(v3(0, -y, 0));
  shop.tube(mats.motorTrim, [down(fore, height + 0.05), down(fore, 0.04), down(fore - 0.012, 0.012), down(fore - 0.04, 0), gunBar(aft), gunBar(tip)], radius, 10);
  shop.tube(mats.motorTrim, [down(aft, height + 0.05), gunBar(aft)], radius, 10);
  shop.sphere(mats.motorTrim, 2 * radius, gunBar(tip).asArray(), 6);
  // Beira dos buracos.
  for (const z of [fore, aft]) shop.cylinder(mats.rubber, [0.07, 0.08, 0.014], down(z, height).asArray(), [0, 0, 0], 12);
}

/**
 * Cunho: ferro grosso e alto, metido num buraco da borracha, junto à popa, com um cabo verde à volta do pé que o segura
 * à borda por dentro. A rede sai encostada a ele, longe da hélice. Não serve para amarrar.
 */
function buildCleat(shop, mats) {
  const base = portRail(WORK_RAIL.cleatZ).add(v3(0, HOSE.height - 0.02, 0));
  const at = (x, y, z) => base.add(v3(x, y, z));
  shop.cylinder(mats.mast, [0.1, 0.1, CLEAT], at(0, CLEAT / 2, 0).asArray(), [0, 0, 0], 16);
  shop.cylinder(mats.rubber, [0.082, 0.082, 0.004], at(0, CLEAT + 0.001, 0).asArray(), [0, 0, 0], 16); // é um tubo: vê-se a boca
  shop.cylinder(mats.rubber, [0.14, 0.15, 0.022], at(0, 0.02, 0).asArray(), [0, 0, 0], 16);
  // Duas voltas no pé e a ponta, que passa por cima da borracha e dá nó por dentro.
  const loops = Array.from({ length: 33 }, (_, i) => {
    const angle = (i / 32) * 4 * Math.PI;
    return at(0.063 * Math.cos(angle), 0.05 + 0.03 * (i / 32) + 0.012 * Math.sin(angle), 0.063 * Math.sin(angle));
  });
  const knot = at(0.19, -0.2, 0.05);
  const tail = BABYLON.Curve3.CreateCatmullRomSpline([loops[32], at(0.12, 0.05, 0.03), at(0.165, -0.04, 0.05), knot], 6).getPoints();
  shop.tube(mats.hawser, [...loops, ...tail.slice(1)], 0.013);
  shop.ring(mats.hawser, 0.045, 0.03, knot.asArray(), [0.4, 0, 0.6], 10);
  shop.tube(mats.hawser, [knot, at(0.2, -0.3, 0.07), at(0.19, -0.38, 0.05)], 0.012);
}

function buildGear(shop, mats) {
  // Pneus de defesa e boia de salvação, só a estibordo: bombordo é a borda de trabalho.
  for (const z of [-3.0, 0.8]) {
    const tyre = closestSection(z);
    shop.ring(mats.rubber, 0.48, 0.17, [tyre.beam + 0.07, tyre.rail - 0.38, z], [0, 0, Math.PI / 2]);
    shop.tube(mats.rope, [v3(tyre.beam + 0.05, tyre.rail, z), v3(tyre.beam + 0.09, tyre.rail - 0.18, z)], 0.02);
  }
  const s = closestSection(-0.6);
  shop.ring(mats.orange, 0.58, 0.13, [s.beam + 0.07, s.rail - 0.36, -0.6], [0, 0, Math.PI / 2]);
}

const FUEL_INLET = [-0.15, 0.7, 0.1]; // no motor, à frente da tampa

/** Eixo de viragem do motor, encostado ao painel de popa: assim vira todo sem bater no corte. */
export const MOTOR_MOUNT = [0, 0.25, SECTIONS[0][0] - 0.02];

/** Mangueira do combustível: de dentro do bidão em uso até ao motor. */
export function createFuelHose(scene, mats, root, { node, lift, raised }) {
  const [x, z] = [FUEL.mouth - FUEL.xs[FUEL.inUse], FUEL.zs[FUEL.inUse]];
  const floor = DECK_Y + 0.042;
  let top = FUEL.top;
  const path = () => {
    const matrix = lift.computeWorldMatrix(true).multiply(BABYLON.Matrix.Invert(root.computeWorldMatrix(true)));
    const onMotor = (dz) => BABYLON.Vector3.TransformCoordinates(v3(...FUEL_INLET).add(v3(0, 0, dz)), matrix);
    return BABYLON.Curve3.CreateCatmullRomSpline([
      v3(x, top - 0.25, z), v3(x, top + 0.04, z), v3(x + 0.02, floor + 0.06, z - 0.1),
      v3(-0.27, floor, -3.72), v3(-0.24, floor, -3.98),
      ...(raised ? [v3(-0.2, floor - 0.03, -4.18)] : [onMotor(0.17)]), onMotor(0),
    ], 7).getPoints();
  };
  const tube = { radius: 0.017, tessellation: 7 };
  const hose = BABYLON.MeshBuilder.CreateTube('fuel-hose', { ...tube, path: path(), updatable: true }, scene);
  hose.material = mats.rubber;
  hose.parent = root;
  let drawn = node.rotation.y;
  return {
    mesh: hose,
    /** Bidões mais altos, estas vezes. */
    stretch(times) {
      top = HOLD_Y + (FUEL.top - HOLD_Y) * times;
      drawn = Infinity;
    },
    /** Acompanha o motor quando ele vira. */
    follow() {
      if (Math.abs(node.rotation.y - drawn) < 0.004) return;
      drawn = node.rotation.y;
      BABYLON.MeshBuilder.CreateTube('fuel-hose', { ...tube, path: path(), instance: hose });
    },
  };
}

// Tampa e base do motor, de baixo para cima: altura, meia-largura, meio comprimento e centro em z.
// O topo fica à altura da borda do barco.
const COWL_BASE = [[0.2, 0.08, 0.17, -0.42], [0.25, 0.15, 0.27, -0.42], [0.31, 0.235, 0.37, -0.4], [0.37, 0.285, 0.44, -0.39]];
const COWL = [
  [0.385, 0.29, 0.45, -0.39], [0.46, 0.3, 0.465, -0.395], [0.58, 0.298, 0.465, -0.4], [0.7, 0.285, 0.45, -0.405],
  [0.8, 0.26, 0.42, -0.41], [0.87, 0.22, 0.365, -0.415], [0.91, 0.16, 0.28, -0.42], [0.93, 0.07, 0.14, -0.42], [0.932, 0, 0, -0.42],
];
const TILT = { angle: 0.9, y: 0.3, z: -0.15 }; // motor levantado: quanto roda e à volta de que ponto
const LEG = [[-1.0, 0.045, 0.15, -0.4], [-0.6, 0.05, 0.13, -0.39], [-0.2, 0.065, 0.14, -0.39], [0.1, 0.085, 0.17, -0.4], [0.24, 0.11, 0.21, -0.42]];

/** Ponto na superfície de um perfil: ângulo 0 = direita, 90° = frente, que é mais estreita. */
function profilePoint(profile, y, angle, swell = 0) {
  let i = 0;
  while (i < profile.length - 2 && y > profile[i + 1][0]) i++;
  const k = clamp01((y - profile[i][0]) / (profile[i + 1][0] - profile[i][0]));
  const [w, l, z] = [1, 2, 3].map((n) => profile[i][n] + (profile[i + 1][n] - profile[i][n]) * k);
  const round = (n) => Math.sign(n) * Math.abs(n) ** 0.68;
  const narrow = 1 - 0.25 * Math.max(0, Math.sin(angle));
  return v3(round(Math.cos(angle)) * (w + swell) * narrow, y, z + round(Math.sin(angle)) * (l + swell));
}

function buildProfile(shop, material, profile) {
  shop.surface(material, profile.map(([y]) => Array.from({ length: 41 }, (_, c) => profilePoint(profile, y, (c / 40) * 2 * Math.PI))));
}

/** Pintura colada à tampa, entre duas alturas e dois ângulos (em graus). */
function buildDecal(shop, material, [low, high], [from, to], swell = 0.004) {
  shop.surface(material, Array.from({ length: 7 }, (_, r) => Array.from({ length: 21 }, (_, c) => (
    profilePoint(COWL, low + ((high - low) * r) / 6, ((from + ((to - from) * c) / 20) * Math.PI) / 180, swell)))));
}

/** Pá larga e curva: nasce no cubo e vai torcendo até à ponta. */
function buildBlade(shop, material, turn) {
  const rows = Array.from({ length: 9 }, (_, i) => {
    const k = i / 8;
    const radius = 0.045 + 0.155 * k;
    const chord = 0.085 * Math.sqrt(Math.max(0.02, 1 - (1.25 * k - 0.35) ** 4)) * (k > 0.9 ? 0.6 : 1);
    const pitch = Math.atan(0.075 / radius);
    return Array.from({ length: 7 }, (_, c) => {
      const along = ((c / 6) * 2 - 1) * chord;
      const angle = turn + (along * Math.cos(pitch)) / radius + 0.35 * k;
      return v3(-Math.sin(angle) * radius, Math.cos(angle) * radius, along * Math.sin(pitch) - 0.03 * k);
    });
  });
  shop.surface(material, rows);
}

/**
 * Motor fora de borda de 40 cavalos, azul-escuro, sem marca. Roda inteiro com a cana do leme.
 * raised: levantado, com a cana dobrada para cima, para a hélice não bater no fundo junto à areia.
 * folds: a cana fica à parte, para se dobrar com fold() quando ele anda fora do barco.
 */
export function buildOutboard(scene, mats, { raised = false, folds = false } = {}) {
  const node = new BABYLON.TransformNode('outboard', scene);
  // Tudo o que sobe com o motor; só o aperto fica no painel de popa.
  const lift = new BABYLON.TransformNode('outboard-lift', scene);
  lift.setPivotPoint(v3(0, TILT.y, TILT.z));
  lift.rotation.x = raised ? TILT.angle : 0;
  const shop = createWorkshop(scene);

  buildProfile(shop, mats.motor, COWL_BASE);
  buildProfile(shop, mats.motor, COWL);
  // Junta de borracha entre a base e a tampa.
  shop.tube(mats.rubber, Array.from({ length: 41 }, (_, c) => profilePoint(COWL, 0.385, (c / 40) * 2 * Math.PI)), 0.014, 6);
  // Dos dois lados: faixa vermelha com filetes dourados e o 40, lido sempre de fora.
  for (const [aft, fore, numberFrom, numberTo] of [[-52, 52, -66, -22], [232, 128, 202, 246]]) {
    buildDecal(shop, mats.red, [0.45, 0.565], [aft, fore]);
    buildDecal(shop, mats.yellow, [0.565, 0.577], [aft, fore]);
    buildDecal(shop, mats.yellow, [0.438, 0.45], [aft, fore]);
    buildDecal(shop, mats.power, [0.6, 0.78], [numberFrom, numberTo], 0.006);
  }
  // Entrada de ar, atrás.
  buildDecal(shop, mats.rubber, [0.68, 0.79], [-104, -76], 0.005);

  // Veio estreito, placa por cima do hélice, torpedo e a ponta afiada por baixo.
  buildProfile(shop, mats.motor, LEG);
  const plate = (y, half, front, back) => shop.surface(mats.motor, [0.012, -0.012].map((dy) => (
    Array.from({ length: 25 }, (_, c) => {
      const angle = (c / 24) * 2 * Math.PI;
      const z = Math.sin(angle);
      return v3(Math.cos(angle) * half, y + dy, (front + back) / 2 + (z * (front - back)) / 2);
    }))).flatMap((row, n) => {
    const centre = row.map(() => v3(0, y + (n ? -0.012 : 0.012), (front + back) / 2));
    return n ? [row, centre] : [centre, row];
  }));
  plate(-0.62, 0.13, -0.16, -0.56);
  plate(-0.83, 0.17, -0.16, -0.8);
  shop.rounded(mats.motor, [0.15, 0.15, 0.56], [0, -1.07, -0.37], 0.8);
  const skeg = (half) => [[-1.08, -0.16, -0.58], [-1.24, -0.3, -0.58], [-1.4, -0.52, -0.6]].map(([y, front, back], i) => (
    [v3(0, y, front), v3(half * (1 - i / 2), y, (front + back) / 2), v3(0, y, back)]));
  for (const half of [0.022, -0.022]) shop.surface(mats.motor, skeg(half));

  // Entrada do combustível, onde encaixa a mangueira.
  shop.cylinder(mats.metal, [0.05, 0.05, 0.12], [v3(...FUEL_INLET).x, v3(...FUEL_INLET).y, v3(...FUEL_INLET).z - 0.03], [Math.PI / 2, 0, 0], 12);
  // Cana do leme, comprida, com punho de borracha.
  const tiller = createWorkshop(scene);
  tiller.tube(mats.motor, BABYLON.Curve3.CreateCatmullRomSpline([
    v3(-0.03, 0.72, -0.04), v3(-0.02, 1.0, -0.03), v3(0, 1.06, 0.02), v3(0, 1.105, 0.24), v3(0, 1.085, 0.5), v3(0, 0.98, 0.68),
  ], 5).getPoints(), 0.03, 10);
  tiller.cylinder(mats.motor, [0.03, 0.03, 0.2], [0, 1.0, 0.2], [0, 0, 0], 8); // apoio da cana
  tiller.tube(mats.rubber, [v3(0, 0.99, 0.64), v3(0, 0.93, 1.18)], 0.034, 12);
  for (let i = 0; i < 5; i++) {
    const k = 0.35 + i * 0.13;
    tiller.ring(mats.rubber, 0.07, 0.012, [0, 0.99 - 0.06 * k, 0.64 + 0.54 * k], [Math.PI / 2 + 0.11, 0, 0], 12);
  }

  const hinge = new BABYLON.TransformNode('tiller-hinge', scene);
  hinge.setPivotPoint(v3(-0.03, 0.72, 0.06));
  hinge.rotation.x = raised ? -1.85 : 0;
  const tillerMeshes = folds ? tiller.finish(hinge) : [];
  if (folds) hinge.parent = lift;
  else {
    shop.place(tiller, hinge);
    hinge.dispose();
  }
  const whole = createWorkshop(scene);
  whole.box(mats.metal, [0.34, 0.4, 0.12], [0, 0.02, -0.08]); // aperto ao painel de popa
  for (const y of [-0.1, 0.13]) whole.box(mats.motor, [0.16, 0.1, 0.24], [0, y, -0.2]); // braços do aperto ao veio
  whole.place(shop, lift);
  lift.parent = node;

  const propeller = new BABYLON.TransformNode('propeller', scene);
  const blades = createWorkshop(scene);
  blades.cylinder(mats.propeller, [0.1, 0.085, 0.17], [0, 0, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 3; i++) buildBlade(blades, mats.propeller, (i / 3) * 2 * Math.PI);
  const bladeMeshes = blades.finish(propeller);
  propeller.parent = lift;
  propeller.position.set(0, -1.07, -0.73);

  // A água é opaca: estas cópias ténues deixam adivinhar a hélice e a coluna debaixo dela.
  const blurred = bladeMeshes[0].clone('propeller-submerged');
  blurred.material = mats.propellerSubmerged;
  const ghost = createWorkshop(scene);
  ghost.box(mats.legSubmerged, [0.1, 0.55, 0.27], [0, -0.54, -0.39]);
  ghost.rounded(mats.legSubmerged, [0.32, 0.03, 0.62], [0, -0.83, -0.48], 1);
  ghost.box(mats.legSubmerged, [0.09, 0.3, 0.27], [0, -1.0, -0.39]);
  const [leg] = ghost.finish(node);
  leg.name = 'leg-submerged';
  const submerged = [leg, blurred];
  const meshes = [...whole.finish(node), ...bladeMeshes, ...tillerMeshes];
  return {
    node, lift, raised, propeller, submerged, meshes,
    parts: () => meshes,
    /** Cana dobrada para baixo, encostada à coluna. */
    fold(on) {
      hinge.rotation.x = on ? Math.PI / 2 : 0;
      hinge.position.z = on ? -0.33 : 0;
    },
  };
}

/** Sombras do barco sobre si próprio: dão volume ao casco, à rede e ao guincho. */
function createShadows(sun, meshes) {
  const shadows = new BABYLON.ShadowGenerator(1024, sun);
  shadows.usePercentageCloserFiltering = true;
  shadows.filteringQuality = BABYLON.ShadowGenerator.QUALITY_LOW;
  shadows.bias = 0.004;
  shadows.normalBias = 0.02;
  shadows.setDarkness(0.15);
  for (const mesh of meshes) {
    shadows.addShadowCaster(mesh, false);
    mesh.receiveShadows = true;
  }
  return shadows;
}

// Bidões de 20 L de reserva: deitados no piso da proa, debaixo do banco do mestre, do lado contrário ao da âncora.
function buildCan(scene, mats, root, at) {
  const node = new BABYLON.TransformNode('fuel-can', scene);
  node.parent = root;
  node.position.set(...at);
  const shop = createWorkshop(scene);
  shop.rounded(mats.blue, [0.23, 0.13, 0.32], [0, 0.065, 0], 0.3);
  shop.cylinder(mats.white, [0.05, 0.05, 0.04], [0.06, 0.075, 0.175], [Math.PI / 2, 0, 0], 10);
  shop.tube(mats.blue, [v3(-0.09, 0.075, 0.15), v3(-0.07, 0.075, 0.195), v3(0, 0.075, 0.195), v3(0.02, 0.075, 0.15)], 0.012, 6);
  shop.finish(node);
  node.setEnabled(false);
  return node;
}

/** motor: o motor dela, que nem sempre lá está (ver motor.js). */
export function createArte(scene, sun, motor) {
  const root = new BABYLON.TransformNode('boat', scene);
  const mats = boatMaterials(scene);
  const shop = createWorkshop(scene);
  buildHull(shop, mats, { sternPlank: STERN_PLANK });
  const netShop = createWorkshop(scene);
  const knots = buildNet(netShop, mats);
  const rig = createWorkshop(scene); // o mastro à parte: visto pelos olhos do mestre, não tapa o mar
  const { stays, box } = buildBow(shop, mats, rig);
  const winch = new BABYLON.TransformNode('winch', scene);
  winch.position.set(WINCH.x, WINCH.y, WINCH.z);
  winch.rotation.y = WINCH.turn;
  winch.scaling.setAll(WINCH.scale);
  const winchShop = createWorkshop(scene);
  buildWinch(winchShop, mats);
  shop.place(winchShop, winch);
  buildNetLines(shop, netShop, mats, winch);
  winch.computeWorldMatrix(true);
  buildCoaming(shop, mats);
  buildFairlead(shop, mats, BABYLON.Vector3.TransformCoordinates(v3(0, WINCH.axis, WINCH.headZ), winch.getWorldMatrix()));
  winch.parent = root;
  const drumShop = createWorkshop(scene);
  buildStern(shop, mats, { wide: true, drums: drumShop });
  buildBallast(shop, mats, BALLAST);
  buildRailHose(shop, mats);
  buildGun(shop, mats);
  buildCleat(shop, mats);
  buildGear(shop, mats);
  const piloPilo = createPiloPilo(scene, rig, mats, root, MAST_Z);
  const drumNode = new BABYLON.TransformNode('fuel-drums', scene);
  drumNode.parent = root;
  const mast = rig.finish(root);
  const meshes = [...shop.finish(root), ...mast, ...drumShop.finish(drumNode)];
  const cans = CANS().map((at) => buildCan(scene, mats, root, at));
  const goods = buildStock(scene, root, { gear: [VESTS(-1), VESTS(1), SONAR()] });
  // A rede vira-se para o lado certo: os cabos das argolas ficam a bombordo.
  const flip = new BABYLON.TransformNode('net-flip', scene);
  flip.scaling.x = -1;
  const flipped = createWorkshop(scene);
  flipped.place(netShop, flip);
  flip.dispose();
  const gear = createGear(scene, root, mats, { netMeshes: flipped.finish(root), knots: knots.map(mirror), stays, box });

  // Encaixado no corte: o topo da tampa fica à altura da borda.
  const { outboard } = motor;
  motor.belongs(root);
  const hose = createFuelHose(scene, mats, root, outboard);
  const drum = buildDrum(scene, mats);
  drum.node.parent = winch;
  drum.node.position.set(0, WINCH.axis, WINCH.drumZ);
  const turns = buildTurns(scene, mats, winch);
  const tarp = buildTarp(scene, mats, winch);
  const smoke = createSmoke(scene, winch);
  const master = createMaster(scene, root, { bench: v3(0, benchY() + 0.03, BENCH_Z), footAt: bowDeckY(BENCH_Z + 0.42), standAt: bowDeckY(3.17) });
  const mate = createMate(scene, root, outboard.node, FOOTREST);
  const deckhands = createDeckhands(scene, root);
  const shadows = createShadows(sun, [...meshes, ...gear.meshes, ...outboard.meshes, ...drum.meshes, ...tarp.meshes, hose.mesh, ...master.meshes, ...mate.meshes, ...deckhands.meshes]);
  let [stocked, plugged, spare] = [true, true, 0]; // o material está a bordo; a mangueira está ligada; bidões de reserva
  const showStock = () => {
    drumNode.setEnabled(stocked);
    goods.gear.setEnabled(stocked);
    cans.forEach((can, i) => can.setEnabled(stocked && i < spare));
    hose.mesh.setEnabled(motor.fitted && plugged);
  };
  motor.belongs(root, (fitted) => {
    showStock();
    // Longe daqui já não faz sombra na arte.
    for (const mesh of outboard.meshes) shadows[fitted ? 'addShadowCaster' : 'removeShadowCaster'](mesh, false);
  });
  let drumSpeed = 0;
  let engine = 'off'; // o motor do guincho no instante anterior

  return {
    root,
    gear,
    deckhands,
    masterHand: master.hand,
    /** big: bidões de 80 L; count: quantos de reserva. */
    fitOut(big, count) {
      const times = big ? TALL : 1;
      drumNode.scaling.y = times;
      drumNode.position.y = HOLD_Y * (1 - times);
      hose.stretch(times);
      spare = count;
      showStock();
    },
    /** Com os bidões, os salva-vidas, a sonda e a mangueira a bordo, ou tudo ainda em terra. */
    stock(on) {
      stocked = plugged = on;
      showStock();
    },
    /** A mangueira, ligada do bidão ao motor. */
    plug(on) {
      plugged = on;
      showStock();
    },
    /** Sem o mastro nem os cabos dele, que se põem mesmo à frente dos olhos do mestre. */
    bare(on) { for (const mesh of [...mast, ...gear.stays]) mesh.isVisible = !on; },
    /** Com gente a bordo, ou vazia. */
    people(on) { for (const mesh of [...master.meshes, ...mate.meshes, ...deckhands.meshes]) mesh.setEnabled(on); },
    animate(dt, { rudder, power, order, winchOn, winch, roped, night, chief, aim }) {
      if (motor.fitted) {
        outboard.node.rotation.y = -rudder * 0.5;
        hose.follow();
      }
      master.update(dt, chief, order, aim); // o mestre manda a direção e o contramestre segue-a com a cana
      if (motor.fitted) mate.follow();
      deckhands.update(dt, 1 - gear.paid);
      outboard.propeller.rotation.z += dt * power * 40;

      // Só se vê a hélice através da água quando se olha de trás e não a pique.
      const eye = scene.activeCamera.position.subtract(root.position);
      const forward = Math.sin(root.rotation.y) * eye.x + Math.cos(root.rotation.y) * eye.z;
      const behind = SECTIONS[0][0] - forward;
      for (const mesh of outboard.submerged) mesh.setEnabled(motor.fitted && behind > 0 && eye.y < behind);

      // O guincho arranca e para aos poucos.
      drumSpeed += ((winchOn ? 5 : 0) - drumSpeed) * (1 - Math.exp(-3 * dt));
      drum.node.rotation.z += dt * drumSpeed;
      for (const mesh of turns) mesh.setEnabled(roped);
      piloPilo.update(dt, night);
      tarp.update(dt, roped || winch !== 'off');
      // Uma baforada ao pegar; ao ralenti, quase nada.
      if (winch === 'running' && engine !== 'running') smoke.manualEmitCount = 18;
      else if (smoke.manualEmitCount === 0) smoke.manualEmitCount = -1;
      engine = winch;
      smoke.emitRate = winchOn ? 28 : winch === 'running' ? 7 : 0;

      // A luz acompanha o barco, para a sombra manter a precisão.
      sun.position.copyFrom(root.position).subtractInPlace(sun.direction.scale(30));
    },
  };
}
