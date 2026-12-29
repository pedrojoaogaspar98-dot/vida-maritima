// A venda vista na beira: o gerente, os compradores que vieram, o carro do fresco e os homens que passam as caixas
// de mão em mão, da popa do dourado até ao monte na areia. Só se constrói na primeira venda.
import { boatMaterials, createWorkshop } from './arte.js';
import { createWorker } from './crew.js';
import { glowMaterial } from './lamps.js';
import { fuseParts } from './puppets.js';
import { buildTruck } from './truck.js';

const CHAIN = 5;          // homens a passar caixas
const GAP = 1.3;          // m entre eles
const BEAT = 0.5;         // s de uma mão à outra; entra uma caixa a cada dois tempos
const STACK = [4, 2, 4];  // caixas ao comprido, de fundo e em altura; mais do que isto não se desenha
const CRATE = { width: 0.62, height: 0.3, depth: 0.42 };
// Luzes para vender de noite: pés altos, atrás de quem compra e de quem descarrega.
const LAMPS = [[3.6, 1.9], [14.6, 3.6]]; // m para terra e m para norte da popa
const LAMP = { height: 3.1, ahead: 1.6, range: 22, glow: 2.6, power: 0.85, from: 0.25 }; // ahead: m para onde se inclina a luz; from: escuridão a que se acendem
const { PI } = Math;

/** Onde está cada um, a partir da popa do dourado: m para terra e m para norte. */
const PEOPLE = [
  { id: 'gerente', at: [12, -1.7], turn: -PI * 0.5, outfit: 'bibBlue', wear: { jacket: '#f0ece0', trousers: '#2b3145', hat: '#d8b36a', bib: false, brim: true } },
  { id: 'fresco', at: [8.9, 2.5], turn: -PI * 0.88, outfit: 'orange', wear: { jacket: '#c8327a', trousers: '#2f6f4e', hat: '#e9a21f', hood: false } },
  { id: 'nacional', at: [7.5, 2.9], turn: PI * 0.98, outfit: 'blue', wear: { jacket: '#262b38', trousers: '#262b38', hat: '#14161c', hood: false } },
  { id: 'estrangeiro', at: [10.2, 3.2], turn: -PI * 0.8, outfit: 'blue', wear: { skin: '#c99a78', jacket: '#d9cfb4', trousers: '#8a7a5c', hat: '#f1ead6', hood: false, brim: true } },
  { id: 'carros', at: [12.4, 2.4], turn: -PI * 0.7, outfit: 'bibOrange', wear: { jacket: '#2f7fb8', trousers: '#30343c', hat: '#c23a22', bib: false } },
  { id: 'seca', at: [13, -0.1], turn: -PI * 0.6, outfit: 'orange', wear: { jacket: '#e2b63c', trousers: '#7b3f8c', hat: '#3f7fc0', hood: false } },
];

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
const clamp01 = (n) => Math.max(0, Math.min(1, n));
const smooth = (t) => t * t * (3 - 2 * t);

function plain(scene, name, hex) {
  const material = new BABYLON.StandardMaterial(`yard-${name}`, scene);
  material.diffuseColor = BABYLON.Color3.FromHexString(hex);
  material.specularColor = new BABYLON.Color3(0.06, 0.06, 0.06);
  return material;
}

/** Caixas azuis cheias de peixe, todas da mesma malha. */
function createCrates(scene, most) {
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
  const bed = paint(make.CreateBox('bed', { width: width - 0.04, height: 0.05, depth: depth - 0.04 }, scene), '#76858f');
  bed.position.y = height - 0.1;
  parts.push(bed);
  for (let i = 0; i < 9; i++) {
    const fish = paint(make.CreateSphere('fish', { diameterX: 0.3, diameterY: 0.07, diameterZ: 0.08, segments: 3 }, scene), i % 2 ? '#c9d6dd' : '#8fa3b0');
    fish.position.set(((i % 3) - 1) * 0.16, height - 0.05 + 0.012 * (i % 2), (Math.floor(i / 3) - 1) * 0.12);
    fish.rotation.y = 0.5 * Math.sin(i * 2.3);
    parts.push(fish);
  }
  const mesh = BABYLON.Mesh.MergeMeshes(parts, true);
  mesh.name = 'crates';
  mesh.material = plain(scene, 'crate', '#ffffff');
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  const buffer = new Float32Array(most * 16);
  mesh.thinInstanceSetBuffer('matrix', buffer, 16, false);
  return {
    mesh,
    draw(places) {
      places.forEach(([x, y, z, turn = 0], i) => BABYLON.Matrix.RotationY(turn).setTranslationFromFloats(x, y, z).copyToArray(buffer, i * 16));
      mesh.thinInstanceBufferUpdated('matrix');
      mesh.thinInstanceCount = Math.max(1, places.length);
      mesh.setEnabled(places.length > 0);
    },
  };
}

