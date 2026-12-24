// Modelo 3D da arte: barco aberto da pesca artesanal, todo pintado e dividido em
// popa (motor, combustível, areia), meio (rede, guincho) e proa (poste, mestre, peixe).
// Só aparência; a condução está em boat.js.

const NAME = 'Estrela do Mar';
const FLOOR_Y = 0.3;       // fundo do meio, onde está a rede
const HOLD_Y = 0.08;       // espaços fundos da proa (peixe) e da popa (combustível)
const DECK_Y = 0.86;       // pisos de madeiras por cima desses espaços
const STRUCTURE_Y = 1.14;  // topo das divisões; por cima assentam as madeiras do guincho
const ROWS = 9;      // pontos da quilha à borda
const COLUMNS = 28;  // secções da popa à proa
const PLANKS = 8;
// Divisões que separam popa | meio | proa.
const STERN_WALL_Z = -2.8;
const BOW_WALL_Z = 1.65;

// Secções de controlo: z, meia-largura, altura da borda e altura da quilha.
const SECTIONS = [
  [-4.5, 1.05, 1.15, -0.35],
  [-2.5, 1.30, 1.18, -0.50],
  [0.0, 1.40, 1.22, -0.55],
  [2.3, 1.22, 1.38, -0.50],
  [4.0, 0.74, 1.68, -0.28],
  [5.0, 0.28, 1.95, 0.10],
  [5.5, 0.05, 2.12, 0.60],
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
  ctx.fillStyle = '#ddd6c6';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#214f86';           // faixa azul e linha de água
  ctx.fillRect(0, h * 0.10, w, h * 0.10);
  ctx.fillRect(0, h * 0.50, w, h * 0.10);
  ctx.fillStyle = '#8b2c22';           // fundo vermelho
  ctx.fillRect(0, h * 0.60, w, h * 0.40);

  // Tinta gasta pelo sol e escorridos, sem madeira à vista.
  for (let i = 0; i < 260; i++) {
    const nearPlank = (Math.floor(random() * PLANKS) / PLANKS) * h;
    ctx.fillStyle = `rgba(255,255,255,${0.05 + random() * 0.16})`;
    ctx.fillRect(random() * w, nearPlank + (random() - 0.5) * 12, 6 + random() * 46, 1 + random() * 5);
  }
  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = `rgba(70,75,75,${random() * 0.12})`;
    ctx.fillRect(random() * w, h * 0.1, 2 + random() * 5, h * (0.1 + random() * 0.4));
  }
  drawPlanks(ctx, w, h, random, PLANKS, 0.16);

  if (!name) return;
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
  const planks = paint(scene, 'arte-planks', 512, 512, (ctx, w, h, random) => {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    drawPlanks(ctx, w, h, random, 5, 0.12);
  });
  const hullPaint = (id, width, options) => paint(scene, `arte-hull-${id}`, width, 512,
    (ctx, w, h, random) => drawHullPaint(ctx, w, h, random, options));
  const netTexture = paint(scene, 'arte-net', 256, 256, drawNet);
  netTexture.hasAlpha = true;
  const net = plain('net', '#4f8f7c', 0.02, netTexture);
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
    hullRight: plain('hull-right', '#ffffff', 0.08, hullPaint('right', 2048)),
    hullLeft: plain('hull-left', '#ffffff', 0.08, hullPaint('left', 2048, { mirrored: true })),
    transom: plain('transom', '#ffffff', 0.08, hullPaint('transom', 512, { name: false })),
    inside: plain('inside', '#86bcc0', 0.08, planks),
    floor: plain('floor', '#8f9ca0', 0.05, planks),
    wall: plain('wall', '#e6e2d6', 0.08, planks),
    trim: plain('trim', '#24568c', 0.12),
    sandbag: plain('sandbag', '#c2ad83', 0.01),
    net,
    netCore: plain('net-core', '#23453c', 0),
    rope: plain('rope', '#b99a63'),
    metal: plain('metal', '#7d858a', 0.35),
    rust: plain('rust', '#6b4a38', 0.1),
    rubber: plain('rubber', '#1b1b1c', 0.05),
    motor: plain('motor', '#2b3440', 0.5),
    power: plain('power', '#ffffff', 0.1, lettering('40', '#fff', 128, 96)),
    propeller: plain('propeller', '#f4f4f0', 0.3),
    propellerSubmerged: underWater('propeller-submerged', '#ffffff', '#73999e', 0.5),
    legSubmerged: underWater('leg-submerged', '#1c2a33', '#0c2a33', 0.45),
    motorTrim: plain('motor-trim', '#c9ced2', 0.4),
    dieselLabel: plain('diesel-label', '#ffffff', 0, lettering('GASÓLEO', '#fff', 512, 92)),
    engine: plain('engine', '#2f6b48', 0.25),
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
    shop.surface(mats.inside,
      heights.map((t) => sections.map((s) => hullPoint(s, t, side, 0.07))), 3, 1.4);
    // Borda grossa e verdugo.
    shop.tube(mats.trim, sections.map((s) => v3(side * (s.beam - 0.03), s.rail + 0.01, s.z)), 0.075);
    shop.tube(mats.trim, sections.map((s) => hullPoint(s, 0.8, side, -0.02)), 0.035);
    // Cavernas à vista.
    for (let z = -3.8; z <= 3.8; z += 0.76) {
      const s = closestSection(z);
      shop.tube(mats.inside, [0.35, 0.5, 0.65, 0.8, 0.96].map((t) => hullPoint(s, t, side, 0.09)), 0.045);
    }
  }

  // Painel de popa, onde prende o motor: pintado por fora e por dentro.
  const stern = sections[0];
  for (const [inset, material] of [[0, mats.transom], [0.09, mats.inside]]) {
    shop.surface(material, heights.map((t) => [-1, 1].map((side) => {
      const p = hullPoint(stern, t, side);
      p.z += inset;
      return p;
    })));
  }
  shop.box(mats.trim, [stern.beam * 2 + 0.1, 0.1, 0.2], [0, stern.rail + 0.02, stern.z + 0.04]);
  shop.box(mats.trim, [0.6, 0.75, 0.12], [0, 0.83, stern.z - 0.03]);

  // Roda de proa saliente, como nas maquetes.
  shop.box(mats.trim, [0.16, 1.5, 0.2], [0, 1.62, 5.47], [0.42, 0, 0]);

  // Fundos: mais baixos na popa e na proa, que são espaços de carga.
  const bottom = (from, to, y) => {
    const part = Array.from({ length: 10 }, (_, i) => closestSection(from + ((to - from) * i) / 9));
    shop.surface(mats.floor, [-1, 1].map((side) => part.map((s) => v3(side * widthAt(s, y), y, s.z))), 1.2, 1);
  };
  bottom(-4.42, STERN_WALL_Z, HOLD_Y);
  bottom(STERN_WALL_Z, BOW_WALL_Z, FLOOR_Y);
  bottom(BOW_WALL_Z, 4.4, HOLD_Y);

  // Coberta da ponta da proa.
  const bow = sections.filter((s) => s.z > 4.15 && s.z < 5.35);
  shop.surface(mats.inside, [-1, 1].map((side) => bow.map((s) => v3(side * widthAt(s, s.rail - 0.1), s.rail - 0.1, s.z))), 1, 1);

  buildWall(shop, mats, STERN_WALL_Z);
  buildWall(shop, mats, BOW_WALL_Z);
}

