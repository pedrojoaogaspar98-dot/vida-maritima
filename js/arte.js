// Modelo 3D da arte: barco aberto de madeira da pesca artesanal, com rede,
// guincho e motor fora de borda. Só aparência; a condução está em boat.js.

const NAME = 'Estrela do Mar';
const FLOOR_Y = 0.3;
const ROWS = 9;      // pontos da quilha à borda
const COLUMNS = 28;  // secções da popa à proa
const PLANKS = 8;

// Secções de controlo: z, meia-largura, altura da borda e altura da quilha.
const SECTIONS = [
  [-4.5, 1.05, 1.00, -0.35],
  [-2.5, 1.30, 0.90, -0.50],
  [0.0, 1.40, 0.92, -0.55],
  [2.3, 1.22, 1.08, -0.50],
  [4.0, 0.74, 1.42, -0.28],
  [5.0, 0.28, 1.74, 0.10],
  [5.5, 0.05, 1.95, 0.60],
];

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);

/** Números pseudoaleatórios fixos, para o barco sair sempre igual. */
function createRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

/** Linha suave que passa pelas secções; k vai de 0 (popa) a 1 (proa). */
function sectionAt(k) {
  const position = k * (SECTIONS.length - 1);
  const i = Math.min(SECTIONS.length - 2, Math.floor(position));
  const pick = (n) => BABYLON.Vector4.FromArray(SECTIONS[Math.max(0, Math.min(SECTIONS.length - 1, n))]);
  const [a, b, c, d] = [pick(i - 1), pick(i), pick(i + 1), pick(i + 2)].map((s) => s.asArray());
  const t = position - i;
  const [z, beam, rail, keel] = a.map((_, n) => BABYLON.Scalar.Hermite(
    b[n], (c[n] - a[n]) / 2, c[n], (d[n] - b[n]) / 2, t));
  return { z, beam: Math.max(0.03, beam), rail, keel };
}

/** Ponto do casco: t = 0 na quilha, 1 na borda. */
function hullPoint(section, t, side, inset = 0) {
  const x = section.beam * (1 - (1 - t) ** 2.2);
  const y = section.keel + (section.rail - section.keel) * t ** 1.15;
  return v3(side * Math.max(0, x - inset), y + inset * (1 - t), section.z);
}

/** Meia-largura interior do casco à altura y. */
function widthAt(section, y) {
  const t = Math.max(0, Math.min(1, (y - section.keel) / (section.rail - section.keel))) ** (1 / 1.15);
  return Math.max(0, section.beam * (1 - (1 - t) ** 2.2) - 0.07);
}

