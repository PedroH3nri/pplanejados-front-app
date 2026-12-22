// Movimento macio da câmera: o gesto entra numa fila e cada quadro gasta uma parte dela, então a vista
// desacelera ao soltar e o ponto sob o cursor fica parado. Funções puras de tempo (sem three.js nem DOM).
import { deslocar, girarEmTorno, interpolar, zoomNoCursor } from './camera.js'

/** Tempo (s) em que a fila perde ~63%: curto para a mão mandar, longo o bastante para não parar seco. */
export const AMORTECIMENTO = 0.075
/** Duração (s) da ida até uma vista pronta. */
export const DURACAO_VOO = 0.6

/** Parte da fila que o quadro de dt segundos gasta (1 = tudo, sem amortecer). */
export const parteDoQuadro = (dt, macio = true) => (macio ? 1 - Math.exp(-dt / AMORTECIMENTO) : 1)

/**
 * Fila de gestos da câmera. `ler` e `escrever` acessam a câmera atual, `tamanho` devolve [largura, altura]
 * da vista em px e `macio` diz se o movimento é amortecido (falso com movimento reduzido).
 */
export function criarFluidez({ ler, escrever, tamanho, macio = () => true }) {
  const fila = { gx: 0, gy: 0, pivo: null, px: 0, py: 0, zoom: 0, ox: 0, oy: 0 }
  let voo = null

  /** Para tudo na hora (a câmera fica onde está). */
  function parar() {
    voo = null
    Object.assign(fila, { gx: 0, gy: 0, px: 0, py: 0, zoom: 0 })
  }

  /** Avança dt segundos; devolve true se a câmera mudou. */
  function passo(dt) {
    const antes = ler()
    let cam = antes
    if (voo) {
      voo.t = macio() ? Math.min(1, voo.t + dt / voo.duracao) : 1
      cam = voo.t < 1 ? interpolar(voo.de, voo.para, voo.t) : voo.para
      if (voo.t >= 1) voo = null
    }
    const k = parteDoQuadro(dt, macio()), [larg, alt] = tamanho()
    if (Math.abs(fila.gx) + Math.abs(fila.gy) > 0.02) {
      cam = girarEmTorno(cam, fila.gx * k, fila.gy * k, fila.pivo)
      fila.gx *= 1 - k
      fila.gy *= 1 - k
    } else fila.gx = fila.gy = 0
    if (Math.abs(fila.px) + Math.abs(fila.py) > 0.05) {
      cam = deslocar(cam, fila.px * k, fila.py * k, larg, alt)
      fila.px *= 1 - k
      fila.py *= 1 - k
    } else fila.px = fila.py = 0
    if (Math.abs(fila.zoom) > 0.002) {
      cam = zoomNoCursor(cam, fila.zoom * k, fila.ox, fila.oy, larg, alt)
      fila.zoom *= 1 - k
    } else fila.zoom = 0
    if (cam === antes) return false
    escrever(cam)
    return true
  }

  return {
    parar,
    passo,
    /** Ainda há movimento para gastar? */
    ativa: () => !!voo || !!(fila.gx || fila.gy || fila.px || fila.py || fila.zoom),
    /** Pede um giro de dx, dy pixels em torno do pivô (null = meio da tela). */
    girar(dx, dy, pivo) {
      voo = null
      Object.assign(fila, { gx: fila.gx + dx, gy: fila.gy + dy, pivo })
    },
    /** Pede um arraste da vista de dx, dy pixels. */
    deslocar(dx, dy) {
      voo = null
      Object.assign(fila, { px: fila.px + dx, py: fila.py + dy })
    },
    /** Pede zoom de tantos cliques no ponto (ox, oy), em px a partir do meio da tela. */
    zoom(cliques, ox = 0, oy = 0) {
      voo = null
      Object.assign(fila, { zoom: fila.zoom + cliques, ox, oy })
    },
    /** Vai até a câmera `para` com arranque e parada suaves. */
    voarPara(para, duracao = DURACAO_VOO) {
      parar()
      voo = { t: 0, duracao, de: ler(), para }
    },
  }
}
