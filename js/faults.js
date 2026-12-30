// O que se partiu na faina e está por consertar. Com a rede rasgada pesca-se na mesma, por decisão do mestre, mas apanha-se menos e o rasgo pode abrir.
// Cosida a bordo fica só remendada: segura mais, mas o rasgo continua lá. Só a lobá a conserta. Sem guincho não se larga a rede.

export const FAULTS = [
  { id: 'net', name: 'rede', words: 'Rede rasgada', done: 'Rede consertada', cost: 0 },
  { id: 'winch', name: 'guincho', words: 'Guincho avariado', done: 'Guincho a trabalhar', cost: 5000 }, // Kz, peças
];
// Por grau de rasgo: inteira, leve, moderado, grande, e o grande que abriu uma e duas vezes.
const HOLDS = [1, 0.85, 0.65, 0.4, 0.25, 0.1];     // parte do peixe que a rede segura
const PATCHED = [1, 0.92, 0.78, 0.55, 0.4, 0.25];  // a mesma, com o rasgo remendado
const SNAGS = [1, 1.5, 1.5, 1.5, 2, 2.5];          // vezes o risco de a rede prender no fundo
const OPENS = [0, 0.3, 0.3, 0.5, 0.5, 0];          // chance de o rasgo abrir mais um grau, com o esforço de outro lanço
const BURSTS = 0.4;                                // chance de o remendo rebentar em cada lanço
const GRAVE = 3;
const PATCH = 'patch'; // como o remendo se guarda
export const TEARS = ['', 'Rasgo leve', 'Rasgo moderado', 'Rasgo grande', 'Rasgo grande, mais aberto', 'Rasgo grande, todo aberto'];

export function createFaults() {
  const broken = new Map(); // id → vezes; na rede é o grau do rasgão
  let patched = false;
  /** Um rasgo novo faz no máximo um grande; esse, só vai abrindo aos poucos. */
  const most = (id, now) => (id !== 'net' ? 1 : now < GRAVE ? GRAVE : Math.min(now + 1, HOLDS.length - 1));
  const faults = {
    /** times: na rede, quantos graus o rasgo abre. */
    add(id, times = 1) {
      if (!id || times <= 0) return;
      const now = broken.get(id) ?? 0;
      broken.set(id, Math.min(most(id, now), now + times));
      if (id === 'net') patched = false;
    },
    mend(id) {
      broken.delete(id);
      if (id === 'net') patched = false;
    },
    /** Cosida a bordo. */
    patch() { patched = faults.net > 0; },
    /** O esforço de mais um lanço. frail: vezes o risco, conforme o pano. Devolve { burst, opened }: o remendo rebentou; o rasgo abriu mais. */
    strain(frail = 1) {
      const burst = patched && Math.random() < BURSTS * frail;
      const opened = Math.random() < OPENS[faults.net] * frail;
      if (burst) patched = false;
      return { burst, opened };
    },
    /** Uma entrada por grau de rasgo ou avaria, para guardar. */
    get state() { return [...[...broken].flatMap(([id, times]) => Array(times).fill(id)), ...(patched ? [PATCH] : [])]; },
    restore(ids) {
      if (!Array.isArray(ids)) return;
      for (const id of ids) if (FAULTS.some((fault) => fault.id === id)) faults.add(id);
      if (ids.includes(PATCH)) faults.patch();
    },
    has: (id) => broken.has(id),
    /** Grau do rasgo: 0 inteira, 1 leve, 2 moderado, 3 grande, 4 e 5 o grande que abriu mais. */
    get net() { return broken.get('net') ?? 0; },
    get patched() { return patched; },
    get grave() { return faults.net >= GRAVE; },
    /** O que não deixa largar a rede, se houver, por palavras; vazio se se pode. */
    get stopper() { return broken.has('winch') ? 'Guincho avariado' : ''; },
    /** Parte do peixe que a rede segura, como está agora. */
    get netHolds() { return (patched ? PATCHED : HOLDS)[faults.net]; },
    /** Vezes o risco de prender no fundo. */
    get snags() { return SNAGS[faults.net]; },
  };
  return faults;
}