function closestSection(z) {
  let best = sectionAt(0);
  for (let i = 1; i <= 60; i++) {
    const section = sectionAt(i / 60);
    if (Math.abs(section.z - z) < Math.abs(best.z - z)) best = section;
  }
  return best;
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

/** Veios, nós e juntas entre tábuas, por cima da cor que já lá está. */
function drawPlanks(ctx, w, h, random, planks, strength) {
  for (let i = 0; i < h * 1.6; i++) {
    ctx.fillStyle = random() < 0.6
      ? `rgba(40,22,8,${random() * strength})`
      : `rgba(255,235,200,${random() * strength * 0.7})`;
    ctx.fillRect(random() * w - w * 0.2, random() * h, w * (0.08 + random() * 0.4), 1 + random() * 1.5);
  }
  for (let i = 0; i <= planks; i++) {
    const y = (i / planks) * h;
    ctx.fillStyle = 'rgba(25,14,6,.6)';
    ctx.fillRect(0, y - 1.5, w, 3);
    ctx.fillStyle = 'rgba(255,240,215,.16)';
    ctx.fillRect(0, y + 1.5, w, 2);
  }
}

function drawHullPaint(ctx, w, h, random, mirrored) {
  ctx.fillStyle = '#ddd6c6';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#214f86';           // faixa azul e linha de água
  ctx.fillRect(0, h * 0.10, w, h * 0.10);
  ctx.fillRect(0, h * 0.50, w, h * 0.10);
  ctx.fillStyle = '#8b2c22';           // fundo vermelho
  ctx.fillRect(0, h * 0.60, w, h * 0.40);

  // Tinta gasta: lascas onde se vê a madeira e escorridos.
  for (let i = 0; i < 260; i++) {
    const nearPlank = (Math.floor(random() * PLANKS) / PLANKS) * h;
    ctx.fillStyle = `rgba(118,82,48,${0.25 + random() * 0.55})`;
    ctx.fillRect(random() * w, nearPlank + (random() - 0.5) * 12, 6 + random() * 46, 1 + random() * 5);
  }
  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = `rgba(90,60,30,${random() * 0.16})`;
    ctx.fillRect(random() * w, h * 0.1, 2 + random() * 5, h * (0.1 + random() * 0.4));
  }
  drawPlanks(ctx, w, h, random, PLANKS, 0.16);

  ctx.save();
  ctx.translate(w * 0.70, h * 0.36);
  if (mirrored) ctx.scale(-1, 1);
  ctx.fillStyle = '#1b3f70';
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

function createMaterials(scene) {
  const plain = (name, hex, gloss = 0.05, texture = null) => {
    const m = new BABYLON.StandardMaterial(`arte-${name}`, scene);
    m.diffuseColor = BABYLON.Color3.FromHexString(hex);
    m.specularColor = new BABYLON.Color3(gloss, gloss, gloss);
    m.diffuseTexture = texture;
    return m;
  };
  const wood = paint(scene, 'arte-wood', 512, 512, (ctx, w, h, random) => {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    drawPlanks(ctx, w, h, random, 5, 0.3);
  });
  const hullPaint = (mirrored) => paint(scene, `arte-hull-${mirrored}`, 2048, 512,
    (ctx, w, h, random) => drawHullPaint(ctx, w, h, random, mirrored));
  const netTexture = paint(scene, 'arte-net', 256, 256, drawNet);
  netTexture.hasAlpha = true;
  const net = plain('net', '#4f8f7c', 0.02, netTexture);
  net.backFaceCulling = false;
  const powerTexture = paint(scene, 'arte-power', 128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#fff';
    ctx.font = 'italic bold 96px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('40', w / 2, h / 2);
  });
  powerTexture.hasAlpha = true;

  return {
    hullRight: plain('hull-right', '#ffffff', 0.08, hullPaint(false)),
    hullLeft: plain('hull-left', '#ffffff', 0.08, hullPaint(true)),
    wood: plain('wood', '#a87b4c', 0.05, wood),
    woodDark: plain('wood-dark', '#74502f', 0.04, wood),
    net,
    netCore: plain('net-core', '#23453c', 0),
    rope: plain('rope', '#b99a63'),
    metal: plain('metal', '#7d858a', 0.35),
    rust: plain('rust', '#6b4a38', 0.1),
    rubber: plain('rubber', '#1b1b1c', 0.05),
    motor: plain('motor', '#2b3440', 0.5),
    power: plain('power', '#ffffff', 0.1, powerTexture),
    motorTrim: plain('motor-trim', '#c9ced2', 0.4),
    red: plain('red', '#b3261e', 0.3),
    orange: plain('orange', '#e2641f', 0.15),
    white: plain('white', '#e9e6dd', 0.1),
    blue: plain('blue', '#1f5c9c', 0.2),
  };
}

/* ---------- Construção ---------- */

