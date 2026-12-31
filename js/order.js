// Frase curta da tripulação, por cima da sonda.
import { play } from './effects.js';
import { settings } from './settings.js';

export function createOrder() {
  const [box, text] = ['order', 'order-text'].map((id) => document.getElementById(id));
  return {
    show() { box.hidden = false; },
    hide() { box.hidden = true; },
    /** Nada a dizer: a frase desaparece até à próxima. */
    quiet() {
      box.classList.add('quiet');
      text.textContent = '';
    },
    /** Só letras: o sinal que vem com a frase já não se mostra. tone: '' (normal), 'ok' (verde) ou 'bad' (vermelho, com um toque de vibração). */
    say(words, _sign, tone = '') {
      box.classList.remove('quiet');
      if (text.textContent !== words) {
        text.textContent = words;
        if (tone === 'bad') {
          play('alert', 0.7);
          if (settings.vibration) navigator.vibrate?.(120);
        }
      }
      box.classList.toggle('ok', tone === 'ok');
      box.classList.toggle('bad', tone === 'bad');
    },
  };
}
