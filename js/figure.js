// O corpo das pessoas: cabeça, tronco, membros, mãos e botas, com a roupa. Só formas e cores, nas medidas de crew.js, que é quem lhes
// dá a posição. Cada peça é feita por anéis de pontos, e a cor, com as dobras do pano mais escuras, vai em cada vértice.

const BOOTS = '#1b1d20';
const { PI, sin, cos, abs, sign, max, min } = Math;
const TURN = PI * 2;

// Pequenas diferenças entre homens: tom de pele, corpo e barba. Escolhem-se pela roupa, para cada um sair sempre igual.
const LOOKS = [
  { tone: 1, girth: 1, beard: null },
  { tone: 0.82, girth: 1.07, beard: '#16110f' },
  { tone: 1.16, girth: 0.95, beard: null },
  { tone: 0.92, girth: 1.03, beard: '#1c1512' },
  { tone: 1.07, girth: 1.1, beard: '#8b8782' },
];
export function lookOf({ jacket, trousers, hat, look }) {
  if (look !== undefined) return LOOKS[look];
  let sum = 0;
  for (const letter of jacket + trousers + hat) sum = (sum * 31 + letter.charCodeAt(0)) % 9973;
  return LOOKS[sum % LOOKS.length];
}

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const mix = (a, b, k) => a.map((n, i) => n + (b[i] - n) * k);
const bell = (x, middle, width) => Math.exp(-(((x - middle) / width) ** 2));

/** Peças que no fim ficam numa só malha. simple: menos pontos, para quem vai em grupo. */
export function createSculptor(scene, simple = false) {
  const [positions, normals, colors, indices] = [[], [], [], []];

  /**
   * Volume por anéis, todos com os mesmos pontos. open: folha que não dá a volta. paint: cor de cada ponto (x, y, z), ou uma só.
   */
  function skin(rings, paint, { open = false, capped = true } = {}) {
    const around = rings[0].length;
    const points = rings.flat();
    const faces = [];
    const quad = (a, b, c, d) => faces.push(a, b, c, b, d, c);
    for (let r = 0; r < rings.length - 1; r++) {
      for (let i = 0; i < (open ? around - 1 : around); i++) {
        const next = (i + 1) % around;
        quad(r * around + i, r * around + next, (r + 1) * around + i, (r + 1) * around + next);
      }
    }
    if (!open && capped) {
      [0, rings.length - 1].forEach((r, end) => {
        const middle = rings[r].reduce((sum, p) => sum.map((n, i) => n + p[i] / around), [0, 0, 0]);
        const at = points.push(middle) - 1;
        for (let i = 0; i < around; i++) {
          const [a, b] = [r * around + i, r * around + ((i + 1) % around)];
          faces.push(...(end ? [a, b, at] : [b, a, at]));
        }
      });
    }
    const flat = points.flat();
    const lit = [];
    BABYLON.VertexData.ComputeNormals(flat, faces, lit);
    // De que lado é fora: o que aponta para longe do meio (nas folhas, para longe do eixo do corpo).
    const centre = open ? [0, 0, 0] : points.reduce((sum, p) => sum.map((n, i) => n + p[i] / points.length), [0, 0, 0]);
    let out = 0;
    points.forEach((p, i) => { for (const n of open ? [0, 2] : [0, 1, 2]) out += (p[n] - centre[n]) * lit[i * 3 + n]; });
    if (out < 0) {
      for (let i = 0; i < faces.length; i += 3) [faces[i], faces[i + 1]] = [faces[i + 1], faces[i]];
      for (let i = 0; i < lit.length; i++) lit[i] = -lit[i];
    }
    const first = positions.length / 3;
    for (const n of flat) positions.push(n);
    for (const n of lit) normals.push(n);
    for (const n of faces) indices.push(n + first);
    const single = typeof paint === 'function' ? null : typeof paint === 'string' ? rgb(paint) : paint;
    for (const p of points) colors.push(...(single ?? paint(...p)), 1);
  }

  return {
    simple,
    skin,
    ball(paint, [w, h, d], [x, y, z], fine = simple ? 5 : 8) {
      const rows = max(3, Math.round(fine * 0.6));
      skin(Array.from({ length: rows }, (_, r) => {
        const up = -PI / 2 + ((r + 0.5) / rows) * PI;
        return Array.from({ length: fine }, (_, i) => [x + (w / 2) * cos(up) * cos((i / fine) * TURN), y + (h / 2) * sin(up), z + (d / 2) * cos(up) * sin((i / fine) * TURN)]);
      }), paint);
    },
    tube(paint, path, radii, around = simple ? 4 : 6) {
      const at = path.map((p) => new BABYLON.Vector3(...p));
      let side = null;
      skin(at.map((p, r) => {
        const along = at[min(r + 1, at.length - 1)].subtract(at[max(r - 1, 0)]).normalize();
        side = (side ?? (abs(along.y) > 0.9 ? new BABYLON.Vector3(1, 0, 0) : new BABYLON.Vector3(0, 1, 0)));
        side = side.subtract(along.scale(BABYLON.Vector3.Dot(side, along))).normalize();
        const up = BABYLON.Vector3.Cross(along, side);
        return Array.from({ length: around }, (_, i) => {
          const [a, b] = [cos((i / around) * TURN) * radii[r], sin((i / around) * TURN) * radii[r]];
          return [p.x + side.x * a + up.x * b, p.y + side.y * a + up.y * b, p.z + side.z * a + up.z * b];
        });
      }), paint);
    },
    finish(name) {
      const mesh = new BABYLON.Mesh(name, scene);
      const data = new BABYLON.VertexData();
      Object.assign(data, { positions, normals, colors, indices });
      data.applyToMesh(mesh);
      return mesh;
    },
  };
}

