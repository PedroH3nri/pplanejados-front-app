import { describe, expect, it } from 'vitest'
import { pecasDoElemento } from './geometria.js'
import { avisosDoInterno } from './interno.js'
import { ferragens } from './custo.js'

const roupeiro = (interno, extra = {}) => ({ id: 'e1', tipo: 'caixa', x: 0, y: 0, z: 0, L: 1800, A: 2200, P: 600, e: 18, D: 1, N: 2, n: 2, R: 100, fundo: true, interno, ...extra })
const dentro = (p, el) => p.g === 'puxador' || p.x0 >= -0.5 && p.x1 <= el.L + 0.5 && p.y0 >= -0.5 && p.y1 <= el.A + 0.5 && p.z0 >= -3.5 && p.z1 <= el.P + el.e + 0.5
const cruzam = (a, b) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0.5 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.5 && Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0) > 0.5

describe('interno do guarda-roupa', () => {
  it('cabideiro com gaveteiro: 3 gavetas internas atrás da porta, calços e o tubo acima com 1.000 mm livres', () => {
    const el = roupeiro([{ tipo: 'cabideiro_gaveteiro', gavetas: 3 }, { tipo: 'cabideiro_longo' }])
    const ps = pecasDoElemento(el)
    expect(ps.every((p) => dentro(p, el))).toBe(true)
    const frentes = ps.filter((p) => p.g === 'gav-frente')
    expect(frentes).toHaveLength(3)
    expect(Math.max(...frentes.map((p) => p.z1))).toBe(el.P - 20)
    expect(ps.filter((p) => p.g === 'calco')).toHaveLength(2)
    const tubos = ps.filter((p) => p.g === 'tubo-cabide').sort((a, b) => a.x0 - b.x0)
    expect(tubos).toHaveLength(2)
    const topoGav = Math.max(...ps.filter((p) => p.g === 'calco').map((p) => p.y1))
    expect(tubos[0].y0 - topoGav).toBeGreaterThanOrEqual(1000)
    expect(tubos[1].y0 - (100 + 18)).toBeGreaterThanOrEqual(1500)
    const fixas = ps.filter((p) => ['prateleira', 'calco', 'divisoria', 'tubo-cabide'].includes(p.g))
    for (const f of frentes) for (const q of fixas) expect(cruzam(f, q)).toBe(false)
  })

  it('cada tipo cabe na coluna e sem interno a caixa continua com as prateleiras do N', () => {
    for (const tipo of ['cabideiro_curto', 'cabideiro_duplo', 'sapateira', 'prateleiras']) {
      const el = roupeiro([{ tipo, n: 3 }, { tipo }])
      expect(pecasDoElemento(el).every((p) => dentro(p, el))).toBe(true)
    }
    expect(pecasDoElemento(roupeiro(undefined)).filter((p) => p.g === 'prateleira')).toHaveLength(4)
    expect(pecasDoElemento(roupeiro([{ tipo: 'cabideiro_duplo' }, { tipo: 'prateleiras', n: 3 }])).filter((p) => p.g === 'tubo-cabide')).toHaveLength(2)
  })

  it('vão baixo vira prateleiras com aviso; avisa pouca profundidade, tubo largo e gaveta alta', () => {
    const baixo = roupeiro([{ tipo: 'cabideiro_duplo' }], { A: 1200, D: 0, L: 900 })
    expect(pecasDoElemento(baixo).some((p) => p.g === 'tubo-cabide')).toBe(false)
    expect(avisosDoInterno(baixo)[0]).toContain('ficou com prateleiras')
    expect(avisosDoInterno(roupeiro([{ tipo: 'cabideiro_longo' }], { P: 450, D: 0, L: 900 }))[0]).toContain('deslizante')
    expect(avisosDoInterno(roupeiro([{ tipo: 'cabideiro_longo' }], { D: 0, L: 1200 }))[0]).toContain('divida a coluna')
    expect(avisosDoInterno(roupeiro([{ tipo: 'cabideiro_gaveteiro', gavetas: 4 }], { D: 0, L: 900, y: 900 }))[0]).toContain('fora do alcance')
  })

  it('o custo leva tubo, suportes e corrediças das gavetas internas', () => {
    const el = roupeiro([{ tipo: 'cabideiro_gaveteiro', gavetas: 2 }, { tipo: 'cabideiro_longo' }])
    const nomes = ferragens({ elementos: [el] }).map((f) => `${f.nome}|${f.qtd}`)
    expect(nomes).toContain('Suporte de tubo oval (flange)|4')
    expect(nomes.some((n) => n.startsWith('Corrediça telescópica') && n.endsWith('|2'))).toBe(true)
  })
})
