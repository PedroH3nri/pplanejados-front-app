import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { caixasAparelho, MEDIDAS_PADRAO } from './aparelhos.js'
import { MODELOS } from './biblioteca/modelos.js'
import { chaveDaForma, modeloNoAmbiente, temModelo } from './biblioteca/visual.js'

/** Caixa envolvente das caixas oficiais do aparelho. */
function envolventeOficial(el) {
  const b = new THREE.Box3()
  for (const [, x0, x1, y0, y1, z0, z1] of caixasAparelho(el)) b.union(new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)))
  return b
}

const TIPOS = Object.keys(MEDIDAS_PADRAO)
/** Partes que saem da caixa de propósito e não batem em nada (a toalha pendurada abaixo da barra). */
const SAI_DA_CAIXA = { toalheiro: ['min y'] }

describe('biblioteca de modelos detalhados', () => {
  it('todo aparelho do catálogo tem modelo detalhado', () => {
    expect(TIPOS.filter((ap) => !MODELOS[ap])).toEqual([])
  })

  it.each(TIPOS)('%s cabe na caixa oficial, com folga de 6 por cento ou 40 mm', (ap) => {
    const el = { tipo: 'aparelho', ap, ...MEDIDAS_PADRAO[ap] }
    const oficial = envolventeOficial(el)
    const visual = new THREE.Box3().setFromObject(MODELOS[ap](el))
    const tam = oficial.getSize(new THREE.Vector3())
    const folga = (eixo) => Math.max(40, tam[eixo] * 0.06)
    for (const eixo of ['x', 'y', 'z']) {
      if (!SAI_DA_CAIXA[ap]?.includes(`min ${eixo}`)) expect(visual.min[eixo], `${ap} min ${eixo}`).toBeGreaterThanOrEqual(oficial.min[eixo] - folga(eixo))
      expect(visual.max[eixo], `${ap} max ${eixo}`).toBeLessThanOrEqual(oficial.max[eixo] + folga(eixo))
    }
  })

  it.each([0, 90, 180, 270])('modelo girado %i° fica na mesma pegada das peças da geometria', (rot) => {
    const base = { id: 'a1', tipo: 'aparelho', ap: 'geladeira', L: 700, A: 1800, P: 650, x: 1000, y: 0, z: 200 }
    const local = new THREE.Box3().setFromObject(modeloNoAmbiente({ ...base, x: 0, z: 0 }))
    const b = new THREE.Box3().setFromObject(modeloNoAmbiente({ ...base, rot }))
    const [lx0, lx1, lz0, lz1] = [local.min.x, local.max.x, local.min.z, local.max.z]
    const esperado = { 0: [lx0, lx1, lz0, lz1], 90: [lz0, lz1, 700 - lx1, 700 - lx0], 180: [700 - lx1, 700 - lx0, 650 - lz1, 650 - lz0], 270: [650 - lz1, 650 - lz0, lx0, lx1] }[rot]
    expect(b.min.x).toBeCloseTo(1000 + esperado[0], 0)
    expect(b.max.x).toBeCloseTo(1000 + esperado[1], 0)
    expect(b.min.z).toBeCloseTo(200 + esperado[2], 0)
    expect(b.max.z).toBeCloseTo(200 + esperado[3], 0)
  })

  it('a forma não depende de posição, giro nem nome', () => {
    const a = { tipo: 'aparelho', ap: 'forno', L: 600, A: 600, P: 560, x: 0, rot: 0, nome: 'A' }
    expect(chaveDaForma(a)).toBe(chaveDaForma({ ...a, x: 900, rot: 180, nome: 'B', id: 'x' }))
    expect(chaveDaForma(a)).not.toBe(chaveDaForma({ ...a, escuro: true }))
    expect(temModelo(a)).toBe(true)
    expect(temModelo({ tipo: 'caixa' })).toBe(false)
  })
})
