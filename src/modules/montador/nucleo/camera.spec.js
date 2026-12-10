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

describe('giro em torno do meio do ambiente', () => {
  it('o pivô fica parado na tela e o centro da câmera gira em volta dele', async () => {
    const { girarEmTorno, eixosCamera, direcao, meio } = await import('./camera.js')
    const pivo = meio([{ x0: 0, x1: 4000, y0: 0, y1: 2700, z0: 0, z1: 3500 }])
    expect(pivo).toEqual([2000, 1350, 1750])
    const cam = { ...cameraInicial(), centro: [3000, 1000, 500], raio: 3000 }
    const tela = (c) => { const { dir, cima } = eixosCamera(c); const v = pivo.map((p, i) => p - c.centro[i]); return [v[0] * dir[0] + v[1] * dir[1] + v[2] * dir[2], v[0] * cima[0] + v[1] * cima[1] + v[2] * cima[2]] }
    const novo = girarEmTorno(cam, 120, -40, pivo)
    expect(novo.yaw).not.toBe(cam.yaw)
    tela(novo).forEach((v, i) => expect(v).toBeCloseTo(tela(cam)[i], 6))
    const dist = (c) => Math.hypot(...c.centro.map((x, i) => x - pivo[i]))
    expect(dist(novo)).toBeCloseTo(dist(cam), 6)
    expect(direcao(novo)).not.toEqual(direcao(cam))
  })
})

describe('zoom no eixo do ambiente', () => {
  it('o meio do ambiente fica parado na tela ao aproximar e afastar', async () => {
    const { zoomNoPivo, eixosCamera } = await import('./camera.js')
    const pivo = [2000, 1350, 1750]
    const cam = { ...cameraInicial(), centro: [3000, 1000, 500], raio: 3000 }
    const tela = (c) => { const { dir, cima } = eixosCamera(c); const v = pivo.map((p, i) => p - c.centro[i]); return [v[0] * dir[0] + v[1] * dir[1] + v[2] * dir[2], v[0] * cima[0] + v[1] * cima[1] + v[2] * cima[2]].map((x) => x * c.zoom) }
    for (const cliques of [3, -2]) {
      const novo = zoomNoPivo(cam, cliques, pivo, 1200, 800)
      expect(novo.zoom).not.toBe(cam.zoom)
      tela(novo).forEach((v, i) => expect(v).toBeCloseTo(tela(cam)[i], 6))
    }
  })
})
