// O caderno das contas: as despesas de cada saída, a dívida ao dono e a divisão de cada venda. Quem paga conserto, material e renda é o dono.
import { safeNumber } from './save.js';

// ---- NÚMEROS PARA AFINAR ----
const LITRE = 300; // Kz por litro de combustível
/**
 * 1. DESPESAS DO BRUTO, pela ordem em que saem. chance: parte das saídas em que acontecem; cost: Kz; night: só de noite; lamps: só com gerador e luzes a bordo.
 * many: quantas peças, e cost é o preço de cada uma.
 */
export const EXPENSES = [
  { id: 'lanterns', name: 'Lanternas', chance: 1, cost: [4000, 8000], night: true },
  { id: 'cells', name: 'Pilhas', chance: 1, cost: [2000, 4000], night: true },
  { id: 'charge', name: 'Carregar baterias', chance: 0.2, cost: [2000, 4000] },
  { id: 'crates', name: 'Caixas novas', chance: 0.3, cost: [1500, 1500], many: [2, 6] },
  { id: 'generator', name: 'Reparar o gerador', chance: 0.05, cost: [10000, 25000], lamps: true },
  { id: 'lamps', name: 'Luzes novas', chance: 0.1, cost: [6000, 15000], lamps: true },
  { id: 'wires', name: 'Fios para as luzes', chance: 0.1, cost: [3000, 6000], lamps: true },
  { id: 'covers', name: 'Lonas novas', chance: 0.04, cost: [8000, 15000] },
  { id: 'drums', name: 'Bidões novos', chance: 0.04, cost: [10000, 10000], many: [1, 2] },
];
// 2. DIREITOS, do que fica depois das despesas.
const WINCH_FROM = 30;                   // caixas a partir das quais o guincho leva o valor de uma
export const MASTER = 10;                // % para o mestre; metade fica com ele, metade é dos contramestres e dos arguleiros
export const BOATMEN = 5;                // % para os lancheiros
/** Homens da luz, Kz para cada um, a partir de tantas caixas: com o peixe morto na luz (lit) ou fora dela (dark). most: o máximo para todos juntos. */
export const LIGHT_PAY = [
  { from: 110, lit: 9000, dark: 6000, most: 36000 }, // dourado cheio
  { from: 52, lit: 6000, dark: 4000, most: 22000 },  // cuba cheia ou meio dourado
  { from: 30, lit: 4000, dark: 3000, most: 16000 },  // meia cuba
  { from: 0, lit: 3000, dark: 2000, most: Infinity },
];
const PRICED = [25000, 46000];           // Kz por caixa para que valem aqueles valores; fora disto sobem ou descem com o preço
const EXTRA = { from: 52, more: 2000, less: 1000 }; // o que o guincheiro e o popeiro levam a mais do que um homem da luz
export const TAIL_MEN = 6;               // rabuteiros: gente de terra, fora da tripulação e dos 40%. São os que descarregam o peixe (ver hands.js); cada um leva o mesmo que um homem da luz
// 3. DIVISÃO DO RESTANTE.
export const CREW_SHARE = 40;            // % para os marinheiros; o resto é do dono
export const MANAGERS = 15;              // % da parte do dono, para os gerentes
export const OFFICERS = 30;              // % da parte dos marinheiros, para os oficiais: metade do mestre, metade dos contramestres e dos arguleiros
const KEEPS = 0.1;                       // da parte do dono, o que ele põe de lado para o barco: conserto, material e renda
const DEBT = { each: 500000, pays: 50000 }; // por cada meio milhão que fica, abate-se isto na dívida
// -----------------------------

const between = ([low, high], step = 1) => low + Math.floor(Math.random() * ((high - low) / step + 1)) * step;
const part = (total, percent) => Math.round((total * percent) / 100);
const IDS = EXPENSES.map(({ id }) => id);

/** O que cabe a um homem da luz e a todos, e a cada guincheiro ou popeiro. price: Kz por caixa. */
export function fixedPay({ boxes, price, lit, men }) {
  const { [lit ? 'lit' : 'dark']: value, most } = LIGHT_PAY.find(({ from }) => boxes >= from);
  const scale = price / Math.max(PRICED[0], Math.min(PRICED[1], price));
  const fit = (n) => Math.max(500, Math.round((n * scale) / 500) * 500);
  const each = fit(value);
  return { each, light: Math.min(each * men, most === Infinity ? most : fit(most)), winchman: each + fit(boxes >= EXTRA.from ? EXTRA.more : EXTRA.less) };
}

