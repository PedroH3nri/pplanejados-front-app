import { defineStore } from 'pinia'
import { ref } from 'vue'

// Mesma chave do protótipo aprovado; sem escolha salva, segue o tema do sistema.
const CHAVE = 'real-tema'

export const useTemaStore = defineStore('tema', () => {
  const tema = ref(ler() ?? preferenciaDoSistema())

  function aplicar(novo) {
    tema.value = novo
    document.documentElement.setAttribute('data-theme', novo)
    try {
      localStorage.setItem(CHAVE, novo)
    } catch {
      // armazenamento bloqueado: o tema vale só nesta aba
    }
  }

  const alternar = () => aplicar(tema.value === 'dark' ? 'light' : 'dark')

  document.documentElement.setAttribute('data-theme', tema.value)
  return { tema, aplicar, alternar }
})

function ler() {
  try {
    const salvo = localStorage.getItem(CHAVE)
    return ['light', 'dark'].includes(salvo) ? salvo : null
  } catch {
    return null
  }
}

function preferenciaDoSistema() {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}
