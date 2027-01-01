// Cabos que se mexem: forma que um cabo toma entre dois pontos e malha que a acompanha.

/** Quanto descai, a meio, um cabo deste comprimento entre pontos a esta distância. Esticado: 0. */
export const sagOf = (distance, length) => Math.sqrt(Math.max(0, (3 * distance * (length - distance)) / 8));

/** Pontos de um cabo pendurado de from a to; surfaceAt(x, z) é onde ele pousa (água ou areia). */
export function hang(from, to, length, surfaceAt, steps = 20) {
  const sag = sagOf(BABYLON.Vector3.Distance(from, to), length);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const k = i / steps;
    const point = BABYLON.Vector3.Lerp(from, to, k);
    point.y -= 4 * sag * k * (1 - k);
    if (i > 0 && i < steps) point.y = Math.max(point.y, surfaceAt(point.x, point.z) + 0.03);
    return point;
  });
}

const PIECES = 20;       // troços do cabo mole: tantos como os de hang, que a malha é a mesma
const TURNS = 18;        // vezes que se acertam os comprimentos, em cada passo
const FALL = 9.81;       // m/s²
const LIFT = 9;          // por segundo: a água a levá-lo para cima
const WET = 3.2;         // por segundo: o que a água lhe trava o andar
const AIR = 0.6;         // e o ar
const CLEAR = 0.07;      // m entre o meio do cabo e a madeira de um casco
const LEAP = 3;          // m numa só imagem: mudou de sítio, não andou

/** Um cabo feito de troços ligados, com peso: faz barriga, cai na água e fica a boiar quando está mole, e estica quando puxa. */
export function createSlackRope() {
  const now = Array.from({ length: PIECES + 1 }, () => new BABYLON.Vector3());
  const old = now.map(() => new BABYLON.Vector3());
  const path = now.map(() => new BABYLON.Vector3());
  const spot = new BABYLON.Vector3();
  let laid = false;
  let time = 0;

  function lay(from, to, length, surfaceAt) {
    hang(from, to, length, surfaceAt, PIECES).forEach((point, i) => {
      now[i].copyFrom(point);
      old[i].copyFrom(point);
    });
    laid = true;
  }

  /** O cabo não entra na madeira: o que estiver dentro de um casco sai pelo lado mais perto. */
  function keepOut({ matrix, inverse, beamAt, stern, bow, rail }) {
    for (let i = 1; i < PIECES; i += 1) {
      const at = BABYLON.Vector3.TransformCoordinatesToRef(now[i], inverse, spot);
      if (at.y > rail || at.z < stern || at.z > bow) continue;
      const [side, back, fore] = [beamAt(at.z) + CLEAR - Math.abs(at.x), at.z - stern, bow - at.z];
      if (side <= 0) continue;
      if (side <= back && side <= fore) at.x += Math.sign(at.x || 1) * side;
      else at.z = back < fore ? stern : bow;
      BABYLON.Vector3.TransformCoordinatesToRef(at, matrix, now[i]);
    }
  }

  return {
    /** Recomeça do zero na próxima vez. */
    drop() { laid = false; },
    /** O cabo entre from e to. length: m de cabo; surfaceAt(x, z): a água; hum: m que ele vibra, quando vai esticado; hulls: os cascos de que se desvia, { matrix, inverse, beamAt(z), stern, bow, rail }, nas medidas de cada um. Devolve os pontos dele. */
    update(dt, from, to, length, surfaceAt, hum = 0, hulls = []) {
      if (!laid || BABYLON.Vector3.DistanceSquared(now[0], from) + BABYLON.Vector3.DistanceSquared(now[PIECES], to) > LEAP * LEAP) lay(from, to, length, surfaceAt);
      time += dt;
      const steps = Math.max(1, Math.ceil(dt * 60));
      const h = Math.max(1e-4, dt / steps);
      const piece = length / PIECES;
      const [a, b] = [now[0].clone(), now[PIECES].clone()];
      for (let s = 1; s <= steps; s += 1) {
        for (let i = 1; i < PIECES; i += 1) {
          const [p, q] = [now[i], old[i]];
          const water = surfaceAt(p.x, p.z) + 0.03;
          const wet = p.y < water;
          const keep = Math.exp(-(wet ? WET : AIR) * h);
          const [vx, vy, vz] = [(p.x - q.x) * keep, (p.y - q.y) * keep, (p.z - q.z) * keep];
          q.copyFrom(p);
          p.x += vx;
          p.z += vz;
          p.y += wet ? vy * 0.5 + (water - p.y) * Math.min(1, LIFT * h) : vy - FALL * h * h;
        }
        BABYLON.Vector3.LerpToRef(a, from, s / steps, now[0]);
        BABYLON.Vector3.LerpToRef(b, to, s / steps, now[PIECES]);
        for (let n = 0; n < TURNS; n += 1) {
          for (let i = 0; i < PIECES; i += 1) {
            const [p, q] = [now[i], now[i + 1]];
            const [dx, dy, dz] = [q.x - p.x, q.y - p.y, q.z - p.z];
            const far = Math.sqrt(dx * dx + dy * dy + dz * dz);
            if (far <= piece) continue; // um cabo puxa, não empurra
            const [free, other] = [i === 0 ? 0 : i === PIECES - 1 ? 1 : 0.5, i === 0 ? 1 : i === PIECES - 1 ? 0 : 0.5];
            const k = (far - piece) / far;
            p.x += dx * k * free;
            p.y += dy * k * free;
            p.z += dz * k * free;
            q.x -= dx * k * other;
            q.y -= dy * k * other;
            q.z -= dz * k * other;
          }
          if (n % 3 === 2) hulls.forEach(keepOut);
        }
      }
      old[0].copyFrom(now[0]);
      old[PIECES].copyFrom(now[PIECES]);
      now.forEach((p, i) => {
        const swell = hum * Math.sin((Math.PI * i) / PIECES);
        path[i].set(p.x + 0.6 * swell * Math.sin(time * 31 + i), p.y + swell * Math.sin(time * 37 + 0.7 * i), p.z);
      });
      return path;
    },
  };
}

/** Cabo redesenhado com draw(pontos), sempre com o mesmo número de pontos. */
export function createRope(scene, material, radius) {
  let mesh = null;
  return {
    show(on) { mesh?.setEnabled(on); },
    /** thick: m de raio, se não for o de sempre. */
    draw(path, thick = radius) {
      const shape = { path, radius: thick, tessellation: 7 };
      if (mesh) {
        BABYLON.MeshBuilder.CreateTube('rope', { ...shape, instance: mesh });
        return;
      }
      mesh = BABYLON.MeshBuilder.CreateTube('rope', { ...shape, updatable: true }, scene);
      mesh.material = material;
      mesh.isPickable = false;
      mesh.alwaysSelectAsActiveMesh = true;
    },
  };
}
