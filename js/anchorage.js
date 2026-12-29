// Onde o dourado passa a noite, ancorado ao largo: o mestre escolhe todos os dias, depois das vendas, perto ou longe da praia.
import { formatNumber } from './hud.js';

// x e z: onde larga a âncora. delay: h a mais no embarque. litres: gasóleo da ida e volta. chance: de correr mal numa noite, com maré média.
const BERTHS = {
  near: { x: 6, z: -184, delay: 0, litres: 3, chance: 0.08, words: 'perto' },
  far: { x: -52, z: -168, delay: 0.5, litres: 10, chance: 0.02, words: 'longe' },
};
// O que pode correr mal: perto, a vaga leva-o para a areia; longe, a âncora arrasta e a corrente leva-o.
const TROUBLES = {
  near: { hours: 2, cost: 40000, words: 'O dourado encalhou de noite: o dono paga' },
  far: { hours: 3, cost: 20000, words: 'A âncora arrastou e a corrente levou o dourado: o dono paga' },
};

const $ = (id) => document.getElementById(id);

/** tide(): força da maré de hoje, à volta de 1. */
export function createAnchorage({ ledger, tide, saved }) {
  const dialog = $('anchorage');
  let at = saved?.at in BERTHS ? saved.at : 'near';
  let trouble = saved?.trouble === true;
  let then = null;

  for (const [id, choice] of [['anchor-near', 'near'], ['anchor-far', 'far']]) {
    $(id).addEventListener('click', () => {
      dialog.close();
      at = choice;
      trouble = Math.random() < BERTHS[at].chance * tide();
      if (trouble) ledger.ownerPays(TROUBLES[at].cost);
      then();
    });
  }
  dialog.addEventListener('cancel', (event) => event.preventDefault());

  return {
    get spot() { return BERTHS[at]; },
    get state() { return { at, trouble }; },
    /** Horas a mais no embarque de hoje. */
    get delay() { return BERTHS[at].delay + (trouble ? TROUBLES[at].hours : 0); },
    /** Notícia da noite, para o cartão da manhã; '' se correu bem. */
    get news() {
      if (!trouble) return '';
      const { words, cost, hours } = TROUBLES[at];
      return `${words} ${formatNumber(cost)} Kz e o embarque atrasa ${hours} h.`;
    },
    /** Porque é que o embarque demora mais, para o ecrã da hora. */
    get reason() {
      if (trouble) return `O embarque atrasa ${this.delay === 2 ? '2 h' : '3 h 30'}, por causa do dourado.`;
      return BERTHS[at].delay ? 'O dourado está longe: o embarque leva mais 30 minutos.' : '';
    },
    /** Acabou o dia: onde fica o dourado? */
    choose(next) {
      then = next;
      dialog.showModal();
      dialog.scrollTop = 0;
    },
  };
}
