// O que se partiu na faina e está por consertar. Com a rede rasgada pesca-se na mesma, mas apanha-se menos.
// Com o guincho avariado não se volta a largar a rede.

export const FAULTS = [
  { id: 'net', name: 'rede', words: 'Rede rasgada', done: 'Rede consertada', cost: 0 },
  { id: 'winch', name: 'guincho', words: 'Guincho avariado', done: 'Guincho a trabalhar', cost: 5000, stops: true }, // Kz, peças
];
const HOLDS = [1, 0.7, 0.5]; // parte do peixe que a rede segura: inteira, com um rasgão, com dois ou mais

export function createFaults() {
  const broken = new Map(); // id → vezes; na rede são os rasgões
  const most = (id) => (id === 'net' ? HOLDS.length - 1 : 1);
  const faults = {
    add(id) { if (id) broken.set(id, Math.min(most(id), (broken.get(id) ?? 0) + 1)); },
    mend(id) { broken.delete(id); },
    /** Uma entrada por rasgão ou avaria, para guardar. */
    get state() { return [...broken].flatMap(([id, times]) => Array(times).fill(id)); },
    restore(ids) { for (const id of Array.isArray(ids) ? ids : []) if (FAULTS.some((fault) => fault.id === id)) faults.add(id); },
    has: (id) => broken.has(id),
    /** A avaria que não deixa largar a rede, se houver. */
    get stopper() { return FAULTS.find(({ id, stops }) => stops && broken.has(id)); },
    /** Parte do peixe que a rede segura, como está agora. */
    get netHolds() { return HOLDS[broken.get('net') ?? 0]; },
  };
  return faults;
}
