import { describe, expect, it } from 'vitest'
import { arrastarPonto, conferir, distancias, duplicarPonto, mudarDistancia, mudarTamanho, pontoDoRascunho, rascunhoDoPonto, resumoDoPonto } from './pontosParede.js'
import { problema } from './planta.js'

const RET = [[0, 0], [3300, 0], [3300, 2800], [0, 2800]]
const planta = (pontos = [], extra = {}) => ({ cantos: RET, pe_direito: 2700, aberturas: [], pilares: [], pontos, detalhes: [], ...extra })

describe('pontos da parede medidos como na obra', () => {
  it('ponto novo vem com o primeiro modelo do tipo e a zona morta dele', () => {
    const r = rascunhoDoPonto(planta(), 0, null, 'quadro')
    expect([r.L, r.A, r.sai, r.zona, r.variante]).toEqual([300, 350, 100, 100, '12'])
    expect(r.x).toBe(1650)
  })

  it('as quatro distâncias saem das bordas do ponto', () => {
    const r = { parede: 0, tipo: 'tomada', x: 500, y: 300, L: 100, A: 50 }
    expect(distancias(planta(), r)).toEqual({ esq: 450, dir: 2750, chao: 275, teto: 2375 })
  })

  it('mudar uma distância mexe só naquela borda e o tamanho sai da diferença', () => {
    const r = { parede: 0, tipo: 'tomada', x: 500, y: 300, L: 100, A: 50 }
    const { rascunho } = mudarDistancia(planta(), r, 'esq', 400)
    expect([rascunho.x, rascunho.L]).toEqual([475, 150])
    expect(distancias(planta(), rascunho).dir).toBe(2750)
    const alto = mudarDistancia(planta(), r, 'teto', 2000).rascunho
    expect([alto.y, alto.A]).toEqual([487.5, 425])
  })

  it('valor que passa da parede, do chão ou do teto é recusado com aviso', () => {
    const r = { parede: 1, tipo: 'quadro', x: 1400, y: 1500, L: 300, A: 350 }
    expect(mudarDistancia(planta(), r, 'dir', -10).erro).toMatch('passaria do fim da parede B (2.800 mm)')
    expect(mudarDistancia(planta(), r, 'esq', 2600).erro).toMatch('ficaria sem tamanho')
    expect(mudarTamanho(planta(), { ...r, y: 100 }, 300, 350).erro).toMatch('passaria do chão')
    expect(conferir(planta(), { ...r, y: 2600 }).erro).toMatch('passaria do teto (2.700 mm)')
  })

  it('ponto em cima do vão da janela ou da porta é recusado', () => {
    const comJanela = planta([], { aberturas: [{ id: 'a', parede: 0, tipo: 'janela', x: 1200, largura: 1200, altura: 1100, peitoril: 1000 }] })
    expect(conferir(comJanela, { parede: 0, tipo: 'quadro', x: 1650, y: 1500, L: 300, A: 350 }).erro).toMatch('cairia no vão da janela da parede A')
    expect(conferir(comJanela, { parede: 0, tipo: 'tomada', x: 1650, y: 300, L: 100, A: 50 }).rascunho).toBeTruthy()
  })

  it('teto inclinado: vale o teto mais baixo sob o ponto', () => {
    const inclinada = planta([], { alturas: { 0: 2400, 1: 3000 } })
    expect(conferir(inclinada, { parede: 0, tipo: 'ar', x: 400, y: 2300, L: 800, A: 300 }).erro).toMatch('passaria do teto')
    expect(conferir(inclinada, { parede: 0, tipo: 'ar', x: 2800, y: 2300, L: 800, A: 300 }).rascunho).toBeTruthy()
  })

  it('o ponto salvo guarda centro, tamanho, zona e saída, e a planta aceita', () => {
    const r = { ...rascunhoDoPonto(planta(), 0, null, 'tomada'), x: 700.4, y: 300 }
    const pt = pontoDoRascunho(r, 'q1')
    expect(pt).toEqual({ id: 'q1', parede: 0, tipo: 'tomada', x: 700, y: 300, obs: '', ocupa: { largura: 100, altura: 50 }, sai: 10, variante: '4x2' })
    expect(problema(planta([pt]))).toBeNull()
    expect(resumoDoPonto(planta([pt]), pt)).toBe('100 × 50 · 650 da esq., 275 do chão')
  })

  it('a planta recusa ponto com tamanho passando do começo, do chão ou do teto (como o back)', () => {
    const q = { id: 'q', parede: 0, tipo: 'quadro', x: 1000, y: 1500, obs: '', ocupa: { largura: 300, altura: 400 } }
    expect(problema(planta([{ ...q, x: 3200 }]))).toMatch('passa do fim')
    expect(problema(planta([{ ...q, x: 100 }]))).toMatch('passa do começo')
    expect(problema(planta([{ ...q, y: 2600 }]))).toMatch('passa do teto')
    expect(problema(planta([{ ...q, y: 100 }]))).toMatch('passa do chão')
  })
})

