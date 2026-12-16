import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { LUZES, QUALIDADES, vistaInicial } from './opcoes.js'

describe('opções do modo render', () => {
  it('qualidade sobe em amostras e toda luz tem sol, céu e exposição', () => {
    expect(QUALIDADES.rascunho.n).toBeLessThan(QUALIDADES.boa.n)
    expect(QUALIDADES.boa.n).toBeLessThan(QUALIDADES.maxima.n)
    for (const l of Object.values(LUZES)) expect([l.sol.length, l.ceu.length, l.exp > 0]).toEqual([3, 4, true])
  })

  it('vista inicial fica do lado de onde o montador olhava, fora do ambiente e olhando o centro', () => {
    const caixa = new THREE.Box3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(4000, 2700, 3000))
    const v = vistaInicial(caixa, { yaw: 30, pitch: 20 })
    expect(v.alvo).toEqual([2000, 1100, 1500])
    expect(v.pos[2]).toBeGreaterThan(3000)
    expect(v.pos[0]).toBeGreaterThan(2000)
    expect(v.pos[1]).toBeGreaterThan(1100)
  })
})
