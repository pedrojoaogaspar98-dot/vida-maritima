// Modelo 3D da arte: barco aberto da pesca artesanal, todo pintado e dividido em
// popa (motor, combustível, areia), meio (rede) e proa (guincho, poste, mestre, peixe).
// Só aparência; a condução está em boat.js.

const NAME = 'Estrela do Mar';
const FLOOR_Y = 0.3;       // fundo do meio, onde está a rede
const HOLD_Y = 0.08;       // espaços fundos da proa (peixe) e da popa (combustível)
const DECK_Y = 0.86;       // piso da popa, onde se senta quem leva o motor
const STRUCTURE_Y = 1.14;  // topo das divisões; por cima assentam as madeiras do guincho
const ROWS = 9;      // pontos da quilha à borda
const COLUMNS = 28;  // secções da popa à proa
const PLANKS = 8;
// Divisões que separam popa | meio | proa.
const STERN_WALL_Z = -2.5;
const BOW_WALL_Z = 1.65;
// Fim do piso da ponta da proa; daqui à divisão fica o espaço aberto do peixe.
const BOW_DECK_Z = 3.05;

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

// Corte quadrado no painel de popa, onde o motor encaixa (NOTCH.half: meia-largura).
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

/** Secção do casco exatamente em z (z cresce sempre da popa para a proa). */
function closestSection(z) {
  let [low, high] = [0, 1];
  for (let i = 0; i < 24; i++) {
    const middle = (low + high) / 2;
    if (sectionAt(middle).z < z) low = middle;
    else high = middle;
  }
  return sectionAt((low + high) / 2);
}

/** Altura do piso da ponta da proa: raso junto ao poste, a subir para o pico. */
function bowDeckY(z) {
  const k = Math.max(0, Math.min(1, (z - 3.6) / 1.4));
  return closestSection(z).rail - 0.42 + 0.28 * k * k * (3 - 2 * k);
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
    deck: plain('deck', '#24568c', 0.1, planks), // pisos, no azul do barco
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

  buildTransom(shop, mats, sections[0]);

  // Roda de proa saliente, como nas maquetes.
  shop.box(mats.trim, [0.16, 1.5, 0.2], [0, 1.62, 5.47], [0.42, 0, 0]);

  // Fundos: mais baixos na popa e na proa, que são espaços de carga.
  const bottom = (from, to, y) => {
    const part = Array.from({ length: 10 }, (_, i) => closestSection(from + ((to - from) * i) / 9));
    const floor = shop.surface(mats.floor, [-1, 1].map((side) => part.map((s) => v3(side * widthAt(s, y), y, s.z))));
    // Tábuas direitas, da popa para a proa, seja qual for a curva do casco.
    const points = Array.from(floor.getVerticesData('position'));
    floor.setVerticesData('uv', points.flatMap((_, i) => (i % 3 ? [] : [points[i + 2] / 2.4, points[i] / 1.6])));
  };
  bottom(-4.42, STERN_WALL_Z, HOLD_Y);
  bottom(STERN_WALL_Z, BOW_WALL_Z, FLOOR_Y);
  bottom(BOW_WALL_Z, 4.4, HOLD_Y); // espaço do peixe

  buildWall(shop, mats, STERN_WALL_Z);
  buildWall(shop, mats, BOW_WALL_Z);
}

