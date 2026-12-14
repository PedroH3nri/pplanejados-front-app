// Ambiente com nome, tipo e estilo: estilos do cadastro, gerar pelo tipo e estilo, salvar, copiar e colar.
import { defineStore } from 'pinia'
import { toRaw } from 'vue'
import { useProjetoStore } from './projeto.js'
import { ESTILOS_PADRAO, gerarAmbiente, montarMoveisIa, NOME_TIPO, resumoParaIa } from '../nucleo/gerador/index.js'
import { atendeComMotor } from '../nucleo/motor/index.js'
import { gerarEmSegundoPlano, pararMotor } from '../nucleo/motor/segundoPlano.js'
import { retangular } from '../nucleo/planta.js'
import { abrirAmbiente, ambienteCopiado, arranjoIa, atualizarAmbiente, copiarAmbiente, listarEstilos, montarMovelIa, salvarAmbiente, situacaoIa } from '../services/ambientes.js'

const copia = (p) => JSON.parse(JSON.stringify(toRaw(p)))
const CAMPOS_ESTILO = ['id', 'nome', 'descricao', 'frente', 'interno', 'tampo', 'puxador', 'base', 'personalidade', 'metalon']
/** Texto que a API aceita: sem < > nem caracteres de controle, no tamanho máximo. */
const limpo = (t, max) => String(t || '').replace(/[<>\u0000-\u0008\u000b-\u001f]/g, ' ').trim().slice(0, max)
const soEstilo = (e) => Object.fromEntries(CAMPOS_ESTILO.filter((k) => e[k] !== undefined).map((k) => [k, e[k]]))
const PRIORIDADES = ['guardar', 'circulacao', 'visual', 'custo']
const NIVEIS = ['economico', 'intermediario', 'alto']
const AVISOS_POR_MOVEL = 3
/** Respostas das perguntas como o back aceita (textos limpos, prioridade e nível conhecidos). */
export function limparRespostas(r = {}) {
  return {
    precisa: [...new Set((r.precisa || []).map((t) => limpo(t, 60)).filter(Boolean))].slice(0, 20),
    precisa_outros: limpo(r.precisa_outros, 300),
    prioridade: PRIORIDADES.includes(r.prioridade) ? r.prioridade : 'guardar',
    nivel: NIVEIS.includes(r.nivel) ? r.nivel : 'intermediario',
    preferencias: limpo(r.preferencias, 500),
  }
}

/**
 * Motivo da falha da IA para o chat: o que a API explicou (limite, arranjo inválido, tempo esgotado)
 * ou, num erro do próprio montador, o aviso genérico com o erro no console para conferir.
 */
function motivoDaFalha(e) {
  if (e?.status && e.message) return limpo(e.message, 240)
  console.error('Geração com IA falhou no montador', e)
  return `A IA não conseguiu desta vez (erro no montador: ${limpo(e?.message || 'sem detalhe', 160)}).`
}

