// Gaivotas às voltas por cima do cardume. Mostram a zona geral, não o ponto exato: andam um pouco ao lado.

const COUNT = 14;
const ASIDE = 26;        // m entre o meio do bando e o cardume
const SPEED = 7;         // m/s
const HIGH = [7, 14];   // m, com o peixe fundo
const LOW = [3, 7];     // m, com o peixe à superfície
const DIVE = 2.4;        // s de um mergulho
const FULL_SIZE = 45;    // m: mais longe crescem, para se verem
const MAX_SIZE = 6;

const mix = (a, b, k) => a + (b - a) * k;

/** Asa direita: do corpo à ponta, em arco, cinzenta com a ponta preta. */
function buildWing(scene, material) {
  const outline = [[0.05, 0, 0.16, -0.14], [0.4, 0.17, 0.18, -0.1], [0.7, 0.16, 0.02, -0.15], [0.95, 0.08, -0.15, -0.21]]; // x, altura, frente, trás
  const colors = [[0.5, 0.53, 0.58], [0.36, 0.39, 0.44], [0.22, 0.24, 0.28], [0.03, 0.03, 0.04]];
  const data = new BABYLON.VertexData();
  data.positions = outline.flatMap(([x, y, front, back]) => [x, y, front, x, y, back]);
  data.colors = colors.flatMap((c) => [...c, 1, ...c, 1]);
  data.indices = [0, 1, 2].flatMap((i) => [i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3]);
  data.normals = outline.flatMap(() => [0, 1, 0, 0, 1, 0]);
  const wing = new BABYLON.Mesh('gull-wing', scene);
  data.applyToMesh(wing);
  wing.material = material;
  return wing;
}

export function createGulls(scene) {
  const material = new BABYLON.StandardMaterial('gull', scene);
  material.specularColor = BABYLON.Color3.Black();
  material.backFaceCulling = false;
  const wingModel = buildWing(scene, material);
  const bodyModel = BABYLON.MeshBuilder.CreateSphere('gull-body', { diameterX: 0.17, diameterY: 0.16, diameterZ: 0.62, segments: 6 }, scene);
  bodyModel.material = material;
  const meshes = [wingModel, bodyModel];

  const gulls = Array.from({ length: COUNT }, (_, i) => {
    const node = new BABYLON.TransformNode('gull', scene);
    const [body, right, left] = [bodyModel, wingModel, wingModel].map((model) => model.createInstance('gull-part'));
    for (const part of [body, right, left]) {
      part.parent = node;
      part.isPickable = false;
    }
    left.scaling.x = -1;
    node.setEnabled(false);
    return {
      node, right, left,
      radius: 7 + 15 * ((i * 0.618) % 1),
      level: (i * 0.377) % 1,
      way: i % 4 ? 1 : -1,
      angle: i * 2.4,
      beat: i * 1.3,
      rest: 4 + (i * 1.7) % 9, // s até poder mergulhar
      dive: 0,
    };
  });
  for (const mesh of meshes) mesh.isVisible = false; // só servem de molde
  const center = { x: 0, z: 0 };
  let low = 0;

  return {
    center,

    /** Novo sítio: o bando fica ao lado do cardume, para um lado ao acaso. */
    gather(shoal) {
      const angle = Math.random() * 2 * Math.PI;
      center.offset = { x: Math.cos(angle) * ASIDE, z: Math.sin(angle) * ASIDE };
      center.x = shoal.x + center.offset.x;
      center.z = shoal.z + center.offset.z;
      for (const gull of gulls) gull.node.setEnabled(true);
    },

    update(dt, shoal, eye, ocean) {
      center.x = shoal.x + center.offset.x;
      center.z = shoal.z + center.offset.z;
      low += (shoal.shallow - low) * (1 - Math.exp(-0.6 * dt));
      const size = Math.max(1, Math.min(MAX_SIZE, Math.hypot(center.x - eye.x, center.z - eye.z) / FULL_SIZE));

      for (const gull of gulls) {
        const radius = gull.radius * (1 + 0.15 * Math.sin(gull.beat * 0.3)) * Math.sqrt(size);
        gull.angle += (gull.way * SPEED * dt) / gull.radius;
        gull.beat += dt;
        gull.rest -= dt;
        if (gull.rest < 0 && low > 0.6) {
          gull.dive = DIVE;
          gull.rest = 6 + (gull.beat * 7.3) % 8;
        }
        gull.dive = Math.max(0, gull.dive - dt);

        const x = center.x + Math.cos(gull.angle) * radius;
        const z = center.z + Math.sin(gull.angle) * radius;
        const cruise = mix(mix(...HIGH, gull.level), mix(...LOW, gull.level), low) + 0.6 * Math.sin(gull.beat * 0.8);
        const down = gull.dive > 0 ? Math.sin((Math.PI * gull.dive) / DIVE) : 0;
        const falling = gull.dive > DIVE / 2;
        const water = ocean.heightAt(x, z) + 0.15 * size;
        gull.node.position.set(x, mix(Math.max(cruise, 2 * size), water, down * down), z);
        gull.node.rotation.set(down > 0 ? (falling ? 0.8 : -0.6) * Math.sin(Math.PI * down) : 0, -gull.angle + (gull.way > 0 ? 0 : Math.PI), gull.way * 0.35);
        gull.node.scaling.setAll(size);

        // Plana quase sempre e bate as asas de vez em quando ou a sair da água.
        const beating = down > 0 ? 1 : Math.max(0, Math.min(1, 2 * Math.sin(gull.beat * 0.9) - 0.4));
        const flap = 0.12 + beating * 0.6 * Math.sin(gull.beat * 11);
        gull.right.rotation.z = flap;
        gull.left.rotation.z = -flap;
      }
    },
  };
}