/** Medidas a uma altura, entre fatias: [altura, ...medidas]. */
function between(slices, y) {
  let i = 0;
  while (i < slices.length - 2 && y > slices[i + 1][0]) i++;
  const [a, b] = [slices[i], slices[i + 1]];
  const k = max(0, min(1, (y - a[0]) / (b[0] - a[0])));
  const soft = k * k * (3 - 2 * k) * 0.5 + k * 0.5;
  return a.slice(1).map((n, c) => n + (b[c + 1] - n) * soft);
}

/* ---------- Tronco ---------- */

// Altura a partir das ancas, meia-largura, para a frente e para trás.
const COAT = [[-0.075, 0.2, 0.15, 0.158], [0.02, 0.192, 0.142, 0.146], [0.13, 0.176, 0.131, 0.124], [0.3, 0.198, 0.146, 0.13], [0.4, 0.214, 0.136, 0.132], [0.46, 0.214, 0.108, 0.116], [0.492, 0.178, 0.09, 0.102], [0.515, 0.118, 0.076, 0.09], [0.535, 0.078, 0.068, 0.078], [0.55, 0.066, 0.064, 0.07]];
const SHIRT = [[-0.02, 0.178, 0.132, 0.142], [0.13, 0.164, 0.122, 0.116], [0.3, 0.19, 0.138, 0.122], [0.4, 0.207, 0.129, 0.126], [0.46, 0.207, 0.103, 0.11], [0.492, 0.17, 0.085, 0.097], [0.515, 0.112, 0.072, 0.085], [0.535, 0.074, 0.064, 0.074], [0.548, 0.062, 0.06, 0.066]];
const SEAT = [[-0.13, 0.1, 0.07, 0.09], [-0.09, 0.168, 0.115, 0.14], [0, 0.182, 0.134, 0.15], [0.14, 0.17, 0.128, 0.122]];

const FRONT = PI / 2; // ângulo da frente do corpo: +z

/** Ponto do tronco à altura y; o corte é entre a elipse e a caixa, como um peito. out: m por fora do pano. */
function around(slices, y, angle, girth, out = 0) {
  const [w, fore, aft] = between(slices, y);
  const [c, s] = [cos(angle), sin(angle)];
  const deep = (s > 0 ? fore : aft) * girth + out;
  return [sign(c) * abs(c) ** 0.85 * (w * girth + out), y, sign(s) * abs(s) ** 0.9 * deep];
}

/** Dobras do pano: -1 a 1. Mais na cintura e debaixo dos braços. */
const creaseAt = (angle, y) => (0.35 + 0.65 * bell(y, 0.08, 0.1)) * sin(26 * y + 2.2 * sin(2 * angle + 0.6)) * (0.6 + 0.4 * sin(3 * angle));

function wrap(shop, slices, hex, girth, { rows, out = 0, from = slices[0][0], to = slices.at(-1)[0], loose = 0.004 }) {
  const color = rgb(hex);
  const count = shop.simple ? 14 : 24;
  shop.skin(Array.from({ length: rows }, (_, r) => {
    const y = from + ((to - from) * r) / (rows - 1);
    return Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * TURN;
      return around(slices, y, angle, girth, out + loose * creaseAt(angle, y));
    });
  }), (x, y, z) => {
    const angle = Math.atan2(z, x);
    const under = 0.2 * bell(y, 0.34, 0.07) * bell(abs(cos(angle)), 1, 0.22); // sombra debaixo do braço
    const hem = 0.14 * bell(y, from, 0.025);
    return color.map((n) => n * (1.02 + 0.08 * creaseAt(angle, y) - under - hem));
  });
}

