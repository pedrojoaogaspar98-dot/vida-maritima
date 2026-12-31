// Onde o dourado passa a noite, ancorado ao largo: o mestre escolhe todos os dias, depois das vendas, perto ou longe da praia.
import { ADRIFT, AGROUND } from './hulls.js';

// x e z: onde larga a âncora. delay: h a mais no embarque. litres: gasóleo da ida e volta. chance: de correr mal numa noite, com maré média.
const BERTHS = {
  near: { x: 6, z: -184, delay: 0, litres: 3, chance: 0.08, words: 'perto' },
  far: { x: -52, z: -168, delay: 0.5, litres: 10, chance: 0.02, words: 'longe' },
};
// O que pode correr mal: perto, a vaga leva-o para a areia; longe, a âncora arrasta e a corrente leva-o.
const TROUBLES = {
  near: { hours: 2, harm: AGROUND, words: 'O dourado encalhou de noite' },
  far: { hours: 3, harm: ADRIFT, words: 'A âncora arrastou e a corrente levou o dourado' },
};

const $ = (id) => document.getElementById(id);

/** hulls: os cascos (ver hulls.js). exists(): esta rapa tem dourado? tide(): força da maré de hoje, à volta de 1. */
export function createAnchorage({ hulls, tide, saved, exists = () => true }) {
  const dialog = $('anchorage');
  let at = saved?.at in BERTHS ? saved.at : 'near';
  let trouble = saved?.trouble === true;
  let then = null;

  for (const [id, choice] of [['anchor-near', 'near'], ['anchor-far', 'far']]) {
    $(id).addEventListener('click', () => {
      dialog.close();
      at = choice;
      trouble = Math.random() < BERTHS[at].chance * tide();
      if (trouble) hulls.hurt('dourado', TROUBLES[at].harm);
      then();
    });
  }
  dialog.addEventListener('cancel', (event) => event.preventDefault());

  return {
    get spot() { return BERTHS[at]; },
    get state() { return { at, trouble }; },
    /** Horas a mais no embarque de hoje. */
    get delay() { return BERTHS[at].delay + (trouble ? TROUBLES[at].hours : 0); },
    /** Outra rapa: o dourado dela passou bem a noite, perto. */
    reset() {
      at = 'near';
      trouble = false;
    },
    /** O que aconteceu de noite, para o aviso do jogo; '' se correu bem. */
    get news() {
      if (!trouble) return '';
      const { words, hours } = TROUBLES[at];
      return `${words}: o casco ficou danificado e o embarque atrasou ${String(hours + BERTHS[at].delay).replace('.5', ' h 30').replace(/^\d$/, '$& h')}.`;
    },
    /** O atraso de o dourado ter ficado longe, dito já no mar; '' se não houve, ou se news já o diz. */
    get wait() { return !trouble && BERTHS[at].delay ? 'O dourado estava longe: o embarque levou mais 30 minutos' : ''; },
    /** Acabou o dia: onde fica o dourado? */
    choose(next) {
      if (!exists()) return next();
      then = next;
      dialog.showModal();
      dialog.scrollTop = 0;
      return undefined;
    },
  };
}
