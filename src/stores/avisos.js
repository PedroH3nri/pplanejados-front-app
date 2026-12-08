import { defineStore } from 'pinia'
import { ref } from 'vue'

// Toast curto no rodapé ("Cliente salvo.").
export const useAvisosStore = defineStore('avisos', () => {
  const mensagem = ref('')
  const tipo = ref('ok')
  let timer = null

  function mostrar(texto, novoTipo = 'ok') {
    mensagem.value = texto
    tipo.value = novoTipo
    clearTimeout(timer)
    timer = setTimeout(() => (mensagem.value = ''), 3600)
  }

  return { mensagem, tipo, mostrar, erro: (texto) => mostrar(texto, 'erro') }
})
