// Cascos a tocarem-se: onde, com que força, e para que lado cada um vai. Cada casco é uma tira comprida de pontas redondas. Só contas, sem 3D. Rumo 0 = +z, a crescer para +x.

// ===== VALORES PARA AFINAR =====
/** ressalta: parte da pancada que volta; roca: quanto o raspar trava; roda: o que uma pancada na ponta faz virar; folga: m que ficam entre os cascos; separa: parte do que entraram que se desfaz por imagem, e mais: m/s com que se afastam devagar, só encostados. */
export const CHOQUE = { ressalta: 0.22, roca: 0.16, roda: 0.55, folga: 0.04, separa: 1, mais: 0.22 };
// ===============================

const clamp = (n, low, high) => Math.max(low, Math.min(high, n));

/** O meio de cada casco, de ponta redonda a ponta redonda. */
const spine = ({ x, z, heading, half, beam }) => {
  const long = Math.max(0, half - beam);
  return { x, z, dx: Math.sin(heading) * long, dz: Math.cos(heading) * long };
};
const nearOn = (s, px, pz) => {
  const length = s.dx * s.dx + s.dz * s.dz;
  return length ? clamp(((px - s.x) * s.dx + (pz - s.z) * s.dz) / length, -1, 1) : 0;
};

/** O ponto mais chegado entre dois cascos: { nx, nz, gap, x, z }. n vai de a para b; gap: m entre eles, abaixo de 0 quando se tocam; x, z: onde. */
export function between(a, b) {
  const [s, t] = [spine(a), spine(b)];
  let best = null;
  const look = (u, v) => {
    const [ax, az, bx, bz] = [s.x + s.dx * u, s.z + s.dz * u, t.x + t.dx * v, t.z + t.dz * v];
    const far = Math.hypot(bx - ax, bz - az);
    if (!best || far < best.far) best = { far, ax, az, bx, bz };
  };
  // As pontas de um contra o outro; e, se se cruzam, o cruzamento.
  for (const u of [-1, 1]) look(u, nearOn(t, s.x + s.dx * u, s.z + s.dz * u));
  for (const v of [-1, 1]) look(nearOn(s, t.x + t.dx * v, t.z + t.dz * v), v);
  const cross = s.dx * t.dz - s.dz * t.dx;
  let crossed = false;
  if (Math.abs(cross) > 1e-6) {
    const [ox, oz] = [t.x - s.x, t.z - s.z];
    const [u, v] = [(ox * t.dz - oz * t.dx) / cross, (ox * s.dz - oz * s.dx) / cross];
    crossed = Math.abs(u) <= 1 && Math.abs(v) <= 1;
  }
  let [nx, nz] = [best.bx - best.ax, best.bz - best.az];
  let far = best.far;
  if (crossed || far < 1e-4) { // um por cima do outro: afastam-se pelos meios
    [nx, nz] = crossed ? [-nx, -nz] : [t.x - s.x, t.z - s.z];
    const size = Math.hypot(nx, nz);
    if (size < 1e-6) [nx, nz] = [1, 0];
    else [nx, nz] = [nx / size, nz / size];
    far = crossed ? -best.far : 0;
  } else [nx, nz] = [nx / far, nz / far];
  return { nx, nz, gap: far - a.beam - b.beam, x: best.ax + nx * a.beam, z: best.az + nz * a.beam };
}

/** Velocidade do casco neste ponto. */
const speedAt = ({ x, z, vx = 0, vz = 0, spin = 0 }, px, pz) => [vx + spin * (pz - z), vz - spin * (px - x)];

/**
 * Trata de um par. body: { x, z, heading, half, beam, mass (t), vx, vz, spin, fixed }.
 * Devolve null se não se tocam; senão { x, z, nx, nz, closing, sliding, a, b }: closing, m/s a que iam um contra o outro; sliding, m/s a que um raspa no outro;
 * a e b, o que muda em cada um: { dx, dz } em m, { vx, vz } em m/s e spin em rad/s.
 */
export function collide(a, b) {
  const reach = a.half + b.half + CHOQUE.folga;
  if ((a.x - b.x) ** 2 + (a.z - b.z) ** 2 > reach * reach) return null;
  const touch = between(a, b);
  const over = CHOQUE.folga - touch.gap;
  if (over <= 0) return null;
  const { nx, nz, x, z } = touch;
  const [wa, wb] = [a.fixed ? 0 : 1 / a.mass, b.fixed ? 0 : 1 / b.mass];
  const share = wa + wb || 1;
  const [ax, az] = speedAt(a, x, z);
  const [bx, bz] = speedAt(b, x, z);
  const closing = (ax - bx) * nx + (az - bz) * nz;
  const [tx, tz] = [-nz, nx];
  const sliding = (ax - bx) * tx + (az - bz) * tz;
  // O braço da pancada: na ponta, a maior parte vai para rodar o casco.
  const lever = (body) => (x - body.x) * nz - (z - body.z) * nx;
  const arm = (body) => (lever(body) / body.half) ** 2;
  const give = wa * (1 + 1.5 * arm(a)) + wb * (1 + 1.5 * arm(b)) || 1;
  const hit = closing > 0 ? ((1 + (closing > 0.6 ? CHOQUE.ressalta : 0)) * closing) / give : 0;
  const rub = clamp(sliding / share, -CHOQUE.roca * hit, CHOQUE.roca * hit);
  const part = CHOQUE.mais * clamp(over * 4, 0, 1);
  const change = (body, w, way) => {
    const [fx, fz] = [-way * (nx * hit + tx * rub), -way * (nz * hit + tz * rub)];
    const turn = ((z - body.z) * fx - (x - body.x) * fz) * w;
    return {
      dx: (-way * nx * over * CHOQUE.separa * w) / share, dz: (-way * nz * over * CHOQUE.separa * w) / share,
      vx: fx * w - (way * nx * part * w) / share, vz: fz * w - (way * nz * part * w) / share,
      spin: (CHOQUE.roda * 3 * turn) / (body.half * body.half),
    };
  };
  return { x, z, nx, nz, closing, sliding: Math.abs(sliding), over, a: change(a, wa, 1), b: change(b, wb, -1) };
}
