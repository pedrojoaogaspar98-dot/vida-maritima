// A praia: areia, abrigos de colmo e material de pesca. É a base do mestre artesanal.

const MIN_Z = -700;
const MAX_Z = -88;
const LANDING_Z = -220;  // sítio de desembarque
const SHORE_X = 46;      // até aqui o barco flutua; depois encalha na areia

// Perfil da areia, do fundo para terra: x e altura.
const PROFILE = [[24, -3], [36, -1.2], [44, -0.25], [50, 0.45], [58, 1.05], [70, 1.62], [84, 1.8], [96, 1.55]];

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
    net: plain('net', '#2f5a4e'),
    orange: plain('orange', '#e2641f'),
  };
}

/** Quanto a linha da areia avança ou recua em z. */
const wanderAt = (z) => Math.sin(z * 0.045) * 1.6 + Math.sin(z * 0.11 + 1) * 0.7;

/** Altura da areia num ponto da praia. */
function groundAt(x, z) {
  const rows = PROFILE.map(([px, y], row) => [px + (row < 6 ? wanderAt(z) : 0), y + Math.sin(z * 0.21 + row) * 0.05]);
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

function buildSand(scene, material) {
  const rows = PROFILE.map(([x, y], row) => {
    const path = [];
    for (let z = MIN_Z; z <= MAX_Z; z += 9) {
      path.push(new BABYLON.Vector3(x + (row < 6 ? wanderAt(z) : 0), y + Math.sin(z * 0.21 + row) * 0.05, z));
    }
    return path;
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
  for (const [x, y, z, turn] of [[59, 1.4, -214, 0.2], [60, 1.45, -212.6, -0.3], [59.4, 2.1, -213.4, 0.5], [62, 1.55, -231, 0.1]]) {
    add(mats.blue, make.CreateBox('crate', { width: 1.2, height: 0.7, depth: 0.8 }, scene), x, y, z, [0, turn, 0]);
  }
  for (const [x, z] of [[60, -224], [63, -196]]) {
    const pile = make.CreateSphere('net', { diameterX: 4, diameterY: 1.9, diameterZ: 3.2, segments: 10 }, scene);
    add(mats.net, pile, x, 1.35, z);
    for (let i = 0; i < 5; i++) {
      add(mats.orange, make.CreateSphere('float', { diameter: 0.4, segments: 6 }, scene),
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
  for (const mesh of [...buildSand(scene, mats.sand), ...buildProps(scene, mats)]) {
    mesh.isPickable = false;
    mesh.freezeWorldMatrix();
  }
  const area = { minX: SHORE_X, maxX: 80, minZ: MIN_Z, maxZ: MAX_Z };
  return {
    collider: area,
    refuelArea: { ...area, minZ: LANDING_Z - 50, maxZ: LANDING_Z + 50 },
    mapArea: { ...area, type: 'beach' },
    mapMarker: { x: SHORE_X + 8, z: LANDING_Z, icon: '🏖️', name: 'Praia' },
    groundAt,
    /** Onde o dourado encalha para descarregar, ao lado da arte. */
    douradoSpot: { x: shoreAt(LANDING_Z + 10, 0.3), z: LANDING_Z + 10 },
    /** Barco à beira da areia, com a proa virada ao mar. */
    berth: { position: new BABYLON.Vector3(36, 0, LANDING_Z), heading: -Math.PI / 2 },
  };
}
