import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { caixasAparelho, MEDIDAS_PADRAO } from './aparelhos.js'
import { MODELOS } from './biblioteca/modelos.js'
import { chaveDaForma, cooktopDoTampo, modeloNoAmbiente, temModelo, trocaPeloModelo } from './biblioteca/visual.js'
import { pecasNoAmbiente } from './geometria.js'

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

  it.each([[4, 0], [5, 90], [4, 180], [5, 270]])('cooktop de %i bocas do tampo girado %i° fica sobre a placa', (bocas, rot) => {
    const tampo = { id: 't1', tipo: 'painel', orient: 'horizontal', papel: 'tampo', mat: 'pedra', pedra: 'granito', L: 1800, A: 600, P: 600, e: 20, x: 500, y: 880, z: 0, rot, cooktop: bocas }
    const pecas = pecasNoAmbiente(tampo, {})
    const placa = pecas.find((p) => p.g === 'cooktop')
    expect(temModelo(tampo)).toBe(true)
    expect(pecas.filter((p) => trocaPeloModelo(tampo, p)).map((p) => p.g).sort()[0]).toBe('cooktop')
    expect(trocaPeloModelo(tampo, pecas.find((p) => p.g === 'painel'))).toBe(false)
    const b = new THREE.Box3().setFromObject(modeloNoAmbiente(cooktopDoTampo(tampo, placa)))
    for (const [eixo, a0, a1] of [['x', placa.x0, placa.x1], ['z', placa.z0, placa.z1]]) {
      expect(b.min[eixo]).toBeGreaterThanOrEqual(a0 - 2)
      expect(b.max[eixo]).toBeLessThanOrEqual(a1 + 2)
      expect(b.max[eixo] - b.min[eixo]).toBeGreaterThan((a1 - a0) * 0.9)
    }
    expect(b.min.y).toBeCloseTo(placa.y0, 0)
  })

  it('indução e acabamento mudam a forma; escuro antigo vira inox preto', () => {
    const ck = { tipo: 'aparelho', ap: 'cooktop', L: 600, A: 8, P: 520, bocas: 4 }
    expect(chaveDaForma(ck)).not.toBe(chaveDaForma({ ...ck, inducao: true }))
    const cores = (el) => { const s = new Set(); MODELOS.geladeira(el).traverse((o) => o.material && s.add(o.material.color.getHexString())); return [...s].sort().join() }
    const gel = { tipo: 'aparelho', ap: 'geladeira', ...MEDIDAS_PADRAO.geladeira }
    expect(cores({ ...gel, escuro: true })).toBe(cores({ ...gel, acab: 'inox-preto' }))
    expect(cores({ ...gel, acab: 'branco' })).not.toBe(cores(gel))
  })
})
