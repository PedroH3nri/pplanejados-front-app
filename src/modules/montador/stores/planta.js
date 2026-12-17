// Editor da planta do cômodo (planta baixa, paredes e prévia da proposta): rascunho, seleção e desfazer.
// A planta só vai para o projeto e para o cômodo do orçamento quando o editor salva.
import { defineStore } from 'pinia'
import { anguloEditavel, anguloInterno, dentro, mudarAngulo, paredes, mudarComprimento, normalizar, problema, retangular } from '../nucleo/planta.js'
import { anguloPeloPonto, dividirParede, removerCanto, internasDosRamos, linhaMaisPerta, pontoArrastado, somarNoRamo, paredeMaisPerta, novaAbertura, novaColuna, centroDaPlanta, GRADE, novoDetalhe, novoPilar, novoPonto, novaPeca, PECAS, semItensSoltos, somarPonto } from '../nucleo/desenhoPlanta.js'

const LISTAS = { abertura: 'aberturas', pilar: 'pilares', ponto: 'pontos', detalhe: 'detalhes', interna: 'internas', coluna: 'colunas' }
const semDesenho = () => ({ desenhando: false, rascunho: [], pausado: false, ramos: [], ativo: null, soInternas: false })
const copia = (o) => JSON.parse(JSON.stringify(o))

