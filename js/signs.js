// O ritmo dos sinais: de quanto em quanto tempo aparece um novo, à frente da arte, e se vale alguma coisa. Tabela do utilizador.

const GAP = [45, 100];                       // s de procura entre dois sinais
const PACE = { fraca: 2, normal: 1, boa: 0.7 }; // vezes esse tempo, conforme a sorte do dia (ver clock.js)
const RETRY = 5;                             // s até tentar outra vez, se não houve lugar
const KINDS = ['falso', 'cardume', 'bom'];   // falso ou fraco; cardume normal; cardume junto e à fundura certa
const ODDS = [0.4, 0.45, 0.15];
const LIT = 0.1;                             // que passa de falso a bom, com as cubas bem postas e sem luar
const DARKNESS = 0.1;                        // sinais bons a mais na escura
const MOONLIT = 0.2;                         // sinais falsos a mais na Lua Cheia

/** luck(): sorte do dia. moon(): a lua (ver moon.js), ou null enquanto há claridade: de dia não muda os sinais. */
export function createSigns(luck, moon) {
  const oddsNow = (lit) => {
    const { dark, glare } = moon() ?? { dark: 0, glare: 0 };
    const [more, extra] = [lit ? LIT * (1 - glare) : 0, DARKNESS * dark];
    const [none, , good] = ODDS;
    const [bad, best] = [none - more + MOONLIT * glare, good + more + extra];
    return [bad, 1 - bad - best, best];
  };
  const gap = () => (GAP[0] + Math.random() * (GAP[1] - GAP[0])) * PACE[luck()];
  let left = gap();
  let waiting = null; // o que está para aparecer e ainda não teve lugar
  return {
    reset() {
      left = gap();
      waiting = null;
    },
    /** Só conta enquanto se procura. lit: as cubas estão bem postas. show(kind) mostra-o e diz se houve lugar. */
    update(dt, lit, show) {
      left -= dt * (moon()?.pace ?? 1);
      if (left > 0) return;
      if (!waiting) {
        let ticket = Math.random();
        waiting = KINDS[oddsNow(lit).findIndex((odds) => (ticket -= odds) < 0)] ?? KINDS[0];
      }
      if (show(waiting)) {
        waiting = null;
        left = gap();
      } else left = RETRY;
    },
  };
}
