// Tripulação: pessoas sentadas nos seus postos. O mestre vai à proa da arte e dá a direção; o contramestre
// leva o motor, com a mão na cana do leme; o lancheiro está no dourado, à espera da venda. Quem trabalha de pé
// (createWorker) é mexido por quem o usa: ver salabardo.js e deckhands.js.

const THIGH = 0.44;
const SHIN = 0.42;
const UPPER_ARM = 0.3;
const FOREARM = 0.29;
const SHOULDER = { x: 0.19, y: 0.45 };
const GRIP = [0, 0.975, 0.76];  // onde a mão agarra a cana, nas medidas do motor
const MAX_LEAN = 0.5;           // rad, até onde o corpo se inclina para chegar à cana

const OUTFITS = {
  // Fato impermeável laranja completo.
  master: { skin: '#5a3a28', jacket: '#e4571f', trousers: '#e4571f', hat: '#1d2b45', bib: false },
  // Camisola verde-clara de manga curta e calças impermeáveis azuis.
  mate: { skin: '#4a2f21', jacket: '#8f9676', shortSleeves: true, trousers: '#24477f', hat: '#22242a', bib: false },
  // Camisola escura e jardineiras laranja.
  boatman: { skin: '#573726', jacket: '#2b3145', trousers: '#e8641f', hat: '#b3261e', bib: true },
  // Quem trabalha de pé: impermeáveis laranja e azuis, com cores diferentes para se distinguirem.
  orange: { skin: '#4d3222', jacket: '#e4571f', trousers: '#e4571f', hat: '#22242a', bib: false },
  blue: { skin: '#5a3a28', jacket: '#24539a', trousers: '#24539a', hat: '#d9a322', bib: false },
  bibBlue: { skin: '#432a1d', jacket: '#7d8a90', trousers: '#24477f', hat: '#b3261e', bib: true },
  bibOrange: { skin: '#573726', jacket: '#39424c', trousers: '#e8641f', hat: '#e9e3d2', bib: true },
};
const BOOTS = '#17181a';

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
const clamp01 = (n) => Math.max(0, Math.min(1, n));

/** Um só material para toda a gente: a cor vai em cada vértice, para desenhar com poucas chamadas. */
const materials = new WeakMap();
function crewMaterial(scene) {
  if (!materials.has(scene)) {
    const material = new BABYLON.StandardMaterial('crew', scene);
    material.specularColor = new BABYLON.Color3(0.08, 0.08, 0.08);
    materials.set(scene, material);
  }
  return materials.get(scene);
}

/**
 * Peça igual a outra que já se fez: aproveita-se a forma, em vez de a construir de novo. key: tudo o que a define.
 * Fica guardada só a forma; cada pessoa tem as suas malhas.
 */
const shapes = new WeakMap();
function reuse(scene, key, parent, build) {
  if (!shapes.has(scene)) shapes.set(scene, new Map());
  const made = shapes.get(scene);
  if (!made.has(key)) {
    const first = build();
    made.set(key, { name: first.name, data: BABYLON.VertexData.ExtractFromMesh(first) });
    return first;
  }
  const { name, data } = made.get(key);
  const mesh = new BABYLON.Mesh(name, scene);
  data.applyToMesh(mesh);
  mesh.material = crewMaterial(scene);
  mesh.parent = parent;
  mesh.isPickable = false;
  return mesh;
}

