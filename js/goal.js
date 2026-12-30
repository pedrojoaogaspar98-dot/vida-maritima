// A meta do Mestre de Rapa: quanto tem de juntar para chegar a Capitão.
import { formatNumber } from './hud.js';

const CAPTAIN = 100000000; // Kz

/** O que o cartão da manhã diz da meta. */
export const sayGoal = (money) => (money < CAPTAIN
  ? `Para chegares a Capitão: tens ${formatNumber(Math.floor(money))} de ${formatNumber(CAPTAIN)} Kz.`
  : `Já juntaste os ${formatNumber(CAPTAIN)} Kz para chegar a Capitão. Essa carreira ainda não está aberta.`);