/** Divisão a toda a largura, com a forma do casco e uma madeira grossa pregada em cima. */
function buildWall(shop, mats, z) {
  const section = closestSection(z);
  const levels = Array.from({ length: 7 }, (_, i) => HOLD_Y + ((STRUCTURE_Y - HOLD_Y) * i) / 6);
  for (const offset of [-0.035, 0.035]) {
    shop.surface(mats.wall, levels.map((y) => [-1, 1].map((side) => v3(side * (widthAt(section, y) + 0.03), y, z + offset))));
  }
  crossPlank(shop, mats.trim, mats, z, STRUCTURE_Y + 0.03, 0.24, 0.07);
}

/** Tábua atravessada de borda a borda, com os pregos à vista. */
function crossPlank(shop, material, mats, z, y, depth, thickness = 0.045) {
  const half = widthAt(closestSection(z), y) + 0.02;
  shop.box(material, [half * 2, thickness, depth], [0, y, z]);
  for (const x of [-half + 0.1, half - 0.1]) {
    for (const dz of [-depth * 0.25, depth * 0.25]) {
      shop.cylinder(mats.metal, [0.025, 0.025, 0.012], [x, y + thickness / 2 + 0.004, z + dz], [0, 0, 0], 6);
    }
  }
}

const NET = { x: -0.3, z: -0.75 };

