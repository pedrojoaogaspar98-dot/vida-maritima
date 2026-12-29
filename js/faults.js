// O que se partiu na faina e está por consertar. A rede tem três graus de rasgo: com leve ou moderado pesca-se na mesma, mas apanha-se menos.
// Com rasgo grande, ou com o guincho avariado, não se volta a largar a rede.

export const FAULTS = [
  { id: 'net', name: 'rede', words: 'Rede rasgada', done: 'Rede consertada', cost: 0 },
  { id: 'winch', name: 'guincho', words: 'Guincho avariado', done: 'Guincho a trabalhar', cost: 5000 }, // Kz, peças
];
const HOLDS = [1, 0.85, 0.65, 0.4]; // parte do peixe que a rede segura: inteira, rasgo leve, moderado e grande
const GRAVE = HOLDS.length - 1;
export const TEARS = ['', 'Rasgo leve', 'Rasgo moderado', 'Rasgo grande'];

export function createFaults() {
  const broken = new Map(); // id → vezes; na rede é o grau do rasgão
  const most = (id) => (id === 'net' ? GRAVE : 1);
  const faults = {
    /** times: na rede, quantos graus o rasgo abre. */
    add(id, times = 1) { if (id && times > 0) broken.set(id, Math.min(most(id), (broken.get(id) ?? 0) + times)); },
    mend(id) { broken.delete(id); },
    /** Uma entrada por grau de rasgo ou avaria, para guardar. */
    get state() { return [...broken].flatMap(([id, times]) => Array(times).fill(id)); },
    restore(ids) { for (const id of Array.isArray(ids) ? ids : []) if (FAULTS.some((fault) => fault.id === id)) faults.add(id); },
    has: (id) => broken.has(id),
    /** Grau do rasgo: 0 inteira, 1 leve, 2 moderado, 3 grande. */
    get net() { return broken.get('net') ?? 0; },
    get grave() { return faults.net === GRAVE; },
    /** O que não deixa largar a rede, se houver, por palavras; vazio se se pode. */
    get stopper() { return broken.has('winch') ? 'Guincho avariado' : faults.grave ? 'Rasgo grande na rede' : ''; },
    /** Parte do peixe que a rede segura, como está agora. */
    get netHolds() { return HOLDS[faults.net]; },
  };
  return faults;
}