/** As luzes da venda, só acesas com o escuro. lit: malhas que elas alumiam. */
function createYardLamps(scene, root, { stern }, groundAt, lit) {
  const mats = boatMaterials(scene);
  const bulb = mats.white.clone('lamp-yard');
  bulb.emissiveColor = BABYLON.Color3.Black();
  const shop = createWorkshop(scene);
  const heads = LAMPS.map(([dx, dz]) => {
    const [x, z] = [stern.x + dx, stern.z + dz];
    const y = groundAt(x, z);
    shop.cylinder(mats.metal, [0.05, 0.07, LAMP.height + 0.4], [x, y + LAMP.height / 2 - 0.2, z], [0, 0, 0], 8);
    shop.cylinder(mats.white, [0.08, 0.4, 0.16], [x, y + LAMP.height, z], [0, 0, 0], 14);
    shop.sphere(bulb, 0.2, [x, y + LAMP.height - 0.1, z], 8);
    return v3(x, y + LAMP.height - 0.15, z);
  });
  shop.finish(root);
  const shines = heads.map((at) => {
    const glow = BABYLON.MeshBuilder.CreatePlane('lamp-glow', { size: LAMP.glow }, scene);
    glow.material = glowMaterial(scene);
    glow.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL;
    glow.position.copyFrom(at);
    glow.isPickable = false;
    glow.parent = root;
    const light = new BABYLON.PointLight('yard-light', at.add(v3(0, 0, -LAMP.ahead)), scene);
    light.diffuse = BABYLON.Color3.FromHexString('#ffdf9e');
    light.specular = BABYLON.Color3.Black();
    light.range = LAMP.range;
    light.includedOnlyMeshes = lit;
    return { glow, light };
  });
  let on = null;
  return {
    set(next) {
      if (next === on) return;
      on = next;
      bulb.emissiveColor = BABYLON.Color3.FromHexString(on ? '#fff2c4' : '#000000');
      for (const { glow, light } of shines) {
        glow.setEnabled(on);
        light.intensity = LAMP.power;
        light.setEnabled(on);
      }
    },
  };
}

