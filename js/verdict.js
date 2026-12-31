// O que a tripulação diz do cerco, só depois de ele fechar: é assim que o mestre aprende a ler o mar. Antes, ninguém diz nada.

export const CLEAN = 20; // m do meio do cerco ao do cardume: até aqui, foi bem posto
const ALL = 0.9;    // parte do cardume que ficou dentro
const AWAY = 130;   // m: mais longe, não era este o peixe

/** ahead: m a que o peixe ficou do meio do cerco, para a proa da arte quando safou; side: o mesmo para bombordo; share: parte dele que ficou dentro; crossed: a arte passou-lhe por cima; placed: m do meio do cerco ao peixe quando a rede começou a sair; swept: noite de correnteza. */
export function verdictOf({ ahead, side, share, crossed, placed = Infinity, swept = false }) {
  const off = Math.hypot(ahead, side);
  if (off > AWAY) return 'O peixe não estava aqui, mestre.';
  if (Math.min(off, placed) <= CLEAN && share >= ALL) return 'Cerco limpo, mestre: o peixe ficou no meio.';
  if (crossed) return 'Passou por cima do peixe, mestre: ele abriu-se.';
  if (swept && placed <= CLEAN) return 'A água levou a rede, mestre: estava bem posta.';
  if (placed <= CLEAN) return 'O peixe procurou a folga e passou, mestre: a volta demorou.';
  if (Math.abs(ahead) >= Math.abs(side)) {
    return ahead > 0 ? 'Safou cedo, mestre: o peixe ainda estava à frente.' : 'Safou tarde, mestre: o peixe já tinha ficado para trás.';
  }
  return side > 0 ? 'O peixe escapou por um lado, mestre: estava mais para fora.' : 'O peixe escapou por um lado, mestre: estava encostado à arte.';
}
