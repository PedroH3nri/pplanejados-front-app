// Gera com o motor num Web Worker para a tela não travar; sem Worker (testes) ou com o Worker
// que não sobe, roda direto: o cômodo com motor nunca cai no gerador antigo por causa do Worker.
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
  let w
  try {
    w = new Worker(new URL('./trabalhador.js', import.meta.url), { type: 'module' })
  } catch {
    return Promise.resolve(gerarComMotor(pedido))
  }
  atual = w
  return new Promise((resolve, reject) => {
    w.onmessage = (ev) => {
      if (atual === w) atual = null
      w.terminate()
      if (ev.data.ok) resolve(ev.data.resultado)
      else reject(new Error(ev.data.erro))
    }
    // o Worker não carregou (navegador, rede): o motor roda na própria tela
    w.onerror = (ev) => {
      ev.preventDefault?.()
      const minha = atual === w
      if (minha) atual = null
      w.terminate()
      if (!minha) return reject(new Error('geração cancelada'))
      try {
        resolve(gerarComMotor(pedido))
      } catch (e) {
        reject(e)
      }
    }
    w.postMessage(pedido)
  })
}
