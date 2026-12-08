// Estado do projeto em edição no montador: seleção, desfazer/refazer e as ações de edição.
import { defineStore } from 'pinia'
import { toRaw } from 'vue'
import { pecasNoAmbiente } from '../nucleo/geometria.js'
import * as ed from '../nucleo/edicao.js'
import { montarVao } from '../nucleo/vaos.js'
import { SEM_TEXTURA, TEXTURAS_PADRAO } from '../nucleo/catalogo.js'

const COR_TEXTURA = Object.fromEntries(TEXTURAS_PADRAO.map((t) => [t.id, t.base]))

const LIMITE_HISTORICO = 100
const BORDAS = { y: ['a base', 'o topo'], x: ['o lado esquerdo', 'o lado direito'], z: ['o fundo', 'a frente'] }
const PAREDES = { y: 'Encostou no chão', x: 'Alinhou com a parede da esquerda (0 mm)', z: 'Encostou na parede do fundo (0 mm)' }

/** Copia o projeto sem proxies reativos, em qualquer nível (o projeto é JSON puro). */
const copia = (p) => JSON.parse(JSON.stringify(toRaw(p)))

/** Projeto vazio: o montador começa sem modelo (decisão do Pedro). */
export function projetoVazio() {
  return { versao_esquema: 1, nome: 'Novo móvel', moveis: [], elementos: [], ov: {}, ocultas: {} }
}

/** Nome do elemento para avisos e menus (Chapa 2, Caixa em chapa...). */
export function nomeElemento(projeto, el) {
  const mesmos = projeto.elementos.filter((o) => o.tipo === el.tipo)
  const nome = ed.TIPOS[el.tipo]?.nome || el.tipo
  return mesmos.length > 1 ? `${nome} ${mesmos.indexOf(el) + 1}` : nome
}

