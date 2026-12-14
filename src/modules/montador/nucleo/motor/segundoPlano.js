// Gera com o motor num Web Worker para a tela não travar; sem Worker (testes), roda direto.
import { gerarComMotor } from './index.js'

let atual = null

/** Para a geração em andamento (o resultado dela é descartado). */
export function pararMotor() {
  atual?.terminate()
  atual = null
}

/** Gera com o motor sem travar a tela; resolve com o mesmo formato de gerarComMotor. */
export function gerarEmSegundoPlano(pedido) {
  pararMotor()
  if (typeof Worker === 'undefined') return Promise.resolve(gerarComMotor(pedido))
  const w = new Worker(new URL('./trabalhador.js', import.meta.url), { type: 'module' })
  atual = w
  return new Promise((resolve, reject) => {
    w.onmessage = (ev) => {
      if (atual === w) atual = null
      w.terminate()
      if (ev.data.ok) resolve(ev.data.resultado)
      else reject(new Error(ev.data.erro))
    }
    w.onerror = (ev) => {
      if (atual === w) atual = null
      w.terminate()
      reject(new Error(ev.message || 'o motor parou'))
    }
  })
}
