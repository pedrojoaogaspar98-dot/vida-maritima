// O cabo amarrado no bico da proa, em voltas, por fora da madeira (dito pelo utilizador): nunca a atravessa. As voltas medem-se no próprio casco, por isso servem a qualquer barco.
const TURNS = 4;
const STEPS = 30;        // pontos por volta
const DOWN = 0.07;       // m abaixo da ponta a que fica a volta de cima
const PACKED = 2.05;     // raios de uma volta à seguinte: encostadas
const NEAR = 0.45;       // m: a madeira que as voltas abraçam
const UP = [0.6, 0.8];   // para onde estão viradas as voltas, em y e z: atravessadas ao bico, um pouco mais baixas à frente

/** Onde o cabo do reboque sai da popa, a bombordo: por cima da borda e já fora da madeira. Nas medidas de cada barco. */
export const STERN_HITCH = { arte: [-0.9, 1.31, -4.61], dourado: [-1.015, 1.31, -4.61], cuba: [-0.3, 0.68, -2.6] };

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);

/** Triângulos da madeira à volta da ponta, nas medidas do barco, e a ponta dela. */
function woodOf(root, mats) {
  const own = BABYLON.Matrix.Invert(root.computeWorldMatrix(true));
  const woods = [mats.trim, mats.inside, mats.hullLeft, mats.hullRight];
  const faces = [];
  let tip = v3(0, 0, -Infinity);
  for (const mesh of root.getChildMeshes(false).filter(({ material }) => woods.includes(material))) {
    const matrix = mesh.computeWorldMatrix(true).multiply(own);
    const flat = mesh.getVerticesData('position');
    const points = Array.from({ length: flat.length / 3 }, (_, i) => BABYLON.Vector3.TransformCoordinates(v3(flat[3 * i], flat[3 * i + 1], flat[3 * i + 2]), matrix));
    for (const point of points) if (point.z > tip.z) tip = point;
    const order = mesh.getIndices();
    for (let i = 0; i < order.length; i += 3) faces.push([points[order[i]], points[order[i + 1]], points[order[i + 2]]]);
  }
  return { tip: v3(0, tip.y, tip.z), faces: faces.filter((face) => face.some((point) => point.z > tip.z - 2 * NEAR)) };
}

/** Amarra um cabo no bico da proa de root. radius: m, a grossura dele. Devolve { node, at }: as voltas e o ponto, por fora e à frente, donde o cabo parte. */
export function lashBow(scene, root, mats, radius) {
  const { tip, faces } = woodOf(root, mats);
  const up = v3(0, ...UP);
  const fore = v3(0, -UP[1], UP[0]);
  const heart = (low) => tip.subtract(up.scale(DOWN + low)).subtract(fore.scale(0.12));

  /** Onde a madeira corta o plano da volta: pontos [para o lado, para a frente]. */
  function cut(center) {
    const found = [];
    for (const face of faces) {
      const heights = face.map((point) => BABYLON.Vector3.Dot(point.subtract(center), up));
      for (let i = 0; i < 3; i += 1) {
        const [a, b] = [heights[i], heights[(i + 1) % 3]];
        if (a * b > 0 || a === b) continue;
        const point = BABYLON.Vector3.Lerp(face[i], face[(i + 1) % 3], a / (a - b)).subtract(center);
        if (point.length() < NEAR) found.push([point.x, BABYLON.Vector3.Dot(point, fore)]);
      }
    }
    return found;
  }
  /** O cabo esticado por fora da madeira, nesta direção. low: m abaixo da volta de cima; off: m fora dela. */
  function around(angle, low, off = radius) {
    const center = heart(low);
    const [side, ahead] = [Math.sin(angle), Math.cos(angle)];
    let most = [0, 0];
    let far = -Infinity;
    for (const point of cut(center)) {
      const reach = point[0] * side + point[1] * ahead;
      if (reach > far) [far, most] = [reach, point];
    }
    return center.add(v3(most[0] + off * side, 0, 0)).add(fore.scale(most[1] + off * ahead));
  }

  const drop = (TURNS - 0.5) * PACKED * radius;
  // Começa atrás, na volta de baixo, e acaba à frente, na de cima: é daí que o cabo parte, sem tocar nas outras.
  const coil = Array.from({ length: (TURNS - 0.5) * STEPS + 1 }, (_, i) => around(Math.PI + (i / STEPS) * 2 * Math.PI, drop * (1 - i / ((TURNS - 0.5) * STEPS))));
  // A ponta que sobra passa por cima das voltas, atrás, e aperta-as.
  const over = [1.1, 0.8, 0.5, 0.2, -0.1].map((k) => around(Math.PI, drop * k, 3 * radius));
  const node = new BABYLON.TransformNode('lashing', scene);
  node.parent = root;
  for (const path of [coil, BABYLON.Curve3.CreateCatmullRomSpline([coil[0], ...over, around(Math.PI - 0.5, 0, 2 * radius)], 4).getPoints()]) {
    const mesh = BABYLON.MeshBuilder.CreateTube('lashing', { path, radius, tessellation: 7, cap: BABYLON.Mesh.CAP_ALL }, scene);
    mesh.material = mats.rope;
    mesh.parent = node;
    mesh.isPickable = false;
  }
  return { node, at: coil.at(-1) };
}

/** Cabo arrumado a bordo, pelos pontos dados, com um molho de voltas no fim: de dentro do barco até passar por cima da borda da popa. */
export function lineAboard(scene, root, mats, points, radius, coil = 0) { // coil: m de raio do molho
  const path = BABYLON.Curve3.CreateCatmullRomSpline(points, 6).getPoints();
  const end = points.at(-1);
  for (let i = 1; i <= 2 * 14 && coil; i += 1) { // duas voltas deitadas, de fora para dentro
    const angle = (i / 14) * 2 * Math.PI;
    const wide = coil - 2.1 * radius * (i / 14);
    path.push(end.add(v3(coil - wide * Math.cos(angle), 0, wide * Math.sin(angle))));
  }
  const mesh = BABYLON.MeshBuilder.CreateTube('tow-line', { path, radius, tessellation: 7, cap: BABYLON.Mesh.CAP_ALL }, scene);
  mesh.material = mats.rope;
  mesh.parent = root;
  mesh.isPickable = false;
  return mesh;
}