/** Folha por cima do tronco: de y a y, com meia-abertura (rad) em cada altura, à volta de middle. */
function patch(shop, slices, hex, girth, middle, rows, out, columns = shop.simple ? 5 : 8) {
  shop.skin(rows.map(([y, half]) => Array.from({ length: columns }, (_, i) => around(slices, y, middle + half * ((2 * i) / (columns - 1) - 1), girth, out))), hex, { open: true });
}

/** Tronco com a cabeça. outfit: as cores e a roupa de crew.js. */
export function sewTorso(scene, outfit) {
  const { jacket, trousers, bib, hood, simple } = outfit;
  const { girth } = lookOf(outfit);
  const shop = createSculptor(scene, simple);
  const slices = bib || outfit.shortSleeves ? SHIRT : COAT;
  const dark = (hex, k) => rgb(hex).map((n) => n * k);
  wrap(shop, SEAT, trousers, girth, { rows: simple ? 4 : 6 });
  wrap(shop, slices, jacket, girth, { rows: simple ? 10 : 18 });
  if (bib) {
    // Jardineiras: calça até à cintura, peitilho à frente, costas mais baixas e as duas alças.
    wrap(shop, SHIRT, trousers, girth, { rows: simple ? 3 : 5, from: -0.035, to: 0.14, out: 0.013, loose: 0.001 });
    patch(shop, SHIRT, trousers, girth, FRONT, [[0.12, 1.25], [0.2, 0.95], [0.3, 0.72], [0.36, 0.66]], 0.012);
    patch(shop, SHIRT, trousers, girth, -FRONT, [[0.12, 1.2], [0.2, 0.7], [0.27, 0.42]], 0.012);
    if (!simple) patch(shop, SHIRT, dark(trousers, 0.82), girth, FRONT, [[0.22, 0.36], [0.31, 0.33]], 0.016, 5); // bolso
    for (const side of [-1, 1]) {
      const at = (y, x, front) => around(SHIRT, y, front * Math.acos((min(1, x / (between(SHIRT, y)[0] * girth))) ** (1 / 0.85)), girth, 0.01);
      const over = [[0.345, 0.092, 1], [0.41, 0.1, 1], [0.46, 0.106, 1], [0.492, 0.108, 1], [0.512, 0.108, 0], [0.494, 0.106, -1], [0.45, 0.098, -1], [0.36, 0.078, -1], [0.26, 0.05, -1]]
        .map(([y, x, front]) => at(y, x, front)).map(([x, y, z]) => [x * side, y, z]);
      shop.tube(dark(trousers, 0.88), over, Array(over.length).fill(0.017));
      shop.ball('#c9ccd0', [0.026, 0.026, 0.014], over[0], 5); // fivela
    }
  } else if (!outfit.shortSleeves) {
    // Casaco: tira do fecho e bolsos.
    patch(shop, slices, dark(jacket, 0.8), girth, FRONT, Array.from({ length: 9 }, (_, i) => [-0.07 + i * 0.0725, i > 6 ? 0.13 : 0.1]), 0.009, 3);
    if (!simple) for (const side of [-1, 1]) patch(shop, slices, dark(jacket, 0.86), girth, FRONT + side * 0.68, [[0, 0.27], [0.1, 0.27]], 0.008, 4);
  }
  // Gola, e o capuz caído nas costas dos impermeáveis.
  const ring = Array.from({ length: simple ? 9 : 15 }, (_, i) => {
    const angle = FRONT + 0.25 + ((TURN - 0.5) * i) / ((simple ? 9 : 15) - 1);
    return [cos(angle) * 0.064, 0.548 + 0.012 * -sin(angle), sin(angle) * 0.066];
  });
  shop.tube(dark(jacket, 0.92), ring, Array(ring.length).fill(hood ? 0.019 : 0.013));
  if (hood) shop.ball(dark(jacket, 0.9), [0.21, 0.13, 0.1], [0, 0.48, -0.115], simple ? 7 : 12);
  sculptHead(shop, outfit);
  return shop.finish('crew-torso');
}

/* ---------- Cabeça ---------- */