/** stern: onde fica a popa do dourado, na beira. boat: o dourado, para as luzes da noite também o alumiarem. */
export function createYard(scene, { stern }, groundAt, boat) {
  const root = new BABYLON.TransformNode('yard', scene);
  const people = PEOPLE.map(({ id, at: [dx, dz], turn, outfit, wear }) => {
    const [x, z] = [stern.x + dx, stern.z + dz];
    const y = groundAt(x, z);
    const man = createWorker(scene, root, outfit, { turn, wear: { ...wear, simple: true } });
    man.stand(x, y, z);
    // Braços: a mão direita à frente, a outra caída. O gerente segura o caderno com as duas.
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
    const hand = (side, up, ahead) => v3(x + side * cos + ahead * sin, y + up, z - side * sin + ahead * cos);
    if (id === 'gerente') man.reach(hand(-0.13, 1.1, 0.34), hand(0.13, 1.1, 0.34), 0.08);
    else man.reach(hand(-0.27, 0.86, 0.1), hand(0.2, id === 'seca' || id === 'nacional' ? 1.12 : 0.88, 0.34), 0.03);
    return { id, man };
  });
  const boss = PEOPLE[0];
  const [bossX, bossZ] = [stern.x + boss.at[0], stern.z + boss.at[1]];
  const book = BABYLON.MeshBuilder.CreateBox('notebook', { width: 0.3, height: 0.02, depth: 0.22 }, scene);
  book.material = plain(scene, 'notebook', '#f4efe0');
  book.position.set(bossX + 0.4 * Math.sin(boss.turn), groundAt(bossX, bossZ) + 1.13, bossZ + 0.4 * Math.cos(boss.turn));
  book.rotation.set(-0.35, boss.turn, 0);
  book.isPickable = false;
  book.parent = root;

  // Homens em fila, virados para sul, com a água pelos pés do lado do barco.
  const line = stern.z - 1.35;
  const men = Array.from({ length: CHAIN }, (_, i) => {
    const man = createWorker(scene, root, ['bibBlue', 'orange', 'bibOrange', 'blue', 'orange'][i], { turn: PI, wear: { simple: true, hat: ['#e9e3d2', '#2f8f4a', '#22242a', '#d9a322', '#b3261e'][i] } });
    const x = stern.x + 0.95 + i * GAP;
    const y = Math.max(-0.35, groundAt(x, line));
    man.stand(x, y, line);
    return { man, x, y };
  });
  const crew = fuseParts(scene, 'yard-crew', [...people.flatMap(({ man }) => man.meshes), ...men.flatMap(({ man }) => man.meshes)], root);
  const perMan = men[0].man.meshes.length;
  const still = people.length * people[0].man.meshes.length;

  const pileX = men[CHAIN - 1].x + GAP + 0.2;
  const [along, deep, high] = STACK;
  const crates = createCrates(scene, along * deep * high + CHAIN + 2);
  crates.mesh.parent = root;
  const truckAt = [stern.x + 15.5, stern.z + 6.5];
  const truck = buildTruck(scene);
  truck.position.set(truckAt[0], groundAt(...truckAt) + 0.02, truckAt[1]);
  truck.rotation.y = -PI * 0.62;
  truck.parent = root;

  /** Sítio de cada caixa do monte: de baixo para cima. */
  function stacked(i) {
    const layer = Math.floor(i / (along * deep));
    const spot = i % (along * deep);
    const x = pileX + (spot % along) * (CRATE.width + 0.05);
    const z = line - 0.15 - Math.floor(spot / along) * (CRATE.depth + 0.06);
    return [x, groundAt(pileX + 1, line) - 0.03 + layer * CRATE.height, z, 0.05 * Math.sin(i * 2.7)];
  }

  /** Caixa na mão: s é o homem que a tem; entre dois números vai de um para o outro. */
  function inHand(s) {
    const from = Math.floor(s);
    const k = smooth(s - from);
    const at = (i) => {
      if (i < 0) return [stern.x - 0.05, 1.16, stern.z - 0.75];
      if (i >= CHAIN) return [pileX, men[CHAIN - 1].y + 0.75, line - 0.3];
      return [men[i].x, men[i].y + 1.0, line - 0.44];
    };
    const [a, b] = [at(from), at(from + 1)];
    return a.map((n, i) => n + (b[i] - n) * k);
  }

  let clock = 0;

  /** beat: tempo da cadeia; null: parados, à espera. ending: já não entram mais caixas a partir deste tempo. */
  function drawChain(beat, ending) {
    const carried = [];
    if (beat !== null) {
      for (let n = Math.floor((beat + 1) / 2); n >= 0 && beat - 2 * n - 1 < CHAIN; n--) {
        const s = beat - 2 * n - 1;
        if (s >= -1 && 2 * n < ending) carried.push(s);
      }
    }
    men.forEach(({ man, x, y }, i) => {
      // Segura a que está mais perto dele; entre duas, volta atrás buscar a seguinte.
      let hold = [x, y + 0.88 + 0.01 * Math.sin(clock * 1.7 + i), line - 0.33];
      if (beat !== null) {
        const mine = carried.find((s) => Math.abs(s - i) <= 0.5);
        if (mine !== undefined) hold = inHand(mine);
        else {
          const [gave, next] = [inHand(i + 0.5), inHand(i - 0.5)];
          const k = smooth(clamp01((((beat - 1 - i - 0.5) % 2) + 2) % 2));
          hold = gave.map((n, axis) => n + (next[axis] - n) * k);
        }
      }
      const [hx, hy, hz] = hold;
      man.reach(v3(hx + CRATE.width / 2, hy + 0.1, hz + 0.05), v3(hx - CRATE.width / 2, hy + 0.1, hz + 0.05), 0.05);
    });
    crew.sync(still, still + CHAIN * perMan);
    return carried.map(inHand);
  }

  const lamps = createYardLamps(scene, root, { stern }, groundAt, [...root.getChildMeshes(), ...boat.getChildMeshes(), ...scene.meshes.filter((mesh) => /^beach-/.test(mesh.material?.name ?? ''))]);
  let dark = 0;

  let work = null; // { time, seconds, boxes, onStep, onEnd }
  root.setEnabled(false);

  return {
    /** buyers: ids de quem veio hoje. */
    show(buyers) {
      root.setEnabled(true);
      lamps.set(dark > LAMP.from);
      for (const { id, man } of people) man.holder.scaling.setAll(id === 'gerente' || buyers.includes(id) ? 1 : 0);
      crew.sync(0, still);
      crates.draw(drawChain(null));
    },
    /** k: 0 de dia, 1 de noite. */
    setNight(k) {
      dark = k;
      lamps.set(root.isEnabled() && dark > LAMP.from);
    },
    hide() {
      root.setEnabled(false);
      lamps.set(false);
      work = null;
    },
    /** Descarrega estas caixas. onStep(k): parte já fora do barco; onEnd: acabou. */
    unload(boxes, onStep, onEnd) {
      work = { time: 0, seconds: Math.max(5, Math.min(13, 4 + boxes * 0.12)), boxes, onStep, onEnd };
    },
    /** Acaba já. */
    skip() { if (work) work.time = Math.max(work.time, work.seconds); },
    /** Donde se vê a beira. */
    view(portrait) {
      return portrait
        ? { eye: [stern.x + 20, 6.2, stern.z - 7.6], aim: [stern.x + 6.4, 0.9, stern.z - 0.5] }
        : { eye: [stern.x + 15.5, 4.6, stern.z - 8.4], aim: [stern.x + 6.9, 0.5, stern.z + 0.4] };
    },
    update(dt) {
      if (!root.isEnabled()) return;
      clock += dt;
      if (!work) {
        drawChain(null);
        return;
      }
      work.time += dt;
      const k = clamp01(work.time / work.seconds);
      const beats = work.seconds / BEAT;
      const carried = drawChain(k < 1 ? work.time / BEAT : null, beats - CHAIN - 1);
      const landed = Math.round(clamp01((work.time / BEAT - CHAIN - 1) / (beats - CHAIN - 1)) * work.boxes);
      crates.draw([...Array.from({ length: Math.min(landed, along * deep * high) }, (_, i) => stacked(i)), ...carried]);
      work.onStep(k);
      if (k === 1) {
        const { onEnd } = work;
        work = null;
        onEnd();
      }
    },
  };
}
