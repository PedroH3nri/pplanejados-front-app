// Prateleiras deslizantes e as portas que as cobrem: só saem com todas abertas e voltam antes de qualquer uma fechar.
import { caixaDe } from './edicao.js'

/** Portas que ficam na frente das prateleiras deslizantes, no mesmo giro. */
function portasNaFrente(projeto, bandeja) {
  const rot = bandeja.rot || 0, k = rot % 180 ? 'z' : 'x', b = caixaDe(bandeja), f = rot % 180 ? 'x' : 'z'
  return projeto.elementos.filter((o) => {
    if (o.tipo !== 'porta' || (o.rot || 0) !== rot) return false
    const p = caixaDe(o), cobre = (e) => Math.min(p[`${e}1`], b[`${e}1`]) - Math.max(p[`${e}0`], b[`${e}0`]) > 30
    // o módulo pode ter 20 mm de recuo e a frente da bandeja: a porta fica a menos de 80 mm dela
    return cobre(k) && cobre('y') && p[`${f}0`] < b[`${f}1`] + 80 && p[`${f}1`] > b[`${f}0`] - 80
  })
}

/**
 * Aberturas depois de abrir ou fechar a porta portaId: as prateleiras atrás dela saem quando todas as portas
 * da frente estão abertas e recolhem quando uma fecha. abertas = { elemento: ['p1', 'g1'...] }.
 */
export function comBandejas(projeto, abertas, portaId) {
  const nova = { ...abertas }
  for (const o of projeto.elementos) {
    if (!o.bandeja) continue
    const portas = portasNaFrente(projeto, o)
    if (!portas.some((p) => p.id === portaId)) continue
    const livre = portas.every((p) => abertas[p.id]?.length)
    nova[o.id] = livre ? Array.from({ length: o.G }, (_, i) => `g${i + 1}`) : []
  }
  return nova
}