/** Peças coloridas que no fim se fundem numa só malha. simple: menos pontos, para quem vai em grupo. */
function createParts(scene, simple = false) {
  const around = simple ? 12 : 18;
  const parts = [];
  const add = (mesh, hex) => {
    const { r, g, b } = BABYLON.Color3.FromHexString(hex);
    mesh.setVerticesData('color', Array.from({ length: mesh.getTotalVertices() }, () => [r, g, b, 1]).flat());
    parts.push(mesh);
    return mesh;
  };
  return {
    ball(hex, [w, h, d], [x, y, z], segments = simple ? 3 : 6) {
      const mesh = BABYLON.MeshBuilder.CreateSphere('part', { diameterX: w, diameterY: h, diameterZ: d, segments }, scene);
      mesh.position.set(x, y, z);
      return add(mesh, hex);
    },
    tube(hex, path, radii) {
      return add(BABYLON.MeshBuilder.CreateTube('part', {
        path: path.map((p) => v3(...p)), radiusFunction: (i) => radii[i], tessellation: simple ? 7 : 10, cap: BABYLON.Mesh.CAP_ALL,
      }, scene), hex);
    },
    /** Volume por fatias: altura, meia-largura, meia-profundidade e desvio em z. */
    loft(hex, slices) {
      const pathArray = slices.map(([y, w, d, z = 0]) => Array.from({ length: around + 1 }, (_, i) => {
        const angle = (i / around) * 2 * Math.PI;
        return v3(Math.cos(angle) * w, y, z + Math.sin(angle) * d);
      }));
      return add(BABYLON.MeshBuilder.CreateRibbon('part', { pathArray, sideOrientation: BABYLON.Mesh.DOUBLESIDE }, scene), hex);
    },
    finish(name, parent) {
      const mesh = BABYLON.Mesh.MergeMeshes(parts, true, true);
      mesh.name = name;
      mesh.material = crewMaterial(scene);
      mesh.parent = parent;
      mesh.isPickable = false;
      return mesh;
    },
  };
}

function buildTorso(scene, parent, outfit) {
  const { skin, jacket, trousers, hat, bib, simple } = outfit;
  return reuse(scene, ['torso', skin, jacket, trousers, hat, bib, simple].join(), parent, () => sewTorso(scene, parent, outfit));
}

function sewTorso(scene, parent, { skin, jacket, trousers, hat, bib, simple }) {
  const parts = createParts(scene, simple);
  parts.loft(trousers, [[-0.12, 0.05, 0.05], [-0.1, 0.15, 0.12], [0, 0.175, 0.13], [0.12, 0.16, 0.12]]);
  parts.loft(jacket, [
    [0.02, 0.178, 0.133], [0.16, 0.165, 0.123], [0.32, 0.19, 0.132], [0.43, 0.2, 0.118], [0.5, 0.14, 0.092], [0.545, 0.066, 0.066],
  ]);
  if (bib) {
    // Peitilho e alças das jardineiras.
    parts.loft(trousers, [[0.06, 0.182, 0.139], [0.18, 0.171, 0.13], [0.3, 0.188, 0.138]]);
    for (const x of [-0.09, 0.09]) {
      parts.tube(trousers, [[x, 0.29, 0.128], [x, 0.43, 0.118], [x * 0.95, 0.51, 0.03], [x * 0.9, 0.44, -0.112], [x * 0.6, 0.29, -0.134]], Array(5).fill(0.016));
    }
  }
  // Pescoço e cabeça.
  parts.loft(skin, [[0.5, 0.058, 0.058], [0.62, 0.05, 0.055, 0.01]]);
  parts.loft(skin, [
    [0.585, 0.03, 0.035, 0.045], [0.61, 0.055, 0.065, 0.032], [0.67, 0.074, 0.092, 0.016], [0.73, 0.08, 0.1, 0.01], [0.8, 0.074, 0.094, 0.004], [0.84, 0.03, 0.04, 0],
  ]);
  parts.ball(skin, [0.034, 0.044, 0.04], [0, 0.69, 0.112], 4);
  for (const side of [-1, 1]) {
    parts.ball(skin, [0.02, 0.05, 0.035], [side * 0.082, 0.7, 0.005], 4);
    parts.ball('#f1ece4', [0.026, 0.015, 0.012], [side * 0.031, 0.722, 0.1], 4);
    parts.ball('#140f0d', [0.013, 0.014, 0.012], [side * 0.031, 0.722, 0.105], 4);
  }
  parts.ball('#3a211a', [0.046, 0.012, 0.014], [0, 0.644, 0.094], 4);
  // Gorro com a dobra.
  parts.loft(hat, [[0.745, 0.088, 0.107, 0.004], [0.785, 0.089, 0.108, 0.004], [0.79, 0.083, 0.102, 0.002], [0.84, 0.068, 0.086, -0.004], [0.875, 0.035, 0.045, -0.008], [0.882, 0.001, 0.001, -0.008]]);
  return parts.finish('crew-torso', parent);
}