/** Peças soltas agrupadas por material e fundidas no fim, para desenhar depressa. */
function createWorkshop(scene) {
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
    ring(material, diameter, thickness, [x, y, z], [rx, ry, rz] = [0, 0, 0]) {
      const mesh = BABYLON.MeshBuilder.CreateTorus('part', { diameter, thickness, tessellation: 20 }, scene);
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx, ry, rz);
      return add(mesh, material);
    },
    tube(material, path, radius) {
      return add(BABYLON.MeshBuilder.CreateTube('part', {
        path, radius, tessellation: 8, cap: BABYLON.Mesh.CAP_ALL,
      }, scene), material);
    },
    /** Superfície por linhas de pontos, com u ao longo da linha e v entre linhas. */
    surface(material, rows, uScale = 1, vScale = 1) {
      const uvs = rows.flatMap((row, r) => row.map((_, c) => new BABYLON.Vector2(
        (c / (row.length - 1)) * uScale, (r / (rows.length - 1)) * vScale)));
      return add(BABYLON.MeshBuilder.CreateRibbon('part', {
        pathArray: rows, uvs, sideOrientation: BABYLON.Mesh.DOUBLESIDE,
      }, scene), material);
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

function buildHull(shop, mats) {
  const sections = Array.from({ length: COLUMNS }, (_, i) => sectionAt(i / (COLUMNS - 1)));
  const heights = Array.from({ length: ROWS }, (_, r) => r / (ROWS - 1));

  for (const side of [-1, 1]) {
    shop.surface(side > 0 ? mats.hullRight : mats.hullLeft,
      heights.map((t) => sections.map((s) => hullPoint(s, t, side))));
    shop.surface(mats.wood,
      heights.map((t) => sections.map((s) => hullPoint(s, t, side, 0.07))), 3, 1.4);
    // Borda grossa e verdugo.
    shop.tube(mats.woodDark, sections.map((s) => v3(side * (s.beam - 0.03), s.rail + 0.01, s.z)), 0.075);
    shop.tube(mats.woodDark, sections.map((s) => hullPoint(s, 0.8, side, -0.02)), 0.035);
    // Cavernas à vista.
    for (let z = -3.8; z <= 3.8; z += 0.76) {
      const s = closestSection(z);
      shop.tube(mats.woodDark, [0.35, 0.5, 0.65, 0.8, 0.96].map((t) => hullPoint(s, t, side, 0.09)), 0.045);
    }
  }

  // Painel de popa.
  const stern = sections[0];
  for (const [inset, material] of [[0, mats.wood], [0.09, mats.woodDark]]) {
    const edge = (side) => heights.map((t) => {
      const p = hullPoint(stern, t, side);
      p.z += inset;
      return p;
    });
    shop.surface(material, [edge(-1), edge(1)], 1.5);
  }
  shop.box(mats.woodDark, [stern.beam * 2 + 0.1, 0.1, 0.2], [0, stern.rail + 0.02, stern.z + 0.04]);
  shop.box(mats.woodDark, [0.6, 0.7, 0.12], [0, 0.72, stern.z - 0.03]);

  // Roda de proa saliente, como nas maquetes.
  shop.box(mats.woodDark, [0.16, 1.5, 0.2], [0, 1.45, 5.46], [0.42, 0, 0]);

  // Fundo de tábuas, bancos e coberta de proa.
  const flat = sections.filter((s) => s.z < 4.1);
  shop.surface(mats.wood, [-1, 1].map((side) => flat.map((s) => v3(side * widthAt(s, FLOOR_Y), FLOOR_Y, s.z))), 2, 1);
  for (const z of [-3.55, 0.35, 2.75]) {
    shop.box(mats.wood, [widthAt(closestSection(z), 0.72) * 2, 0.07, 0.36], [0, 0.72, z]);
  }
  const bow = sections.filter((s) => s.z > 3.7 && s.z < 5.3);
  shop.surface(mats.wood, [-1, 1].map((side) => bow.map((s) => v3(side * widthAt(s, s.rail - 0.12), s.rail - 0.12, s.z))), 1, 1);
}

/** Monte de rede: núcleo escuro irregular, coberto por malhas e boias de cortiça. */
function buildNetPile(shop, mats) {
  const lumpy = (material, scale, uv) => {
    const mesh = BABYLON.MeshBuilder.CreateSphere('part', { diameter: 2, segments: 14 });
    const positions = mesh.getVerticesData('position');
    for (let i = 0; i < positions.length; i += 3) {
      const [x, y, z] = [positions[i], positions[i + 1], positions[i + 2]];
      const lump = 1 + 0.10 * Math.sin(x * 5 + z * 3) + 0.08 * Math.sin(z * 8 - x * 4) + 0.06 * Math.sin(y * 9 + x * 7);
      positions[i] = x * 0.86 * lump * scale;
      positions[i + 1] = Math.max(-0.1, y) * 0.62 * lump * scale;
      positions[i + 2] = z * 1.2 * lump * scale;
    }
    const normals = [];
    BABYLON.VertexData.ComputeNormals(positions, mesh.getIndices(), normals);
    mesh.setVerticesData('position', positions);
    mesh.setVerticesData('normal', normals);
    mesh.setVerticesData('uv', mesh.getVerticesData('uv').map((n) => n * uv));
    mesh.position.set(0, FLOOR_Y + 0.05, -1.75);
    shop.add(mesh, material);
  };
  lumpy(mats.netCore, 0.95, 1);
  lumpy(mats.net, 1.0, 5);
  lumpy(mats.net, 1.04, 4);

  const random = createRandom(4242);
  for (let i = 0; i < 16; i++) {
    const angle = random() * 2 * Math.PI;
    const r = 0.35 + random() * 0.5;
    const height = 0.62 * Math.sqrt(Math.max(0.05, 1 - r * r));
    shop.sphere(i % 4 ? mats.orange : mats.white, 0.15,
      [Math.cos(angle) * r * 0.84, FLOOR_Y + 0.1 + height, -1.75 + Math.sin(angle) * r * 1.15], 6);
  }
}

/** Mastro curto com uma rede a secar até à borda. */
function buildMast(shop, mats) {
  const z = 0.35;
  shop.cylinder(mats.woodDark, [0.09, 0.14, 3.6], [0, 2.05, z], [0, 0, 0], 10);
  const top = v3(0, 3.7, z);
  for (const [x, y, zz] of [[1.3, 0.95, 0.9], [-1.3, 0.95, 0.9], [0, 1.75, 5.1], [-0.9, 0.98, -4.3]]) {
    shop.tube(mats.rope, [top, v3(x, y, zz)], 0.014);
  }
  const rows = [];
  for (let r = 0; r <= 8; r++) {
    const t = r / 8;
    const a = v3(0, 3.5 - t * 2.3, z - 0.05);
    const b = v3(0.98 * (1 - t * 0.1), 1.75 - t * 0.7, -2.6 + t * 0.6);
    rows.push(Array.from({ length: 11 }, (_, c) => {
      const s = c / 10;
      const p = BABYLON.Vector3.Lerp(a, b, s);
      p.y -= Math.sin(s * Math.PI) * 0.35;
      p.x += Math.sin(s * 9 + t * 4) * 0.05;
      return p;
    }));
  }
  shop.surface(mats.net, rows, 4, 3);
}

function buildWinch(shop, mats) {
  const z = 1.6;
  const y = FLOOR_Y + 0.52;
  const across = [0, 0, Math.PI / 2];
  for (const x of [-0.52, 0.52]) {
    shop.box(mats.metal, [0.07, 0.75, 0.1], [x, FLOOR_Y + 0.36, z - 0.16], [0.28, 0, 0]);
    shop.box(mats.metal, [0.07, 0.75, 0.1], [x, FLOOR_Y + 0.36, z + 0.16], [-0.28, 0, 0]);
    shop.box(mats.metal, [0.1, 0.06, 0.75], [x, FLOOR_Y + 0.04, z]);
    shop.cylinder(mats.rust, [0.56, 0.56, 0.05], [x * 0.78, y, z], across, 24);
  }
  shop.cylinder(mats.metal, [0.09, 0.09, 1.5], [0.05, y, z], across);
  shop.cylinder(mats.rope, [0.36, 0.36, 0.76], [0, y, z], across, 20);
  for (let i = 0; i < 9; i++) shop.ring(mats.rope, 0.36, 0.075, [-0.33 + i * 0.083, y, z], across);
  // Saia para puxar o cabo, e motor do guincho com a correia.
  shop.cylinder(mats.metal, [0.24, 0.16, 0.2], [0.86, y, z], across);
  shop.box(mats.red, [0.34, 0.3, 0.42], [-0.86, FLOOR_Y + 0.22, z]);
  shop.cylinder(mats.rubber, [0.4, 0.4, 0.05], [-0.65, y, z], across, 24);
  shop.tube(mats.rope, [v3(0.1, y + 0.18, z), v3(0.1, 1.0, z - 1.2), v3(0.2, 0.85, -0.9)], 0.02);
}

function buildGear(shop, mats) {
  // Bidões de 60 litros junto à popa e caixas de peixe.
  for (const [x, z] of [[-0.62, -4.0], [0.62, -4.0], [-0.78, -3.1], [0.78, -3.1]]) {
    shop.cylinder(mats.blue, [0.36, 0.38, 0.6], [x, FLOOR_Y + 0.3, z], [0, 0, 0], 18);
    shop.ring(mats.blue, 0.37, 0.035, [x, FLOOR_Y + 0.2, z]);
    shop.ring(mats.blue, 0.37, 0.035, [x, FLOOR_Y + 0.42, z]);
    shop.cylinder(mats.white, [0.09, 0.09, 0.06], [x + 0.08, FLOOR_Y + 0.62, z]);
  }
  for (const [x, z, turn] of [[-0.72, 0.85, 0.08], [0.76, -0.25, -0.1]]) {
    shop.box(mats.white, [0.5, 0.05, 0.7], [x, FLOOR_Y + 0.05, z], [0, turn, 0]);
    for (const s of [-1, 1]) {
      shop.box(mats.white, [0.04, 0.28, 0.7], [x + s * 0.24, FLOOR_Y + 0.16, z], [0, turn, 0]);
      shop.box(mats.white, [0.5, 0.28, 0.04], [x, FLOOR_Y + 0.16, z + s * 0.34], [0, turn, 0]);
    }
  }
  // Pneus de defesa, boia de salvação e cabo na proa.
  for (const side of [-1, 1]) {
    for (const z of [-3.0, 2.0]) {
      const s = closestSection(z);
      shop.ring(mats.rubber, 0.48, 0.17, [side * (s.beam + 0.07), s.rail - 0.38, z], [0, 0, Math.PI / 2]);
      shop.tube(mats.rope, [v3(side * (s.beam + 0.05), s.rail, z), v3(side * (s.beam + 0.09), s.rail - 0.18, z)], 0.02);
    }
  }
  const s = closestSection(-0.6);
  shop.ring(mats.orange, 0.58, 0.13, [s.beam + 0.07, s.rail - 0.36, -0.6], [0, 0, Math.PI / 2]);
  for (let i = 0; i < 4; i++) shop.ring(mats.rope, 0.42 - i * 0.05, 0.05, [0, 1.36 + i * 0.045, 4.25]);
}

/** Motor fora de borda de 40 cavalos. O nó roda com o leme; a hélice gira. */
function buildOutboard(scene, mats) {
  const node = new BABYLON.TransformNode('outboard', scene);
  const shop = createWorkshop(scene);

  // Tampa arredondada.
  const cowl = BABYLON.MeshBuilder.CreateSphere('part', { diameter: 2, segments: 14 }, scene);
  const positions = cowl.getVerticesData('position');
  const squash = (n, power) => Math.sign(n) * Math.abs(n) ** power;
  for (let i = 0; i < positions.length; i += 3) {
    const y = squash(positions[i + 1], 0.6);
    const taper = 1 - 0.14 * Math.max(0, y);
    positions[i] = squash(positions[i], 0.62) * 0.25 * taper;
    positions[i + 1] = y * 0.31;
    positions[i + 2] = squash(positions[i + 2], 0.62) * 0.36 * taper;
  }
  const normals = [];
  BABYLON.VertexData.ComputeNormals(positions, cowl.getIndices(), normals);
  cowl.setVerticesData('position', positions);
  cowl.setVerticesData('normal', normals);
  cowl.position.set(0, 0.62, -0.32);
  shop.add(cowl, mats.motor);
  shop.box(mats.motorTrim, [0.512, 0.05, 0.6], [0, 0.6, -0.32]);
  shop.box(mats.red, [0.516, 0.022, 0.6], [0, 0.545, -0.32]);
  shop.box(mats.motorTrim, [0.44, 0.08, 0.62], [0, 0.3, -0.32]);

  // Potência escrita atrás e dos lados.
  for (const [x, z, turn] of [[0, -0.69, 0], [0.262, -0.3, -Math.PI / 2], [-0.262, -0.3, Math.PI / 2]]) {
    const label = BABYLON.MeshBuilder.CreatePlane('part', { size: 0.24 }, scene);
    label.position.set(x, 0.75, z);
    label.rotation.y = turn;
    shop.add(label, mats.power);
  }

  // Coluna, cavitação, torpedo, quilha e suporte ao painel de popa.
  shop.box(mats.motor, [0.2, 0.75, 0.34], [0, -0.1, -0.34]);
  shop.box(mats.motor, [0.13, 0.6, 0.26], [0, -0.65, -0.36]);
  shop.box(mats.motor, [0.3, 0.03, 0.55], [0, -0.68, -0.42]);
  shop.cylinder(mats.motor, [0.09, 0.16, 0.5], [0, -0.92, -0.36], [Math.PI / 2, 0, 0]);
  shop.box(mats.motor, [0.03, 0.22, 0.24], [0, -1.05, -0.3]);
  shop.box(mats.metal, [0.34, 0.4, 0.12], [0, 0.02, -0.08]);
  // Cana do motor (punho de direção).
  shop.tube(mats.rubber, [v3(0, 0.36, -0.05), v3(0, 0.46, 0.3), v3(0, 0.48, 0.75)], 0.032);

  const propeller = new BABYLON.TransformNode('propeller', scene);
  const blades = createWorkshop(scene);
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * 2 * Math.PI;
    blades.box(mats.metal, [0.1, 0.2, 0.02], [Math.sin(angle) * -0.12, Math.cos(angle) * 0.12, 0], [0, 0.5, angle]);
  }
  const bladeMeshes = blades.finish(propeller);
  propeller.parent = node;
  propeller.position.set(0, -0.92, -0.64);
  return { node, propeller, meshes: [...shop.finish(node), ...bladeMeshes] };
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
}

export function createArte(scene, sun) {
  const root = new BABYLON.TransformNode('boat', scene);
  const mats = createMaterials(scene);
  const shop = createWorkshop(scene);
  buildHull(shop, mats);
  buildNetPile(shop, mats);
  buildMast(shop, mats);
  buildWinch(shop, mats);
  buildGear(shop, mats);
  const meshes = shop.finish(root);

  const outboard = buildOutboard(scene, mats);
  outboard.node.parent = root;
  outboard.node.position.set(0, 0.72, SECTIONS[0][0] - 0.06);
  createShadows(sun, [...meshes, ...outboard.meshes]);

  return {
    root,
    animate(dt, rudder, power) {
      outboard.node.rotation.y = -rudder * 0.5;
      outboard.propeller.rotation.z += dt * power * 40;
      // A luz acompanha o barco, para a sombra manter a precisão.
      sun.position.copyFrom(root.position).subtractInPlace(sun.direction.scale(30));
    },
  };
}
