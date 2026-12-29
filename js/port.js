// O porto: cais e terra, iguais em todas as praias; contentores, grua e cidade ao fundo, só nas que os têm (ver bases.js).
// O mar fica a oeste (x negativo) e a terra a leste (x positivo).

const QUAY = { minX: 14, maxX: 70, minZ: -90, maxZ: 170, top: 2.2 };
const LAND = { minX: 70, maxX: 900, minZ: -700, maxZ: 1000, top: 1.6 };
const CONTAINER = { width: 2.44, height: 2.6, length: 12.2 };

/** Junta formas por material, para o porto custar poucas chamadas de desenho. */
function createBatcher(scene) {
  const groups = new Map();
  const parts = [];
  const add = (mesh, material) => {
    if (!groups.has(material)) groups.set(material, []);
    groups.get(material).push(mesh);
    return mesh;
  };
  return {
    box(material, [w, h, d], [x, y, z], rotation = [0, 0, 0]) {
      const mesh = BABYLON.MeshBuilder.CreateBox('box', { width: w, height: h, depth: d }, scene);
      mesh.position.set(x, y, z);
      mesh.rotation.set(...rotation);
      return add(mesh, material);
    },
    /** Barra entre dois pontos. */
    beam(material, from, to, thickness) {
      const a = BABYLON.Vector3.FromArray(from);
      const b = BABYLON.Vector3.FromArray(to);
      const mesh = BABYLON.MeshBuilder.CreateBox('beam', {
        width: thickness, height: thickness, depth: BABYLON.Vector3.Distance(a, b),
      }, scene);
      mesh.position = BABYLON.Vector3.Center(a, b);
      mesh.lookAt(b);
      return add(mesh, material);
    },
    add,
    show(on) { for (const part of parts) part.setEnabled(on); },
    finish() {
      for (const [material, meshes] of groups) {
        const merged = BABYLON.Mesh.MergeMeshes(meshes, true, true);
        merged.name = `port-${material.name}`;
        merged.material = material;
        merged.isPickable = false;
        merged.freezeWorldMatrix();
        material.freeze();
        parts.push(merged);
      }
    },
  };
}

function createMaterials(scene) {
  const plain = (name, hex) => {
    const m = new BABYLON.StandardMaterial(name, scene);
    m.diffuseColor = BABYLON.Color3.FromHexString(hex);
    m.specularColor = new BABYLON.Color3(0.04, 0.04, 0.04);
    return m;
  };
  const painted = (name, size, draw) => {
    const texture = new BABYLON.DynamicTexture(name, { width: size, height: size }, scene, true);
    draw(texture.getContext(), size);
    texture.update();
    return texture;
  };

  // Chapa ondulada dos contentores: riscas verticais em cinzento, tingidas pela cor.
  const corrugated = painted('corrugated', 256, (ctx, size) => {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, size, size);
    for (let x = 0; x < size; x += 16) {
      ctx.fillStyle = 'rgba(0,0,0,.28)';
      ctx.fillRect(x, 0, 6, size);
    }
    ctx.strokeStyle = 'rgba(0,0,0,.35)';
    ctx.lineWidth = 12;
    ctx.strokeRect(0, 0, size, size);
  });
  const windows = painted('windows', 256, (ctx, size) => {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#6d7f8a';
    for (let y = 10; y < size; y += 32) {
      for (let x = 8; x < size; x += 32) ctx.fillRect(x, y, 18, 16);
    }
  });
  const textured = (name, hex, texture) => {
    const m = plain(name, hex);
    m.diffuseTexture = texture;
    return m;
  };

  return {
    concrete: plain('concrete', '#a19d94'),
    concreteDark: plain('concreteDark', '#6d6a63'),
    earth: plain('earth', '#a9794f'),
    rubber: plain('rubber', '#1d1d1d'),
    safety: plain('safety', '#d9a520'),
    crane: plain('crane', '#c4502a'),
    steel: plain('steel', '#5a6166'),
    roof: plain('roof', '#8b9499'),
    green: plain('green', '#4c6b35'),
    containers: ['#8f3a2c', '#2b5c86', '#3f6e4e', '#c67a2d', '#b9bdbd', '#6a7075']
      .map((hex, i) => textured(`container${i}`, hex, corrugated)),
    buildings: ['#d8cdb8', '#c9a98c', '#b7bcc0'].map((hex, i) => textured(`building${i}`, hex, windows)),
  };
}

function buildQuay(batch, mats) {
  const { minX, maxX, minZ, maxZ, top } = QUAY;
  const depth = 6;
  const midZ = (minZ + maxZ) / 2;
  batch.box(mats.concrete, [maxX - minX, depth, maxZ - minZ], [(minX + maxX) / 2, top - depth / 2, midZ]);
  batch.box(mats.concreteDark, [0.5, 0.35, maxZ - minZ], [minX + 0.25, top + 0.17, midZ]);
  batch.box(mats.safety, [0.25, 0.02, maxZ - minZ], [minX + 2.2, top + 0.02, midZ]);

  for (let z = minZ + 6; z < maxZ; z += 10) {
    const tire = BABYLON.MeshBuilder.CreateTorus('tire', { diameter: 1.1, thickness: 0.38, tessellation: 14 });
    tire.rotation.z = Math.PI / 2;
    tire.position.set(minX - 0.12, top - 1.0, z);
    batch.add(tire, mats.rubber);
    const bollard = BABYLON.MeshBuilder.CreateCylinder('bollard', {
      diameterTop: 0.55, diameterBottom: 0.38, height: 0.6, tessellation: 10,
    });
    bollard.position.set(minX + 1.1, top + 0.3, z + 5);
    batch.add(bollard, mats.steel);
  }
}

