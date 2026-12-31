// O peixe cercado não fica parado: nada, foge da rede e da arte e procura a folga, que é a parte da volta por fechar. Se lá chegar a tempo, passa.
// Puro: recebe onde está tudo e devolve para onde ele quer ir.

// ===== VALORES PARA AFINAR =====
/** Metros de rede largada: até ao primeiro ainda não dá por ela; no segundo já só pensa na folga. */
export const NOTA = [60, 220];
/** m/s que nada a mais quando a procura. */
export const PRESSA = 0.32;
/** Quanto disso nada quando está debaixo da luz de uma cuba, que o segura. */
export const COM_LUZ = 0.6;
/** Metros a que se desvia da rede, contados da beira do cardume, e da arte, contados do meio dele. */
export const DESVIO = { rede: 7, arte: 34 };
/** Metros de folga: mais apertada do que isto, com a arte a tapá-la, já não vai para lá. */
export const FOLGA = 42;
/** Rad/s que vira, no máximo. */
export const VIRA = 0.5;
// ===============================

const TURN = 2 * Math.PI;
const clamp = (n) => Math.max(0, Math.min(1, n));

/** O meio da parte da volta que falta fechar, e a largura dela em m. head: onde a rede começou; a volta é contra os ponteiros do relógio. */
export function gapOf(center, radius, head, boat) {
  const angle = (p) => Math.atan2(p.z - center.z, p.x - center.x);
  const [from, to] = [angle(boat), angle(head)];
  const open = (((to - from) % TURN) + TURN) % TURN;
  const middle = from + open / 2;
  return { x: center.x + Math.cos(middle) * radius * 1.3, z: center.z + Math.sin(middle) * radius * 1.3, width: open * radius };
}

/**
 * Enquanto a rede sai. fish: { x, z, radius }; nodes: a linha da rede; paid: m de rede na água. Devolve { way, force, urge }: para onde quer ir (rad, 0 é norte),
 * com que força vira e com que pressa nada, de 0 a 1; null: ainda não deu por nada.
 */
export function seekGap({ fish, nodes, head, boat, center, radius, paid }) {
  const urge = clamp((paid - NOTA[0]) / (NOTA[1] - NOTA[0]));
  if (urge === 0) return null;
  const away = { x: 0, z: 0 };
  let force = 0.35 + 0.4 * urge;
  const push = (p, reach) => {
    const [dx, dz] = [fish.x - p.x, fish.z - p.z];
    const far = Math.max(0.1, Math.hypot(dx, dz));
    const k = clamp((reach - far) / (0.5 * reach));
    if (k === 0) return;
    away.x += (dx / far) * k * 2.5;
    away.z += (dz / far) * k * 2.5;
    force = Math.max(force, k);
  };
  let near = null;
  let best = Infinity;
  for (const n of nodes) {
    const far = Math.hypot(n.x - fish.x, n.z - fish.z);
    if (far < best) [near, best] = [n, far];
  }
  if (near) push(near, 0.5 * fish.radius + DESVIO.rede);
  push(boat, DESVIO.arte);
  const gap = gapOf(center, radius, head, boat);
  const goal = gap.width > FOLGA ? gap : center; // sem folga, volta para o meio
  const far = Math.max(0.1, Math.hypot(goal.x - fish.x, goal.z - fish.z));
  const pull = gap.width > FOLGA ? 1 : clamp(far / (0.5 * radius));
  const [x, z] = [away.x + ((goal.x - fish.x) / far) * pull, away.z + ((goal.z - fish.z) / far) * pull];
  return { way: Math.atan2(x, z), force, urge };
}

/** Com a volta fechada continua a nadar às voltas lá dentro, sem tocar na rede. center e radius: o cerco. */
export function circleIn({ fish, center, radius }) {
  const [dx, dz] = [center.x - fish.x, center.z - fish.z];
  const k = clamp((Math.hypot(dx, dz) - 0.2 * radius) / (0.3 * radius));
  return { way: Math.atan2(dx, dz) + 1.2 * (1 - k), force: 0.3 + 0.7 * k, urge: 0.7 };
}
