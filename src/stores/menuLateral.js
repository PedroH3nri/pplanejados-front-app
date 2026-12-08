import { defineStore } from 'pinia'
import { ref } from 'vue'

// Barra lateral em telas pequenas: fica escondida e abre pelo botão da navbar.
export const useMenuLateralStore = defineStore('menuLateral', () => {
  const aberto = ref(false)

  return {
    aberto,
    abrir: () => (aberto.value = true),
    fechar: () => (aberto.value = false),
    alternar: () => (aberto.value = !aberto.value),
  }
})
