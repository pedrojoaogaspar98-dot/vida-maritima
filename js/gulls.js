// Bandos de aves. Por cima do peixe voam baixo e mergulham; sem peixe, andam altas às voltas e não mergulham.

const SPEED = 7;         // m/s
const HIGH = [10, 18];  // m, sem peixe por baixo
const LOW = [2.5, 7];    // m, por cima do cardume
const WIDE = 1.7;        // vezes mais espalhadas, a andar às voltas; por cima do peixe juntam-se
const TRAVEL = 15;       // m/s do bando a mudar de sítio
const DIVE = 2.4;        // s de um mergulho
const TOO_CLOSE = 9;     // m da câmara: tapariam a vista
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

/** Um bando para cada número de aves em counts. */
export function createGulls(scene, counts) {
  const material = new BABYLON.StandardMaterial('gull', scene);
  material.specularColor = BABYLON.Color3.Black();
  material.backFaceCulling = false;
  const wingModel = buildWing(scene, material);
  const bodyModel = BABYLON.MeshBuilder.CreateSphere('gull-body', { diameterX: 0.17, diameterY: 0.16, diameterZ: 0.62, segments: 6 }, scene);
  bodyModel.material = material;
  const flocks = counts.map((count) => createFlock(scene, bodyModel, wingModel, count));
  for (const mesh of [wingModel, bodyModel]) mesh.isVisible = false; // só servem de molde
  return flocks;
}

function createFlock(scene, bodyModel, wingModel, count) {
  const gulls = Array.from({ length: count }, (_, i) => {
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
      radius: 6 + 12 * ((i * 0.618) % 1),
      level: (i * 0.377) % 1,
      way: i % 4 ? 1 : -1,
      angle: i * 2.4,
      beat: i * 1.3,
      rest: 1 + (i * 1.7) % 7, // s até poder mergulhar
      dive: 0,
    };
  });
  let target = { x: 0, z: 0 };

  const flock = {
    x: 0,
    z: 0,

    /** Aparece já neste sítio. */
    place({ x, z }) {
      target = { x, z };
      Object.assign(flock, target);
      for (const gull of gulls) gull.node.setEnabled(true);
    },

    /** De noite não há aves. */
    hide() { for (const gull of gulls) gull.node.setEnabled(false); },

    /** Voa até este sítio. */
    head({ x, z }) { target = { x, z }; },

    /** fish: 0 sem peixe por baixo; 1 com o peixe à superfície. seen: quanto crescem ao longe, de 0 a 1: depressa, dá-se menos por elas. */
    update(dt, fish, eye, ocean, seen = 1) {
      const [dx, dz] = [target.x - flock.x, target.z - flock.z];
      const step = Math.min(1, (TRAVEL * dt) / Math.max(0.01, Math.hypot(dx, dz)));
      flock.x += dx * step;
      flock.z += dz * step;
      const low = fish > 0 ? 0.6 + 0.4 * fish : 0;
      const size = 1 + (Math.max(1, Math.min(MAX_SIZE, Math.hypot(flock.x - eye.x, flock.z - eye.z) / FULL_SIZE)) - 1) * (0.35 + 0.65 * seen);

      for (const gull of gulls) {
        const radius = mix(WIDE, 1, gull.low ?? low) * gull.radius * (1 + 0.15 * Math.sin(gull.beat * 0.3)) * Math.sqrt(size);
        gull.angle += (gull.way * SPEED * dt) / gull.radius;
        gull.beat += dt;
        gull.rest -= dt;
        gull.low = (gull.low ?? low) + (low - (gull.low ?? low)) * (1 - Math.exp(-0.8 * dt));
        if (gull.rest < 0 && gull.low > 0.55) {
          gull.dive = DIVE;
          gull.rest = 3 + (gull.beat * 7.3) % 6;
        }
        gull.dive = Math.max(0, gull.dive - dt);

        const x = flock.x + Math.cos(gull.angle) * radius;
        const z = flock.z + Math.sin(gull.angle) * radius;
        const cruise = mix(mix(...HIGH, gull.level), mix(...LOW, gull.level), gull.low) + 0.6 * Math.sin(gull.beat * 0.8);
        const down = gull.dive > 0 ? Math.sin((Math.PI * gull.dive) / DIVE) : 0;
        const falling = gull.dive > DIVE / 2;
        const water = ocean.heightAt(x, z) + 0.15 * size;
        gull.node.position.set(x, mix(Math.max(cruise, 2 * size), water, down * down), z);
        gull.node.rotation.set(down > 0 ? (falling ? 0.8 : -0.6) * Math.sin(Math.PI * down) : 0, -gull.angle + (gull.way > 0 ? 0 : Math.PI), gull.way * 0.35);
        gull.node.scaling.setAll(size);
        gull.node.setEnabled(Math.hypot(x - eye.x, gull.node.position.y - eye.y, z - eye.z) > TOO_CLOSE);

        // Plana quase sempre e bate as asas de vez em quando ou a sair da água.
        const beating = down > 0 ? 1 : Math.max(0, Math.min(1, 2 * Math.sin(gull.beat * 0.9) - 0.4));
        const flap = 0.12 + beating * 0.6 * Math.sin(gull.beat * 11);
        gull.right.rotation.z = flap;
        gull.left.rotation.z = -flap;
      }
    },
  };
  return flock;
}
