// O que se partiu na faina e está por consertar. Sem conserto não se volta a largar a rede.

export const FAULTS = [
  { id: 'net', name: 'rede', words: 'Rede rasgada', done: 'Rede consertada', cost: 0 },
  { id: 'winch', name: 'guincho', words: 'Guincho avariado', done: 'Guincho a trabalhar', cost: 5000 }, // Kz, peças
];

export function createFaults() {
  const broken = new Set();
  return {
    add(id) { if (id) broken.add(id); },
    mend(id) { broken.delete(id); },
    restore(ids) { for (const { id } of FAULTS) if (Array.isArray(ids) && ids.includes(id)) broken.add(id); },
    has: (id) => broken.has(id),
    get any() { return broken.size > 0; },
    /** Avarias por consertar, pela ordem em que se consertam. */
    get list() { return FAULTS.filter(({ id }) => broken.has(id)); },
  };
}