// Altura, meia-largura, para a frente e para trás, à volta de z = 0,008.
const HEAD = [[0.583, 0.022, 0.052, 0.01], [0.592, 0.038, 0.073, 0.03], [0.612, 0.054, 0.083, 0.056], [0.64, 0.063, 0.086, 0.074], [0.672, 0.071, 0.087, 0.088], [0.7, 0.076, 0.088, 0.097], [0.728, 0.077, 0.087, 0.101], [0.752, 0.078, 0.092, 0.102], [0.785, 0.077, 0.088, 0.099], [0.82, 0.066, 0.072, 0.084], [0.845, 0.042, 0.045, 0.056]];

function sculptHead(shop, outfit) {
  const { simple, hat, brim } = outfit;
  const { tone, beard } = lookOf(outfit);
  const skin = rgb(outfit.skin).map((n) => min(1, n * tone * 1.32));
  const deep = mix(skin, rgb('#2a1410'), 0.4);
  const count = simple ? 14 : 24;
  shop.skin([[0.5, 0.062, 0.05, 0.066], [0.56, 0.054, 0.047, 0.062], [0.63, 0.052, 0.046, 0.066]].map(([y, w, fore, aft]) => Array.from({ length: simple ? 8 : 12 }, (_, i) => {
    const angle = (i / (simple ? 8 : 12)) * TURN;
    return [cos(angle) * w, y, sin(angle) * (sin(angle) > 0 ? fore : aft)];
  })), mix(skin, deep, 0.35));

  const levels = simple ? HEAD.filter((_, i) => i !== 1 && i !== 5) : HEAD;
  shop.skin(levels.map(([y, w, fore, aft]) => Array.from({ length: count }, (_, i) => {
    // Mais pontos à frente, onde está a cara.
    const even = (i / count) * TURN;
    const angle = even + 0.35 * cos(even);
    const [c, s] = [cos(angle), sin(angle)];
    const off = abs(angle - FRONT); // rad da linha do nariz
    let push = 0;
    if (s > 0) {
      push += 0.005 * bell(off, 0, 0.3) * bell(y, 0.598, 0.014);  // queixo
      push += 0.006 * bell(off, 0.78, 0.25) * bell(y, 0.69, 0.02); // maçãs do rosto
      push -= 0.009 * bell(off, 0.4, 0.2) * bell(y, 0.724, 0.014); // covas dos olhos
      push += 0.004 * bell(off, 0.35, 0.4) * bell(y, 0.752, 0.012); // testa
    }
    return [c * (w + push), y, 0.008 + s * ((s > 0 ? fore : aft) + push)];
  })), (x, y, z) => {
    const face = z > 0.0 ? 1 : 0;
    if (beard && face && y < 0.668) return mix(skin, rgb(beard), 0.72 * min(1, (0.672 - y) / 0.02));
    if (!face && y > 0.66) return mix(skin, rgb(beard === '#8b8782' ? beard : '#171210'), 0.75); // cabelo rapado, atrás
    return mix(skin, deep, 0.3 * bell(y, 0.6, 0.02) + 0.35 * face * bell(abs(x), 0.032, 0.014) * bell(y, 0.724, 0.012));
  });

  // Nariz: cana, ponta e abas.
  shop.tube(skin, [[0, 0.742, 0.09], [0, 0.72, 0.099], [0, 0.694, 0.109], [0, 0.683, 0.098]], [0.007, 0.0095, 0.014, 0.01], simple ? 5 : 8);
  for (const side of [-1, 1]) {
    shop.ball(mix(skin, deep, 0.15), [0.019, 0.015, 0.022], [side * 0.0135, 0.687, 0.099], simple ? 5 : 7);
    shop.ball('#e9e2d8', [0.028, 0.0145, 0.014], [side * 0.031, 0.7235, 0.083], simple ? 5 : 8);
    shop.ball('#1a100c', [0.0125, 0.0135, 0.007], [side * 0.0305, 0.723, 0.0885], simple ? 5 : 8);
    shop.tube(mix(skin, deep, 0.3), [[side * 0.015, 0.7275, 0.087], [side * 0.031, 0.733, 0.089], [side * 0.048, 0.7275, 0.077]], [0.0035, 0.0052, 0.0035]); // pálpebra
    shop.tube('#130d0b', [[side * 0.015, 0.7455, 0.095], [side * 0.033, 0.749, 0.093], [side * 0.053, 0.7425, 0.077]], [0.003, 0.0042, 0.002]); // sobrancelha
    shop.ball(mix(skin, deep, 0.2), [0.02, 0.056, 0.036], [side * 0.079, 0.704, -0.006], simple ? 5 : 8);
  }
  // Lábios e, com barba, bigode.
  const lip = mix(skin, rgb('#6e2f2a'), 0.45);
  shop.ball(mix(lip, deep, 0.35), [0.048, 0.0095, 0.018], [0, 0.6565, 0.089], simple ? 6 : 9);
  shop.ball(lip, [0.043, 0.0115, 0.02], [0, 0.6475, 0.087], simple ? 6 : 9);
  if (beard) shop.tube(mix(skin, rgb(beard), 0.85), [[-0.031, 0.661, 0.08], [-0.013, 0.6675, 0.093], [0.013, 0.6675, 0.093], [0.031, 0.661, 0.08]], [0.004, 0.0065, 0.0065, 0.004]);

  sewHat(shop, hat, brim);
}

