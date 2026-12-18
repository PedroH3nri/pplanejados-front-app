import { describe, expect, it } from 'vitest'
import { girarNoGrupo } from './edicao.js'
import { pecasNoAmbiente } from './geometria.js'
import { emModulos } from './modulos.js'
import { estadoDaMontagem, juntarModulos, motivoNaoJunta, separarParaOSeletor, vizinhosLadoALado } from './montagem.js'

const caixa = (o = {}) => ({ id: 'e1', tipo: 'caixa', movel: 'm1', x: 0, y: 0, z: 0, L: 1600, A: 820, P: 560, e: 18, D: 1, N: 2, n: 2, medidaTotal: true, ...o })
const ids = (pre = 10) => { let n = pre; return () => `e${n++}` }

describe('seletor Em módulos / Corpo único', () => {
  it('móvel pequeno é corpo único no automático', () => {
    expect(estadoDaMontagem([caixa()], 'e1')).toMatchObject({ modo: 'unico', auto: true, partes: 1 })
  })

  it('corpo único grande é escolha do vendedor, com o fundo em partes', () => {
    expect(estadoDaMontagem([caixa({ L: 2400, A: 2400, D: 2, n: 3 })], 'e1')).toMatchObject({ modo: 'unico', auto: false, partes: 2 })
  })

  it('separa sem interno e junta de volta com as mesmas medidas e peças', () => {
    const el = caixa({ L: 2400, A: 2400, D: 2, n: 6 })
    const mods = separarParaOSeletor(el, ids())
    expect(mods).toHaveLength(3)
    expect(estadoDaMontagem(mods, mods[1].id)).toMatchObject({ modo: 'modulos', auto: true, motivo: '' })
    const junto = juntarModulos(vizinhosLadoALado(mods, mods[2].id))
    expect(junto).toMatchObject({ id: 'e1', L: 2400, A: 2400, P: 560, D: 2, n: 6 })
    expect(junto.interno).toHaveLength(3)
  })

  // (Pedro, 18/12) o móvel girado configura igual ao de 0°
  for (const R of [90, 180, 270]) {
    it(`girado ${R}°: separa em módulos e junta de volta no mesmo lugar`, () => {
      const pecas = (els) => els.flatMap((o) => pecasNoAmbiente(o)).map((p) => ['x0', 'x1', 'y0', 'y1', 'z0', 'z1'].map((k) => Math.round(p[k])).join(',')).sort()
      const el = girarNoGrupo(caixa({ x: 300, z: 50, L: 2400, A: 2400, D: 2, n: 6 }), R)
      expect(estadoDaMontagem([el], 'e1')).toMatchObject({ modo: 'unico' })
      const mods = separarParaOSeletor(el, ids())
      expect(mods).toHaveLength(3)
      expect(pecas(mods)).toEqual(pecas(separarParaOSeletor(caixa({ x: 300, z: 50, L: 2400, A: 2400, D: 2, n: 6 }), ids()).map((m) => girarNoGrupo(m, R))))
      expect(estadoDaMontagem(mods, mods[1].id)).toMatchObject({ modo: 'modulos', motivo: '' })
      const junto = juntarModulos(vizinhosLadoALado(mods, mods[2].id))
      expect(junto).toMatchObject({ id: 'e1', rot: R, L: 2400, D: 2, n: 6 })
      expect(pecas([junto])).toEqual(pecas([el]))
    })
  }

  it('módulos de um móvel pequeno juntam no automático', () => {
    const mods = emModulos(caixa({ interno: [{ tipo: 'prateleiras', n: 2 }, { tipo: 'cabideiro' }] }), ids())
    expect(estadoDaMontagem(mods, 'e1')).toMatchObject({ modo: 'modulos', auto: false })
  })

  it('não junta módulos de alturas diferentes', () => {
    const mods = [caixa({ D: 0, L: 800, n: 1 }), caixa({ id: 'e2', D: 0, x: 800, L: 800, A: 500, n: 1 })]
    expect(motivoNaoJunta(vizinhosLadoALado(mods, 'e2'))).toMatch(/mesma altura/)
    expect(estadoDaMontagem(mods, 'e2').motivo).not.toBe('')
  })

  it('caixa sozinha de uma coluna não mostra o seletor', () => {
    expect(estadoDaMontagem([caixa({ D: 0 })], 'e1')).toBeNull()
  })
})
