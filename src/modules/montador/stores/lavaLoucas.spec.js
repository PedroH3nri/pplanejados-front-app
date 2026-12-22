import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useProjetoStore } from './projeto.js'
import { caixaDe } from '../nucleo/edicao.js'
import { pecasGiradas } from '../nucleo/geometria.js'
import { trechoDaAbertura } from '../nucleo/abertura.js'

const BALCAO = { id: 'e1', tipo: 'caixa', x: 0, y: 0, z: 0, L: 800, A: 860, P: 560, e: 18, R: 120, n: 2, N: 1, D: 0, fundo: true, matCaixa: 'mdf', matPortas: 'mdf', frente: 'shaker', puxModelo: 'alca-128' }

describe('lava-louças embutida', () => {
  let store
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
    store = useProjetoStore()
    store.mudar((p) => {
      p.elementos.push({ ...BALCAO })
      p.ov = { 'e1/porta-0': { tex: 'freijo' }, 'e1/lat-0': { tex: 'padrao' } }
    })
  })

  it('entra pela biblioteca com altura, rodapé, frente e textura do armário vizinho', () => {
    const porta = store.pecas.find((p) => p.el === 'e1' && p.g === 'porta')
    store.projeto.ov = { [`e1/${porta.id}`]: { tex: 'freijo' } }
    store.colocarItem('lavaloucamdf')
    const el = store.ativo
    expect(el).toMatchObject({ tipo: 'caixa', embutido: 'lavalouca', A: 860, R: 120, n: 1, frente: 'shaker', puxModelo: 'alca-128' })
    const frente = store.pecas.find((p) => p.el === el.id && p.g === 'porta')
    expect(frente.tex).toBe('freijo')
    // as frentes ficam no mesmo plano
    expect(frente.z1).toBeCloseTo(porta.z1, 1)
  })

  it.each([0, 90, 180, 270])('troca para MDF e volta sem sair do vão nem da parede (giro %i)', (rot) => {
    store.mudar((p) => { p.elementos = [{ id: 'e2', tipo: 'aparelho', ap: 'lavalouca', x: 900, y: 0, z: 700, rot, L: 596, A: 815, P: 540, acab: 'inox' }] })
    const costas = (c) => (rot === 90 ? c.x0 : rot === 180 ? c.z1 : rot === 270 ? c.x1 : c.z0)
    const antes = caixaDe(store.projeto.elementos[0])
    store.frenteDaLavaLoucas('e2', 'mdf')
    const mdf = store.projeto.elementos[0]
    expect(mdf).toMatchObject({ id: 'e2', embutido: 'lavalouca', L: 600 })
    expect(costas(caixaDe(mdf))).toBe(costas(antes))
    store.frenteDaLavaLoucas('e2', 'inox')
    expect(store.projeto.elementos[0]).toMatchObject({ tipo: 'aparelho', ap: 'lavalouca', L: 596 })
    expect(costas(caixaDe(store.projeto.elementos[0]))).toBe(costas(antes))
    store.desfazer()
    expect(store.projeto.elementos[0].embutido).toBe('lavalouca')
  })

  it('um clique abre a porta e depois os cestos', () => {
    store.colocarItem('lavaloucamdf')
    const pecas = pecasGiradas(store.ativo), porta = pecas.find((p) => p.g === 'porta')
    expect(porta.semDob).toBe(false)
    expect(porta.abre).toMatchObject({ tipo: 'giro', ang: 90 })
    const cestos = pecas.filter((p) => p.g === 'ap-cesto')
    expect(cestos).toHaveLength(2)
    expect(cestos.every((p) => p.abre.tipo === 'desliza' && p.abre.de > 0.3)).toBe(true)
    expect(trechoDaAbertura(0.3, porta.abre.de, porta.abre.ate)).toBeGreaterThan(0.4)
    expect(trechoDaAbertura(0.3, cestos[0].abre.de, cestos[0].abre.ate)).toBe(0)
    expect(trechoDaAbertura(1, cestos[0].abre.de, cestos[0].abre.ate)).toBe(1)
  })
})