/** Troço de um membro, direito ao longo de +y e com pontas redondas. */
function buildSegment(scene, parent, ...shape) {
  return reuse(scene, ['limb', ...shape].join(), parent, () => sewSegment(scene, parent, ...shape));
}

function sewSegment(scene, parent, hex, length, [from, to], hand = null, sleeve = null, simple = false) {
  const parts = createParts(scene, simple);
  if (sleeve) {
    parts.tube(sleeve, [[0, 0, 0], [0, length * 0.3, 0], [0, length * 0.55, 0]], [from + 0.008, from + 0.008, from + 0.006]);
    parts.ball(sleeve, [from * 2 + 0.016, from * 2 + 0.016, from * 2 + 0.016], [0, 0, 0]);
  }
  parts.tube(hex, [[0, 0, 0], [0, length * 0.45, 0], [0, length, 0]], [from, (from + to) / 2 + 0.004, to]);
  parts.ball(hex, [from * 2, from * 2, from * 2], [0, 0, 0]);
  if (hand) parts.ball(hand, [0.075, 0.1, 0.055], [0, length + 0.02, 0]);
  else parts.ball(hex, [to * 2, to * 2, to * 2], [0, length, 0]);
  return parts.finish('crew-limb', parent);
}

/** Onde dobra o joelho ou o cotovelo, entre a e b, para o lado de pole. */
function bend(a, b, first, second, pole) {
  const line = b.subtract(a);
  const reach = Math.min(line.length(), (first + second) * 0.999);
  const along = line.normalize();
  const near = (first * first - second * second + reach * reach) / (2 * reach);
  const side = pole.subtract(along.scale(BABYLON.Vector3.Dot(pole, along))).normalize();
  return a.add(along.scale(near)).add(side.scale(Math.sqrt(Math.max(0, first * first - near * near))));
}

/** Estica um troço de a até b. */
function aim(mesh, a, b, length) {
  const line = b.subtract(a);
  mesh.position.copyFrom(a);
  mesh.scaling.y = line.length() / length;
  mesh.rotationQuaternion ??= new BABYLON.Quaternion();
  BABYLON.Quaternion.FromUnitVectorsToRef(BABYLON.Vector3.UpReadOnly, line.normalize(), mesh.rotationQuaternion);
}

/**
 * As duas pernas numa só malha, porque não mexem. Medidas a partir das ancas: ou ankles (tornozelos pousados),
 * ou hanging (direções da coxa e da canela, com os pés no ar).
 */
function buildLegs(scene, holder, outfit, { ankles, hanging, standing = false }) {
  const joints = [-1, 1].map((side, i) => {
    const hip = v3(side * 0.095, -0.01, 0.02);
    if (hanging) {
      const knee = hip.add(hanging[i].thigh.normalize().scale(THIGH));
      return { hip, knee, ankle: knee.add(hanging[i].shin.normalize().scale(SHIN)) };
    }
    return { hip, knee: bend(hip, ankles[i], THIGH, SHIN, standing ? v3(side * 0.15, 0, 1) : v3(side * 0.12, 1, 0.25)), ankle: ankles[i] };
  });
  const place = joints.flatMap(({ knee, ankle }) => [...knee.asArray(), ...ankle.asArray()]).map((n) => n.toFixed(4));
  const legs = reuse(scene, ['legs', outfit.trousers, outfit.simple, Boolean(hanging), ...place].join(), holder, () => sewLegs(scene, holder, outfit, joints, hanging));
  return { knees: joints.map(({ knee }) => knee), legs };
}

