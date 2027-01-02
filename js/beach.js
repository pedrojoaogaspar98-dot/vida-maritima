// A praia: areia, falésia, abrigos de colmo e material de pesca. É a base do mestre artesanal.

const MIN_Z = -700;
const MAX_Z = -88;
const LANDING_Z = -220;  // sítio de desembarque
const DOURADO_Z = LANDING_Z + 10;
const SHORE_X = 46;      // até aqui o barco flutua; depois encalha na areia

// Perfil da areia, do fundo para terra: x e altura.
const PROFILE = [[24, -3], [36, -1.2], [44, -0.25], [50, 0.45], [58, 1.05], [70, 1.62], [84, 1.8], [96, 1.55]];

// Daí para o largo o fundo desce devagar: 2 m onde fundeia a cuba (tow.js), 5 onde fundeia o dourado (anchorage.js) e 8 na boia da arte (mooring.js). Não se desenha: vê-se pela cor da água (ocean.js).
const SEABED = [[-420, -11], [-100, -8], [-15, -5]];

// Falésia atrás da praia, do sopé ao cimo: x e altura.
const CLIFF = [[138, 1.2], [150, 4], [157, 9], [160, 17], [165, 21], [169, 28], [182, 31], [300, 32]];
const CLIFF_END = -105; // perto do porto desce até ao chão, para dar lugar à cidade

/** Barro e areia em camadas, com regos abertos pela chuva. */
function paintCliff(scene) {
  const size = 512;
  const texture = new BABYLON.DynamicTexture('cliff', size, scene, true);
  const ctx = texture.getContext();
  const gradient = ctx.createLinearGradient(0, 0, 0, size);
  // Em baixo, na imagem, está o sopé.
  [[0, '#a9a26c'], [0.2, '#b79d63'], [0.32, '#d2ae74'], [0.55, '#c0955c'], [0.8, '#cfae78'], [0.92, '#a39a63'], [1, '#8b8a55']]
    .forEach(([at, color]) => gradient.addColorStop(at, color));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  let state = 4321;
  const random = () => (state = (state * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = random() < 0.5 ? 'rgba(110,70,35,.12)' : 'rgba(255,235,190,.14)';
    ctx.fillRect(0, size * (0.28 + random() * 0.6), size, 2 + random() * 8);
  }
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = random() < 0.6 ? 'rgba(95,60,30,.12)' : 'rgba(255,240,205,.12)';
    ctx.fillRect(random() * size, size * (0.26 + random() * 0.5), 1 + random() * 5, size * (0.05 + random() * 0.2));
  }
  texture.update();
  texture.wrapU = BABYLON.Texture.WRAP_ADDRESSMODE;
  texture.anisotropicFilteringLevel = 4;
  return texture;
}

function buildCliff(scene, mats) {
  const heightAt = (z) => {
    const near = Math.max(0, Math.min(1, (CLIFF_END - z) / 90));
    return near * near * (3 - 2 * near) * (0.86 + 0.14 * Math.sin(z * 0.021 + 2) + 0.06 * Math.sin(z * 0.083));
  };
  const rows = CLIFF.map(([x, y], row) => {
    const path = [];
    for (let z = MIN_Z - 200; z <= CLIFF_END; z += 5) {
      const face = row > 0 && row < 6 ? 1 : 0.4;
      const gully = 3.2 * Math.sin(z * 0.13 + 0.5 * Math.sin(z * 0.05)) + 1.6 * Math.sin(z * 0.37 + row * 0.5);
      path.push(new BABYLON.Vector3(x + 9 * Math.sin(z * 0.017) + gully * face, 1.2 + (y - 1.2) * heightAt(z), z));
    }
    return path;
  });
  const uvs = rows.flatMap((path, row) => path.map((p) => new BABYLON.Vector2(p.z / 70, row / (rows.length - 1))));
  const cliff = BABYLON.MeshBuilder.CreateRibbon('cliff', {
    pathArray: rows, uvs, sideOrientation: BABYLON.Mesh.DOUBLESIDE,
  }, scene);
  cliff.material = mats.cliff;

  // Mato rasteiro no sopé.
  const bushes = Array.from({ length: 46 }, (_, i) => {
    const vary = (n) => (Math.sin(i * n) + 1) / 2;
    const width = 3 + vary(5.3) * 6;
    const bush = BABYLON.MeshBuilder.CreateSphere('bush', {
      diameterX: width, diameterY: 1.4 + vary(3.1) * 1.8, diameterZ: width * (1 + vary(2.7)), segments: 4,
    }, scene);
    bush.position.set(118 + vary(8.9) * 26, 1.6, -130 - i * 12.5);
    return bush;
  });
  const scrub = BABYLON.Mesh.MergeMeshes(bushes, true, true);
  scrub.material = mats.scrub;
  return [cliff, scrub];
}

