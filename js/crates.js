// O que se pousa na areia durante a venda: caixas, banheiras e lonas. De cada coisa há um só molde, desenhado em muitos sítios.

export const CRATE = { width: 0.62, height: 0.3, depth: 0.42 };
const BASIN = { top: 0.68, foot: 0.46, height: 0.22 };
export const SHEET = { width: 3.6, depth: 3.0 }; // a lona dos carros, grande

/** Cor lisa, sem brilho. */
export function plain(scene, name, hex) {
  const material = new BABYLON.StandardMaterial(`yard-${name}`, scene);
  material.diffuseColor = BABYLON.Color3.FromHexString(hex);
  material.specularColor = new BABYLON.Color3(0.06, 0.06, 0.06);
  return material;
}

/** Um molde em muitos sítios: draw([{ at: [x, y, z], turn, tilt, size: [x, y, z] }]). colors: a cor de cada um, sempre pela mesma ordem. */
function scatter(mesh, most, colors = null) {
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  const buffer = new Float32Array(most * 16);
  mesh.thinInstanceSetBuffer('matrix', buffer, 16, false);
  if (colors) mesh.thinInstanceSetBuffer('color', new Float32Array(colors.flatMap((hex) => [...BABYLON.Color3.FromHexString(hex).asArray(), 1])), 4, true);
  const [size, turning, spot, matrix] = [new BABYLON.Vector3(1, 1, 1), new BABYLON.Quaternion(), new BABYLON.Vector3(), new BABYLON.Matrix()];
  return {
    mesh,
    draw(places) {
      places.forEach(({ at, turn = 0, tilt = 0, size: by = [1, 1, 1] }, i) => {
        BABYLON.Quaternion.RotationYawPitchRollToRef(turn, tilt, 0, turning);
        BABYLON.Matrix.ComposeToRef(size.set(...by), turning, spot.set(...at), matrix);
        matrix.copyToArray(buffer, i * 16);
      });
      mesh.thinInstanceBufferUpdated('matrix');
      mesh.thinInstanceCount = Math.max(1, places.length);
      mesh.setEnabled(places.length > 0);
    },
  };
}

/** Caixas azuis, todas da mesma malha. full: com peixe. */
export function createCrates(scene, most, full = true) {
  const make = BABYLON.MeshBuilder;
  const paint = (mesh, hex) => {
    const { r, g, b } = BABYLON.Color3.FromHexString(hex);
    mesh.setVerticesData('color', Array.from({ length: mesh.getTotalVertices() }, () => [r, g, b, 1]).flat());
    return mesh;
  };
  const { width, height, depth } = CRATE;
  const parts = [];
  const wall = (w, d, x, z) => {
    const mesh = paint(make.CreateBox('wall', { width: w, height, depth: d }, scene), '#1f63b0');
    mesh.position.set(x, height / 2, z);
    parts.push(mesh);
  };
  for (const side of [-1, 1]) {
    wall(width, 0.03, 0, side * (depth / 2 - 0.015));
    wall(0.03, depth, side * (width / 2 - 0.015), 0);
  }
  const bed = paint(make.CreateBox('bed', { width: width - 0.04, height: 0.05, depth: depth - 0.04 }, scene), full ? '#76858f' : '#184f8e');
  bed.position.y = full ? height - 0.1 : 0.03;
  parts.push(bed);
  for (let i = 0; full && i < 9; i++) {
    const fish = paint(make.CreateSphere('fish', { diameterX: 0.3, diameterY: 0.07, diameterZ: 0.08, segments: 3 }, scene), i % 2 ? '#c9d6dd' : '#8fa3b0');
    fish.position.set(((i % 3) - 1) * 0.16, height - 0.05 + 0.012 * (i % 2), (Math.floor(i / 3) - 1) * 0.12);
    fish.rotation.y = 0.5 * Math.sin(i * 2.3);
    parts.push(fish);
  }
  const mesh = BABYLON.Mesh.MergeMeshes(parts, true);
  mesh.name = 'crates';
  mesh.material = plain(scene, 'crate', '#ffffff');
  return scatter(mesh, most);
}

/** Banheiras de plástico, uma de cada cor. */
export function createBasins(scene, colors) {
  const { top, foot, height } = BASIN;
  const shape = [[0, 0.012], [foot / 2, 0.012], [top / 2 - 0.03, height - 0.02], [top / 2, height], [top / 2 + 0.025, height - 0.012], [foot / 2 + 0.03, 0], [0, 0]].map(([x, y]) => new BABYLON.Vector3(x, y, 0));
  const mesh = BABYLON.MeshBuilder.CreateLathe('basins', { shape, tessellation: 18, sideOrientation: BABYLON.Mesh.DOUBLESIDE }, scene);
  mesh.material = plain(scene, 'basin', '#ffffff');
  return scatter(mesh, colors.length, colors);
}

/** Lonas: enroladas, desenham-se mais estreitas e mais grossas. */
export function createSheets(scene, colors) {
  const mesh = BABYLON.MeshBuilder.CreateBox('sheets', { width: SHEET.width, height: 0.03, depth: SHEET.depth }, scene);
  mesh.material = plain(scene, 'sheet', '#ffffff');
  return scatter(mesh, colors.length, colors);
}
