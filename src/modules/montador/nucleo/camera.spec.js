import { describe, expect, it } from 'vitest'
import { aplicarZoom, cameraInicial, enquadrar, girar, precisaEnquadrar, mostrarCaixa, parteAVista } from './camera.js'

describe('câmera do montador', () => {
  it('zoom anda ~15% por clique e fica entre 10% e 4.000%', () => {
    const c = cameraInicial()
    expect(aplicarZoom(c, 1).zoom).toBeCloseTo(1.15)
    expect(aplicarZoom(c, 100).zoom).toBe(40)
    expect(aplicarZoom(c, -100).zoom).toBe(0.1)
  })

  it('arrastar gira e o pitch vai da vista de baixo até a de cima', () => {
    const c = girar(cameraInicial(), 100, 1000)
    expect(c.yaw).toBeCloseTo(-21)
    expect(c.pitch).toBe(89.9)
    // (Pedro, 18/12) dá para olhar o fundo do móvel por baixo
    expect(girar(cameraInicial(), 0, -1000).pitch).toBe(-89.9)
  })

  it('roda: pinça aproxima; no trackpad dois dedos arrastam e com Shift giram; no mouse a roda aproxima', async () => {
    const { gestoDaRoda } = await import('./camera.js')
    expect(gestoDaRoda({ ctrlKey: true, deltaY: -20, deltaX: 0 }, true)).toEqual({ tipo: 'zoom', cliques: 0.5 })
    expect(gestoDaRoda({ deltaY: -120, deltaX: 0 }, false)).toEqual({ tipo: 'zoom', cliques: 1 })
    expect(gestoDaRoda({ deltaY: 10, deltaX: -4 }, true)).toEqual({ tipo: 'deslocar', dx: 4, dy: -10 })
    expect(gestoDaRoda({ shiftKey: true, deltaY: 6, deltaX: 0 }, true).tipo).toBe('girar')
  })

  // (Pedro, 18/12) mouse no Mac com "Uso trackpad" ligado: a roda dá zoom, o trackpad segue arrastando
  it('reconhece a roda do mouse mesmo com a chave do trackpad ligada', async () => {
    const { gestoDaRoda } = await import('./camera.js')
    expect(gestoDaRoda({ deltaY: 100, deltaX: 0, wheelDeltaY: -120, deltaMode: 0 }, true).tipo).toBe('zoom')
    expect(gestoDaRoda({ deltaY: 3, deltaX: 0, deltaMode: 1 }, true).tipo).toBe('zoom')
    expect(gestoDaRoda({ deltaY: 4, deltaX: 0, wheelDeltaY: -12, deltaMode: 0 }, true).tipo).toBe('deslocar')
    expect(gestoDaRoda({ deltaY: 40, deltaX: 2, wheelDeltaY: -120, deltaMode: 0 }, true).tipo).toBe('deslocar')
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

describe('giro começando no vazio', () => {
  const movel = { x0: 0, x1: 800, y0: 0, y1: 700, z0: 0, z1: 400 }

  it('o móvel anda na tela tão pouco quanto ao arrastar em cima dele, mesmo com o centro da vista longe em profundidade', async () => {
    const { girarEmTorno, pivoPerto, eixosCamera, direcao } = await import('./camera.js')
    const base = { yaw: 24, pitch: 14, zoom: 6, raio: 3000 }, frente = direcao(base), meioDoMovel = [400, 350, 200]
    const cam = { ...base, centro: meioDoMovel.map((v, i) => v - frente[i] * 4000) }
    const anda = (pivo) => {
      const novo = girarEmTorno(cam, 60, 0, pivo)
      const naTela = (c) => { const { dir, cima } = eixosCamera(c), v = meioDoMovel.map((m, i) => m - c.centro[i]); return [dir, cima].map((e) => e.reduce((t, k, i) => t + k * v[i], 0)) }
      const [a, b] = [naTela(cam), naTela(novo)]
      return Math.hypot(a[0] - b[0], a[1] - b[1])
    }
    const noVazio = pivoPerto(cam, [movel], 500, -200, 1000, 700)
    expect(anda(null)).toBeGreaterThan(1500)
    expect(anda(noVazio)).toBeLessThan(400)
  })

  it('escolhe o móvel mais perto do cursor e, com um atrás do outro, o da frente; sem móvel não há eixo', async () => {
    const { pivoPerto } = await import('./camera.js')
    const cam = { yaw: 0, pitch: 0, zoom: 1, raio: 2000, centro: [400, 350, 200] }
    const longe = { ...movel, x0: 3000, x1: 3800 }, atras = { ...movel, z0: -3000, z1: -2600 }
    expect(pivoPerto(cam, [longe, atras, movel], 0, 0, 1000, 1000)[2]).toBeCloseTo(200)
    expect(pivoPerto(cam, [longe, atras, movel], 600, 0, 1000, 1000)[0]).toBeGreaterThanOrEqual(2799)
    expect(pivoPerto(cam, [], 0, 0, 1000, 1000)).toBeNull()
  })
})

describe('zoom no cursor', () => {
  it('o ponto sob o mouse fica parado na tela, mesmo longe do meio (móvel no canto)', async () => {
    const { zoomNoCursor, eixosCamera, mmPorPixel } = await import('./camera.js')
    const cam = { ...cameraInicial(), centro: [4000, 1200, 2000], raio: 6000 }
    const [ox, oy] = [500, -300]
    const s = mmPorPixel(cam, 1200, 800), { dir, cima } = eixosCamera(cam)
    const ponto = cam.centro.map((c, i) => c + (dir[i] * ox - cima[i] * oy) * s)
    const naTela = (c) => {
      const e = eixosCamera(c), k = mmPorPixel(c, 1200, 800), v = ponto.map((p, i) => p - c.centro[i])
      return [(v[0] * e.dir[0] + v[1] * e.dir[1] + v[2] * e.dir[2]) / k, -(v[0] * e.cima[0] + v[1] * e.cima[1] + v[2] * e.cima[2]) / k]
    }
    for (const cliques of [4, -2]) {
      const novo = zoomNoCursor(cam, cliques, ox, oy, 1200, 800)
      expect(novo.zoom).not.toBe(cam.zoom)
      naTela(novo).forEach((v, i) => expect(v).toBeCloseTo([ox, oy][i], 4))
    }
  })
})

describe('mostrar o elemento novo', () => {
  const cam = { yaw: 0, pitch: 14, zoom: 1, centro: [1600, 1300, 2700], raio: 3400 }
  const chapa = { x0: 1500, x1: 1518, y0: 0, y1: 700, z0: 1000, z1: 1350 }
  const armario = { x0: 0, x1: 3000, y0: 0, y1: 2400, z0: 2000, z1: 2600 }

  it('não mexe na vista quando ele já aparece', () => {
    expect(mostrarCaixa(cam, chapa, [], true)).toBe(cam)
  })

  it('fora da tela, põe no meio sem girar', () => {
    expect(mostrarCaixa(cam, chapa, [])).toMatchObject({ yaw: 0, pitch: 14, zoom: 1, centro: [1509, 350, 1175] })
  })

  it('atrás de um móvel, gira até ele aparecer', () => {
    expect(parteAVista(cam, chapa, [armario])).toBe(0)
    expect(parteAVista(mostrarCaixa(cam, chapa, [armario], true), chapa, [armario])).toBeGreaterThanOrEqual(0.75)
  })

  it('muito de perto, afasta até caber', () => {
    expect(mostrarCaixa({ ...cam, zoom: 20 }, chapa, []).zoom).toBeLessThan(8)
  })
})
