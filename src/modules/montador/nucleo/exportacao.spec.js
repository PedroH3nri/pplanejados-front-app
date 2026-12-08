import { describe, expect, it } from 'vitest'
import casos from './casos/exportacao.json'
import exemplos from './exemplos.json'
import { glb, malhas } from './exportacao.js'

describe('modelo 3D da AR', () => {
  it.each(casos.map((c) => [c.nome, c]))('%s: malhas iguais ao back', (_, caso) => {
    const ms = malhas(caso.exemplo ? exemplos[caso.exemplo] : caso.projeto)
    expect(ms.map((m) => m.nome)).toEqual(caso.saida.map((m) => m.nome))
    ms.forEach((m, i) => {
      const esperado = caso.saida[i]
      m.cor.forEach((v, j) => expect(v).toBeCloseTo(esperado.cor[j], 5))
      expect(m.caixas).toHaveLength(esperado.caixas.length)
      m.caixas.forEach((c, k) => c.forEach((v, j) => expect(v).toBeCloseTo(esperado.caixas[k][j], 5)))
    })
  })

  it('GLB com cabeçalho, JSON e binário consistentes', () => {
    const dados = glb(malhas(exemplos.referencia))
    const dv = new DataView(dados.buffer)
    expect(new TextDecoder().decode(dados.slice(0, 4))).toBe('glTF')
    expect(dv.getUint32(8, true)).toBe(dados.byteLength)
    const nJson = dv.getUint32(12, true)
    const gltf = JSON.parse(new TextDecoder().decode(dados.slice(20, 20 + nJson)))
    expect(dv.getUint32(20 + nJson, true)).toBe(gltf.buffers[0].byteLength)
    for (const v of gltf.bufferViews) expect(v.byteOffset % 4).toBe(0)
    const alturas = gltf.accessors.filter((a) => a.max).map((a) => a.max[1])
    expect(Math.max(...alturas)).toBeCloseTo(2.3, 3)
  })

  it('aéreo fica na altura do projeto (chão do projeto em y = 0)', () => {
    const aereo = { id: 'e1', tipo: 'caixa', L: 800, A: 700, P: 350, e: 18, N: 1, n: 0, x: 0, y: 1500, z: 0 }
    const ys = malhas({ nome: 'Aéreo', elementos: [aereo], ov: {} }).flatMap((m) => m.caixas.map((c) => c[1]))
    expect(Math.min(...ys)).toBeCloseTo(1.5, 5)
  })
})
