// Distância, gasolina e tempo, ligados: só contas. A arte anda conforme o motor e o peso, o relógio conforme o que ela anda, e a gasolina conforme a força do motor e o peso.
// Em viagem 1 segundo é 1 minuto. O esforço 1 é o do contramestre, 6,5 nós com a arte no peso normal (ver weight.js).
import { KNOTS } from './scale.js';

// ===== VALORES PARA AFINAR =====
/** Quanto gasta por hora. fixo: parte que gasta sempre, mesmo devagar; sobe: o resto cresce com o esforço elevado a isto. */
export const GASTO = { fixo: 0.2, sobe: 4 };
/** O mesmo no pesqueiro, fora de viagem. parado: L/s com o motor ligado e sem acelerar; fundo: L/s a mais a fundo; arranque: parte da força que conta ainda parada; sobe: como cresce. */
export const PESQUEIRO = { parado: 0.01, fundo: 0.5, arranque: 0.35, sobe: 2.2 };
/** Minutos por segundo quando uma fase da faina passa do costume, ou parado no mar: o tempo nunca pára. */
export const SOBRA = 0.25;
/** Sem gasolina. passa: minutos até passar outra arte, junto à costa, e milha: os que se somam por cada milha a que se está dela; junto: milhas da costa a que se encalha. */
export const SEM_GASOLINA = { passa: [25, 60], milha: 5, junto: 0.13 };
// ===============================

/** Gasto por hora com este esforço, comparado com o de 6,5 nós. */
export const hourly = (effort) => GASTO.fixo + (1 - GASTO.fixo) * Math.abs(effort) ** GASTO.sobe;

/** Litros gastos em viagem nestes minutos. perMile: L por milha a 6,5 nós, no peso normal; burn: o que o peso faz gastar a mais. */
export const litresIn = (minutes, effort, perMile, burn = 1) => (minutes / 60) * KNOTS.arte * perMile * hourly(effort) * burn;

/** Litros por segundo no pesqueiro. power: força do motor; speed: andamento, os dois de 0 a 1. Depressa, custa muito mais do que devagar. */
export const litresPerSecond = (power, speed) => PESQUEIRO.parado + PESQUEIRO.fundo * (Math.abs(power) * (PESQUEIRO.arranque + (1 - PESQUEIRO.arranque) * Math.min(1, Math.abs(speed)))) ** PESQUEIRO.sobe;

/** Uma viagem inteira, a direito e sempre com o mesmo esforço. pace e burn: o que o peso tira ao andar e o que faz gastar (ver weight.js). */
export function tripOf({ miles, perMile, effort = 1, pace = 1, burn = 1 }) {
  const minutes = (miles / (KNOTS.arte * effort * pace)) * 60;
  return { minutes, litres: litresIn(minutes, effort, perMile, burn) };
}

/** Minutos até passar outra arte que ajude. luck: de 0 a 1; miles: milhas da costa. */
export const helpIn = (miles, luck) => SEM_GASOLINA.passa[0] + (SEM_GASOLINA.passa[1] - SEM_GASOLINA.passa[0]) * luck + SEM_GASOLINA.milha * miles;
