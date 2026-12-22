/** Número de 0 a 1 sempre igual para o mesmo texto (sorteio fixo do veio de cada peça). */
export function sorteio(texto, semente = 0) {
  let h = 2166136261 ^ semente
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 16777619)
  h = Math.imul(h ^ (h >>> 15), 2246822507)
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296
}
