// Estado do projeto em edição no montador, com desfazer e refazer.
import { defineStore } from 'pinia'
import { toRaw } from 'vue'
import { pecasNoAmbiente } from '../nucleo/geometria.js'

const LIMITE_HISTORICO = 100

/** Copia o projeto sem o proxy reativo do Vue. */
const copia = (p) => structuredClone(toRaw(p))

/** Projeto vazio: o montador começa sem modelo (decisão do Pedro). */
export function projetoVazio() {
  return { versao_esquema: 1, nome: 'Novo móvel', moveis: [], elementos: [], ov: {}, ocultas: {} }
}

export const useProjetoStore = defineStore('montador-projeto', {
  state: () => ({ projeto: projetoVazio(), passado: [], futuro: [] }),
  getters: {
    /** Todas as peças do projeto, já posicionadas no ambiente e marcadas com o elemento. */
    pecas: (s) => s.projeto.elementos.flatMap((el) => pecasNoAmbiente(el).map((p) => ({ ...p, el: el.id }))),
    podeDesfazer: (s) => s.passado.length > 0,
    podeRefazer: (s) => s.futuro.length > 0,
  },
  actions: {
    /** Abre um projeto, limpando o histórico. */
    abrir(projeto) {
      this.projeto = copia(projeto)
      this.passado = []
      this.futuro = []
    },
    /** Aplica uma mudança guardando o estado anterior para desfazer. */
    mudar(fn) {
      this.passado.push(copia(this.projeto))
      if (this.passado.length > LIMITE_HISTORICO) this.passado.shift()
      this.futuro = []
      const novo = copia(this.projeto)
      fn(novo)
      this.projeto = novo
    },
    /** Volta à versão anterior do projeto. */
    desfazer() {
      if (!this.passado.length) return
      this.futuro.push(this.projeto)
      this.projeto = this.passado.pop()
    },
    /** Refaz a mudança desfeita. */
    refazer() {
      if (!this.futuro.length) return
      this.passado.push(this.projeto)
      this.projeto = this.futuro.pop()
    },
  },
})
