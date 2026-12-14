// Roda o motor fora da tela (o quarto leva alguns segundos): recebe o pedido, devolve o resultado.
import { gerarComMotor } from './index.js'

self.onmessage = (ev) => {
  try {
    self.postMessage({ ok: true, resultado: gerarComMotor(ev.data) })
  } catch (e) {
    self.postMessage({ ok: false, erro: String(e?.message || e).slice(0, 200) })
  }
}
