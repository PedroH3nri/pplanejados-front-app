import { defineStore } from 'pinia'
import { ref } from 'vue'
import { api } from '@/services/api'
import { definirUnidade } from '@/services/medidas'

// Ajustes da equipe (unidade de medida, lembrete padrão da agenda, meta do mês, canal da gaveta), lidos ao entrar.
export const useAjustesStore = defineStore('ajustes', () => {
  const dados = ref({ unidade_medida: 'mm', lembrete_agenda_min: 60, meta_mensal: null, canal_gaveta_prof: 8, canal_gaveta_alt: 10 })

  function aplicar(novos) {
    dados.value = novos
    definirUnidade(novos.unidade_medida)
  }

  async function carregar() {
    try {
      aplicar(await api.get('/empresa/ajustes'))
    } catch {
      // sem ajustes a tela segue com os padrões (mm, 1 h antes)
    }
  }

  async function salvar(novos) {
    aplicar(await api.put('/empresa/ajustes', novos))
  }

  return { dados, carregar, salvar }
})
