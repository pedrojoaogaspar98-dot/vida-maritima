// O ritmo dos sinais: de quanto em quanto tempo aparece um novo, à frente da arte, e se vale alguma coisa. Tabela do utilizador.

const GAP = [45, 100];                       // s de procura entre dois sinais
const PACE = { fraca: 2, normal: 1, boa: 0.7 }; // vezes esse tempo, conforme a sorte do dia (ver clock.js)
const RETRY = 5;                             // s até tentar outra vez, se não houve lugar
const KINDS = ['falso', 'cardume', 'bom'];   // falso ou fraco; cardume normal; cardume junto e à fundura certa
const ODDS = [0.4, 0.45, 0.15];
const LIT_ODDS = [0.3, 0.45, 0.25];          // com as cubas bem postas há mais sinais bons

/** luck(): sorte do dia. */
export function createSigns(luck) {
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
      left -= dt;
      if (left > 0) return;
      if (!waiting) {
        let ticket = Math.random();
        waiting = KINDS[(lit ? LIT_ODDS : ODDS).findIndex((odds) => (ticket -= odds) < 0)] ?? KINDS[0];
      }
      if (show(waiting)) {
        waiting = null;
        left = gap();
      } else left = RETRY;
    },
  };
}
