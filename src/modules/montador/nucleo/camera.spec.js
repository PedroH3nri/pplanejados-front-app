import { describe, expect, it } from 'vitest'
import { aplicarZoom, cameraInicial, enquadrar, girar, precisaEnquadrar } from './camera.js'

describe('câmera do montador', () => {
  it('zoom anda ~15% por clique e fica entre 50% e 800%', () => {
    const c = cameraInicial()
    expect(aplicarZoom(c, 1).zoom).toBeCloseTo(1.15)
    expect(aplicarZoom(c, 100).zoom).toBe(8)
    expect(aplicarZoom(c, -100).zoom).toBe(0.5)
  })

  it('arrastar gira e o pitch fica entre 0 e 70 graus', () => {
    const c = girar(cameraInicial(), 100, 1000)
    expect(c.yaw).toBeCloseTo(-21)
    expect(c.pitch).toBe(70)
  })

  it('enquadrar centraliza nas peças e volta o zoom a 100%', () => {
    const pecas = [{ x0: 0, x1: 1000, y0: 0, y1: 2000, z0: 0, z1: 600 }]
    const c = enquadrar({ ...cameraInicial(), zoom: 3 }, pecas)
    expect(c.centro).toEqual([500, 1000, 300])
    expect(c.zoom).toBe(1)
    expect(precisaEnquadrar(c, pecas)).toBe(false)
    expect(precisaEnquadrar(c, [{ x0: 0, x1: 5000, y0: 0, y1: 2700, z0: 0, z1: 5000 }])).toBe(true)
  })
})