describe('arrastar o ponto na prévia', () => {
  const tomada = (id, x, y) => ({ id, parede: 0, tipo: 'tomada', x, y, ocupa: { largura: 100, altura: 50 } })
  const r = { id: null, parede: 0, tipo: 'tomada', x: 1000, y: 300, L: 100, A: 50, zona: 0, sai: 0 }

  it('sem encaixe anda de 10 em 10 mm e para no fim da parede', () => {
    expect(arrastarPonto(planta(), r, 1234, 333).rascunho).toMatchObject({ x: 1230, y: 330 })
    expect(arrastarPonto(planta(), r, 9000, 333).rascunho.x).toBe(3250)
  })

  it('alinha com o centro de outro ponto e na altura de costume, com a guia', () => {
    const res = arrastarPonto(planta([tomada('q1', 2000, 1100)]), r, 2012, 1092, 20)
    expect([res.rascunho.x, res.rascunho.y]).toEqual([2000, 1100])
    expect(res.guias).toEqual(expect.arrayContaining([{ eixo: 'x', v: 2000 }, { eixo: 'y', v: 1100 }]))
  })

  it('encaixa no mesmo espaçamento entre os vizinhos da fileira e mostra as cotas', () => {
    const p = planta([tomada('q1', 500, 300), tomada('q2', 1500, 300)])
    const res = arrastarPonto(p, r, 1008, 305, 20)
    expect(res.rascunho.x).toBe(1000)
    expect(res.cotas.map((c) => Math.round(c.g))).toEqual([400, 400])
  })

  it('Shift (sem encaixe) não puxa para a guia', () => {
    expect(arrastarPonto(planta([tomada('q1', 2000, 1100)]), r, 2012, 1092, 20, false).rascunho).toMatchObject({ x: 2010, y: 1090 })
  })

  it('não entra no vão da janela', () => {
    const p = planta([], { aberturas: [{ id: 'a1', parede: 0, tipo: 'janela', x: 800, largura: 1200, altura: 1000, peitoril: 1000 }] })
    expect(arrastarPonto(p, r, 1200, 1500).erro).toMatch(/vão/)
  })
})

describe('duplicar o ponto no modal', () => {
  const tomada = { id: 'q1', parede: 0, tipo: 'tomada', x: 1000, y: 300, ocupa: { largura: 100, altura: 60 }, zona: 15 }

  it('põe a cópia ao lado, na mesma altura e tamanho, com as zonas mortas encostadas', () => {
    const pl = planta([tomada]), r = rascunhoDoPonto(pl, 0, tomada)
    const { rascunho } = duplicarPonto(pl, r)
    expect(rascunho).toMatchObject({ id: null, tipo: 'tomada', x: 1115, y: 300, L: 100, A: 60, zona: 15 })
  })

  it('pula o lugar já ocupado por outro ponto e, no fim da parede, vai para a esquerda', () => {
    const vizinho = { ...tomada, id: 'q2', x: 1115 }
    expect(duplicarPonto(planta([tomada, vizinho]), rascunhoDoPonto(planta(), 0, tomada)).rascunho.x).toBe(1230)
    const noFim = { ...tomada, x: 3300 - 50 }
    expect(duplicarPonto(planta([noFim]), rascunhoDoPonto(planta(), 0, noFim)).rascunho.x).toBe(3135)
  })

  it('avisa quando não há lugar livre na parede', () => {
    const largo = { ...tomada, x: 1650, ocupa: { largura: 3290, altura: 60 }, zona: 0 }
    expect(duplicarPonto(planta([largo]), rascunhoDoPonto(planta(), 0, largo)).erro).toMatch(/Não coube outro ponto igual/)
  })
})
