// Uma lista maior do que o ecrã: enquanto houver mais para baixo, uma sombra discreta diz isso (.scrolls.more em style.css).
/** list: a lista que rola, dentro de uma caixa .scrolls. Devolve a função que se chama quando o conteúdo muda. */
export function watchScroll(list) {
  const check = () => list.parentElement.classList.toggle('more', list.scrollHeight - list.clientHeight - list.scrollTop > 2);
  list.addEventListener('scroll', check, { passive: true });
  window.addEventListener('resize', check);
  return check;
}
