// O que a tripulação diz do cerco, só depois de ele fechar: é assim que o mestre aprende a ler o mar. Antes, ninguém diz nada.

const CLEAN = 15;   // m do meio do cerco ao do cardume: até aqui, foi bem posto
const ALL = 0.9;    // parte do cardume que ficou dentro
const AWAY = 130;   // m: mais longe, não era este o peixe

/** ahead: m a que o peixe ficou do meio do cerco, para a proa da arte quando safou; side: o mesmo para bombordo; share: parte dele que ficou dentro; crossed: a arte passou-lhe por cima. */
export function verdictOf({ ahead, side, share, crossed }) {
  const off = Math.hypot(ahead, side);
  if (off > AWAY) return 'O peixe não estava aqui, mestre.';
  if (off <= CLEAN && share >= ALL) return 'Cerco limpo, mestre: o peixe ficou no meio.';
  if (crossed) return 'Passou por cima do peixe, mestre: ele abriu-se.';
  if (Math.abs(ahead) >= Math.abs(side)) {
    return ahead > 0 ? 'Safou cedo, mestre: o peixe ainda estava à frente.' : 'Safou tarde, mestre: o peixe já tinha ficado para trás.';
  }
  return side > 0 ? 'O peixe escapou por um lado, mestre: estava mais para fora.' : 'O peixe escapou por um lado, mestre: estava encostado à arte.';
}