/** Rede deitada e amontoada no meio: núcleo escuro irregular, malhas e boias. */
function buildNetPile(shop, mats) {
  const lumpy = (material, scale, uv) => {
    const mesh = BABYLON.MeshBuilder.CreateSphere('part', { diameter: 2, segments: 14 });
    const positions = mesh.getVerticesData('position');
    for (let i = 0; i < positions.length; i += 3) {
      const [x, y, z] = [positions[i], positions[i + 1], positions[i + 2]];
      const lump = 1 + 0.10 * Math.sin(x * 5 + z * 3) + 0.08 * Math.sin(z * 8 - x * 4) + 0.06 * Math.sin(y * 9 + x * 7);
      positions[i] = x * 0.74 * lump * scale;
      positions[i + 1] = Math.max(-0.1, y) * 0.62 * lump * scale;
      positions[i + 2] = z * 1.45 * lump * scale;
    }
    const normals = [];
    BABYLON.VertexData.ComputeNormals(positions, mesh.getIndices(), normals);
    mesh.setVerticesData('position', positions);
    mesh.setVerticesData('normal', normals);
    mesh.setVerticesData('uv', mesh.getVerticesData('uv').map((n) => n * uv));
    mesh.position.set(NET.x, FLOOR_Y + 0.05, NET.z);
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
      [NET.x + Math.cos(angle) * r * 0.72, FLOOR_Y + 0.1 + height, NET.z + Math.sin(angle) * r * 1.4], 6);
  }
}

/** Proa: espaço fundo para o peixe, piso por cima, poste fixo ao piso e banco do mestre. */
function buildBow(shop, mats) {
  const mastZ = 2.95;

  // Espaço do peixe, visível pela abertura junto à divisão.
  for (const [x, turn] of [[-0.31, 0.05], [0.31, -0.05]]) buildCrate(shop, mats, x, 2.15, turn);

  // Piso: madeiras pregadas de lado a lado, sem tapar tudo.
  for (let z = 2.62; z < 4.1; z += 0.2) crossPlank(shop, mats.floor, mats, z, DECK_Y, 0.185);
  crossPlank(shop, mats.trim, mats, 2.5, DECK_Y - 0.05, 0.08, 0.1);

  // Poste, pregado ao piso por uma base; não desce ao fundo.
  shop.box(mats.trim, [0.42, 0.07, 0.42], [0, DECK_Y + 0.05, mastZ]);
  shop.cylinder(mats.trim, [0.09, 0.14, 2.95], [0, DECK_Y + 1.5, mastZ], [0, 0, 0], 12);
  const top = v3(0, 3.75, mastZ);
  for (const [x, y, z] of [[1.15, 1.38, 2.25], [-1.15, 1.38, 2.25], [0, 1.98, 5.1]]) {
    shop.tube(mats.rope, [top, v3(x, y, z)], 0.014);
  }

  // Madeiras altas, até à altura da borda, a apertar o poste.
  const high = 1.36;
  for (const z of [mastZ - 0.13, mastZ + 0.13]) crossPlank(shop, mats.inside, mats, z, high, 0.11, 0.09);
  for (const x of [-0.42, 0.42]) {
    shop.box(mats.inside, [0.09, high - DECK_Y, 0.09], [x, (high + DECK_Y) / 2, mastZ]);
    shop.box(mats.inside, [0.1, 0.08, 1.15], [x, high + 0.085, mastZ + 0.42]);
  }
  // Banco do mestre: uma tábua larga atravessada, pregada nessas madeiras.
  crossPlank(shop, mats.trim, mats, mastZ + 0.68, high + 0.15, 0.42, 0.055);
}

