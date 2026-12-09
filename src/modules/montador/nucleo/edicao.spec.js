import { describe, expect, it } from 'vitest'
import { apagar, arrastarComIma, colar, copiar, deitar, dimsEl, encostar, facesDeEncosto, girar, imaNaParede, moverComTrava, novoElemento, pontosGuia, travado } from './edicao.js'

const lat = (id, x) => ({ id, tipo: 'painel', orient: 'lateral', x, y: 0, z: 0, rot: 0, L: 600, A: 700, P: 350, e: 18 })
const proj = (elementos, ov = {}) => ({ versao_esquema: 1, nome: 't', moveis: [], elementos, ov, ocultas: {} })

describe('edição do montador', () => {
  it('cria o elemento à direita do que existe, com o próximo id', () => {
    const el = novoElemento(proj([lat('e1', 0), lat('e7', 500)]), 'painel', { orient: 'horizontal' })
    expect(el).toMatchObject({ id: 'e8', x: 518, orient: 'horizontal', L: 600 })
  })

  it('girar troca largura e profundidade da pegada; deitar troca a orientação da chapa', () => {
    const cx = novoElemento(proj([]), 'caixa')
    expect(dimsEl(girar(cx))).toEqual([350, 700, 600])
    expect(deitar(lat('e1', 0)).orient).toBe('horizontal')
    expect(deitar(deitar(lat('e1', 0))).orient).toBe('lateral')
  })

  it('a seta anda 10 mm e trava exatamente no alinhamento com outro elemento', () => {
    const els = [lat('e1', 0), lat('e2', 25)]
    const a = moverComTrava(els, ['e1'], 'x', 1)
    expect(a.elementos[0].x).toBe(7)
    expect(a.alinhou).toMatchObject({ outro: 'e2', borda: 1, ponta: 0 })
    const b = moverComTrava(a.elementos, ['e1'], 'x', 1)
    expect(b.elementos[0].x).toBe(17)
  })

  it('não desce abaixo do chão e para no chão', () => {
    const r = moverComTrava([{ ...lat('e1', 0), y: 4 }], ['e1'], 'y', -1)
    expect(r.elementos[0].y).toBe(0)
    expect(r.alinhou).toMatchObject({ outro: null, t: 0 })
  })

  it('travadinha segura a mesma tecla por ~0,45 s', () => {
    const t = { eixo: 'x', dir: 1, chave: 'e1', t: 1000 }
    expect(travado(t, 'x', 1, 'e1', 1300)).toBe(true)
    expect(travado(t, 'x', 1, 'e1', 1500)).toBe(false)
    expect(travado(t, 'x', -1, 'e1', 1300)).toBe(false)
  })

  it('arrastar gruda a 12 mm das bordas e nunca fica abaixo do chão', () => {
    const els = [lat('e1', 0), lat('e2', 1000)]
    expect(arrastarComIma(els, 'e1', 'x', 990)).toBe(982)
    expect(arrastarComIma(els, 'e1', 'x', 1010)).toBe(1018)
    expect(arrastarComIma(els, 'e1', 'x', 500)).toBe(500)
    expect(arrastarComIma(els, 'e1', 'y', -40)).toBe(0)
  })

  it('encosta em cima, ao lado e encaixa a chapa deitada entre duas laterais', () => {
    const a = lat('e1', 0), b = lat('e2', 782), c = { ...lat('e3', 2000), orient: 'horizontal' }
    expect(encostar(c, a, 'cima')).toMatchObject({ x: 0, y: 700 })
    expect(encostar(c, a, 'dir')).toMatchObject({ x: 18, y: 0 })
    expect(encostar(c, a, 'dentroB', [a, b, c])).toMatchObject({ x: 18, y: 0, L: 764, P: 350, orient: 'horizontal' })
    expect(encostar(c, a, 'dentroT', [a, b, c])).toMatchObject({ y: 682 })
    expect(encostar(c, b, 'dentroB', [a, b, c])).toBeNull()
  })

  it('copiar e colar leva as texturas e cola ao lado com ids novos', () => {
    const p = proj([lat('e1', 0)], { 'e1/painel-1': { tex: 'freijo' } })
    const { projeto, ids } = colar(p, copiar(p, ['e1']))
    expect(ids).toEqual(['e2'])
    expect(projeto.elementos[1].x).toBe(18)
    expect(projeto.ov['e2/painel-1']).toEqual({ tex: 'freijo' })
  })

  it('apagar leva junto as texturas e as peças ocultas', () => {
    const p = { ...proj([lat('e1', 0), lat('e2', 100)], { 'e1/painel-1': { tex: 'x' }, 'e2/painel-1': { tex: 'y' } }), ocultas: { 'e1/painel-1': true } }
    const r = apagar(p, ['e1'])
    expect(r.elementos.map((e) => e.id)).toEqual(['e2'])
    expect(Object.keys(r.ov)).toEqual(['e2/painel-1'])
    expect(r.ocultas).toEqual({})
  })
})