function sewLegs(scene, holder, outfit, joints, hanging) {
  const pieces = [];
  for (const { hip, knee, ankle } of joints) {
    const thigh = buildSegment(scene, null, outfit.trousers, THIGH, [0.09, 0.068], null, null, outfit.simple);
    const shin = buildSegment(scene, null, outfit.trousers, SHIN, [0.066, 0.062], null, null, outfit.simple);
    aim(thigh, hip, knee, THIGH);
    aim(shin, knee, ankle, SHIN);
    const boot = createParts(scene, outfit.simple);
    boot.tube(BOOTS, [[0, 0.16, -0.005], [0, 0, 0]], [0.07, 0.058]);
    boot.ball(BOOTS, [0.14, 0.14, 0.14], [0, 0, 0]);
    boot.ball(BOOTS, [0.1, 0.1, 0.27], [0, -0.03, 0.06]);
    const sole = boot.finish('crew-boot', null);
    sole.position.copyFrom(ankle);
    if (hanging) sole.rotation.x = 0.25; // sem apoio, a ponta do pé cai
    pieces.push(thigh, shin, sole);
  }
  const legs = BABYLON.Mesh.MergeMeshes(pieces, true, true);
  legs.name = 'crew-legs';
  legs.parent = holder;
  legs.isPickable = false;
  return legs;
}

/**
 * Pessoa sentada, nas medidas do barco. seat: ancas; turn: para onde estão viradas.
 * Pernas, esquerda e direita: ou feet (tornozelos pousados), ou hanging (direções da coxa e da canela, com os pés no ar).
 */
function createPerson(scene, parent, outfit, { seat, turn = 0, feet, hanging, standing = false, size = 1 }) {
  const holder = new BABYLON.TransformNode('crew', scene);
  holder.parent = parent;
  holder.position.copyFrom(seat);
  holder.rotation.y = turn;
  holder.scaling.setAll(size);
  const unturn = BABYLON.Matrix.RotationY(-turn);
  const direction = (vector) => BABYLON.Vector3.TransformNormal(vector, unturn);
  const local = (point) => direction(point.subtract(seat)).scale(1 / size);

  const torso = buildTorso(scene, holder, outfit);
  const sides = [-1, 1];
  const { knees, legs } = buildLegs(scene, holder, outfit, hanging
    ? { hanging: hanging.map(({ thigh, shin }) => ({ thigh: direction(thigh), shin: direction(shin) })) }
    : { ankles: feet.map(local), standing });

  const arms = sides.map(() => [
    outfit.shortSleeves
      ? buildSegment(scene, holder, outfit.skin, UPPER_ARM, [0.06, 0.046], null, outfit.jacket)
      : buildSegment(scene, holder, outfit.jacket, UPPER_ARM, [0.066, 0.052], null, null, outfit.simple),
    buildSegment(scene, holder, outfit.shortSleeves ? outfit.skin : outfit.jacket, FOREARM, [0.05, 0.036], outfit.skin, null, outfit.simple),
  ]);

  const shoulderAt = (i, [pitch, turn, roll]) => BABYLON.Vector3.TransformCoordinates(
    v3(sides[i] * SHOULDER.x, SHOULDER.y, 0), BABYLON.Matrix.RotationYawPitchRoll(turn, pitch, roll));

  return {
    holder,
    legs,
    knees,
    local,
    shoulderAt,
    meshes: [torso, legs, ...arms.flat()],
    /** Põe o corpo nesta posição (rotação) e as mãos, esquerda e direita, nestes pontos. */
    pose(rotation, hands) {
      torso.rotation.set(...rotation);
      hands.forEach((hand, i) => {
        const shoulder = shoulderAt(i, rotation);
        const elbow = bend(shoulder, hand, UPPER_ARM, FOREARM, v3(sides[i] * 0.5, -1, -0.35));
        aim(arms[i][0], shoulder, elbow, UPPER_ARM);
        aim(arms[i][1], elbow, hand, FOREARM);
      });
    },
  };
}

/**
 * Pessoa de pé, a trabalhar. outfit: nome da roupa; turn: para onde está virada; size: tamanho face ao barco.
 * walks: também anda, com walk(). wear: peças de roupa trocadas; simple: figura com menos pontos. stand(x, y, z) põe-lhe os pés; face(rumo) vira-a; reach(esquerda, direita, inclinação) leva as mãos a dois pontos do barco,
 * a dobrar e a rodar o corpo só o preciso. rest(x, y, z, rumo) senta-o a esta altura, com as mãos nos joelhos.
 */