function buildCrate(shop, mats, x, z, turn) {
  shop.box(mats.white, [0.5, 0.05, 0.7], [x, FLOOR_Y + 0.05, z], [0, turn, 0]);
  for (const s of [-1, 1]) {
    shop.box(mats.white, [0.04, 0.28, 0.7], [x + s * 0.24, FLOOR_Y + 0.16, z], [0, turn, 0]);
    shop.box(mats.white, [0.5, 0.28, 0.04], [x, FLOOR_Y + 0.16, z + s * 0.34], [0, turn, 0]);
  }
}

// Guincho: centro na lateral direita, por cima das madeiras.
const WINCH = { x: 0.88, base: STRUCTURE_Y + 0.12, axis: 0.3 };

/** Estrutura do guincho: madeiras compridas da divisão da proa à da popa, só na lateral direita. */
function buildWinchFrame(shop, mats) {
  const from = STERN_WALL_Z - 0.1;
  const to = BOW_WALL_Z + 0.1;
  for (let i = 0; i < 4; i++) {
    shop.box(mats.wall, [0.145, 0.05, to - from], [WINCH.x - 0.24 + i * 0.16, STRUCTURE_Y + 0.09, (from + to) / 2]);
  }
  for (const z of [-1.5, -0.35, 0.8]) {
    shop.box(mats.trim, [0.68, 0.08, 0.1], [WINCH.x, STRUCTURE_Y + 0.025, z]);
    shop.box(mats.trim, [0.09, STRUCTURE_Y - FLOOR_Y, 0.09], [WINCH.x - 0.29, (STRUCTURE_Y + FLOOR_Y) / 2, z]);
  }
  // Pregos nas pontas, sobre as duas divisões.
  for (const z of [STERN_WALL_Z, BOW_WALL_Z]) {
    for (let i = 0; i < 4; i++) {
      shop.cylinder(mats.metal, [0.03, 0.03, 0.014], [WINCH.x - 0.24 + i * 0.16, STRUCTURE_Y + 0.12, z], [0, 0, 0], 6);
    }
  }
}

