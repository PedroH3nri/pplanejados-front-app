// Ambiente com nome, tipo e estilo: estilos do cadastro, gerar pelo tipo e estilo, salvar, copiar e colar.
import { defineStore } from 'pinia'
import { toRaw } from 'vue'
import { useProjetoStore } from './projeto.js'
import { ESTILOS_PADRAO, gerarAmbiente, NOME_TIPO } from '../nucleo/gerador/index.js'
import { abrirAmbiente, ambienteCopiado, atualizarAmbiente, copiarAmbiente, listarEstilos, salvarAmbiente } from '../services/ambientes.js'

const copia = (p) => JSON.parse(JSON.stringify(toRaw(p)))

export const useAmbientesStore = defineStore('montador-ambientes', {
  state: () => ({ estilos: ESTILOS_PADRAO, salvo: null, gerado: null, salvando: false, copiado: null }),
  getters: {
    /** Estilo escolhido no ambiente (ou o primeiro). */
    estilo() {
      const id = useProjetoStore().ambiente.estilo
      return this.estilos.find((e) => e.id === id) || this.estilos[0]
    },
  },
  actions: {
    /** Estilos ativos do cadastro; sem rede, ficam os padrões. */
    async carregarEstilos() {
      try {
        const lista = await listarEstilos()
        if (lista.length) this.estilos = lista
      } catch {
        // sem rede ou sem acesso: segue com os estilos padrão
      }
      this.copiado = ambienteCopiado()
    },
    /** Gera o ambiente pelo tipo e estilo; o projeto anterior fica guardado para desfazer. */
    gerar(variante = 0) {
      const p = useProjetoStore(), amb = p.ambiente
      if (!amb.tipo) return p.avisar('Escolha o tipo do cômodo antes de gerar.')
      const planta = p.plantaDoAmbiente()
      const r = gerarAmbiente({ planta, amb, tipo: amb.tipo, estilo: this.estilo, variante })
      if (!r.projeto) {
        this.gerado = { ...r, variante }
        return p.avisar(r.avisos[0] || 'Não coube nenhum móvel neste cômodo.')
      }
      p.guardarAntes()
      p.abrir({ versao_esquema: 1, nome: amb.nome || NOME_TIPO[amb.tipo], amb: copia(p.projeto.amb || amb), ...r.projeto, ocultas: {} })
      p.modoAmbiente = true
      p.movelSel = null
      this.gerado = { ...r, variante }
      p.avisar(`${NOME_TIPO[amb.tipo]} gerado no estilo ${this.estilo.nome}. Use “Usar este” ou “Desfazer”.`)
    },
    /** Próxima opção de parede para a peça principal. */
    outraOpcao() {
      if (this.gerado) this.gerar((this.gerado.variante + 1) % Math.max(1, this.gerado.opcoes))
    },
    /** Fica com o ambiente gerado. */
    usarGerado() {
      useProjetoStore().manterExemplo()
      this.gerado = null
    },
    /** Volta ao projeto de antes de gerar. */
    desfazerGerado() {
      useProjetoStore().voltarDoExemplo()
      this.gerado = null
    },
    /** Salva o ambiente (versão 1) ou por cima do que foi aberto (versão seguinte). */
    async salvar() {
      const p = useProjetoStore(), amb = p.ambiente
      if (!amb.nome?.trim() || !amb.tipo) {
        p.avisar('Dê um nome e escolha o tipo do cômodo antes de salvar.')
        return false
      }
      if (this.gerado) this.usarGerado()
      const dados = { nome: amb.nome.trim(), tipo: amb.tipo, estilo: amb.estilo || this.estilo.id, orcamento: p.destino?.codigo || null, comodo: p.destino?.comodoNome || null, projeto: copia(p.projeto) }
      this.salvando = true
      try {
        const r = this.salvo ? await atualizarAmbiente(this.salvo.id, dados) : await salvarAmbiente(dados)
        this.salvo = { id: r.id, nome: r.nome, versao: r.versao }
        p.avisar(`${r.nome} salvo como versão ${r.versao}`)
        return true
      } catch (e) {
        p.avisar(e.status === 404 ? 'Este ambiente foi apagado. Salve de novo para criar outro.' : e.message)
        if (e.status === 404) this.salvo = null
        return false
      } finally {
        this.salvando = false
      }
    },
    /** Copia o ambiente salvo para colar no cômodo de outro orçamento. */
    copiar() {
      const p = useProjetoStore()
      if (!this.salvo) return p.avisar('Salve o ambiente antes de copiar.')
      copiarAmbiente(this.salvo)
      this.copiado = { id: this.salvo.id, nome: this.salvo.nome }
      p.avisar(`${this.salvo.nome} copiado. Abra o cômodo de outro orçamento no montador e use “Colar ambiente”.`)
    },
    /** Abre um ambiente salvo no montador (planta e móveis); salvar depois sobe a versão. */
    async abrir(id) {
      const p = useProjetoStore()
      try {
        const { ambiente, projeto } = await abrirAmbiente(id)
        p.abrir({ ...projeto, amb: { ...projeto.amb, nome: ambiente.nome, tipo: ambiente.tipo, estilo: ambiente.estilo } })
        p.modoAmbiente = true
        this.salvo = { id: ambiente.id, nome: ambiente.nome, versao: ambiente.versao }
        this.gerado = null
        return ambiente
      } catch (e) {
        p.avisar(e.status === 404 ? 'Ambiente salvo não encontrado.' : e.message)
        return null
      }
    },
    /** Cola um ambiente salvo no cômodo do orçamento: vira um ambiente novo e a planta vai para o cômodo. */
    async colar(id) {
      const p = useProjetoStore(), amb = await this.abrir(id)
      if (!amb) return false
      this.salvo = null
      p.atualizarAmbiente({ nome: amb.nome })
      if (p.destino?.comodoId && p.projeto.amb?.planta) await p.guardarPlantaNoComodo().catch((e) => p.avisar(e.message))
      p.avisar(`${amb.nome} colado${p.destino ? ` no ${p.destino.codigo} · ${p.destino.comodoNome}` : ''}. Salve para guardar a cópia.`)
      return true
    },
  },
})
