// O dono e o conserto da rapa: havendo na lobá as peças todas, gastam-se essas. Se não, tendo dinheiro para o barco, decide quanto gasta; não tendo, o mestre trabalha com a rede assim ou espera.
import { sayParts } from './parts.js';
import { formatNumber } from './hud.js';

const POOR = 10000;       // Kz: com menos do que isto, o dono não tem para a rede
const SPENDS = [null, [0.3, 0.45], [0.4, 0.55], [0.5, 0.65], [0.55, 0.7], [0.6, 0.7]]; // parte do que tem que ele decide gastar, por grau de rasgo
const WAITS = [null, [1, 1], [1, 2], [1, 3], [2, 3], [2, 3]];                          // dias até arranjar o dinheiro, por grau de rasgo
const $ = (id) => document.getElementById(id);

/** onMend(): há dinheiro, a rede vai para terra. onWait(dias): espera-se até ele o arranjar. */
export function createOwner({ ledger, faults, parts, onMend, onWait }) {
  const dialog = $('owner');
  $('owner-work').addEventListener('click', () => dialog.close());
  $('owner-wait').addEventListener('click', () => {
    dialog.close();
    const [least, most] = WAITS[faults.net];
    onWait(least + Math.floor(Math.random() * (most - least + 1)));
  });
  return {
    ask() {
      if (parts.has(parts.mends(faults.net)) || ledger.cash >= POOR) onMend();
      else dialog.showModal();
    },
    /** Paga o conserto de uma rede com este grau de rasgo: com as peças da lobá ou com o dinheiro dele. Diz como foi. */
    pays(tear) {
      const needs = parts.mends(tear);
      if (parts.take(needs)) return `Gastaram-se ${sayParts(needs)}`;
      const [low, high] = SPENDS[tear];
      const spent = Math.round((ledger.cash * (low + (high - low) * Math.random())) / 500) * 500;
      ledger.ownerPays(spent);
      return `O dono gastou ${formatNumber(spent)} Kz`;
    },
  };
}
