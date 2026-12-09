// Ambiente com nome, tipo e estilo: estilos do cadastro, gerar pelo tipo e estilo, salvar, copiar e colar.
import { defineStore } from 'pinia'
import { toRaw } from 'vue'
import { useProjetoStore } from './projeto.js'
import { ESTILOS_PADRAO, gerarAmbiente, montarPlano, NOME_TIPO, resumoParaIa } from '../nucleo/gerador/index.js'
import { abrirAmbiente, ambienteCopiado, atualizarAmbiente, copiarAmbiente, gerarComIa, listarEstilos, salvarAmbiente, situacaoIa } from '../services/ambientes.js'

const copia = (p) => JSON.parse(JSON.stringify(toRaw(p)))
const CAMPOS_ESTILO = ['id', 'nome', 'descricao', 'frente', 'interno', 'tampo', 'puxador', 'base', 'personalidade', 'metalon']
const CORRECOES = 2
/** Texto que a API aceita: sem < > nem caracteres de controle, no tamanho máximo. */
const limpo = (t, max) => String(t || '').replace(/[<>\u0000-\u0008\u000b-\u001f]/g, ' ').trim().slice(0, max)
const soEstilo = (e) => Object.fromEntries(CAMPOS_ESTILO.filter((k) => e[k] !== undefined).map((k) => [k, e[k]]))
const melhor = (a, b) => !a || (b.projeto && (!a.projeto || b.avisos.length < a.avisos.length)) ? b : a

export const useAmbientesStore = defineStore('montador-ambientes', {
  state: () => ({ estilos: ESTILOS_PADRAO, salvo: null, gerado: null, salvando: false, copiado: null, ia: { configurada: false, restantes: null, etapa: '', rodada: 0 }, chat: { aberto: false, mensagens: [] } }),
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
      await this.carregarIa()
    },
    /** Se a IA está ligada no servidor e quantas gerações restam hoje (sem rede, fica desligada). */
    async carregarIa() {
      try {
        const r = await situacaoIa()
        this.ia.configurada = !!r.configurada
        this.ia.restantes = r.restantes_hoje
      } catch {
        this.ia.configurada = false
      }
    },
    /** Põe o resultado do gerador no montador; o projeto anterior fica guardado para desfazer. */
    aplicar(r, extra = {}) {
      const p = useProjetoStore(), amb = p.ambiente
      p.guardarAntes()
      p.abrir({ versao_esquema: 1, nome: amb.nome || NOME_TIPO[amb.tipo], amb: copia(p.projeto.amb || amb), ...r.projeto, ocultas: {} })
      p.modoAmbiente = true
      p.movelSel = null
      this.gerado = { ...r, ...extra }
    },
    /**
     * Gera com a IA: ela devolve o plano, o gerador monta e confere; o que não coube volta
     * para a IA até 2 vezes. Falhou ou acabou o limite: cai no gerador por regras.
     */
    async gerarIa(pedido = '', ajuste = '') {
      const p = useProjetoStore(), amb = p.ambiente
      if (!amb.tipo) return p.avisar('Escolha o tipo do cômodo antes de gerar.')
      const rodada = ++this.ia.rodada
      const planta = p.plantaDoAmbiente(), ambiente = p.projeto.amb || amb
      const base = { planta: resumoParaIa({ planta, amb: ambiente }), tipo: amb.tipo, estilo: soEstilo(this.estilo), pedido: limpo(pedido, 500), ajuste: limpo(ajuste, 500) }
      let anterior = ajuste ? this.gerado?.planoIa || null : null, avisos = [], achado = null
      try {
        for (let vez = 0; vez <= CORRECOES; vez++) {
          this.ia.etapa = vez ? 'Corrigindo o que não coube' : 'Pensando o arranjo'
          const r = await gerarComIa({ ...base, plano_anterior: anterior, avisos })
          if (rodada !== this.ia.rodada) return
          this.ia.restantes = r.restantes_hoje
          this.ia.etapa = 'Montando e conferindo'
          const montado = montarPlano({ planta, amb: ambiente, estilo: this.estilo, plano: r.plano })
          const tentativa = { ...montado, avisos: [...r.descartadas, ...montado.avisos], planoIa: r.plano, resumoIa: r.plano.resumo }
          achado = melhor(achado, tentativa)
          if (!tentativa.avisos.length || r.restantes_hoje <= 0) break
          anterior = r.plano
          avisos = tentativa.avisos.slice(0, 20).map((a) => limpo(a, 200))
        }
      } catch (e) {
        if (rodada !== this.ia.rodada) return
        if (e.status === 429) this.ia.restantes = 0
        if (!achado?.projeto) return this.cairNasRegras(e.status === 429 ? e.message : 'A IA não conseguiu desta vez.')
      } finally {
        if (rodada === this.ia.rodada) this.ia.etapa = ''
      }
      if (!achado?.projeto) return this.cairNasRegras('O plano da IA não coube neste cômodo.')
      this.aplicar(achado, { origem: 'ia', variante: 0, opcoes: 1, pedido: base.pedido })
      p.avisar(`${NOME_TIPO[amb.tipo]} gerado com IA no estilo ${this.estilo.nome}. Use “Usar este”, “Pedir ajuste” ou “Desfazer”.`)
    },
    /** Para de esperar a IA (a geração em andamento é ignorada quando chegar). */
    cancelarIa() {
      this.ia.rodada++
      this.ia.etapa = ''
    },
    /** Gera pelo gerador de regras e marca que a IA não conseguiu. */
    cairNasRegras(motivo) {
      this.gerar(0)
      if (this.gerado) this.gerado = { ...this.gerado, falhaIa: motivo }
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
      this.aplicar(r, { variante, origem: 'regras' })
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
