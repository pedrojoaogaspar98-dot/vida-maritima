// Até onde chega a rede: altura do pano, fundura do cardume e quanto peixe foge por baixo.
import { seabedAt } from './shoal.js';

export const NET_HEIGHT = 26; // m de altura da rede na água

// Metros que faltam à rede e parte do peixe que foge. Mesmo com pano a sobrar, sai algum.
const LEAK = [[-10, 0.05], [0, 0.1], [1, 0.15], [5, 0.3], [10, 0.55], [25, 0.85]];

/** shoal: { x, z, belly, margin } (ver shoal.js). missing: m que faltam à rede; lost: parte do peixe que foge por baixo. */
export function escapeBelow({ x, z, belly, margin }) {
  // Assustado, o cardume afunda um pouco mais, mas nunca passa do fundo do mar.
  const missing = Math.min(belly + margin, seabedAt(x, z)) - NET_HEIGHT;
  const next = LEAK.findIndex(([m]) => missing < m);
  if (next === 0) return { missing, lost: LEAK[0][1] };
  if (next < 0) return { missing, lost: LEAK[LEAK.length - 1][1] };
  const [[from, least], [to, most]] = [LEAK[next - 1], LEAK[next]];
  return { missing, lost: least + ((most - least) * (missing - from)) / (to - from) };
}
