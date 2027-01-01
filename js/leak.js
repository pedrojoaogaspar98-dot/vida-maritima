// A água que um casco muito estragado mete de noite e quem a tira: nos dias de trabalho, os marinheiros, antes de sair; na folga, os rabuteiros, e aí não atrasa. Só contas.

// ===== VALORES PARA AFINAR =====
/** desde: pontos de estrago do casco a que começa a meter água; minutos: o que leva a tirá-la, com esse estrago e com o casco todo estragado. */
export const AGUA = { desde: 40, minutos: [15, 45] };
// ===============================

const WHO = { arte: 'da arte', dourado: 'do dourado' };

/** Minutos a tirar a água de um casco a que restam left pontos, de 0 a 100; 0 se não mete. */
export function bailTime(left) {
  const harm = 100 - left;
  if (harm < AGUA.desde) return 0;
  const [least, most] = AGUA.minutos;
  return Math.round((least + ((most - least) * (harm - AGUA.desde)) / (100 - AGUA.desde)) / 5) * 5;
}

/** left(id): o que resta do casco, de 0 a 100. boats(): os que a rapa tem. rested(): vem-se da folga? */
export function createLeak({ left, boats, rested }) {
  const wet = () => boats().filter((id) => bailTime(left(id)) > 0);
  const minutes = () => (rested() ? 0 : Math.max(0, ...wet().map((id) => bailTime(left(id))))); // tiram-na dos dois ao mesmo tempo
  return {
    /** Horas a mais no embarque de hoje. */
    get delay() { return minutes() / 60; },
    /** O que se diz já no mar; '' com os cascos bons. */
    get news() {
      const from = wet().map((id) => WHO[id]).join(' e ');
      if (!from) return '';
      return rested() ? `Na folga, os rabuteiros tiraram a água ${from}.` : `Os marinheiros tiraram a água ${from}: o embarque levou mais ${minutes()} minutos.`;
    },
  };
}
