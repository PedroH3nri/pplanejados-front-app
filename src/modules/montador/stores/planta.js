// Editor da planta do cômodo (planta baixa, paredes e prévia da proposta): rascunho, seleção e desfazer.
// A planta só vai para o projeto e para o cômodo do orçamento quando o editor salva.
import { defineStore } from 'pinia'
import { anguloEditavel, mudarAngulo, mudarComprimento, normalizar, problema, retangular } from '../nucleo/planta.js'
import { formaL, formaRetangular, novaAbertura, novoDetalhe, novoPilar, novoPonto, semItensSoltos, somarPonto } from '../nucleo/desenhoPlanta.js'

const LISTAS = { abertura: 'aberturas', pilar: 'pilares', ponto: 'pontos', detalhe: 'detalhes' }
const copia = (o) => JSON.parse(JSON.stringify(o))

export const usePlantaStore = defineStore('planta', {
  state: () => ({ aberta: false, etapa: 'baixa', planta: null, sel: null, parede: 0, colocando: null, desenhando: false, rascunho: [], esquadro: true, passado: [], futuro: [], mexeu: false, verMedidas: true, verPontos: false, foto: null, imprimindo: false }),
  getters: {
    /** Problema que impede salvar a planta (null quando está tudo certo). */
    erro: (s) => (s.planta ? problema(s.planta) : null),
    /** Item selecionado (abertura, pilar, ponto ou detalhe). */
    item: (s) => (s.sel && s.sel.tipo !== 'parede' ? s.planta[LISTAS[s.sel.tipo]].find((o) => o.id === s.sel.id) || null : null),
  },
  actions: {
    /** Abre o editor com a planta atual, ou um retângulo com as medidas do ambiente antigo. */
    abrir(planta, amb, etapa = 'baixa', foto = null) {
      this.$patch({ aberta: true, etapa, foto, imprimindo: false, planta: normalizar(planta ? copia(planta) : retangular(amb.L, amb.P, amb.A)), sel: { tipo: 'parede', i: 0 }, parede: 0, colocando: null, desenhando: false, rascunho: [], passado: [], futuro: [], mexeu: false })
    },
    /** Fecha o editor sem guardar o rascunho. */
    fechar() {
      this.$patch({ aberta: false, foto: null, imprimindo: false, planta: null, sel: null, colocando: null, desenhando: false, rascunho: [] })
    },
    /** Troca de etapa (planta baixa, paredes, proposta). */
    irPara(etapa) {
      this.$patch({ etapa, colocando: null, desenhando: false, rascunho: [], sel: etapa === 'baixa' ? { tipo: 'parede', i: this.parede } : null })
    },
    /** Muda a planta guardando o passo para desfazer. */
    mudar(fn) {
      this.passado = [...this.passado.slice(-49), copia(this.planta)]
      this.futuro = []
      const nova = copia(this.planta)
      fn(nova)
      this.planta = nova
      this.mexeu = true
    },
    /** Volta um passo. */
    desfazer() {
      if (!this.passado.length) return
      this.futuro = [copia(this.planta), ...this.futuro]
      this.planta = this.passado[this.passado.length - 1]
      this.passado = this.passado.slice(0, -1)
      this.validarSel()
    },
    /** Refaz o passo desfeito. */
    refazer() {
      if (!this.futuro.length) return
      this.passado = [...this.passado, copia(this.planta)]
      this.planta = this.futuro[0]
      this.futuro = this.futuro.slice(1)
      this.validarSel()
    },
    /** Tira a seleção que deixou de existir. */
    validarSel() {
      const n = this.planta.cantos.length
      this.parede = Math.min(this.parede, n - 1)
      if (this.sel?.tipo === 'parede' && this.sel.i >= n) this.sel = { tipo: 'parede', i: 0 }
      if (this.sel && this.sel.tipo !== 'parede' && !this.item) this.sel = null
    },
    /** Seleciona uma parede (e a usa na vista das paredes). */
    selecionarParede(i) {
      this.sel = { tipo: 'parede', i }
      this.parede = i
    },
    /** Seleciona um item preso na parede. */
    selecionar(tipo, id) {
      this.sel = { tipo, id }
      this.colocando = null
    },
    /** Troca a forma do cômodo (os itens que não cabem mais saem). */
    forma(qual) {
      if (qual === 'desenhar') {
        this.$patch({ desenhando: true, rascunho: [], sel: null })
        return
      }
      const cantos = qual === 'L' ? formaL() : formaRetangular()
      this.mudar((p) => Object.assign(p, semItensSoltos({ ...p, cantos })))
      this.$patch({ desenhando: false, rascunho: [], sel: { tipo: 'parede', i: 0 }, parede: 0 })
      this.validarSel()
    },
    /** Clique no desenho livre (grade de 50 mm; fecha ao clicar perto do primeiro ponto). */
    cliqueDesenho(p) {
      const r = somarPonto(this.rascunho, p, this.esquadro)
      if (r.rascunho) {
        this.rascunho = r.rascunho
        return
      }
      this.mudar((pl) => Object.assign(pl, semItensSoltos({ ...pl, cantos: r.cantos, alturas: {} })))
      this.$patch({ desenhando: false, rascunho: [], sel: { tipo: 'parede', i: 0 }, parede: 0 })
    },
    /** Desiste do desenho livre. */
    pararDesenho() {
      this.$patch({ desenhando: false, rascunho: [], sel: { tipo: 'parede', i: 0 } })
    },
    /** Muda o comprimento de uma parede (a parede paralela oposta acompanha). */
    comprimento(i, mm) {
      if (!(mm >= 10)) return
      const cantos = mudarComprimento(this.planta.cantos, i, mm)
      if (problema({ ...this.planta, cantos, aberturas: [], pilares: [], pontos: [], detalhes: [] })) return
      this.mudar((p) => { p.cantos = cantos })
    },
    /** Muda o ângulo de um canto (as paredes seguintes giram; a última fecha o cômodo). */
    angulo(i, graus) {
      if (!anguloEditavel(this.planta.cantos.length, i) || !(graus > 10 && graus < 350)) return
      const cantos = mudarAngulo(this.planta.cantos, i, graus)
      if (problema({ ...this.planta, cantos, aberturas: [], pilares: [], pontos: [], detalhes: [] })) return
      this.mudar((p) => { p.cantos = cantos })
    },
    /** Pé-direito padrão, espessura das paredes ou altura de um canto. */
    geral(campo, valor) {
      this.mudar((p) => { p[campo] = valor })
    },
    /** Altura do teto num canto (o teto fica inclinado entre cantos diferentes). */
    alturaCanto(i, mm) {
      this.mudar((p) => { p.alturas = { ...p.alturas, [i % p.cantos.length]: mm } })
    },
    /** Põe porta, janela, vão ou pilar na parede selecionada. */
    adicionarNaParede(tipo, parede) {
      const novo = tipo === 'pilar' ? novoPilar(this.planta, parede) : novaAbertura(this.planta, parede, tipo)
      this.mudar((p) => { p[tipo === 'pilar' ? 'pilares' : 'aberturas'].push(novo) })
      this.selecionar(tipo === 'pilar' ? 'pilar' : 'abertura', novo.id)
    },
    /** Põe viga, rebaixo, cano ou revestimento na parede da vista. */
    adicionarDetalhe(tipo) {
      const novo = novoDetalhe(this.planta, this.parede, tipo, this.planta.pe_direito)
      this.mudar((p) => { p.detalhes.push(novo) })
      this.selecionar('detalhe', novo.id)
    },
    /** Escolhe (ou larga) o tipo de ponto que o próximo clique na parede vai marcar. */
    escolherPonto(tipo) {
      this.colocando = this.colocando === tipo ? null : tipo
      this.sel = null
    },
    /** Marca o ponto escolhido onde a parede foi clicada. */
    colocarPonto(x, y) {
      if (!this.colocando) return
      const novo = novoPonto(this.planta, this.parede, this.colocando, x, y)
      this.mudar((p) => { p.pontos.push(novo) })
      this.selecionar('ponto', novo.id)
    },
    /** Muda campos do item selecionado. */
    mudarItem(dados) {
      const s = this.sel
      if (!s || s.tipo === 'parede') return
      this.mudar((p) => { p[LISTAS[s.tipo]] = p[LISTAS[s.tipo]].map((o) => (o.id === s.id ? { ...o, ...dados } : o)) })
    },
    /** Tira o item selecionado da planta. */
    removerItem() {
      const s = this.sel, item = this.item
      if (!item) return
      this.mudar((p) => { p[LISTAS[s.tipo]] = p[LISTAS[s.tipo]].filter((o) => o.id !== s.id) })
      this.sel = this.etapa === 'baixa' ? { tipo: 'parede', i: item.parede } : null
    },
  },
})