/** Painel de popa com um corte quadrado ao meio e a caixa onde o motor encaixa. */
function buildTransom(shop, mats, stern) {
  const { half, sill, front } = NOTCH;
  const sillT = ((sill - stern.keel) / (stern.rail - stern.keel)) ** (1 / 1.15);
  const range = (from, to) => Array.from({ length: 7 }, (_, i) => from + ((to - from) * i) / 6);
  for (const [inset, material] of [[0, mats.transom], [0.09, mats.inside]]) {
    const edge = (t, side) => {
      const p = hullPoint(stern, t, side);
      p.z += inset;
      return p;
    };
    shop.surface(material, range(0, sillT).map((t) => [edge(t, -1), edge(t, 1)]), 1, 1, [0, sillT]);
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
  shop.box(mats.trim, [0.5, 0.4, 0.03], [0, sill - 0.2, stern.z - 0.01]);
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
  // Mede no topo mais estreito, para as pontas não saírem pelo casco.
  const half = Math.min(...[-0.5, 0.5].map((k) => widthAt(closestSection(z + k * depth), y))) + 0.04;
  shop.box(material, [half * 2, thickness, depth], [0, y, z]);
  for (const x of [-half + 0.1, half - 0.1]) {
    for (const dz of [-depth * 0.25, depth * 0.25]) {
      shop.cylinder(mats.metal, [0.025, 0.025, 0.012], [x, y + thickness / 2 + 0.004, z + dz], [0, 0, 0], 6);
    }
  }
}

/** Rede amontoada a encher o meio todo, de divisão a divisão e de borda a borda. */
function buildNetPile(shop, mats) {
  const from = STERN_WALL_Z + 0.04;
  const to = BOW_WALL_Z - 0.04;
  const ROWS_Z = 64;
  const ACROSS = 34;

  // Altura do monte: dobras cruzadas, mais baixo junto às bordas.
  const heightAt = (x, z) => {
    const fold = (n) => 1 - Math.abs(Math.sin(n));
    return FLOOR_Y + 0.36
      + 0.22 * fold(z * 2.1 + 0.9 * Math.sin(x * 2.3))
      + 0.16 * fold(x * 2.6 - z * 1.7 + 0.7)
      + 0.10 * fold(z * 4.3 + x * 3.4 + Math.sin(z * 3))
      + 0.05 * Math.sin(x * 8 + z * 5) * Math.sin(z * 7 - x * 4)
      - 0.16 * Math.min(1, (x / 1.25) ** 4);
  };
  const layer = (material, lift, u, v, skew) => {
    shop.surface(material, Array.from({ length: ROWS_Z }, (_, r) => {
      const z = from + ((to - from) * r) / (ROWS_Z - 1);
      const section = closestSection(z);
      // Cada lado encosta ao casco à altura que a rede lá tem, sem o furar.
      const edge = (side) => widthAt(section, heightAt(side * 1.25, z) - 0.02);
      return Array.from({ length: ACROSS }, (_, c) => {
        const k = (2 * c) / (ACROSS - 1) - 1;
        const x = k * edge(Math.sign(k)) + skew * Math.sin(z * 5 + k * 4) * (1 - k * k);
        return v3(x, heightAt(x, z) + lift, z);
      });
    }), u, v);
  };
  layer(mats.netCore, 0, 1, 1, 0);
  layer(mats.net, 0.02, 3.2, 5, 0.12);
  layer(mats.net, 0.05, 2.7, 4.2, -0.16);

  // Cabo das boias, às voltas por cima do monte.
  const path = [];
  for (let i = 0; i <= 150; i++) {
    const k = i / 150;
    const z = from + 0.3 + k * (to - from - 0.6) + 0.16 * Math.sin(k * 31);
    const x = 0.85 * Math.sin(k * 17) + 0.12 * Math.sin(k * 47);
    path.push(v3(x, heightAt(x, z) + 0.08, z));
  }
  shop.tube(mats.rope, path, 0.014);
  for (let i = 2; i < path.length; i += 4) {
    shop.sphere(i % 5 ? mats.orange : mats.white, 0.13, path[i].asArray(), 6);
  }
}

/** Proa: piso só na ponta, com o poste em cima e o banco do mestre à frente dele. */
function buildBow(shop, mats) {
  const mastZ = 3.35;

  // Piso, do pico até logo atrás do poste.
  const rows = Array.from({ length: 16 }, (_, i) => {
    const z = BOW_DECK_Z + ((5.32 - BOW_DECK_Z) * i) / 15;
    const y = bowDeckY(z);
    const half = widthAt(closestSection(z), y) + 0.04;
    return [-1, -0.5, 0, 0.5, 1].map((n) => v3(n * half, y, z));
  });
  shop.surface(mats.deck, rows, 1.2, 1.7);
  crossPlank(shop, mats.trim, mats, BOW_DECK_Z, bowDeckY(BOW_DECK_Z) - 0.045, 0.07, 0.11);

  // Poste, pregado em cima do piso por uma base; não o atravessa.
  const deck = bowDeckY(mastZ);
  shop.box(mats.trim, [0.4, 0.08, 0.4], [0, deck + 0.04, mastZ]);
  const mastTop = 3.95;
  shop.cylinder(mats.trim, [0.09, 0.14, mastTop - deck - 0.05], [0, (mastTop + deck + 0.05) / 2, mastZ], [0, 0, 0], 12);
  const top = v3(0, mastTop - 0.1, mastZ);
  for (const [x, z] of [[1, 1.0], [-1, 1.0], [0, 5.1]]) {
    const s = closestSection(z);
    shop.tube(mats.rope, [top, v3(x * (s.beam - 0.03), s.rail + 0.05, z)], 0.014);
  }

  // Banco do mestre, à frente do poste: tábua larga pregada de borda a borda.
  const benchZ = mastZ + 0.46;
  crossPlank(shop, mats.trim, mats, benchZ, closestSection(benchZ).rail - 0.05, 0.44, 0.06);
}

// Guincho: na proa, lateral direita, encostado à curva da borda. As peças são
// desenhadas à volta da origem e colocadas aqui.
const WINCH = { x: 0.71, y: STRUCTURE_Y + 0.12, z: 2.56, turn: -0.18, scale: 0.75, axis: 0.3, drumZ: -0.55 };

/** Madeiras do guincho: da divisão da proa ao piso da ponta, sem entrar no meio. */
function buildWinchFrame(shop, mats) {
  const wall = (BOW_WALL_Z - WINCH.z) / WINCH.scale;
  for (let i = 0; i < 4; i++) {
    const x = -0.24 + i * 0.16;
    shop.box(mats.wall, [0.145, 0.05, 2.56], [x, -0.025, -0.07]);
    for (const z of [wall, 1.12]) shop.cylinder(mats.metal, [0.03, 0.03, 0.014], [x, 0.006, z], [0, 0, 0], 6);
  }
  for (const z of [0.8, 1.12]) {
    shop.box(mats.trim, [0.64, 0.08, 0.1], [0, -0.09, z]);
    for (const x of [-0.27, 0.27]) shop.box(mats.trim, [0.09, 0.2, 0.09], [x, -0.17, z]);
  }
}

/** Guincho-máquina: motor a gasóleo, tanque, bateria, escape, alavancas e apoios do tambor. */
function buildWinch(shop, mats) {
  buildWinchFrame(shop, mats);
  const y = WINCH.axis;
  const along = [Math.PI / 2, 0, 0];

  // Chassis de ferro aparafusado às madeiras.
  for (const dx of [-0.2, 0.2]) shop.box(mats.metal, [0.06, 0.06, 2.1], [dx, 0.02, -0.12]);
  // Apoios do tambor (o tambor é uma peça à parte, que gira).
  for (const z of [-1.09, 0.02]) {
    for (const s of [-1, 1]) shop.box(mats.metal, [0.06, 0.36, 0.07], [s * 0.11, 0.17, z], [0, 0, s * 0.42]);
    shop.cylinder(mats.metal, [0.15, 0.15, 0.1], [0, y, z], along, 16);
  }

  // Motor: bloco, cabeça com alhetas, volante e correia.
  shop.box(mats.engine, [0.4, 0.34, 0.46], [0, 0.22, 0.5]);
  shop.box(mats.engine, [0.24, 0.2, 0.26], [0.05, 0.48, 0.42]);
  for (let i = 0; i < 5; i++) shop.box(mats.metal, [0.29, 0.014, 0.31], [0.05, 0.42 + i * 0.036, 0.42]);
  shop.cylinder(mats.rubber, [0.42, 0.42, 0.07], [0, y, 0.2], along, 24);
  shop.cylinder(mats.metal, [0.2, 0.2, 0.09], [0, y, 0.2], along, 20);
  shop.cylinder(mats.rubber, [0.15, 0.15, 0.12], [-0.26, 0.4, 0.42], [0, 0, 0], 16);
  shop.tube(mats.rubber, [v3(-0.26, 0.36, 0.42), v3(-0.2, 0.3, 0.42)], 0.03);

  // Tanque de gasóleo, com tampa, letras e tubo para o motor.
  shop.cylinder(mats.red, [0.32, 0.32, 0.5], [0, 0.72, 0.75], [0, 0, Math.PI / 2], 24);
  for (const s of [-1, 1]) {
    shop.box(mats.metal, [0.04, 0.62, 0.05], [s * 0.18, 0.3, 0.8]);
    shop.ring(mats.metal, 0.32, 0.02, [s * 0.18, 0.72, 0.75], [0, 0, Math.PI / 2]);
  }
  shop.cylinder(mats.metal, [0.1, 0.1, 0.06], [-0.12, 0.9, 0.75]);
  shop.tube(mats.rubber, [v3(-0.1, 0.57, 0.72), v3(-0.18, 0.45, 0.66), v3(-0.12, 0.36, 0.58)], 0.014);
  const label = BABYLON.MeshBuilder.CreatePlane('part', { width: 0.34, height: 0.085 });
  label.position.set(0, 0.74, 0.75 - 0.163);
  shop.add(label, mats.dieselLabel);

  // Bateria ao lado do motor, com bornes e cabos.
  shop.box(mats.rubber, [0.36, 0.24, 0.24], [0, 0.17, 1.05]);
  shop.box(mats.motorTrim, [0.37, 0.03, 0.25], [0, 0.27, 1.05]);
  for (const [dx, material] of [[-0.11, mats.red], [0.11, mats.blue]]) {
    shop.cylinder(material, [0.045, 0.05, 0.06], [dx, 0.31, 1.05], [0, 0, 0], 10);
    shop.tube(material, [
      v3(dx, 0.33, 1.05), v3(dx, 0.42, 0.98), v3(dx * 0.9, 0.36, 0.72),
    ], 0.016);
  }

  // Escape com panela e ponta virada para fora do barco.
  const ex = 0.24;
  shop.tube(mats.rust, [v3(0.12, 0.5, 0.36), v3(ex, 0.5, 0.36), v3(ex, 0.62, 0.36)], 0.032);
  shop.cylinder(mats.rust, [0.12, 0.12, 0.3], [ex, 0.76, 0.36]);
  shop.tube(mats.metal, [v3(ex, 0.9, 0.36), v3(ex, 1.14, 0.36), v3(ex + 0.08, 1.24, 0.36)], 0.028);

  // Alavancas do guincheiro, do lado de dentro.
  shop.box(mats.metal, [0.12, 0.16, 0.24], [-0.3, 0.1, 0.12]);
  for (const z of [0.06, 0.18]) {
    shop.tube(mats.metal, [v3(-0.3, 0.16, z), v3(-0.37, 0.5, z)], 0.013);
    shop.sphere(mats.red, 0.06, [-0.375, 0.52, z], 8);
  }
}

/** Tambor comprido, no sentido popa-proa: é aqui que se passam os cabos da rede. */
function buildDrum(scene, mats) {
  const node = new BABYLON.TransformNode('winch-drum', scene);
  const shop = createWorkshop(scene);
  const along = [Math.PI / 2, 0, 0];
  shop.cylinder(mats.motorTrim, [0.22, 0.22, 0.96], [0, 0, 0], along, 24);
  shop.cylinder(mats.metal, [0.07, 0.07, 1.3], [0, 0, 0.05], along);
  for (const z of [-0.46, 0, 0.46]) {
    shop.cylinder(mats.engine, [0.42, 0.42, 0.035], [0, 0, z], along, 28);
    // Parafusos nas abas: deixam ver o tambor a girar.
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * 2 * Math.PI;
      shop.cylinder(mats.motorTrim, [0.045, 0.045, 0.06], [Math.cos(angle) * 0.165, Math.sin(angle) * 0.165, z], along, 8);
    }
  }
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * 2 * Math.PI;
    shop.box(mats.metal, [0.03, 0.03, 0.9], [Math.cos(angle) * 0.115, Math.sin(angle) * 0.115, 0], [0, 0, angle]);
  }
  for (let i = 0; i < 5; i++) shop.ring(mats.rope, 0.25, 0.05, [0, 0, -0.12 - i * 0.05], along);
  for (let i = 0; i < 4; i++) shop.ring(mats.rope, 0.25, 0.05, [0, 0, 0.13 + i * 0.05], along);
  // Cabeço na ponta de ré.
  shop.cylinder(mats.motorTrim, [0.15, 0.23, 0.16], [0, 0, -0.66], along, 20);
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
  outlet.position.set(0.33, 1.27, 0.36);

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

