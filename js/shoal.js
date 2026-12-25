// Cardume escondido: onde está, a que fundura anda e como é o fundo do mar. Muda de sítio em cada saída.

const RANGE = [210, 340];  // m, da boia de amarração
const SPREAD = 1.3;        // rad para cada lado do largo (oeste)
const APART = 120;         // m, no mínimo, do sítio da saída anterior
const RADIUS = 14;         // m: até aqui, a arte está em cima do peixe
const WANDER = 7;          // m que o cardume se mexe à volta do seu sítio
const DEPTH = [3.5, 12];   // m, do mais perto da superfície ao mais fundo
const SHORE_X = 46;

/** Fundura do mar em metros: cresce para o largo, com pedras e covas. */
export function seabedAt(x, z) {
  const slope = 2 + Math.max(0, SHORE_X - x) * 0.075;
  const bumps = 1.3 * Math.sin(x * 0.045 + z * 0.02) + 0.8 * Math.sin(z * 0.09 - x * 0.03) + 0.35 * Math.sin(x * 0.41 + z * 0.33);
  return Math.max(1.5, Math.min(27, slope + bumps * Math.min(1, slope / 12)));
}

/** from: de onde a arte sai. */
export function createShoal(from) {
  const home = { x: Infinity, z: Infinity };
  let time = 0;

  const shoal = {
    x: 0,
    z: 0,
    radius: RADIUS,
    cooldown: 0,  // para o mini-mapa, que o desenha como uma zona depois de encontrado
    depth: DEPTH[1],
    /** 0: peixe fundo; 1: à superfície. */
    shallow: 0,

    /** Vai para outro sítio, longe do anterior. */
    move() {
      let x, z;
      do {
        const angle = (Math.random() * 2 - 1) * SPREAD;
        const distance = RANGE[0] + Math.random() * (RANGE[1] - RANGE[0]);
        x = from.x - Math.cos(angle) * distance;
        z = from.z + Math.sin(angle) * distance;
      } while (Math.hypot(x - home.x, z - home.z) < APART);
      Object.assign(home, { x, z });
      shoal.update(0);
    },

    update(dt) {
      time += dt;
      shoal.x = home.x + WANDER * Math.sin(time * 0.05);
      shoal.z = home.z + WANDER * Math.sin(time * 0.037 + 1);
      shoal.shallow = 0.5 + 0.5 * Math.sin(time * 0.16);
      shoal.depth = DEPTH[1] + (DEPTH[0] - DEPTH[1]) * shoal.shallow;
    },
  };
  return shoal;
}