export const useProjetoStore = defineStore('montador-projeto', {
  state: () => ({ projeto: projetoVazio(), passado: [], futuro: [], selecao: [], aviso: '', guia: null, trava: null, clip: null, abertas: {} }),
  getters: {
    /** Todas as peças do projeto, já posicionadas no ambiente e marcadas com o elemento. */
    pecas: (s) => s.projeto.elementos.flatMap((el) => pecasNoAmbiente(el).map((p) => {
      const tex = s.projeto.ov?.[`${el.id}/${p.id}`]?.tex
      return { ...p, el: el.id, tex, cor: tex && tex !== 'padrao' ? COR_TEXTURA[tex] : undefined }
    })),
    selecionados: (s) => s.projeto.elementos.filter((el) => s.selecao.includes(el.id)),
    ativo() {
      return this.selecionados.length === 1 ? this.selecionados[0] : null
    },
    podeDesfazer: (s) => s.passado.length > 0,
    podeRefazer: (s) => s.futuro.length > 0,
  },
  actions: {
    /** Abre um projeto, limpando o histórico e a seleção. */
    abrir(projeto) {
      this.projeto = copia(projeto)
      this.passado = []
      this.futuro = []
      this.selecao = []
    },
    /** Guarda o estado atual para desfazer (uma vez por gesto). */
    guardar() {
      this.passado.push(copia(this.projeto))
      if (this.passado.length > LIMITE_HISTORICO) this.passado.shift()
      this.futuro = []
    },
    /** Aplica uma mudança guardando o estado anterior para desfazer. */
    mudar(fn) {
      this.guardar()
      this.aplicar(fn)
    },
    /** Aplica uma mudança sem guardar histórico (meio de um arraste). */
    aplicar(fn) {
      const novo = copia(this.projeto)
      const r = fn(novo)
      this.projeto = r && r.elementos ? r : novo
    },
    /** Volta à versão anterior do projeto. */
    desfazer() {
      if (!this.passado.length) return
      this.futuro.push(this.projeto)
      this.projeto = this.passado.pop()
      this.selecao = this.selecao.filter((id) => this.projeto.elementos.some((el) => el.id === id))
    },
    /** Refaz a mudança desfeita. */
    refazer() {
      if (!this.futuro.length) return
      this.passado.push(this.projeto)
      this.projeto = this.futuro.pop()
    },
    /** Mostra um aviso curto no rodapé. */
    avisar(texto) {
      this.aviso = texto
    },
    /** Seleciona um elemento; com somar, alterna na seleção. */
    selecionar(id, somar = false) {
      if (!id) this.selecao = []
      else if (somar) this.selecao = this.selecao.includes(id) ? this.selecao.filter((x) => x !== id) : [...this.selecao, id]
      else this.selecao = [id]
    },
    /** Adiciona um elemento novo e o seleciona. */
    adicionar(tipo, extra = {}) {
      const el = ed.novoElemento(this.projeto, tipo, extra)
      this.mudar((p) => { p.elementos.push(el) })
      this.selecao = [el.id]
      this.avisar(`${ed.TIPOS[tipo].nome} adicionada. Arraste para posicionar.`)
    },
    /** Muda campos de um elemento. */
    atualizar(id, patch) {
      this.mudar((p) => { Object.assign(p.elementos.find((el) => el.id === id), patch) })
    },
    /** Seta do teclado ou do campo: anda um passo e trava nos alinhamentos. */
    moverSelecao(eixo, dir, passo = ed.PASSO, agora = Date.now()) {
      const chave = this.selecao.join(',')
      if (!chave || ed.travado(this.trava, eixo, dir, chave, agora)) return
      const r = ed.moverComTrava(this.projeto.elementos, this.selecao, eixo, dir, passo)
      this.mudar((p) => { p.elementos = r.elementos })
      this.trava = r.alinhou ? { eixo, dir, chave, t: agora } : null
      if (r.alinhou) this.mostrarAlinhamento(r.alinhou)
    },
    /** Aviso e linha-guia laranja do alinhamento encontrado. */
    mostrarAlinhamento(al) {
      const outro = al.outro && this.projeto.elementos.find((el) => el.id === al.outro)
      const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1)
      this.avisar(outro ? `${cap(BORDAS[al.eixo][al.borda])} alinhou com ${BORDAS[al.eixo][al.ponta]} de ${nomeElemento(this.projeto, outro)} (${al.t} mm)` : PAREDES[al.eixo])
      this.guia = al
    },
    /** Gira os selecionados 90°. */
    girarSelecao() {
      this.mudar((p) => { p.elementos = p.elementos.map((el) => (this.selecao.includes(el.id) ? ed.girar(el) : el)) })
      this.avisar('Girado 90°')
    },
    /** Deita ou levanta as chapas selecionadas. */
    deitarSelecao() {
      this.mudar((p) => { p.elementos = p.elementos.map((el) => (this.selecao.includes(el.id) ? ed.deitar(el) : el)) })
    },
    /** Encosta o elemento ativo num lado de outro elemento. */
    encostarAtivo(alvoId, lado) {
      const el = this.ativo, alvo = this.projeto.elementos.find((o) => o.id === alvoId)
      if (!el || !alvo) return
      const novo = ed.encostar(el, alvo, lado, this.projeto.elementos)
      if (!novo) {
        this.avisar('Para encaixar dentro, escolha a lateral da esquerda e tenha outra lateral à direita dela')
        return
      }
      this.mudar((p) => { p.elementos = p.elementos.map((o) => (o.id === el.id ? novo : o)) })
    },
    /** Abre ou fecha a porta/gaveta da peça (duplo clique); porta sem dobradiça não abre. */
    alternarAbertura(peca) {
      const chave = peca.porta ? `p${peca.porta}` : peca.gaveta ? `g${peca.gaveta}` : null
      if (!chave) return
      if (peca.semDob) return this.avisar('Porta sem dobradiça não abre: coloque as dobradiças no painel')
      const lista = this.abertas[peca.el] || []
      const abre = !lista.includes(chave)
      this.abertas = { ...this.abertas, [peca.el]: abre ? [...lista, chave] : lista.filter((c) => c !== chave) }
      this.avisar(`${abre ? 'Abriu' : 'Fechou'}: ${peca.porta ? 'porta' : 'gaveta'} ${peca.porta || peca.gaveta}`)
    },
    /** A peça está aberta? (porta ou gaveta) */
    estaAberta(peca) {
      const chave = peca.porta ? `p${peca.porta}` : `g${peca.gaveta}`
      return (this.abertas[peca.el] || []).includes(chave)
    },
    /** "Montar no vão" da chapa ativa: divisórias, prateleiras, portas, fundo ou conteúdo das células. */
    montarNoVao(oque, n, celulas) {
      const el = this.ativo
      if (!el) return
      const r = montarVao(this.projeto, el, oque, n, celulas)
      if (r.erro) return this.avisar(r.erro)
      this.guardar()
      this.projeto = r.projeto
      this.selecao = [r.ficou]
      this.avisar(r.msg)
    },
    /** Muda a configuração de uma porta do elemento (lado, dobradiças, folha, pistão). */
    configurarPorta(id, i, patch) {
      this.mudar((p) => {
        const el = p.elementos.find((o) => o.id === id)
        const cfgs = [...(el.cfgPortas || [])]
        while (cfgs.length <= i) cfgs.push({})
        cfgs[i] = { ...cfgs[i], ...patch }
        el.cfgPortas = cfgs.slice(0, el.n || 1)
      })
    },
    /** Aplica a textura em todas as peças dos elementos selecionados (menos ferragens). */
    aplicarTextura(tex) {
      const alvo = this.pecas.filter((p) => this.selecao.includes(p.el) && !SEM_TEXTURA.has(p.g))
      if (!alvo.length) return
      this.mudar((p) => {
        p.ov = { ...(p.ov || {}) }
        for (const pc of alvo) {
          if (tex === 'padrao') delete p.ov[`${pc.el}/${pc.id}`]
          else p.ov[`${pc.el}/${pc.id}`] = { tex }
        }
      })
      this.avisar(`Textura aplicada em ${alvo.length} peças`)
    },
    /** Copia a seleção (Ctrl+C). */
    copiarSelecao() {
      if (!this.selecao.length) return
      this.clip = ed.copiar(this.projeto, this.selecao)
      this.avisar(this.selecao.length === 1 ? 'Copiado' : `${this.selecao.length} elementos copiados`)
    },
    /** Cola o que foi copiado ao lado (Ctrl+V); colagens seguidas vão mais para a direita. */
    colarClip() {
      if (!this.clip) return
      const r = ed.colar(this.projeto, this.clip)
      this.guardar()
      this.projeto = r.projeto
      this.clip = this.clip.map((c, i) => ({ ...c, el: { ...c.el, x: r.projeto.elementos.find((e) => e.id === r.ids[i]).x } }))
      this.selecao = r.ids
      this.avisar('Colado ao lado. Arraste para posicionar.')
    },
    /** Duplica a seleção (Ctrl+D). */
    duplicarSelecao() {
      if (!this.selecao.length) return
      const r = ed.colar(this.projeto, ed.copiar(this.projeto, this.selecao))
      this.guardar()
      this.projeto = r.projeto
      this.selecao = r.ids
    },
    /** Apaga a seleção (Delete). */
    apagarSelecao() {
      if (!this.selecao.length) return
      const ids = [...this.selecao]
      this.mudar((p) => ed.apagar(p, ids))
      this.selecao = []
      this.avisar(ids.length === 1 ? 'Elemento apagado' : `${ids.length} elementos apagados`)
    },
  },
})