export const useAmbientesStore = defineStore('montador-ambientes', {
  state: () => ({ estilos: ESTILOS_PADRAO, salvo: null, gerado: null, salvando: false, copiado: null, ia: { configurada: false, restantes: null, etapa: '', rodada: 0, moveis: [] }, motor: { gerando: false, rodada: 0 }, chat: { aberto: false, mensagens: [] } }),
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
     * Gera com a IA em duas etapas: o arranjo (que móveis e onde) e cada móvel montado elemento por
     * elemento, em paralelo. O que a conferência recusa volta para a IA até 2 vezes. Falhou tudo ou
     * acabou o limite: cai no gerador por regras.
     */
    async gerarIa(respostas, ajuste = '') {
      const p = useProjetoStore(), amb = p.ambiente
      if (!amb.tipo) return p.avisar('Escolha o tipo do cômodo antes de gerar.')
      const rodada = ++this.ia.rodada
      const resp = limparRespostas(respostas)
      p.atualizarAmbiente({ respostasIa: resp })
      const planta = p.plantaDoAmbiente(), ambiente = p.projeto.amb || amb
      const d = p.destino, origem = d?.orcamentoId && d?.comodoId ? { orcamento_id: d.orcamentoId, comodo_id: d.comodoId } : null
      const base = { planta: resumoParaIa({ planta, amb: ambiente }), tipo: amb.tipo, estilo: soEstilo(this.estilo), respostas: resp, ...(origem ? { origem } : {}) }
      this.ia.moveis = []
      let achado = null
      try {
        const r = await this.pedirArranjo(base, ajuste, rodada)
        if (!r) return
        this.ia.etapa = 'Montando os móveis'
        this.ia.moveis = r.arranjo.moveis.map((m) => ({ nome: m.nome, estado: 'montando', elementos: 0 }))
        const montados = await Promise.all(r.arranjo.moveis.map((_, i) => this.montarMovel(r.geracao_id, i, base, rodada)))
        if (rodada !== this.ia.rodada) return
        this.ia.etapa = 'Conferindo no cômodo'
        const montado = montarMoveisIa({ planta, amb: ambiente, estilo: this.estilo, arranjo: r.arranjo, moveis: montados.map((m) => m.elementos), falhas: montados.map((m) => m.falha || '') })
        const avisos = [...r.descartados, ...(r.avisos || []), ...montados.flatMap((m) => m.avisos), ...montado.avisos]
        achado = { ...montado, avisos, arranjoIa: r.arranjo, resumoIa: r.arranjo.resumo }
      } catch (e) {
        if (rodada !== this.ia.rodada) return
        if (e.status === 429) this.ia.restantes = 0
        return this.cairNasRegras(motivoDaFalha(e), resp.precisa)
      } finally {
        if (rodada === this.ia.rodada) this.ia.etapa = ''
      }
      if (!achado?.projeto) return this.cairNasRegras('Os móveis da IA não couberam neste cômodo.', resp.precisa)
      this.aplicar(achado, { origem: 'ia', variante: 0, opcoes: 1, respostas: resp })
      p.avisar(`${NOME_TIPO[amb.tipo]} gerado com IA no estilo ${this.estilo.nome}. Use “Usar este”, peça um ajuste no chat ou “Desfazer”.`)
    },
    /** Pede o arranjo; o back confere (planta, vizinhos, TV, sobras) e já pede as correções à IA. */
    async pedirArranjo(base, ajuste, rodada) {
      this.ia.etapa = 'Pensando o arranjo'
      const anterior = ajuste ? this.gerado?.arranjoIa || null : null
      const r = await arranjoIa({ ...base, ajuste: limpo(ajuste, 500), anterior })
      if (rodada !== this.ia.rodada) return null
      this.ia.restantes = r.restantes_hoje
      return r
    },
    /** Monta um móvel; o back confere e corrige até 3 vezes; o que sobrar vira aviso. */
    async montarMovel(geracaoId, i, base, rodada) {
      const estado = this.ia.moveis[i]
      let r
      try {
        r = await montarMovelIa(geracaoId, i, base)
      } catch (e) {
        if (rodada !== this.ia.rodada) return { elementos: [], avisos: [] }
        estado.estado = 'falhou'
        return { elementos: [], avisos: [], falha: limpo(e.message || '', 240) }
      }
      if (rodada !== this.ia.rodada) return { elementos: [], avisos: [] }
      estado.estado = r.elementos.length ? 'pronto' : 'falhou'
      estado.elementos = r.elementos.length
      const sobras = r.problemas.slice(0, AVISOS_POR_MOVEL).map((t) => `${estado.nome}: ${t} Ficou de fora.`)
      const avisos = (r.avisos || []).slice(0, AVISOS_POR_MOVEL).map((t) => `${estado.nome}: ${t}`)
      return { elementos: r.elementos, avisos: [...sobras, ...avisos] }
    },
    /** Para de esperar a IA (a geração em andamento é ignorada quando chegar). */
    cancelarIa() {
      this.ia.rodada++
      this.ia.etapa = ''
      this.ia.moveis = []
    },
    /** Gera pelo gerador de regras (com o que o vendedor marcou) e marca que a IA não conseguiu. */
    async cairNasRegras(motivo, precisa = []) {
      await this.gerar(0, precisa)
      if (this.gerado) this.gerado = { ...this.gerado, falhaIa: motivo }
    },
    /**
     * Gera o ambiente pelo tipo e estilo; o projeto anterior fica guardado para desfazer. Cômodo
     * com motor sem IA (planta retangular) gera pelo motor das rodadas; o resto, pelas regras antigas.
     */
    async gerar(variante = 0, precisa = []) {
      const p = useProjetoStore(), amb = p.ambiente
      if (!amb.tipo) return p.avisar('Escolha o tipo do cômodo antes de gerar.')
      const planta = p.plantaDoAmbiente()
      if (atendeComMotor(amb.tipo, planta || retangular(amb.L, amb.P, amb.A)) && (await this.gerarComMotor(planta, amb))) return
      const r = gerarAmbiente({ planta, amb, tipo: amb.tipo, estilo: this.estilo, variante, precisa })
      if (!r.projeto) {
        this.gerado = { ...r, variante }
        return p.avisar(r.avisos[0] || 'Não coube nenhum móvel neste cômodo.')
      }
      this.aplicar(r, { variante, origem: 'regras', precisa })
      p.avisar(`${NOME_TIPO[amb.tipo]} gerado no estilo ${this.estilo.nome}. Use “Usar este” ou “Desfazer”.`)
    },
    /** Gera pelo motor das rodadas em segundo plano; falso quando não deu (cai nas regras antigas). */
    async gerarComMotor(planta, amb) {
      const p = useProjetoStore(), rodada = ++this.motor.rodada
      this.motor.gerando = true
      let r
      try {
        r = await gerarEmSegundoPlano({ planta: planta && copia(planta), amb: { L: amb.L, P: amb.P, A: amb.A }, tipo: amb.tipo, estilo: copia(this.estilo), ...(amb.pedido ? { pedido: copia(amb.pedido) } : {}) })
      } catch (e) {
        console.error('Motor do cômodo falhou; gerando pelas regras', e)
        r = null
      } finally {
        if (rodada === this.motor.rodada) this.motor.gerando = false
      }
      if (rodada !== this.motor.rodada) return true
      if (!r?.projeto) return false
      this.aplicar(r, { variante: 0, origem: 'motor' })
      p.avisar(`${NOME_TIPO[amb.tipo]} gerado no estilo ${this.estilo.nome}. Use “Usar este” ou “Desfazer”.`)
      return true
    },
    /** Para de esperar o motor (o resultado em andamento é descartado). */
    cancelarMotor() {
      pararMotor()
      this.motor.rodada++
      this.motor.gerando = false
    },
    /** Próxima opção de parede para a peça principal. */
    outraOpcao() {
      if (this.gerado) return this.gerar((this.gerado.variante + 1) % Math.max(1, this.gerado.opcoes), this.gerado.precisa || [])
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