/** Guincho-máquina: motor a gasóleo, tanque, bateria, escape, alavancas e apoios do tambor. */
function buildWinch(shop, mats) {
  buildWinchFrame(shop, mats);
  const { x, base } = WINCH;
  const y = base + WINCH.axis;
  const along = [Math.PI / 2, 0, 0];

  // Chassis de ferro aparafusado às madeiras.
  for (const dx of [-0.2, 0.2]) shop.box(mats.metal, [0.06, 0.06, 2.5], [x + dx, base + 0.02, -0.25]);
  // Apoios do tambor (o tambor é uma peça à parte, que gira).
  for (const z of [-1.36, 0.02]) {
    for (const s of [-1, 1]) shop.box(mats.metal, [0.06, 0.36, 0.07], [x + s * 0.11, base + 0.17, z], [0, 0, s * 0.42]);
    shop.cylinder(mats.metal, [0.15, 0.15, 0.1], [x, y, z], along, 16);
  }

  // Motor: bloco, cabeça com alhetas, volante e correia.
  shop.box(mats.engine, [0.4, 0.34, 0.46], [x, base + 0.22, 0.5]);
  shop.box(mats.engine, [0.24, 0.2, 0.26], [x + 0.05, base + 0.48, 0.42]);
  for (let i = 0; i < 5; i++) shop.box(mats.metal, [0.29, 0.014, 0.31], [x + 0.05, base + 0.42 + i * 0.036, 0.42]);
  shop.cylinder(mats.rubber, [0.42, 0.42, 0.07], [x, y, 0.2], along, 24);
  shop.cylinder(mats.metal, [0.2, 0.2, 0.09], [x, y, 0.2], along, 20);
  shop.cylinder(mats.rubber, [0.15, 0.15, 0.12], [x - 0.26, base + 0.4, 0.42], [0, 0, 0], 16);
  shop.tube(mats.rubber, [v3(x - 0.26, base + 0.36, 0.42), v3(x - 0.2, base + 0.3, 0.42)], 0.03);

  // Tanque de gasóleo, com tampa, letras e tubo para o motor.
  shop.cylinder(mats.red, [0.32, 0.32, 0.5], [x, base + 0.72, 0.75], [0, 0, Math.PI / 2], 24);
  for (const s of [-1, 1]) {
    shop.box(mats.metal, [0.04, 0.62, 0.05], [x + s * 0.18, base + 0.3, 0.8]);
    shop.ring(mats.metal, 0.32, 0.02, [x + s * 0.18, base + 0.72, 0.75], [0, 0, Math.PI / 2]);
  }
  shop.cylinder(mats.metal, [0.1, 0.1, 0.06], [x - 0.12, base + 0.9, 0.75]);
  shop.tube(mats.rubber, [v3(x - 0.1, base + 0.57, 0.72), v3(x - 0.18, base + 0.45, 0.66), v3(x - 0.12, base + 0.36, 0.58)], 0.014);
  const label = BABYLON.MeshBuilder.CreatePlane('part', { width: 0.34, height: 0.085 });
  label.position.set(x, base + 0.74, 0.75 - 0.163);
  shop.add(label, mats.dieselLabel);

  // Bateria ao lado do motor, com bornes e cabos.
  shop.box(mats.rubber, [0.36, 0.24, 0.24], [x, base + 0.17, 1.18]);
  shop.box(mats.motorTrim, [0.37, 0.03, 0.25], [x, base + 0.27, 1.18]);
  for (const [dx, material] of [[-0.11, mats.red], [0.11, mats.blue]]) {
    shop.cylinder(material, [0.045, 0.05, 0.06], [x + dx, base + 0.31, 1.18], [0, 0, 0], 10);
    shop.tube(material, [
      v3(x + dx, base + 0.33, 1.18), v3(x + dx, base + 0.42, 1.05), v3(x + dx * 0.9, base + 0.36, 0.72),
    ], 0.016);
  }

  // Escape com panela e ponta virada para fora do barco.
  const ex = x + 0.24;
  shop.tube(mats.rust, [v3(x + 0.12, base + 0.5, 0.36), v3(ex, base + 0.5, 0.36), v3(ex, base + 0.62, 0.36)], 0.032);
  shop.cylinder(mats.rust, [0.12, 0.12, 0.3], [ex, base + 0.76, 0.36]);
  shop.tube(mats.metal, [v3(ex, base + 0.9, 0.36), v3(ex, base + 1.14, 0.36), v3(ex + 0.08, base + 1.24, 0.36)], 0.028);

  // Alavancas do guincheiro, do lado de dentro.
  shop.box(mats.metal, [0.12, 0.16, 0.24], [x - 0.3, base + 0.1, 0.12]);
  for (const z of [0.06, 0.18]) {
    shop.tube(mats.metal, [v3(x - 0.3, base + 0.16, z), v3(x - 0.37, base + 0.5, z)], 0.013);
    shop.sphere(mats.red, 0.06, [x - 0.375, base + 0.52, z], 8);
  }
  // Cabo da rede, do tambor para o monte.
  shop.tube(mats.rope, [v3(x - 0.15, y - 0.03, -0.75), v3(0.35, 1.2, -0.75), v3(0.0, 0.95, -0.7)], 0.02);
}

