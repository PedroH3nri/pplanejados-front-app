import { describe, expect, it } from 'vitest'
import { folgasNoSentido, obstaculosDoArrasto, pararAoEncostar } from './encosto.js'

const cx = (x0, x1, z0, z1, y0 = 0, y1 = 800, nome = 'Balcão') => ({ x0, x1, y0, y1, z0, z1, nome })
const parede = { eixo: 'z', t: 0, de: 0, ate: 4000 }

describe('parar ao encostar (arrasto do Mover)', () => {
  it('para na face do vizinho em vez de entrar nele, e diz em quem encostou', () => {
    const r = pararAoEncostar(cx(0, 600, 0, 500), [900, 0, 0], [cx(1000, 1600, 0, 500)])
    expect(r.delta).toEqual([400, 0, 0])
    expect(r.encostos).toEqual([{ eixo: 'x', nome: 'Balcão' }])
  })

  it('a menos de 20 mm da face, encosta sozinho; longe, anda o que o mouse pediu', () => {
    expect(pararAoEncostar(cx(0, 600, 0, 500), [385, 0, 0], [cx(1000, 1600, 0, 500)]).delta).toEqual([400, 0, 0])
    expect(pararAoEncostar(cx(0, 600, 0, 500), [300, 0, 0], [cx(1000, 1600, 0, 500)]).delta).toEqual([300, 0, 0])
  })

  it('passa por cima do que é mais baixo e ao lado do que está fora da faixa', () => {
    const baixo = cx(1000, 1600, 0, 500, 0, 100), aereo = cx(1000, 1600, 0, 350, 1500, 2200), lado = cx(1000, 1600, 800, 1300)
    expect(pararAoEncostar(cx(0, 600, 0, 500, 200, 900), [900, 0, 0], [baixo, aereo, lado]).delta).toEqual([900, 0, 0])
  })

  it('para na parede e anda junto dela no outro eixo (diagonal no canto)', () => {
    const r = pararAoEncostar(cx(0, 600, 300, 800), [500, 0, -900], [], [parede])
    expect(r.delta).toEqual([500, 0, -300])
    expect(r.encostos).toEqual([{ eixo: 'z', nome: 'a parede' }])
  })

  it('o que já cruzava a peça no começo não barra (para não travar quem está sobreposto)', () => {
    const els = [{ id: 'a', tipo: 'caixa', x: 0, y: 0, z: 0, L: 600, A: 800, P: 500 }, { id: 'b', tipo: 'caixa', x: 300, y: 0, z: 0, L: 600, A: 800, P: 500 }, { id: 't', tipo: 'aparelho', ap: 'tapete', x: 0, y: 0, z: 0, L: 3000, A: 10, P: 2000 }]
    expect(obstaculosDoArrasto(els, ['a'], cx(0, 600, 0, 500))).toHaveLength(0)
  })

  it('mostra a folga até o próximo no sentido do movimento', () => {
    expect(folgasNoSentido(cx(0, 600, 300, 800), [100, 0, -50], [cx(1000, 1600, 300, 800)], [parede])).toEqual([
      { eixo: 'x', sentido: 1, mm: 400, nome: 'Balcão' },
      { eixo: 'z', sentido: -1, mm: 300, nome: 'a parede' },
    ])
  })
})
