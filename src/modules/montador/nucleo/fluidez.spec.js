import { describe, expect, it } from 'vitest'
import { avancarAbertura } from './abertura.js'
import { cameraInicial, eixosCamera, girar } from './camera.js'
import { criarFluidez } from './fluidez.js'

/** Fluidez sobre uma câmera guardada numa variável. */
function montar(macio = true) {
  let cam = cameraInicial()
  const fl = criarFluidez({ ler: () => cam, escrever: (c) => (cam = c), tamanho: () => [1000, 600], macio: () => macio })
  return { fl, cam: () => cam, correr: (n = 200, dt = 1 / 60) => { for (let i = 0; i < n && fl.ativa(); i++) fl.passo(dt) } }
}

describe('câmera macia', () => {
  it('gasta a fila aos poucos, cada vez menos, e chega onde o gesto pediu', () => {
    const { fl, cam, correr } = montar()
    const alvo = girar(cam(), 60, 20)
    fl.girar(60, 20, null)
    const y0 = cam().yaw
    fl.passo(1 / 60)
    const p1 = Math.abs(cam().yaw - y0), y1 = cam().yaw
    fl.passo(1 / 60)
    expect(p1).toBeGreaterThan(0)
    expect(Math.abs(cam().yaw - y1)).toBeLessThan(p1)
    correr()
    expect(fl.ativa()).toBe(false)
    expect(cam().yaw).toBeCloseTo(alvo.yaw, 1)
    expect(cam().pitch).toBeCloseTo(alvo.pitch, 1)
  })

  it('a posição depende do tempo, não do número de quadros', () => {
    const a = montar(), b = montar()
    a.fl.girar(80, 0, null)
    b.fl.girar(80, 0, null)
    a.fl.passo(0.05)
    for (let i = 0; i < 5; i++) b.fl.passo(0.01)
    expect(a.cam().yaw).toBeCloseTo(b.cam().yaw, 6)
  })

  it('o pivô fica parado na tela durante todo o giro', () => {
    const { fl, cam } = montar(), pivo = [900, 200, 300]
    const tela = () => { const { dir, cima } = eixosCamera(cam()), v = pivo.map((p, i) => p - cam().centro[i]); return [dir, cima].map((e) => v[0] * e[0] + v[1] * e[1] + v[2] * e[2]) }
    const antes = tela()
    fl.girar(120, 30, pivo)
    for (let i = 0; i < 12; i++) {
      fl.passo(1 / 60)
      tela().forEach((v, j) => expect(v).toBeCloseTo(antes[j], 6))
    }
  })

  it('com movimento reduzido vai direto; um gesto novo cancela a ida até a vista', () => {
    const r = montar(false)
    r.fl.voarPara({ ...r.cam(), yaw: 90 })
    r.fl.passo(1 / 60)
    expect(r.cam().yaw).toBe(90)
    const m = montar()
    m.fl.voarPara({ ...m.cam(), yaw: 90 })
    m.fl.passo(1 / 60)
    m.fl.zoom(1)
    m.correr()
    expect(m.cam().yaw).toBeLessThan(40)
    expect(m.cam().zoom).toBeGreaterThan(1.1)
  })
})

describe('abertura de portas e gavetas', () => {
  /** Tempo (s) até parar e os valores pelo caminho. */
  function correr(a, dt) {
    const ts = [a.t]
    let n = 0
    while (avancarAbertura(a, dt) && n++ < 1000) ts.push(a.t)
    return { ts: [...ts, a.t], tempo: n * dt }
  }

  it('arranca devagar, não passa do ponto e termina exata em menos de 1 s', () => {
    const a = { t: 0, alvo: 1 }, { ts, tempo } = correr(a, 1 / 60)
    expect(ts[1] - ts[0]).toBeLessThan(ts[10] - ts[9])
    expect(Math.max(...ts)).toBeLessThanOrEqual(1.002)
    expect(a).toMatchObject({ t: 1, v: 0 })
    expect(tempo).toBeGreaterThan(0.4)
    expect(tempo).toBeLessThan(1)
  })

  it('inverte no meio sem salto e aguenta quadro lento', () => {
    const a = { t: 0, alvo: 1 }
    for (let i = 0; i < 15; i++) avancarAbertura(a, 1 / 60)
    const meio = a.t
    a.alvo = 0
    avancarAbertura(a, 1 / 60)
    expect(Math.abs(a.t - meio)).toBeLessThan(0.05)
    const { ts } = correr(a, 0.2)
    expect(Math.min(...ts)).toBeGreaterThanOrEqual(-0.002)
    expect(a.t).toBe(0)
  })
})