/** Tambor comprido, no sentido popa-proa: é aqui que se passam os cabos da rede. */
function buildDrum(scene, mats) {
  const node = new BABYLON.TransformNode('winch-drum', scene);
  const shop = createWorkshop(scene);
  const along = [Math.PI / 2, 0, 0];
  shop.cylinder(mats.motorTrim, [0.22, 0.22, 1.24], [0, 0, 0], along, 24);
  shop.cylinder(mats.metal, [0.07, 0.07, 1.62], [0, 0, 0.02], along);
  for (const z of [-0.6, 0, 0.6]) {
    shop.cylinder(mats.engine, [0.42, 0.42, 0.035], [0, 0, z], along, 28);
    // Parafusos nas abas: deixam ver o tambor a girar.
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * 2 * Math.PI;
      shop.cylinder(mats.motorTrim, [0.045, 0.045, 0.06], [Math.cos(angle) * 0.165, Math.sin(angle) * 0.165, z], along, 8);
    }
  }
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * 2 * Math.PI;
    shop.box(mats.metal, [0.03, 0.03, 1.18], [Math.cos(angle) * 0.115, Math.sin(angle) * 0.115, 0], [0, 0, angle]);
  }
  for (let i = 0; i < 6; i++) shop.ring(mats.rope, 0.25, 0.05, [0, 0, -0.16 - i * 0.05], along);
  for (let i = 0; i < 4; i++) shop.ring(mats.rope, 0.25, 0.05, [0, 0, 0.12 + i * 0.05], along);
  // Cabeço na ponta de ré.
  shop.cylinder(mats.motorTrim, [0.15, 0.23, 0.16], [0, 0, -0.82], along, 20);
  return { node, meshes: shop.finish(node) };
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
  outlet.position.set(WINCH.x + 0.33, WINCH.base + 1.27, 0.36);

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

/** Popa: bidões e areia no espaço fundo, e um piso por cima onde se senta quem leva o motor. */
function buildStern(shop, mats) {
  for (const x of [-0.42, 0.42]) {
    for (const z of [-3.8, -3.32]) {
      shop.cylinder(mats.blue, [0.36, 0.38, 0.6], [x, HOLD_Y + 0.3, z], [0, 0, 0], 18);
      shop.ring(mats.blue, 0.37, 0.035, [x, HOLD_Y + 0.2, z]);
      shop.ring(mats.blue, 0.37, 0.035, [x, HOLD_Y + 0.42, z]);
      shop.cylinder(mats.white, [0.09, 0.09, 0.06], [x + 0.08, HOLD_Y + 0.62, z]);
    }
  }
  for (const [x, lift, z, turn] of [[0, 0, -3.3, 0.05], [0, 0, -3.88, -0.06], [0.01, 0.2, -3.6, 0.1], [0, 0.0, -4.2, 1.5]]) {
    buildSandbag(shop, mats, [x, HOLD_Y + 0.12 + lift, z], turn);
  }

  // Piso: cobre junto ao motor, junto à divisão e dos lados; o centro fica aberto.
  for (const z of [-4.3, -4.12]) crossPlank(shop, mats.floor, mats, z, DECK_Y, 0.17);
  crossPlank(shop, mats.floor, mats, STERN_WALL_Z - 0.15, DECK_Y, 0.17);
  const sideFrom = -4.03;
  const sideTo = STERN_WALL_Z - 0.24;
  for (const side of [-1, 1]) {
    const edge = widthAt(closestSection(-3.6), DECK_Y);
    shop.box(mats.floor, [0.3, 0.045, sideTo - sideFrom], [side * (edge - 0.14), DECK_Y, (sideFrom + sideTo) / 2], [0, side * 0.09, 0]);
  }
  for (const z of [-4.02, STERN_WALL_Z - 0.25]) crossPlank(shop, mats.trim, mats, z, DECK_Y - 0.055, 0.06, 0.07);
}