export const usePlantaStore = defineStore('planta', {
  state: () => ({ aberta: false, etapa: 'baixa', planta: null, sel: null, parede: 0, colocando: null, desenhando: false, rascunho: [], pausado: false, ramos: [], ativo: null, soInternas: false, esquadro: true, passado: [], futuro: [], mexeu: false, verMedidas: true, verPontos: false, nova: false, foto: null, imprimindo: false, janelaPonto: null }),
  getters: {
    /** Problema que impede salvar a planta (null quando está tudo certo). */
    erro: (s) => (s.planta ? problema(s.planta) : null),
    /** Item selecionado (abertura, pilar, ponto ou detalhe). */
    item: (s) => (s.sel && !['parede', 'interna'].includes(s.sel.tipo) ? s.planta[LISTAS[s.sel.tipo]].find((o) => o.id === s.sel.id) || null : null),
    /** Parede interna selecionada. */
    interna: (s) => (s.sel?.tipo === 'interna' ? s.planta.internas.find((o) => o.id === s.sel.id) || null : null),
    /** Linhas do desenho livre onde dá para começar uma parede interna (contorno e paredes internas). */
    linhas: (s) => [s.soInternas ? [...s.planta.cantos, s.planta.cantos[0]] : s.rascunho, ...s.ramos],
  },
  actions: {
    /** Abre o editor com a planta atual, ou um retângulo com as medidas do ambiente antigo. */
    abrir(planta, amb, etapa = 'baixa', foto = null) {
      this.$patch({ aberta: true, etapa: planta ? etapa : 'baixa', foto, imprimindo: false, nova: !planta, planta: normalizar(planta ? copia(planta) : retangular(amb.L, amb.P, amb.A)), sel: planta ? { tipo: 'parede', i: 0 } : null, parede: 0, colocando: null, ...semDesenho(), desenhando: !planta, passado: [], futuro: [], mexeu: false })
    },
    /** Fecha o editor sem guardar o rascunho. */
    fechar() {
      this.$patch({ aberta: false, foto: null, imprimindo: false, planta: null, sel: null, colocando: null, janelaPonto: null, ...semDesenho() })
    },
    /** Troca de etapa (planta baixa, paredes, proposta). */
    irPara(etapa) {
      this.$patch({ etapa, colocando: null, ...semDesenho(), sel: etapa === 'baixa' ? { tipo: 'parede', i: this.parede } : null })
    },
    /** Muda a planta guardando o passo para desfazer. */
    mudar(fn, historico = true) {
      if (historico) {
        this.passado = [...this.passado.slice(-49), copia(this.planta)]
        this.futuro = []
      }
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
      if (this.sel && this.sel.tipo !== 'parede' && !this.item && !this.interna) this.sel = null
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
    /** Fecha o modal do item: na planta baixa volta para a parede dele; nas paredes, só tira a seleção. */
    fecharItem() {
      const item = this.item
      this.sel = this.etapa === 'baixa' && item && this.sel?.tipo !== 'coluna' ? { tipo: 'parede', i: item.parede ?? 0 } : null
    },
    /** Começa a desenhar o cômodo à mão (a planta atual só muda quando o desenho fecha). */
    redesenhar() {
      this.$patch({ ...semDesenho(), desenhando: true, sel: null, colocando: null })
    },
    /** Desenha paredes internas numa planta já fechada: clique numa parede para começar. */
    desenharInternas() {
      this.$patch({ ...semDesenho(), desenhando: true, soInternas: true, pausado: true, ramos: copia(this.planta.internas.map((w) => w.pontos)), sel: null, colocando: null })
    },
    /** Guarda as paredes internas desenhadas na planta fechada. */
    concluirInternas() {
      const internas = internasDosRamos(this.ramos, this.planta.internas)
      this.mudar((pl) => { pl.internas = internas })
      this.$patch({ ...semDesenho() })
    },
    /**
     * Clique no desenho livre (grade de 50 mm). Fecha ao clicar perto do primeiro ponto.
     * Pausado (depois do Esc): o último ponto de uma linha continua ela, e um ponto no meio de uma linha começa uma parede interna.
     */
    cliqueDesenho(p, alcance = 300) {
      const raio = Math.max(50, Math.min(300, alcance))
      const perto = (q) => q && Math.hypot(p[0] - q[0], p[1] - q[1]) < raio
      if (this.pausado) {
        if (!this.soInternas && perto(this.rascunho[this.rascunho.length - 1])) return this.$patch({ pausado: false, ativo: null })
        const k = this.ramos.findIndex((r) => perto(r[r.length - 1]))
        if (k >= 0) return this.$patch({ pausado: false, ativo: k })
        const fecha = !this.soInternas && this.rascunho.length >= 3 && perto(this.rascunho[0])
        if (!fecha) {
          const l = linhaMaisPerta(this.linhas, p, Math.max(150, alcance))
          if (l) this.$patch({ ramos: [...this.ramos, [l.ponto]], ativo: this.ramos.length, pausado: false })
          return
        }
        p = this.rascunho[0]
      }
      if (this.ativo !== null) {
        this.ramos = this.ramos.map((r, k) => (k === this.ativo ? somarNoRamo(r, p, this.esquadro) : r))
        return
      }
      const r = somarPonto(this.rascunho, p, this.pausado ? false : this.esquadro, Math.max(50, Math.min(300, alcance)))
      if (r.rascunho) {
        this.rascunho = r.rascunho
        return
      }
      const internas = internasDosRamos(this.ramos)
      this.mudar((pl) => Object.assign(pl, semItensSoltos({ ...pl, cantos: r.cantos, alturas: r.cantos.length === pl.cantos.length ? pl.alturas : {}, internas })))
      this.$patch({ ...semDesenho(), nova: false, sel: { tipo: 'parede', i: 0 }, parede: 0 })
    },
    /** Esc no desenho: cancela a parede que está sendo puxada até o mouse; as paredes já feitas ficam. */
    cancelarParede() {
      if (this.ativo !== null) {
        const curto = this.ramos[this.ativo].length < 2
        this.$patch({ ramos: curto ? this.ramos.filter((_, k) => k !== this.ativo) : this.ramos, ativo: null, pausado: true })
      } else if (this.soInternas) this.pausado = true
      else if (this.rascunho.length > 1) this.pausado = true
      else this.rascunho = []
    },
    /** Continua o desenho pausado a partir do último ponto. */
    continuarDesenho() {
      if (!this.soInternas) this.$patch({ pausado: false, ativo: null })
    },
    /** Ctrl+Z no desenho: tira o último canto marcado da linha que está sendo desenhada. */
    voltarPonto() {
      if (this.ativo !== null) {
        const r = this.ramos[this.ativo].slice(0, -1)
        if (r.length) this.ramos = this.ramos.map((x, k) => (k === this.ativo ? r : x))
        else this.$patch({ ramos: this.ramos.filter((_, k) => k !== this.ativo), ativo: null, pausado: true })
        return
      }
      if (!this.soInternas) this.$patch({ rascunho: this.rascunho.slice(0, -1), pausado: false })
    },
    /** Arrasta um ponto do desenho (gira e estica a parede; ímã a cada 45° em relação ao vizinho). */
    moverPonto(alvo, p, ima = true) {
      const linha = alvo.ramo == null ? this.rascunho : this.ramos[alvo.ramo]
      if (!linha?.[alvo.i]) return
      const q = pontoArrastado(p, linha[alvo.i - 1] || linha[alvo.i + 1], ima)
      const nova = linha.map((x, k) => (k === alvo.i ? q : x))
      if (alvo.ramo == null) this.rascunho = nova
      else this.ramos = this.ramos.map((x, k) => (k === alvo.ramo ? nova : x))
    },
    /** Desiste do desenho livre (só quando já existe uma planta para voltar). */
    pararDesenho() {
      if (this.nova) return
      this.$patch({ ...semDesenho(), sel: { tipo: 'parede', i: 0 } })
    },
    /** Muda o comprimento de uma parede (a parede paralela oposta acompanha). */
    comprimento(i, mm) {
      if (!(mm >= 10)) return
      const cantos = mudarComprimento(this.planta.cantos, i, mm)
      if (problema({ ...this.planta, cantos, aberturas: [], pilares: [], pontos: [], detalhes: [] })) return
      this.mudar((p) => { p.cantos = cantos })
    },
    /** Muda o ângulo de um canto (as paredes seguintes giram; a última fecha o cômodo). */
    angulo(i, graus, historico = true) {
      if (!anguloEditavel(this.planta.cantos.length, i) || !(graus > 10 && graus < 350)) return false
      const cantos = mudarAngulo(this.planta.cantos, i, graus)
      if (problema({ ...this.planta, cantos, aberturas: [], pilares: [], pontos: [], detalhes: [] })) return false
      this.mudar((p) => { p.cantos = cantos }, historico)
      return true
    },
    /** Começo de um arraste: guarda um passo só para desfazer o arraste inteiro. */
    comecarArraste() {
      this.passado = [...this.passado.slice(-49), copia(this.planta)]
      this.futuro = []
    },
    /** Arrastando a alça do canto i até o ponto p (mm): gira a parede seguinte, com ímã em 45°. */
    arrastarAngulo(i, p, ima = true) {
      const graus = anguloPeloPonto(this.planta.cantos, i, p, ima)
      if (graus === null || Math.abs(graus - anguloInterno(this.planta.cantos, i)) < 0.05) return
      this.angulo(i, graus, false)
    },
    /** Arrastando o canto i da planta pronta até p (mm): as duas paredes dele giram e esticam (ímã a cada 45°). */
    arrastarCanto(i, p, ima = true) {
      const cs = this.planta.cantos, n = cs.length
      const q = pontoArrastado(p, cs[(i - 1 + n) % n], ima)
      if (q[0] === cs[i][0] && q[1] === cs[i][1]) return
      const cantos = cs.map((c, k) => (k === i ? q : c))
      if (problema({ ...this.planta, cantos, aberturas: [], pilares: [], pontos: [], detalhes: [] })) return
      this.mudar((pl) => { pl.cantos = cantos }, false)
    },
    /** Põe um canto novo na parede i (duplo clique na parede). */
    dividirParede(i, p) {
      const nova = dividirParede(this.planta, i, p)
      if (!nova) return
      this.mudar((pl) => Object.assign(pl, nova))
      this.selecionarParede(i)
    },
    /** Tira o canto i (precisa sobrar pelo menos 3 paredes). */
    removerCanto(i) {
      const nova = removerCanto(this.planta, i)
      if (!nova || problema({ ...nova, aberturas: [], pilares: [], pontos: [], detalhes: [] })) return
      this.mudar((pl) => Object.assign(pl, nova))
      this.validarSel()
    },
    /** Arrastando o ponto k de uma parede interna da planta pronta. */
    arrastarInterna(id, k, p, ima = true) {
      const w = this.planta.internas.find((o) => o.id === id)
      if (!w?.pontos[k]) return
      const q = pontoArrastado(p, w.pontos[k - 1] || w.pontos[k + 1], ima)
      this.mudar((pl) => { pl.internas = pl.internas.map((o) => (o.id === id ? { ...o, pontos: o.pontos.map((x, j) => (j === k ? q : x)) } : o)) }, false)
    },
    /** Arrastando porta, janela, vão ou pilar: vai para a parede mais perto do ponto p (mm). */
    arrastarItem(tipo, id, p) {
      if (tipo === 'coluna') return this.arrastarColuna(id, p)
      const lista = LISTAS[tipo], item = this.planta[lista].find((o) => o.id === id)
      const alvo = item && paredeMaisPerta(this.planta.cantos, p, item.largura || 0)
      if (!alvo || (alvo.parede === item.parede && alvo.x === item.x)) return
      this.mudar((pl) => { pl[lista] = pl[lista].map((o) => (o.id === id ? { ...o, ...alvo } : o)) }, false)
      if (this.sel?.tipo === 'parede') this.sel = { tipo: 'parede', i: alvo.parede }
    },
    /** Arrastando a coluna solta: o centro vai para p (grade de 50 mm), sem sair do cômodo. */
    arrastarColuna(id, p) {
      const q = p.map((v) => Math.round(v / GRADE) * GRADE), c = this.planta.colunas.find((o) => o.id === id)
      if (!c || !dentro(this.planta, q[0], q[1]) || (c.x === q[0] && c.z === q[1])) return
      this.mudar((pl) => { pl.colunas = pl.colunas.map((o) => (o.id === id ? { ...o, x: q[0], z: q[1] } : o)) }, false)
    },
    /** Põe uma coluna solta no ponto p (ou no centro do cômodo); fora do cômodo, não faz nada. */
    adicionarColuna(p = null) {
      const centro = p || centroDaPlanta(this.planta)
      if (!dentro(this.planta, centro[0], centro[1])) return false
      const nova = novaColuna(this.planta, centro)
      this.mudar((pl) => { pl.colunas.push(nova) })
      this.selecionar('coluna', nova.id)
      return true
    },
    /** Solta um item novo da paleta no ponto p (mm); fora do alcance das paredes, não faz nada. */
    soltarNovo(tipo, p) {
      if (tipo === 'coluna') return this.adicionarColuna(p)
      const largura = tipo === 'pilar' ? 300 : { janela: 1200, vao: 900, correr: 1600, porta: 800 }[tipo]
      const alvo = paredeMaisPerta(this.planta.cantos, p, largura)
      if (!alvo) return false
      this.adicionarNaParede(tipo, alvo.parede)
      this.mudar((pl) => {
        const lista = pl[tipo === 'pilar' ? 'pilares' : 'aberturas'], novo = lista[lista.length - 1]
        const c = paredes(pl.cantos)[alvo.parede].comprimento
        novo.x = Math.max(0, Math.min(alvo.x, Math.floor(c - novo.largura)))
      }, false)
      return true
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
      const peca = PECAS[this.colocando], novo = peca ? novaPeca(this.planta, this.parede, this.colocando, x) : novoPonto(this.planta, this.parede, this.colocando, x, y)
      // cada peça da hidráulica existe uma vez no cômodo: marcar de novo muda o lugar dela
      this.mudar((p) => { p.pontos = [...p.pontos.filter((q) => !peca || q.tipo !== novo.tipo), novo] })
      this.selecionar('ponto', novo.id)
    },
    /** Abre o modal do ponto: um ponto da parede (id) ou um novo nela (sem id). */
    abrirPonto(parede, id = null) {
      this.janelaPonto = { parede, id }
      this.colocando = null
    },
    /** Fecha o modal do ponto sem mudar nada. */
    fecharPonto() {
      this.janelaPonto = null
    },
    /** Guarda o ponto do modal (novo ou editado) e fecha o modal. */
    salvarPonto(ponto) {
      const existe = this.planta.pontos.some((q) => q.id === ponto.id)
      this.mudar((p) => { p.pontos = existe ? p.pontos.map((q) => (q.id === ponto.id ? ponto : q)) : [...p.pontos, ponto] })
      this.janelaPonto = null
    },
    /** Guarda o ponto do modal e abre outro igual ao lado dele (o modal segue aberto, na cópia). */
    duplicarPonto(ponto, copia) {
      this.salvarPonto(ponto)
      this.janelaPonto = { parede: ponto.parede, id: null, rascunho: copia, n: Date.now() }
    },
    /** Tira um ponto da planta pelo id. */
    tirarPonto(id) {
      this.mudar((p) => { p.pontos = p.pontos.filter((q) => q.id !== id) })
      if (this.sel?.id === id) this.sel = this.etapa === 'baixa' ? { tipo: 'parede', i: this.parede } : null
      this.janelaPonto = null
    },
    /** Muda campos do item selecionado. */
    mudarItem(dados) {
      const s = this.sel
      if (!s || s.tipo === 'parede') return
      this.mudar((p) => { p[LISTAS[s.tipo]] = p[LISTAS[s.tipo]].map((o) => (o.id === s.id ? { ...o, ...dados } : o)) })
    },
    /** Tira o item selecionado da planta. */
    removerItem() {
      const s = this.sel, item = this.item || this.interna
      if (!item) return
      this.mudar((p) => { p[LISTAS[s.tipo]] = p[LISTAS[s.tipo]].filter((o) => o.id !== s.id) })
      this.sel = this.etapa === 'baixa' && s.tipo !== 'coluna' ? { tipo: 'parede', i: item.parede ?? 0 } : null
    },
  },
})
