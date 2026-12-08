import { reactive } from 'vue'

// Confirmação de ação importante (remover, aprovar), no lugar do SweetAlert2: um pedido por vez.
export const pedidoDeConfirmacao = reactive({ aberto: false, titulo: '', texto: '', botao: 'Confirmar', perigo: false, responder: null })

// Abre a janela e resolve true (confirmou) ou false (cancelou).
export function confirmar({ titulo, texto = '', botao = 'Confirmar', perigo = false }) {
  pedidoDeConfirmacao.responder?.(false)
  return new Promise((resolver) => {
    Object.assign(pedidoDeConfirmacao, { aberto: true, titulo, texto, botao, perigo })
    pedidoDeConfirmacao.responder = (resposta) => {
      Object.assign(pedidoDeConfirmacao, { aberto: false, responder: null })
      resolver(resposta)
    }
  })
}