/** Popa: piso curto à frente do motor; o resto fica aberto, com bidões e areia à vista. */
function buildStern(shop, mats) {
  for (const x of [-0.63, -0.21, 0.21, 0.63]) {
    const z = STERN_WALL_Z - 0.3;
    shop.cylinder(mats.blue, [0.36, 0.38, 0.6], [x, HOLD_Y + 0.3, z], [0, 0, 0], 18);
    shop.ring(mats.blue, 0.37, 0.035, [x, HOLD_Y + 0.2, z]);
    shop.ring(mats.blue, 0.37, 0.035, [x, HOLD_Y + 0.42, z]);
    shop.cylinder(mats.white, [0.09, 0.09, 0.06], [x + 0.08, HOLD_Y + 0.62, z]);
  }
  // Sacos de areia dos dois lados: ao meio fica espaço para estar de pé.
  for (const side of [-1, 1]) {
    buildSandbag(shop, mats, [side * 0.46, HOLD_Y + 0.12, -3.36], side * 0.1);
    buildSandbag(shop, mats, [side * 0.56, HOLD_Y + 0.33, -3.33], -side * 0.12);
  }

  // Piso: ladeia a caixa do motor e avança só mais um pouco para a frente.
  const stern = SECTIONS[0][0];
  const beside = NOTCH.front - stern - 0.1;
  for (const side of [-1, 1]) {
    const edge = widthAt(closestSection(-4.3), DECK_Y) + 0.02;
    const width = edge - NOTCH.half - 0.02;
    shop.box(mats.deck, [width, 0.045, beside], [side * (edge - width / 2), DECK_Y, NOTCH.front - beside / 2]);
  }
  for (let z = NOTCH.front + 0.08; z < -3.65; z += 0.165) crossPlank(shop, mats.deck, mats, z, DECK_Y, 0.155);
  crossPlank(shop, mats.trim, mats, -3.63, DECK_Y - 0.03, 0.06, 0.11);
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
  for (let i = 0; i < 3; i++) shop.ring(mats.rope, 0.34 - i * 0.05, 0.045, [0, bowDeckY(4.6) + 0.03 + i * 0.04, 4.6], [-0.4, 0, 0]);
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
  shop.tube(mats.rubber, [v3(0, 0.62, 0), v3(0, 0.74, 0.16), v3(0, 0.78, 0.8)], 0.032);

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
  const leg = BABYLON.MeshBuilder.CreateBox('leg-submerged', { width: 0.12, height: 0.7, depth: 0.28 }, scene);
  leg.parent = node;
  leg.position.set(0, -0.78, -0.37);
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
  const winch = new BABYLON.TransformNode('winch', scene);
  winch.position.set(WINCH.x, WINCH.y, WINCH.z);
  winch.rotation.y = WINCH.turn;
  winch.scaling.setAll(WINCH.scale);
  const winchShop = createWorkshop(scene);
  buildWinch(winchShop, mats);
  shop.place(winchShop, winch);
  winch.parent = root;
  // Cabo da rede, do tambor para o monte.
  shop.tube(mats.rope, [v3(0.7, 1.44, 1.95), v3(0.52, 1.3, 1.55), v3(0.22, 0.92, 1.05)], 0.018);
  buildStern(shop, mats);
  buildGear(shop, mats);
  const meshes = shop.finish(root);

  const outboard = buildOutboard(scene, mats);
  outboard.node.parent = root;
  // Encaixado no corte: o topo da tampa fica à altura da borda.
  outboard.node.position.set(0, 0.25, SECTIONS[0][0] + 0.14);
  const drum = buildDrum(scene, mats);
  drum.node.parent = winch;
  drum.node.position.set(0, WINCH.axis, WINCH.drumZ);
  const smoke = createSmoke(scene, winch);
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
