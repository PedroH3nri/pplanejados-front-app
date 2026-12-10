import { describe, expect, it } from 'vitest'
import { modeloMoldura, MOLDURAS_PADRAO, registrarMoldura, temMiolo } from './catalogo.js'
import { envolvente, extZ, molduraSolidos } from './solidos.js'
import { descreverMoldura } from './producao.js'

const faces = (m, L = 450, A = 700) => molduraSolidos(0, L, 0, A, 18, { modeloMoldura: m }, extZ)

describe('modelos de moldura do cadastro', () => {
  it.each(MOLDURAS_PADRAO.map((m) => [m.nome, m]))('%s gera a frente inteira, sem ponto fora nem NaN', (_, m) => {
    const sol = faces(m)
    const [x0, x1, y0, y1, z0, z1] = envolvente(sol)
    expect([x0, x1, y0, y1, z0, z1]).toEqual([0, 450, 0, 700, 0, 18])
    expect(sol.flat(2).flat().every(Number.isFinite)).toBe(true)
    expect(sol.every((s) => s.every((f) => f.length >= 3))).toBe(true)
  })

  it('ripado vertical tem um canal a cada passo; horizontal deita os canais', () => {
    const rip = MOLDURAS_PADRAO.find((m) => m.id === 'ripado-vertical')
    const faixas = faces(rip).length - 1
    expect(faixas).toBe(Math.round(450 / rip.passo))
    const deitado = faces({ ...rip, sentido: 'horizontal' })
    expect(deitado.length - 1).toBe(Math.round(700 / rip.passo))
  })

  it('arco no topo fecha no meio da frente; cantos redondos têm leque de triângulos', () => {
    const arco = faces(MOLDURAS_PADRAO.find((m) => m.id === 'arco'))
    const triangulos = arco.filter((s) => s[0].length === 3)
    expect(triangulos.length).toBeGreaterThan(8)
    const redondos = faces(MOLDURAS_PADRAO.find((m) => m.id === 'cantos-redondos'))
    expect(redondos.filter((s) => s[0].length === 3).length).toBeGreaterThan(8)
  })

  it('móvel antigo sem modelo usa o shaker com as medidas dele; modelo sem miolo ignora o miolo', () => {
    expect(modeloMoldura({ molLarg: 80, molProf: 6 })).toMatchObject({ desenho: 'quadro', larg: 80, prof: 6, miolo: true })
    expect(temMiolo({ frente: 'shaker', molMiolo: 'palhinha' })).toBe(true)
    expect(temMiolo({ frente: 'shaker', molMiolo: 'palhinha', molModelo: 'ripado-vertical' })).toBe(false)
  })

  it('modelo novo salvo no cadastro entra no catálogo e descreve a usinagem', () => {
    registrarMoldura({ id: 'teste-boiserie', nome: 'Boiserie', desenho: 'duplo', larg: 40, vao: 30, filete: 8, cantos: 'retos', perfil: 'boleado' })
    const m = modeloMoldura({ molModelo: 'teste-boiserie' })
    expect(m.nome).toBe('Boiserie')
    expect(descreverMoldura(m)).toMatch(/quadro 40 mm \+ filete 8 mm a 30 mm/)
    MOLDURAS_PADRAO.splice(MOLDURAS_PADRAO.findIndex((x) => x.id === 'teste-boiserie'), 1)
  })
})