export function createWorker(scene, parent, outfit, { turn = 0, size = 1, wear = {}, walks = false }) {
  const HIP = 0.9; // das solas às ancas, com os joelhos um pouco dobrados
  const clothes = { ...OUTFITS[outfit], ...wear };
  const person = createPerson(scene, parent, clothes, {
    seat: v3(0, 0, 0), turn, size, standing: true,
    feet: [[-0.17, 0.1], [0.17, -0.06]].map(([x, z]) => v3(
      (x * Math.cos(turn) + z * Math.sin(turn)) * size, (0.085 - HIP) * size, (z * Math.cos(turn) - x * Math.sin(turn)) * size)),
  });
  const { holder } = person;
  const seatedLegs = buildLegs(scene, holder, clothes, { ankles: [-0.12, 0.12].map((x) => v3(x, -0.4, 0.44)) }).legs;
  seatedLegs.scaling.setAll(0);
  // Passadas: um pé à frente e o outro atrás, e ao contrário.
  const strides = walks ? [1, -1].map((lead) => {
    const { legs } = buildLegs(scene, holder, clothes, { ankles: [-0.1, 0.1].map((x, i) => v3(x, 0.105 - HIP + (i ? lead : -lead) * 0.02, (i ? -lead : lead) * 0.25)), standing: true });
    legs.scaling.setAll(0);
    return legs;
  }) : [];
  let sitting = false;
  let [sin, cos] = [Math.sin(turn), Math.cos(turn)];
  const full = (UPPER_ARM + FOREARM) * 0.98;
  const local = (p) => {
    const [x, y, z] = [p.x - holder.position.x, p.y - holder.position.y, p.z - holder.position.z];
    return v3((x * cos - z * sin) / size, y / size, (x * sin + z * cos) / size);
  };
  return {
    meshes: [...person.meshes, seatedLegs, ...strides],
    holder,
    /** A andar: metres andados desde o princípio; null: parado. */
    walk(metres) {
      const beat = metres === null ? 1 : Math.floor(metres / 0.28) % 4;
      person.legs.scaling.setAll(beat % 2 ? 1 : 0);
      strides.forEach((legs, i) => legs.scaling.setAll(beat === i * 2 ? 1 : 0));
    },
    face(angle) {
      holder.rotation.y = angle;
      [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    },
    stand(x, y, z) { holder.position.set(x, y + (sitting ? 0.1 : HIP) * size, z); },
    /** Sentado ou de pé: muda as pernas. Sentado, stand diz onde se senta. */
    sit(on) {
      if (on === sitting) return;
      sitting = on;
      person.legs.scaling.setAll(on ? 0 : 1);
      seatedLegs.scaling.setAll(on ? 1 : 0);
      for (const legs of strides) legs.scaling.setAll(0);
    },
    rest(x, y, z, angle) {
      this.sit(true);
      this.face(angle);
      this.stand(x, y, z);
      person.pose([0.12, 0, 0], [-0.12, 0.12].map((side) => v3(side, 0.07, 0.36)));
    },
    reach(left, right, lean = 0) {
      const hands = [local(left), local(right)];
      const yaw = Math.max(-1.1, Math.min(1.1, 0.75 * Math.atan2(hands[0].x + hands[1].x, Math.max(0.15, hands[0].z + hands[1].z))));
      const far = (pitch) => Math.max(...hands.map((hand, i) => BABYLON.Vector3.Distance(person.shoulderAt(i, [pitch, yaw, 0]), hand)));
      // Dobra-se para a frente só enquanto isso o aproxima.
      let pitch = lean;
      while (pitch < 0.9 && far(pitch) > full && far(pitch + 0.02) < far(pitch)) pitch += 0.02;
      // O que ainda ficar longe agarra-se mais perto, para o braço não esticar.
      hands.forEach((hand, i) => {
        const shoulder = person.shoulderAt(i, [pitch, yaw, 0]);
        const line = hand.subtract(shoulder);
        if (line.length() > full) hand.copyFrom(shoulder.add(line.normalize().scale(full)));
      });
      person.pose([pitch, yaw, 0], hands);
    },
  };
}

const onKnee = (knee) => knee.add(v3(0, 0.085, -0.05));

/**
 * Quem leva o motor: sentado na ponta do piso da popa, sempre a estibordo da cana, com a mão esquerda nela
 * e a direita no joelho. Os pés firmam-se na tábua de apoio (footrest), na abertura entre os bidões.
 */
function createHelmsman(scene, parent, outboard, outfit, size, footrest) {
  const ankle = footrest.y + 0.088 * size;
  const person = createPerson(scene, parent, outfit, {
    seat: v3(0.55, 0.905 + 0.1 * size, -4.05),
    turn: -0.45,
    feet: [v3(0.03, ankle, footrest.z - 0.04), v3(0.2, ankle, footrest.z)],
    size,
  });
  const rest = onKnee(person.knees[1]);
  const reach = (UPPER_ARM + FOREARM) * 0.98;
  let drawn = null;
  const follow = () => {
    const turn = outboard.rotation.y;
    if (turn === drawn) return;
    drawn = turn;
    const [x, y, z] = GRIP;
    const grip = person.local(outboard.position.add(v3(
      x * Math.cos(turn) + z * Math.sin(turn), y + 0.03, z * Math.cos(turn) - x * Math.sin(turn))));
    // Inclina-se só o preciso para a mão nunca largar a cana.
    let lean = 0;
    const pose = () => [0.12, 0.45, lean]; // tronco virado para a frente
    while (lean < MAX_LEAN && BABYLON.Vector3.Distance(person.shoulderAt(0, pose()), grip) > reach) lean += 0.01;
    person.pose(pose(), [grip, rest]);
  };
  follow();
  return { meshes: person.meshes, follow };
}

/** Contramestre da arte: segue com a cana a direção que o mestre manda. */
export function createMate(scene, parent, outboard, footrest) {
  return createHelmsman(scene, parent, outboard, OUTFITS.mate, 1, footrest);
}

/**
 * Lancheiro do dourado, durante a venda: o motor está levantado e ele larga a cana. Senta-se na divisão
 * da popa, virado para a areia, de olho no cabo, com o piso da popa livre. scale: tamanho do barco,
 * para a pessoa não encolher com ele.
 */
export function createBoatman(scene, parent, bench, scale) {
  const size = 1 / scale;
  const leg = { thigh: v3(0, -0.06, -0.44), shin: v3(0, -0.41, -0.06) };
  const person = createPerson(scene, parent, OUTFITS.boatman, {
    seat: bench.add(v3(0, 0.1 * size, 0)), turn: Math.PI, hanging: [leg, leg], size,
  });
  person.pose([0.14, 0, 0], person.knees.map(onKnee));
  return { meshes: person.meshes };
}

/** O mesmo lancheiro a conduzir o dourado: a estibordo, com a mão na cana. */
export function createBoatmanAtHelm(scene, parent, outboard, scale, footrest) {
  return createHelmsman(scene, parent, outboard, OUTFITS.boatman, 1 / scale, footrest);
}

/** Mestre da arte: sentado no seu banco, à proa, virado para a frente. */
export function createMaster(scene, parent, { bench, floor }) {
  const person = createPerson(scene, parent, OUTFITS.master, {
    seat: bench.add(v3(0, 0.1, 0)),
    feet: [-0.27, 0.27].map((x) => v3(x, floor + 0.085, bench.z + 0.42)),
  });
  let drawn = null;
  return {
    meshes: person.meshes,
    /** Aponta com o braço para o lado para onde manda virar; a direito, tem as mãos nos joelhos. */
    direct(rudder) {
      if (rudder === drawn) return;
      drawn = rudder;
      const rotation = [0.08, rudder * 0.35, 0];
      const amount = clamp01((Math.abs(rudder) - 0.08) / 0.5);
      const pointing = amount * amount * (3 - 2 * amount);
      const hands = person.knees.map((knee, i) => {
        const side = i ? 1 : -1;
        if (side * rudder <= 0) return onKnee(knee);
        const out = person.shoulderAt(i, rotation).add(v3(side * 0.42, 0.06, 0.36));
        return BABYLON.Vector3.Lerp(onKnee(knee), out, pointing);
      });
      person.pose(rotation, hands);
    },
  };
}
