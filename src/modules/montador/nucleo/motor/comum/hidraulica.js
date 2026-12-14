// Hidráulica do banheiro e da lavanderia (onde ficam vaso, cuba, box, máquina, tanque, secadora e
// aquecedor), no formato que os motores leem. Vem dos pontos dessas peças na planta (centro na parede);
// uma planta que já traga `hidraulica` (as plantas das rodadas) é usada como está.

/** Peças da hidráulica que a planta marca como ponto; o box também tem largura e fundo. */
export const PECAS_HIDRAULICA = ['vaso', 'cuba', 'box', 'maquina', 'tanque', 'secadora', 'aquecedor']

/** Uma peça no formato do motor: x no centro, menos o box, que começa na ponta. */
function peca(q) {
  const base = { parede: q.parede, x: q.x }
  if (q.tipo === 'box') return { parede: q.parede, x: q.x - q.largura / 2, largura: q.largura, prof: q.prof }
  if (q.tipo === 'cuba' && q.dupla) return { ...base, dupla: true }
  if (q.tipo === 'maquina' && q.modelo) return { ...base, tipo: q.modelo }
  if (q.tipo === 'tanque' && q.largura) return { ...base, largura: q.largura }
  return base
}

/** Hidráulica da planta (normalizada) ou null quando não há nenhuma peça marcada. */
export function hidraulicaDaPlanta(pl) {
  if (pl.hidraulica) return pl.hidraulica
  const h = {}
  for (const q of pl.pontos || []) if (PECAS_HIDRAULICA.includes(q.tipo) && !h[q.tipo] && (q.tipo !== 'box' || (q.largura > 0 && q.prof > 0))) h[q.tipo] = peca(q)
  return Object.keys(h).length ? h : null
}