describe('pontosGuia', () => {
  it('traça a guia horizontal na altura alinhada, cobrindo os dois elementos', () => {
    const a = { id: 'e1', tipo: 'caixa', L: 600, A: 700, P: 350, x: 0, y: 0, z: 0 }
    const b = { id: 'e2', tipo: 'caixa', L: 400, A: 300, P: 300, x: 700, y: 700, z: 0 }
    expect(pontosGuia({ eixo: 'y', t: 700, outro: 'e1' }, [a, b], ['e2'])).toEqual([[-60, 700, 352], [1160, 700, 352]])
  })
})

describe('dimsEl confere com a geometria', () => {
  it.each(['lateral', 'horizontal', 'vertical'])('chapa %s ocupa a mesma caixa das peças', async (orient) => {
    const { pecasNoAmbiente } = await import('./geometria.js')
    const el = { ...lat('e1', 100), orient, rot: 90 }
    const pecas = pecasNoAmbiente(el)
    const [L, A, P] = dimsEl(el)
    expect([Math.max(...pecas.map((p) => p.x1)) - 100, Math.max(...pecas.map((p) => p.y1)), Math.max(...pecas.map((p) => p.z1))]).toEqual([L, A, P])
  })
})

describe('ímã das paredes do ambiente', () => {
  const L = { cantos: [[0, 0], [4000, 0], [4000, 2000], [2000, 2000], [2000, 3000], [0, 3000]], internas: [{ id: 'i1', pontos: [[3000, 0], [3000, 1000]], espessura: 100 }] }
  const faces = facesDeEncosto(L)

  it('sem planta usa o retângulo do ambiente', () => {
    expect(facesDeEncosto(null, { L: 3000, P: 600 })).toHaveLength(4)
  })

  it('pega as paredes em esquadro e as duas faces da parede interna', () => {
    expect(faces.filter((f) => f.eixo === 'x').map((f) => f.t).sort((a, b) => a - b)).toEqual([0, 2000, 2950, 3050, 4000])
  })

  it('encosta no fundo quando chega perto', () => {
    const caixa = { x0: 100, x1: 900, z0: 60, z1: 660 }
    expect(imaNaParede(caixa, 'z', -10, faces)).toMatchObject({ delta: -60 })
  })

  it('encosta na face da parede interna e não no eixo dela', () => {
    const caixa = { x0: 2000, x1: 2900, z0: 0, z1: 600 }
    expect(imaNaParede(caixa, 'x', 20, faces).delta).toBe(50)
  })

  it('a coluna solta também segura e encosta o móvel', () => {
    const fs = facesDeEncosto({ ...L, colunas: [{ id: 'c1', x: 1000, z: 2000, formato: 'ret', largura: 300, prof: 300 }] })
    expect(imaNaParede({ x0: 1200, x1: 1800, z0: 1900, z1: 2400 }, 'x', -10, fs).delta).toBe(-50)
  })

  it('a parede segura o móvel até ele passar 250 mm dela', () => {
    const caixa = { x0: 0, x1: 600, z0: 500, z1: 1100 }
    expect(imaNaParede(caixa, 'x', -200, faces).delta).toBe(0)
    expect(imaNaParede(caixa, 'x', -300, faces)).toBeNull()
  })

  it('ignora parede que não passa na frente do móvel e distância maior que o ímã', () => {
    const caixa = { x0: 2100, x1: 2900, z0: 2100, z1: 2700 }
    expect(imaNaParede(caixa, 'x', 0, faces)).toBeNull()
    expect(imaNaParede({ x0: 300, x1: 900, z0: 0, z1: 600 }, 'x', 0, faces)).toBeNull()
  })
})
