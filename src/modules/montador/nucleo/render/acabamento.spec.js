import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { criarAcabamento, desenhoDaPedra, uvPlano } from './acabamento.js'
import { sorteio } from './sorteio.js'

describe('acabamento do render', () => {
  it('o sorteio do veio é fixo para a peça e varia de uma para outra', () => {
    expect(sorteio('e1/p1', 1)).toBe(sorteio('e1/p1', 1))
    const s = Array.from({ length: 200 }, (_, i) => sorteio(`e${i}/p`, 1))
    expect(new Set(s.map((v) => Math.floor(v * 10))).size).toBe(10)
    expect(Math.min(...s) >= 0 && Math.max(...s) < 1).toBe(true)
  })

  it('desenho da pedra pelo nome do cadastro', () => {
    expect(['Mármore Carrara', 'Granito preto São Gabriel', 'Quartzo branco', undefined].map(desenhoDaPedra)).toEqual(['veio', 'granito', 'quartzo', 'quartzo'])
  })

  it('arredonda a quina sem mudar a medida e deixa vidro e peça fina como estão', () => {
    const caixa = (l, a, p, m = {}) => {
      const o = new THREE.Mesh(new THREE.BoxGeometry(l, a, p), new THREE.MeshStandardMaterial(m))
      o.userData.el = 'e1'
      return o
    }
    const porta = caixa(400, 700, 18), vidro = caixa(400, 700, 6, { transparent: true }), fundo = caixa(400, 700, 3)
    criarAcabamento().arredondar(new THREE.Group().add(porta, vidro, fundo))
    expect(porta.geometry.type).toBe('RoundedBoxGeometry')
    porta.geometry.computeBoundingBox()
    expect(porta.geometry.boundingBox.getSize(new THREE.Vector3()).toArray().map(Math.round)).toEqual([400, 700, 18])
    expect([vidro.geometry.type, fundo.geometry.type]).toEqual(['BoxGeometry', 'BoxGeometry'])
  })

  it('UV do piso sai em mm do cômodo, na face de cima', () => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(3600, 60, 1800))
    o.position.set(1800, -30, 900)
    o.updateMatrixWorld(true)
    const g = uvPlano(o, 1800), nor = g.attributes.normal, uv = g.attributes.uv
    const deCima = Array.from({ length: uv.count }, (_, i) => i).filter((i) => nor.getY(i) > 0.9)
    expect(Math.max(...deCima.map((i) => uv.getX(i)))).toBeCloseTo(2)
    expect(Math.max(...deCima.map((i) => uv.getY(i)))).toBeCloseTo(1)
  })
})
