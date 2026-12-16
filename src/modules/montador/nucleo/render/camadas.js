// Verificação de camadas antes do render.
// - Sobreposição: peças de elementos diferentes ocupando o mesmo espaço (mais de 4 mm nos três eixos) são erro de
//   montagem; o render não abre até corrigir no montador.
// - Faces no mesmo plano, olhando para o mesmo lado e com área em comum, brigam pelo pixel (z-fighting: listras e
//   quadrados). Isso o render corrige sozinho no polimento, afastando uma das faces 0,6 mm só na imagem.

import { temModelo, trocaPeloModelo } from '../biblioteca/visual.js'

const TOLERANCIA = 0.5 // mm: faces a menos disso estão no mesmo plano
const AREA_MINIMA = 4 // mm: lado mínimo da área em comum para contar
const EIXOS = [['x0', 'x1', 'y', 'z'], ['y0', 'y1', 'x', 'z'], ['z0', 'z1', 'x', 'y']]
const SEM_FACE = new Set(['dobradica', 'led'])

/** Sobreposição (mm) de dois intervalos. */
const sobra = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0)

/** Peças que entram na verificação: caixas visíveis (sólidos girados e peças sem face ficam de fora). */
const entra = (p) => !p.solidos && !SEM_FACE.has(p.g) && p.x1 - p.x0 > TOLERANCIA && p.y1 - p.y0 > TOLERANCIA && p.z1 - p.z0 > TOLERANCIA

/** Pares de peças com faces coplanares do mesmo lado e área em comum: [{ a, b, eixo, valor }]. */
export function conflitosDeCamada(pecas) {
  const ps = pecas.filter(entra), conflitos = [], vistos = new Set()
  for (const [min, max, u, v] of EIXOS) {
    for (const lado of [min, max]) {
      const ordem = [...ps].sort((a, b) => a[lado] - b[lado])
      for (let i = 0; i < ordem.length; i++) {
        const a = ordem[i]
        for (let j = i + 1; j < ordem.length && ordem[j][lado] - a[lado] < TOLERANCIA; j++) {
          const b = ordem[j]
          if (a.el === b.el && a.id === b.id) continue
          const su = sobra(a[`${u}0`], a[`${u}1`], b[`${u}0`], b[`${u}1`])
          const sv = sobra(a[`${v}0`], a[`${v}1`], b[`${v}0`], b[`${v}1`])
          if (su < AREA_MINIMA || sv < AREA_MINIMA) continue
          if (lado === 'y0' && Math.abs(a.y0) < TOLERANCIA) continue // face de baixo no piso não aparece
          const chave = [`${a.el}/${a.id}`, `${b.el}/${b.id}`].sort().join('|')
          if (vistos.has(chave)) continue
          vistos.add(chave)
          conflitos.push({ a, b, eixo: lado, valor: Math.round(a[lado]) })
        }
      }
    }
  }
  return conflitos
}

/** Peças que o render desenha: as caixas oficiais trocadas pelo modelo detalhado ficam invisíveis e saem. */
export function pecasQueAparecem(pecas, elementos) {
  const porId = new Map(elementos.map((el) => [el.id, el]))
  return pecas.filter((p) => {
    const el = porId.get(p.el)
    return !(el && temModelo(el) && trocaPeloModelo(el, p))
  })
}

const FOLGA = 4 // mm em cada eixo para contar como sobreposição

/** Pares de peças de elementos diferentes que ocupam o mesmo espaço: [{ a, b, mm: [dx, dy, dz] }]. */
export function sobreposicoes(pecas) {
  const ps = pecas.filter(entra).sort((a, b) => a.x0 - b.x0), achadas = [], vistos = new Set()
  for (let i = 0; i < ps.length; i++) {
    const a = ps[i]
    for (let j = i + 1; j < ps.length && ps[j].x0 < a.x1 - FOLGA; j++) {
      const b = ps[j]
      if (a.el === b.el) continue
      const mm = [sobra(a.x0, a.x1, b.x0, b.x1), sobra(a.y0, a.y1, b.y0, b.y1), sobra(a.z0, a.z1, b.z0, b.z1)]
      if (mm.some((d) => d <= FOLGA)) continue
      const chave = [a.el, b.el].sort().join('|')
      if (vistos.has(chave)) continue
      vistos.add(chave)
      achadas.push({ a, b, mm: mm.map(Math.round) })
    }
  }
  return achadas
}

const AFASTAR = 0.6 // mm

/** Quanto mexer em cada peça para separar as faces no mesmo plano: Map('el/id' -> [{ lado, mm }]); mexe na mais grossa naquele eixo. */
export function polimentoDeFaces(conflitos) {
  const mexer = new Map()
  for (const { a, b, eixo } of conflitos) {
    const k = eixo[0], esp = (p) => p[`${k}1`] - p[`${k}0`]
    const p = esp(a) >= esp(b) ? a : b
    const chave = `${p.el}/${p.id}`
    if (!mexer.has(chave)) mexer.set(chave, [])
    mexer.get(chave).push({ lado: eixo, mm: AFASTAR })
  }
  return mexer
}