export function createLedger(roster, saved) {
  let debt = safeNumber(saved?.debt, 0, 1e12, 0); // Kz que o dono adiantou
  let cash = safeNumber(saved?.cash, 0, 1e12, 0); // Kz que o dono pôs de lado para o barco
  const old = saved?.bill ?? {};
  let litres = safeNumber(old.litres, 0, 1e9, 0);
  let sold = old.sold === true;                   // já se vendeu hoje
  const spent = Object.fromEntries(IDS.map((id) => [id, safeNumber(old[id], 0, 1e9, 0)])); // Kz por pagar de cada despesa
  if (old.boxes > 0) spent.crates += safeNumber(old.boxes, 0, 1e4, 0) * EXPENSES.find(({ id }) => id === 'crates').cost[0]; // nos jogos antigos guardavam-se as caixas
  const fish = { lit: safeNumber(saved?.fish?.lit, 0, 1e6, 0), all: safeNumber(saved?.fish?.all, 0, 1e6, 0) }; // caixas por vender: as que morreram na luz e todas

  const clean = () => {
    litres = 0;
    for (const id of IDS) spent[id] = 0;
  };
  const draw = (list) => {
    for (const { id, chance, cost, many } of list) if (Math.random() < chance) spent[id] += (many ? between(many) : 1) * between(cost, 500);
  };
  const bill = () => [['Combustível', Math.round(litres) * LITRE, Math.round(litres)], ...EXPENSES.map(({ id, name }) => [name, spent[id]])];

  return {
    get cash() { return cash; },
    get debt() { return debt; },
    get state() { return { debt, cash, fish: { ...fish }, bill: { litres: Math.round(litres * 10) / 10, ...spent, sold } }; },
    burn(more) { litres += more; },
    /** Paga o dono, do que pôs de lado: conserto, material e renda nunca saem da conta do mestre. */
    ownerPays(cost) { cash = Math.max(0, cash - cost); },

    /** Outro dono: a dívida e o que estava de lado para o barco eram do antigo. */
    newOwner() {
      debt = cash = 0;
      clean();
      sold = false;
    },

    /** Vai-se sair: o que se gasta nesta saída. lamps: as cubas levam gerador e luzes. */
    openDay(night, lamps = night) {
      sold = false;
      draw(EXPENSES.filter((item) => (night || !item.night) && (lamps || !item.lamps)));
    },
    /** Voltou-se ao mar no mesmo dia, agora de noite: falta o que só se gasta de noite. */
    addNight(lamps = true) { draw(EXPENSES.filter((item) => item.night || (lamps && item.lamps))); },
    /** Acabou um lanço com estas caixas; lit: o peixe morreu na luz. */
    caught(boxes, lit) {
      fish.all += boxes;
      if (lit) fish.lit += boxes;
    },
    /** Sem venda nesse dia, o dono adianta as despesas e fica dívida. Se se vendeu, o que ficou por pagar passa para as contas seguintes. */
    closeDay() {
      if (!sold) {
        debt += bill().reduce((sum, [, cost]) => sum + cost, 0);
        clean();
      }
      sold = false;
    },

    /**
     * Divide uma venda, em Kz, pela ordem do caderno: despesas, direitos e divisão do que resta. O que já se pagou não se paga outra vez.
     * boxes: caixas vendidas; lit: como morreu o peixe, se o lanço ainda não acabou.
     */
    settle(total, boxes, lit = false) {
      let left = total;
      const pay = (due) => {
        const paid = Math.min(due, left);
        left -= paid;
        return paid;
      };
      const atLight = fish.all > 0 ? fish.lit * 2 >= fish.all : lit;
      fish.all = fish.lit = 0;

      // 1. Despesas: só o que se gastou mesmo.
      const due = bill().filter(([, cost]) => cost > 0);
      const expenses = due.map(([name, cost, amount]) => ({ name, amount, paid: pay(cost) }));
      const short = due.reduce((sum, [, cost]) => sum + cost, 0) - (total - left);
      clean();
      sold = true;

      // 2. Direitos, do que ficou.
      const net = left;
      const crewOf = roster.counts;
      const price = boxes > 0 ? total / boxes : 0;
      const fixed = fixedPay({ boxes, price, lit: atLight, men: crewOf.chata });
      const rights = {
        winch: pay(boxes >= WINCH_FROM ? Math.round(price) : 0),
        master: pay(part(net, MASTER)),
        boatmen: pay(part(net, BOATMEN)),
        light: pay(fixed.light),
        winchmen: pay(fixed.winchman * (crewOf.winch + crewOf.stern)),
        tail: pay(fixed.each * TAIL_MEN),
      };

      // 3. Divisão do que resta, paga a dívida, se a houver.
      const clear = left;
      const repaid = pay(Math.min(debt, Math.floor(clear / DEBT.each) * DEBT.pays));
      debt += short - repaid;
      const crew = part(left, CREW_SHARE);
      const owner = left - crew;
      const managers = part(owner, MANAGERS);
      const officers = part(crew, OFFICERS);
      const men = roster.total; // todos: arte, dourado e chatas, com o mestre
      const each = Math.floor((crew - officers) / men);
      cash += Math.round(owner * KEEPS);

      // O que é do mestre: metade dos 10%, metade do que é dos oficiais e a parte de um marinheiro.
      const mine = { rights: Math.round(rights.master / 2), officers: Math.round(officers / 2), man: each };
      mine.crew = mine.officers + mine.man;
      return { total, expenses, short, net, atLight, rights, clear, repaid, debt, crew, owner, managers, officers, men, each, mine, income: mine.rights + mine.crew };
    },
  };
}
