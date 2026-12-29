// O caderno das contas: despesas do dia, dívida ao dono e divisão de cada venda. Quem paga conserto, material e renda é o dono.
import { safeNumber } from './save.js';

const LITRE = 300;                       // Kz por litro de combustível
const BOX = 1500;                        // Kz por caixa de peixe nova
const LANTERNS = [6000, 12000];          // Kz de lanternas e pilhas por noite
const BROKEN = { chance: 0.3, boxes: [2, 6] }; // dias em que há caixas estragadas ou em falta, e quantas
const DOURADO = 5;                       // % da venda para os homens do dourado
export const MASTER = 10;                // % da venda para o mestre, antes da divisão
export const CREW_SHARE = 40;            // % do que resta, para todos os que foram ao mar, com o mestre
const KEEPS = 0.1;                        // da parte do dono, o que ele põe de lado para o barco: conserto, material e renda
const DEBT = { each: 500000, pays: 50000 }; // por cada meio milhão que fica, abate-se isto na dívida
const DOURADO_MEN = 4;                   // homens que não se contratam, com os das cubas

const between = ([low, high], step = 1) => low + Math.floor(Math.random() * ((high - low) / step + 1)) * step;
const EMPTY = { litres: 0, lanterns: 0, boxes: 0, cubas: 0, cubaMen: 4, winch: 0, sold: false };

export function createLedger(roster, saved) {
  let debt = safeNumber(saved?.debt, 0, 1e12, 0); // Kz que o dono adiantou
  let cash = safeNumber(saved?.cash, 0, 1e12, 0); // Kz que o dono pôs de lado para o barco
  let advanced = 0;                               // Kz adiantados no fim do último dia
  const bill = Object.fromEntries(Object.entries(EMPTY).map(([key, none]) => [key, key === 'sold' ? saved?.bill?.sold === true : safeNumber(saved?.bill?.[key], 0, 1e9, none)]));
  const material = () => [Math.round(bill.litres) * LITRE, bill.lanterns, bill.boxes * BOX];

  return {
    get cash() { return cash; },
    get debt() { return debt; },
    get state() { return { debt, cash, bill: { ...bill, litres: Math.round(bill.litres * 10) / 10 } }; },
    burn(litres) { bill.litres += litres; },
    /** Paga o dono, do que pôs de lado: conserto, material e renda nunca saem da conta do mestre. */
    ownerPays(cost) { cash = Math.max(0, cash - cost); },

    /** cubas, winch: Kz combinados com esses homens antes de sair; cubaMen: quantos vão nas cubas. */
    openDay(night, { cubas, winch, cubaMen }) {
      const boxes = Math.random() < BROKEN.chance ? between(BROKEN.boxes) : 0;
      Object.assign(bill, { cubas, winch, cubaMen, boxes, lanterns: bill.lanterns + (night ? between(LANTERNS, 500) : 0), sold: false });
    },
    /** Voltou-se ao mar no mesmo dia, agora de noite: faltam as lanternas. */
    addNight() { bill.lanterns += between(LANTERNS, 500); },
    /** Sem venda nesse dia, o dono adianta as despesas e fica dívida. Se se vendeu, o que ficou por pagar (combustível e lanternas) passa para as contas seguintes. */
    closeDay() {
      advanced = bill.sold ? 0 : material().reduce((sum, cost) => sum + cost, 0);
      debt += advanced;
      Object.assign(bill, EMPTY, bill.sold ? { litres: bill.litres, lanterns: bill.lanterns } : {});
    },
    get advanced() { return advanced; },

    /** Divide uma venda, em Kz. O que já se pagou hoje não se paga outra vez. */
    settle(total) {
      let left = total;
      const pay = (due) => {
        const paid = Math.min(due, left);
        left -= paid;
        return paid;
      };
      const litres = Math.round(bill.litres);
      const boxes = bill.boxes;
      const due = material();
      const [fuel, lanterns, crates] = due.map(pay);
      const short = due.reduce((sum, cost) => sum + cost, 0) - fuel - lanterns - crates;
      const [dourado, master] = [DOURADO, MASTER].map((percent) => pay(Math.round((total * percent) / 100)));
      const [cubas, winch] = [bill.cubas, bill.winch].map(pay);
      Object.assign(bill, { litres: 0, lanterns: 0, boxes: 0, cubas: bill.cubas - cubas, winch: bill.winch - winch, sold: true });

      const clear = left;
      const repaid = pay(Math.min(debt, Math.floor(clear / DEBT.each) * DEBT.pays));
      debt += short - repaid;
      const crew = Math.round((left * CREW_SHARE) / 100);
      const men = roster.total + DOURADO_MEN + bill.cubaMen;
      const each = Math.floor(crew / men);
      const owner = left - crew;
      cash += Math.round(owner * KEEPS);
      return { total, litres, fuel, lanterns, boxes, crates, dourado, master, cubas, winch, clear, short, repaid, debt, crew, men, each, owner, income: master + each };
    },
  };
}