function buildContainers(batch, mats) {
  // Filas: posição x, posição z e altura da pilha. As zonas x < 36 ficam livres para a grua.
  const stacks = [
    [40, -58, 2], [43, -58, 3], [46, -58, 1],
    [40, -36, 3], [43, -36, 2], [46, -36, 3],
    [40, -8, 1], [43, -8, 2], [46, -8, 2],
    [40, 16, 2], [43, 16, 3], [46, 16, 3],
    [40, 72, 3], [43, 72, 2], [46, 72, 1],
    [40, 96, 1], [43, 96, 3], [46, 96, 2],
  ];
  const { width, height, length } = CONTAINER;
  stacks.forEach(([x, z, levels], i) => {
    for (let level = 0; level < levels; level++) {
      const material = mats.containers[(i * 5 + level * 3 + (i >> 2)) % mats.containers.length];
      batch.box(material, [width, height, length], [x, QUAY.top + height * (level + 0.5), z]);
    }
  });
}

function buildCrane(batch, mats) {
  const base = QUAY.top;
  const [seaX, landX] = [18, 32];
  const [z1, z2] = [38, 52];
  const zc = (z1 + z2) / 2;
  const deck = base + 22;

  for (const z of [z1, z2]) {
    for (const x of [seaX, landX]) {
      batch.beam(mats.crane, [x, base, z], [x, deck, z], 1.1);
      batch.box(mats.steel, [1.4, 0.9, 3], [x, base + 0.45, z]);
    }
    batch.beam(mats.crane, [seaX, base + 9, z], [landX, base + 9, z], 0.9);
    batch.beam(mats.crane, [seaX, base + 9, z], [landX, deck, z], 0.5);
    batch.beam(mats.crane, [seaX, deck, z], [seaX, deck + 10, zc], 0.7);
  }
  for (const x of [seaX, landX]) {
    batch.beam(mats.crane, [x, base + 9, z1], [x, base + 9, z2], 0.9);
    batch.beam(mats.crane, [x, deck, z1], [x, deck, z2], 0.9);
  }
  // Lança sobre a água e tirantes.
  for (const z of [zc - 1.6, zc + 1.6]) batch.beam(mats.crane, [-14, deck, z], [42, deck, z], 0.9);
  for (let x = -14; x <= 42; x += 7) batch.beam(mats.crane, [x, deck, zc - 1.6], [x, deck, zc + 1.6], 0.5);
  batch.beam(mats.steel, [seaX, deck + 10, zc], [-10, deck, zc], 0.25);
  batch.beam(mats.steel, [seaX, deck + 10, zc], [40, deck, zc], 0.25);
  batch.box(mats.roof, [8, 3, 4.5], [35, deck + 2, zc]);

  // Cabine do operador, cabos e contentor suspenso sobre o cais.
  batch.box(mats.roof, [2.2, 2.2, 2.2], [20.5, deck - 1.7, zc - 3]);
  batch.box(mats.steel, [3, 0.8, 4], [25, deck - 0.6, zc]);
  for (const z of [zc - 1.5, zc + 1.5]) batch.beam(mats.rubber, [25, deck, z], [25, base + 12.8, z], 0.12);
  batch.box(mats.safety, [2.3, 0.4, 8], [25, base + 12.7, zc]);
  batch.box(mats.containers[1], [CONTAINER.width, CONTAINER.height, CONTAINER.length], [25, base + 11.2, zc]);
}

function buildBackdrop(batch, mats) {
  const { minX, maxX, minZ, maxZ, top } = LAND;
  batch.box(mats.earth, [maxX - minX, 6, maxZ - minZ], [(minX + maxX) / 2, top - 3, (minZ + maxZ) / 2]);

  // Palmeiras simples na margem, fora do cais e da lobá (loba.js).
  for (let i = 0; i < 16; i++) {
    if (i === 3) continue;
    const z = i < 7 ? -120 - i * 34 : 200 + (i - 7) * 34;
    batch.box(mats.concreteDark, [0.5, 8, 0.5], [77, top + 4, z]);
    for (let leaf = 0; leaf < 3; leaf++) {
      batch.box(mats.green, [6.5, 0.18, 0.9], [77, top + 8, z], [0, (leaf * Math.PI) / 3, 0.12]);
    }
  }
}

/** Armazéns junto ao cais e prédios, só atrás do porto, com variação fixa para serem sempre iguais. */
function buildCity(batch, mats) {
  const { top } = LAND;
  for (const z of [-60, 0, 110]) {
    batch.box(mats.concrete, [16, 8, 36], [84, top + 4, z]);
    batch.box(mats.roof, [18, 0.6, 38], [84, top + 8.3, z]);
  }
  for (let i = 0; i < 26; i++) {
    const vary = (n) => (Math.sin(i * n) + 1) / 2;
    const height = 14 + vary(12.9) * 58;
    batch.box(mats.buildings[i % 3], [16 + vary(7.3) * 12, height, 16 + vary(4.1) * 14],
      [150 + vary(5.7) * 130, top + height / 2, -50 + i * 34]);
  }
}

export function createPort(scene) {
  const mats = createMaterials(scene);
  const batch = createBatcher(scene);
  buildQuay(batch, mats);
  buildBackdrop(batch, mats);
  batch.finish();
  const city = createBatcher(scene);
  buildContainers(city, mats);
  buildCrane(city, mats);
  buildCity(city, mats);
  city.finish();

  return {
    /** Esta praia tem cidade à vista? */
    showCity(on) { city.show(on); },
    colliders: [QUAY, LAND],
    refuelArea: QUAY,
    /** Áreas a desenhar no mini-mapa, de baixo para cima. */
    mapAreas: [{ ...LAND, type: 'land' }, { ...QUAY, type: 'quay' }],
  };
}