function createMaterials(scene) {
  const plain = (name, hex, texture = null) => {
    const m = new BABYLON.StandardMaterial(`beach-${name}`, scene);
    m.diffuseColor = BABYLON.Color3.FromHexString(hex);
    m.specularColor = new BABYLON.Color3(0.03, 0.03, 0.03);
    m.diffuseTexture = texture;
    return m;
  };
  const size = 512;
  const sand = new BABYLON.DynamicTexture('sand', size, scene, true);
  const ctx = sand.getContext();
  // Em cima (terra) seca e clara; em baixo (mar) molhada e escura.
  const gradient = ctx.createLinearGradient(0, 0, 0, size);
  [[0, '#dcc08a'], [0.45, '#e6cd98'], [0.58, '#cfae76'], [0.66, '#a07d4f'], [1, '#6f6245']]
    .forEach(([at, color]) => gradient.addColorStop(at, color));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  let state = 1234;
  const random = () => (state = (state * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = random() < 0.5 ? 'rgba(90,60,25,.13)' : 'rgba(255,245,215,.16)';
    ctx.fillRect(random() * size, random() * size, 1 + random() * 4, 1 + random() * 2);
  }
  sand.update();
  sand.wrapU = BABYLON.Texture.WRAP_ADDRESSMODE;
  sand.anisotropicFilteringLevel = 4;

  return {
    sand: plain('sand', '#ffffff', sand),
    thatch: plain('thatch', '#a5823f'),
    wood: plain('wood', '#6d4b2c'),
    blue: plain('blue', '#1f5c9c'),
    net: plain('net', '#2a2d33'),
    yellow: plain('yellow', '#f2b51d'),
    cliff: plain('cliff', '#ffffff', paintCliff(scene)),
    scrub: plain('scrub', '#6f7c45'),
  };
}

/** Quanto a linha da areia avança ou recua em z. */
const wanderAt = (z) => Math.sin(z * 0.045) * 1.6 + Math.sin(z * 0.11 + 1) * 0.7;

/** Altura da areia num ponto da praia, ou do fundo, na água. */
function groundAt(x, z) {
  const rows = [...SEABED, ...sandAt(z)];
  const next = Math.max(1, rows.findIndex(([px]) => px >= x));
  const [[ax, ay], [bx, by]] = [rows[next - 1], rows[next]];
  return ay + ((by - ay) * (x - ax)) / (bx - ax);
}

/** Ponto da beira, em z, onde a areia chega a esta altura. */
function shoreAt(z, height) {
  let x = PROFILE[0][0];
  while (groundAt(x, z) < height) x += 0.1;
  return x;
}

/** A areia em z, do fundo para terra: [[x, altura], ...]. */
const sandAt = (z) => PROFILE.map(([x, y], row) => [x + (row < 6 ? wanderAt(z) : 0), y + Math.sin(z * 0.21 + row) * 0.05]);
const NODES = Array.from({ length: Math.floor((MAX_Z - MIN_Z) / 9) + 1 }, (_, i) => MIN_Z + i * 9);

function buildSand(scene, material) {
  const rows = PROFILE.map((_, row) => {
    return NODES.map((z) => {
      const [x, y] = sandAt(z)[row];
      return new BABYLON.Vector3(x, y, z);
    });
  });
  const uvs = rows.flatMap((path, row) => path.map((p) => new BABYLON.Vector2(p.z / 30, row / (rows.length - 1))));
  const mesh = BABYLON.MeshBuilder.CreateRibbon('sand', {
    pathArray: rows, uvs, sideOrientation: BABYLON.Mesh.DOUBLESIDE,
  }, scene);
  mesh.material = material;
  return [mesh];
}

function buildProps(scene, mats) {
  const parts = new Map();
  const add = (material, mesh, x, y, z, rotation = [0, 0, 0]) => {
    mesh.position.set(x, y, z);
    mesh.rotation.set(...rotation);
    if (!parts.has(material)) parts.set(material, []);
    parts.get(material).push(mesh);
  };
  const make = BABYLON.MeshBuilder;

  // Abrigos de colmo.
  for (const [x, z] of [[66, -240], [72, -205], [68, -176]]) {
    for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) {
      add(mats.wood, make.CreateCylinder('post', { diameter: 0.2, height: 3.2, tessellation: 8 }, scene), x + dx, 2.9, z + dz);
    }
    for (const [diameter, y] of [[7.4, 4.7], [5.6, 5.35]]) {
      add(mats.thatch, make.CreateCylinder('roof', {
        diameterTop: 0.3, diameterBottom: diameter, height: 1.7, tessellation: 14,
      }, scene), x, y, z);
    }
    add(mats.wood, make.CreateBox('table', { width: 2.6, height: 0.12, depth: 1.2 }, scene), x, 2.45, z);
  }
  // Caixas, redes a secar e boias.
  for (const [x, y, z, turn] of [[59, 1.4, -246, 0.2], [60, 1.45, -244.6, -0.3], [59.4, 2.1, -245.4, 0.5], [62, 1.55, -231, 0.1]]) {
    add(mats.blue, make.CreateBox('crate', { width: 1.2, height: 0.7, depth: 0.8 }, scene), x, y, z, [0, turn, 0]);
  }
  for (const [x, z] of [[60, -224], [63, -196]]) {
    const pile = make.CreateSphere('net', { diameterX: 4, diameterY: 1.9, diameterZ: 3.2, segments: 10 }, scene);
    add(mats.net, pile, x, 1.35, z);
    for (let i = 0; i < 5; i++) {
      add(mats.yellow, make.CreateSphere('float', { diameter: 0.4, segments: 6 }, scene),
        x + Math.cos(i * 1.4) * 1.3, 2.0, z + Math.sin(i * 1.4) * 1.0);
    }
  }
  return [...parts].map(([material, meshes]) => {
    const merged = BABYLON.Mesh.MergeMeshes(meshes, true, true);
    merged.material = material;
    return merged;
  });
}