function buildSandbag(shop, mats, [x, y, z], turn) {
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

function buildGear(shop, mats) {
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
  for (let i = 0; i < 3; i++) shop.ring(mats.rope, 0.34 - i * 0.05, 0.045, [0, 1.72 + i * 0.04, 4.5], [-0.24, 0, 0]);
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
  shop.box(mats.motor, [0.13, 0.75, 0.26], [0, -0.72, -0.36]);
  shop.box(mats.motor, [0.3, 0.03, 0.55], [0, -0.83, -0.42]);
  shop.cylinder(mats.motor, [0.09, 0.16, 0.5], [0, -1.07, -0.36], [Math.PI / 2, 0, 0]);
  shop.box(mats.motor, [0.03, 0.22, 0.24], [0, -1.2, -0.3]);
  shop.box(mats.metal, [0.34, 0.4, 0.12], [0, 0.02, -0.08]);
  // Cana do motor (punho de direção).
  shop.tube(mats.rubber, [v3(0, 0.36, -0.05), v3(0, 0.46, 0.3), v3(0, 0.48, 0.75)], 0.032);

  const propeller = new BABYLON.TransformNode('propeller', scene);
  const blades = createWorkshop(scene);
  blades.cylinder(mats.propeller, [0.11, 0.05, 0.16], [0, 0, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * 2 * Math.PI;
    blades.box(mats.propeller, [0.13, 0.15, 0.018], [-Math.sin(angle) * 0.1, Math.cos(angle) * 0.1, 0], [0, 0.55, angle]);
  }
  const bladeMeshes = blades.finish(propeller);
  propeller.parent = node;
  propeller.position.set(0, -1.07, -0.69);

  // A água é opaca: estas cópias ténues deixam adivinhar a hélice e a coluna debaixo dela.
  const blurred = bladeMeshes[0].clone('propeller-submerged');
  blurred.material = mats.propellerSubmerged;
  const leg = BABYLON.MeshBuilder.CreateBox('leg-submerged', { width: 0.12, height: 0.34, depth: 0.3 }, scene);
  leg.parent = node;
  leg.position.set(0, -1.0, -0.42);
  leg.material = mats.legSubmerged;
  const submerged = [leg, blurred];
  return { node, propeller, submerged, meshes: [...shop.finish(node), ...bladeMeshes] };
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
  buildBow(shop, mats);
  buildWinch(shop, mats);
  buildStern(shop, mats);
  buildGear(shop, mats);
  const meshes = shop.finish(root);

  const outboard = buildOutboard(scene, mats);
  outboard.node.parent = root;
  outboard.node.position.set(0, 0.87, SECTIONS[0][0] - 0.06);
  const drum = buildDrum(scene, mats);
  drum.node.parent = root;
  drum.node.position.set(WINCH.x, WINCH.base + WINCH.axis, -0.67);
  const smoke = createSmoke(scene, root);
  createShadows(sun, [...meshes, ...outboard.meshes, ...drum.meshes]);
  let drumSpeed = 0;

  return {
    root,
    animate(dt, { rudder, power, winchOn }) {
      outboard.node.rotation.y = -rudder * 0.5;
      outboard.propeller.rotation.z += dt * power * 40;

      // Só se vê a hélice através da água quando se olha de trás e não a pique.
      const eye = scene.activeCamera.position.subtract(root.position);
      const forward = Math.sin(root.rotation.y) * eye.x + Math.cos(root.rotation.y) * eye.z;
      const behind = SECTIONS[0][0] - forward;
      for (const mesh of outboard.submerged) mesh.setEnabled(behind > 0 && eye.y < behind);

      // O guincho arranca e para aos poucos.
      drumSpeed += ((winchOn ? 5 : 0) - drumSpeed) * (1 - Math.exp(-3 * dt));
      drum.node.rotation.z += dt * drumSpeed;
      smoke.emitRate = winchOn ? 28 : 0;

      // A luz acompanha o barco, para a sombra manter a precisão.
      sun.position.copyFrom(root.position).subtractInPlace(sun.direction.scale(30));
    },
  };
}
