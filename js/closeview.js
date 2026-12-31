// A vista do fecho e da alagem: a rede e a arte enchem o ecrã, sempre ao meio, e a câmara chega-se a elas à medida que a rede encolhe.
// Não há distâncias escritas: em cada imagem procura-se o sítio mais perto donde cabe tudo no espaço livre entre os painéis.

// ===== VALORES PARA AFINAR =====
/** O que a rede e a arte podem ocupar, do meio do ecrã até à borda (1): para os lados, para cima e para baixo, onde estão os painéis. */
export const ESPACO = { lado: 0.72, cima: 0.92, baixo: 0.72 };
/** Rad acima da água: com o cerco inteiro e com a rede já em saco. Nunca a pique, para se ver a altura da arte e a rede a sair da água. */
export const INCLINA = { longe: 0.64, perto: 0.72 };
/** Rad a que a câmara olha para bombordo da proa: vem de trás, por estibordo. */
export const LADO = { longe: 0.95, perto: 0.62 };
/** m da arte à ponta mais afastada da rede: com o cerco inteiro e em saco. */
export const TAMANHO = { longe: 90, perto: 9 };
export const ABRE = 0.9;    // rad que a vista abarca de alto
const PRESSA = 1.6;         // por segundo, a câmara a chegar lá
// ===============================

/** A arte, para caber toda: da popa à proa, com gente de pé e quase todo o mastro. */
const HULL = [[-1.4, 0.3, -4.4], [1.4, 0.3, -4.4], [-1.4, 1.9, -4], [1.4, 1.9, -4], [-1.4, 0.3, 1.5], [1.4, 0.3, 1.5], [0, 1.9, 4.6], [0, 3.4, 2]];

const clamp01 = (n) => Math.max(0, Math.min(1, n));
const mix = (a, b, k) => a + (b - a) * k;

/** O sítio mais perto donde se veem todos os pontos dentro do espaço, com eles ao meio. yaw: rumo para onde se olha; tilt: rad abaixo do horizonte; aspect: largura por altura. */
export function fit(points, { yaw, tilt, fov, aspect, space }) {
  const [sy, cy, st, ct] = [Math.sin(yaw), Math.cos(yaw), Math.sin(tilt), Math.cos(tilt)];
  const [f, r, u] = [[sy * ct, -st, cy * ct], [cy, 0, -sy], [sy * st, ct, cy * st]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const tall = Math.tan(fov / 2);
  const [side, top, low] = [tall * aspect * space.lado, tall * space.cima, tall * space.baixo];
  const most = [-Infinity, -Infinity, -Infinity, -Infinity]; // direita, esquerda, cima e baixo: o ponto que mais aperta de cada lado
  for (const p of points) {
    const [pf, pr, pu] = [dot(p, f), dot(p, r), dot(p, u)];
    [pr - side * pf, -pr - side * pf, pu - top * pf, -pu - low * pf].forEach((n, i) => { if (n > most[i]) most[i] = n; });
  }
  const ahead = Math.min(-(most[0] + most[1]) / (2 * side), -(most[2] + most[3]) / (top + low));
  const across = (most[0] - most[1]) / 2;
  const up = (most[2] + top * ahead - most[3] - low * ahead) / 2;
  const eye = [0, 1, 2].map((i) => f[i] * ahead + r[i] * across + u[i] * up);
  const away = Math.max(4, eye[1] / st); // até à água, em frente
  return { eye, aim: eye.map((n, i) => n + f[i] * away) };
}

export function createCloseView({ scene, boat, seine }) {
  const view = {
    /** Quanto da rede ainda está largada, de 0 (em saco) a 1 (o cerco inteiro): com ela longe, a arte e as boias desenham-se maiores. */
    get wide() {
      const reach = seine.outline.reduce((far, { x, z }) => Math.max(far, Math.hypot(x - boat.position.x, z - boat.position.z)), 0);
      return clamp01((reach - TAMANHO.perto) / (TAMANHO.longe - TAMANHO.perto));
    },
    /** Donde a câmara vê. */
    look() {
      const { position, heading, grow } = boat;
      const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
      const points = HULL.map(([x, y, z]) => [position.x + (x * cos + z * sin) * grow, y * grow, position.z + (z * cos - x * sin) * grow]);
      for (const { x, z } of seine.outline) points.push([x, 0, z]);
      const k = Math.sqrt(view.wide);
      return {
        ...fit(points, { yaw: heading - mix(LADO.perto, LADO.longe, k), tilt: mix(INCLINA.perto, INCLINA.longe, k), fov: ABRE, aspect: scene.getEngine().getAspectRatio(scene.activeCamera), space: ESPACO }),
        fov: ABRE, pace: PRESSA,
      };
    },
  };
  return view;
}