export function createBeach(scene) {
  const mats = createMaterials(scene);
  for (const mesh of [...buildSand(scene, mats.sand), ...buildCliff(scene, mats), ...buildProps(scene, mats)]) {
    mesh.isPickable = false;
    mesh.freezeWorldMatrix();
  }
  const area = { minX: SHORE_X, maxX: 80, minZ: MIN_Z, maxZ: MAX_Z };
  return {
    collider: area,
    refuelArea: { ...area, minZ: LANDING_Z - 50, maxZ: LANDING_Z + 50 },
    mapArea: area,
    groundAt,
    /** A areia, para a espuma da beira assentar nela (ver swash.js). */
    shore: { profile: sandAt, nodes: NODES },
    /** Onde as duas cubas ficam em terra, puxadas para a areia, enquanto a arte está na boia. */
    cubaSpots: [-26, -31].map((dz, i) => ({ x: shoreAt(DOURADO_Z + dz, 0.55) + 0.8 * i, z: DOURADO_Z + dz, heading: -Math.PI / 2 + 0.15 - 0.35 * i })),
    /** Onde o dourado para, para a venda: a popa quase na areia e o poste do cabo na beira. */
    douradoSpot: {
      stern: { x: shoreAt(DOURADO_Z, -0.35), z: DOURADO_Z },
      stake: { x: shoreAt(DOURADO_Z + 0.8, 0.75), z: DOURADO_Z + 0.8 },
    },
  };
}