/** Gorro de malha com a dobra; com brim, chapéu de aba, para quem está na praia a comprar. */
function sewHat(shop, hex, brim) {
  const color = rgb(hex);
  const count = shop.simple ? 14 : 28;
  const ring = (y, w, d, z, rib = 0) => Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * TURN;
    const out = rib * (i % 2 ? 1 : -1);
    return [cos(angle) * (w + out), y, z + sin(angle) * (d + out)];
  });
  const knit = (low) => (x, y) => color.map((n) => n * (0.86 + 0.16 * min(1, max(0, (y - low) / 0.06))));
  if (brim) {
    shop.skin([ring(0.772, 0.083, 0.104, 0.004), ring(0.768, 0.15, 0.175, 0.006), ring(0.774, 0.152, 0.177, 0.006), ring(0.784, 0.086, 0.107, 0.004), ring(0.85, 0.076, 0.094, 0.002), ring(0.878, 0.062, 0.08, 0), ring(0.876, 0.02, 0.026, 0)], knit(0.77));
    shop.skin([ring(0.783, 0.087, 0.108, 0.004), ring(0.803, 0.085, 0.106, 0.004)], color.map((n) => n * 0.45), { capped: false });
    return;
  }
  const rib = shop.simple ? 0 : 0.0012;
  shop.skin([ring(0.79, 0.084, 0.103, 0.002), ring(0.82, 0.079, 0.097, 0), ring(0.85, 0.066, 0.083, -0.004), ring(0.875, 0.043, 0.056, -0.008), ring(0.886, 0.014, 0.02, -0.01)], knit(0.8));
  shop.skin([ring(0.754, 0.083, 0.102, 0.004), ring(0.752, 0.089, 0.109, 0.004, rib), ring(0.772, 0.0915, 0.1115, 0.004, rib), ring(0.796, 0.0895, 0.109, 0.003, rib), ring(0.8, 0.083, 0.102, 0.002)], color.map((n) => n * 0.93), { capped: false });
}

/* ---------- Membros ---------- */

/** Troço de um membro ao longo de +y, de pontas redondas. swell: quanto engrossa a meio; folds: m das dobras junto às pontas. */
function limb(shop, paint, length, [from, to], { swell = 0, folds = 0, start = 0 } = {}) {
  const count = shop.simple ? 7 : 12;
  const rows = [];
  const steps = shop.simple ? 5 : 11;
  if (!start) rows.push([-0.92 * from, 0.4 * from], [-0.55 * from, 0.84 * from]);
  for (let i = 0; i <= steps; i++) {
    const k = i / steps;
    const near = bell(k, 0, 0.22) + bell(k, 1, 0.25);
    rows.push([start + (length - start) * k, from + (to - from) * k + swell * sin(PI * k) + folds * near * sin(i * 2.6)]);
  }
  rows.push([length + 0.55 * to, 0.84 * to], [length + 0.92 * to, 0.4 * to]);
  const color = typeof paint === 'string' ? rgb(paint) : paint;
  shop.skin(rows.map(([y, r]) => Array.from({ length: count }, (_, i) => [cos((i / count) * TURN) * r, y, sin((i / count) * TURN) * r])), (x, y) => {
    const k = y / length;
    return color.map((n) => n * (1 - (folds ? 0.12 : 0) * (bell(k, 0, 0.12) + bell(k, 1, 0.12))));
  });
}

/** Braço ou antebraço. hand: cor da pele, se leva a mão; sleeve: manga curta por cima. */
export function sewArm(scene, { hex, length, radii, hand = null, sleeve = null, simple = false }) {
  const shop = createSculptor(scene, simple);
  const cloth = !sleeve && hex !== hand;
  limb(shop, hex, hand && cloth ? length - 0.035 : length, radii, { swell: cloth ? 0.003 : 0.006, folds: cloth ? 0.0035 : 0 });
  if (sleeve) limb(shop, sleeve, length * 0.55, [radii[0] + 0.009, radii[0] + 0.011], { folds: 0.003 });
  if (hand) {
    const [r, y] = [radii[1], length];
    if (cloth) {
      const cuff = rgb(hex).map((n) => n * 0.85);
      shop.tube(cuff, [[0, y - 0.06, 0], [0, y - 0.02, 0]], [r + 0.007, r + 0.009], simple ? 7 : 12);
      shop.tube(hand, [[0, y - 0.03, 0], [0, y + 0.005, 0]], [0.026, 0.027], simple ? 6 : 10);
    }
    sculptHand(shop, rgb(hand), y);
  }
  return shop.finish('crew-limb');
}

/** Mão meio fechada, a agarrar: palma, dedos dobrados para dentro e polegar. */
function sculptHand(shop, skin, y) {
  const palm = skin.map((n) => min(1, n * 1.12));
  shop.ball(palm, [0.074, 0.088, 0.044], [0, y + 0.022, -0.002], shop.simple ? 7 : 10);
  if (shop.simple) shop.ball(palm, [0.07, 0.046, 0.05], [0, y + 0.052, 0.018], 7);
  else {
    for (let i = 0; i < 4; i++) {
      const x = -0.0275 + i * 0.0183;
      const tall = i === 0 || i === 3 ? 0.006 : 0;
      shop.tube(palm, [[x, y + 0.036, -0.008], [x, y + 0.071 - tall, 0.002], [x, y + 0.068 - tall, 0.027], [x, y + 0.045, 0.034]], [0.0095, 0.01, 0.0092, 0.007], 6);
    }
  }
  shop.tube(palm, [[0.026, y, 0.004], [0.043, y + 0.024, 0.016], [0.034, y + 0.047, 0.031]], [0.012, 0.0115, 0.008]);
}

/** Coxa. */
export function sewThigh(scene, { hex, length, simple }) {
  const shop = createSculptor(scene, simple);
  limb(shop, hex, length, [0.094, 0.077], { folds: 0.003 });
  return shop.finish('crew-limb');
}

/** Canela, com a calça metida no cano da galocha. */
export function sewShin(scene, { hex, length, simple }) {
  const shop = createSculptor(scene, simple);
  const rim = length * 0.42;
  limb(shop, hex, rim + 0.04, [0.069, 0.07], { swell: 0.005, folds: 0.002 });
  const count = simple ? 8 : 14;
  const boot = rgb(BOOTS);
  shop.skin([[rim, 0.068], [rim - 0.004, 0.08], [rim + 0.018, 0.081], [rim + 0.022, 0.077], [length * 0.66, 0.074], [length * 0.86, 0.06], [length, 0.058], [length + 0.045, 0.04]].map(([y, r]) => Array.from({ length: count }, (_, i) => [cos((i / count) * TURN) * r, y, sin((i / count) * TURN) * r])), (x, y) => boot.map((n) => n * (y < rim + 0.02 ? 1.7 : 1.1)));
  return shop.finish('crew-limb');
}

/** Pé da galocha: salto, peito do pé e biqueira redonda, com sola mais clara. Origem no tornozelo. */
export function sewBoot(scene, { simple }) {
  const shop = createSculptor(scene, simple);
  const GROUND = -0.083;
  const count = simple ? 8 : 14;
  // Comprido do calcanhar à ponta: z, meia-largura e topo.
  const cuts = [[-0.079, 0.026, -0.035], [-0.068, 0.043, 0.02], [-0.03, 0.05, 0.05], [0.025, 0.05, 0.035], [0.08, 0.052, -0.003], [0.13, 0.054, -0.022], [0.168, 0.044, -0.034], [0.186, 0.022, -0.05]];
  const boot = rgb(BOOTS);
  shop.skin(cuts.map(([z, w, top]) => Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * TURN;
    const middle = (top + GROUND) / 2;
    const up = sin(angle);
    return [cos(angle) * w * (up < 0 ? abs(cos(angle)) ** -0.35 || 1 : 1), max(GROUND, middle + up * (top - GROUND) * 0.58), z];
  })), (x, y) => (y < GROUND + 0.012 ? [0.3, 0.29, 0.27] : boot));
  return shop.finish('crew-boot');
}
