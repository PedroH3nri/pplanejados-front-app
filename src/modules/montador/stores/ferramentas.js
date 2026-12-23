// Ferramentas do montador no jeito do SketchUp: selecionar, mover, girar, empurrar/puxar, trena e apagar,
// com encaixe automático, caixa de medidas (digitar e Enter), cotas, raio-X e ocultar/isolar.
import { defineStore } from 'pinia'
import { caixaDe } from '../nucleo/edicao.js'
import * as ed from '../nucleo/edicao.js'
import { campoDoEixo, distancia, empurrarPuxar, encaixar, lerMedida, NOMES_EIXO, selecaoPorJanela, travarEixo } from '../nucleo/inferencia.js'
import { nomeElemento, useProjetoStore } from './projeto.js'
import { esticarMovel, pecasDoMovel, pecasQueEsticam } from '../nucleo/esticar.js'
import { alinharNoEixo, encaixarNoVao, folgasNoSentido, IMA_ENCOSTO, livreParaCrescer, obstaculosDoArrasto, pararAoEncostar, uniao } from '../nucleo/encosto.js'

const CHAVE_NAV = 'montador.navegacaoSketchup'
const CHAVE_TRACKPAD = 'montador.trackpad'
const CHAVE_COTAS = 'montador.cotas'
const CHAVE_CLIQUE = 'montador.umClique'
/** Mac costuma ser trackpad: dois dedos arrastam a vista e a pinça aproxima (dá para trocar nos atalhos). */
const trackpadPadrao = () => (localStorage.getItem(CHAVE_TRACKPAD) ?? (/Mac|iPhone|iPad/.test(globalThis.navigator?.platform || '') ? 'sim' : 'nao')) === 'sim'
const EIXOS = ['x', 'y', 'z']

/** Ferramentas com a letra do SketchUp e a dica da barra de status. */
export const FERRAMENTAS = {
  selecionar: { nome: 'Selecionar', tecla: 'Espaço', dica: 'Clique seleciona e abre portas e gavetas (Shift só seleciona); arrastar o selecionado move no piso e para ao encostar (Alt atravessa, ↑ sobe). Arrastar no fundo gira a vista.' },
  mover: { nome: 'Mover', tecla: 'M', dica: 'Clique num ponto do elemento, depois no destino. Digite a distância e Enter. Com Ctrl no 1º clique, move uma cópia.', medida: 'Distância' },
  girar: { nome: 'Girar', tecla: 'Q', dica: 'Clique no canto (ou no meio de uma aresta) que fica parado: o elemento gira 90° em volta dele. Digite 90, 180 ou 270 e Enter.', medida: 'Ângulo' },
  empurrar: { nome: 'Empurrar/Puxar', tecla: 'P', dica: 'Clique numa face e afaste o mouse para puxar (ou aproxime para empurrar). Com peças selecionadas, estica só elas; sem seleção, o móvel inteiro. Para no vizinho (Alt atravessa). Digite a medida e Enter.', medida: 'Distância' },
  trena: { nome: 'Trena', tecla: 'T', dica: 'Clique no 1º ponto e no 2º para medir. Esc limpa as medidas.', medida: 'Comprimento' },
  apagar: { nome: 'Apagar', tecla: 'E', dica: 'Clique num elemento para apagar, ou arraste por cima de vários.' },
  orbitar: { nome: 'Orbitar', tecla: 'O', dica: 'Arraste para girar a vista. Botão do meio também orbita, de qualquer ferramenta.' },
  deslocar: { nome: 'Mover a vista', tecla: 'H', dica: 'Arraste para mover a vista. Shift + botão do meio também.' },
}
export const TECLAS = { ' ': 'selecionar', m: 'mover', q: 'girar', p: 'empurrar', t: 'trena', e: 'apagar', o: 'orbitar', h: 'deslocar' }

/** Eixo dominante de uma normal ([x,y,z]) e o lado (+1 ou -1). */
function eixoDaNormal(n) {
  const i = [0, 1, 2].reduce((m, k) => (Math.abs(n[k]) > Math.abs(n[m]) ? k : m), 0)
  return { eixo: EIXOS[i], lado: n[i] >= 0 ? 1 : -1 }
}

const arred = (v) => Math.round(v)

/** Fim do aviso quando a peça parou num vizinho. */
const textoParou = (nome) => (nome ? ` · parou em ${nome} (Alt atravessa)` : '')

/** Alcance do ímã de alinhamento na tela (px): de perto dá para posicionar com precisão, de longe pega até IMA_ENCOSTO. */
const IMA_PX = 8
/** Ímã de alinhamento em mm no eixo i, conforme o zoom. */
const imaNoEixo = (cena, i) => Math.min(IMA_ENCOSTO, IMA_PX / (Math.hypot(...cena.eixosTela()[i]) || 1))

export const useFerramentasStore = defineStore('montador-ferramentas', {
  state: () => ({
    ferramenta: 'selecionar',
    navSketchup: localStorage.getItem(CHAVE_NAV) !== 'nao',
    trackpad: trackpadPadrao(),
    cliqueAbre: localStorage.getItem(CHAVE_CLIQUE) !== 'nao',
    pivoGiro: null,
    cotas: localStorage.getItem(CHAVE_COTAS) !== 'nao',
    raioX: false,
    ocultos: [],
    isolados: null,
    medicoes: [],
    digitado: '',
    op: null,
    encaixe: null,
    face: null,
    sobre: null,
    eixo: null,
    tick: 0,
  }),
  getters: {
    info: (s) => FERRAMENTAS[s.ferramenta],
    /** O elemento aparece na vista? (ocultar e isolar só mudam a vista, não o projeto) */
    visivel: (s) => (id) => !s.ocultos.includes(id) && (!s.isolados || s.isolados.includes(id)),
    /** Valor que a caixa de medidas mostra: o digitado ou o da operação em andamento. */
    medida(s) {
      if (s.digitado) return s.digitado
      const op = s.op
      if (!op) return ''
      if (op.tipo === 'mover') return `${arred(Math.hypot(...op.delta))} mm`
      if (op.tipo === 'empurrar') return `${arred(op.delta)} mm`
      if (op.tipo === 'trena') return `${arred(distancia(op.a, op.b))} mm`
      return ''
    },
  },
  actions: {
    /** Escolhe a ferramenta (cancela o que estava no meio). */
    escolher(nome) {
      this.cancelar()
      this.ferramenta = nome
      this.face = null
      this.sobre = null
      this.encaixe = null
      this.pivoGiro = null
    },
    /** Liga ou desliga a navegação do SketchUp (fica guardada neste navegador). */
    definirNavegacao(ligada) {
      this.navSketchup = ligada
      localStorage.setItem(CHAVE_NAV, ligada ? 'sim' : 'nao')
    },
    /** Trackpad (dois dedos arrastam a vista, pinça aproxima) ou mouse (a roda aproxima); fica neste navegador. */
    definirTrackpad(ligado) {
      this.trackpad = ligado
      localStorage.setItem(CHAVE_TRACKPAD, ligado ? 'sim' : 'nao')
    },
    /** Mostra ou esconde as cotas no 3D; fica neste navegador. */
    alternarCotas() {
      this.cotas = !this.cotas
      localStorage.setItem(CHAVE_COTAS, this.cotas ? 'sim' : 'nao')
    },
    /** 1 clique abre portas e gavetas (padrão) ou são precisos 2; fica neste navegador. */
    definirCliqueAbre(ligado) {
      this.cliqueAbre = ligado
      localStorage.setItem(CHAVE_CLIQUE, ligado ? 'sim' : 'nao')
    },
    /** Cancela a operação em andamento e volta o projeto como estava (Esc). */
    cancelar() {
      const projeto = useProjetoStore()
      if (this.op && ['mover', 'empurrar'].includes(this.op.tipo) && this.op.guardou) {
        projeto.projeto = projeto.passado.pop()
        if (this.op.copia) projeto.selecao = this.op.antes
      }
      const tinha = !!this.op || !!this.digitado
      this.op = null
      this.digitado = ''
      this.eixo = null
      return tinha
    },
    /** Caixas dos elementos visíveis (para encaixe e seleção por janela). */
    caixas() {
      return useProjetoStore().projeto.elementos.filter((el) => this.visivel(el.id)).map((el) => ({ id: el.id, caixa: caixaDe(el) }))
    },
    /** Encaixe sob o mouse (ou null). */
    encaixeEm(cena, ev, ignorar = []) {
      const r = cena.canvasRect()
      return encaixar(this.caixas(), { x: ev.clientX - r.left, y: ev.clientY - r.top }, cena.projetar, ignorar)
    },

    // ---------- mouse ----------
    /** Botão esquerdo com a ferramenta ativa; devolve true quando tratou o clique. */
    apertar(cena, ev) {
      const projeto = useProjetoStore()
      const f = this.ferramenta
      if (f === 'mover') return this.apertarMover(cena, ev)
      if (f === 'empurrar') return this.apertarEmpurrar(cena, ev)
      if (f === 'trena') return this.apertarTrena(cena, ev)
      if (f === 'apagar') {
        const hit = cena.pegar(ev.clientX, ev.clientY)
        this.op = { tipo: 'apagar', ids: hit ? [hit.el] : [] }
        return true
      }
      if (f === 'girar') {
        const hit = cena.pegar(ev.clientX, ev.clientY)
        if (!hit) return true
        if (!projeto.selecao.includes(hit.el)) projeto.selecionar(hit.el)
        // o canto (ou meio de aresta) clicado fica parado; sem encaixe, gira no lugar
        const enc = this.encaixeEm(cena, ev)
        this.pivoGiro = enc && projeto.selecao.includes(enc.id) ? enc.p : null
        projeto.girarSelecao(this.pivoGiro)
        return true
      }
      return false
    },
    /** Mouse andando com a ferramenta ativa (com ou sem botão apertado). */
    mover(cena, ev) {
      const f = this.ferramenta
      if (f === 'mover') return this.moverMover(cena, ev)
      if (f === 'empurrar') return this.moverEmpurrar(cena, ev)
      if (f === 'trena') return this.moverTrena(cena, ev)
      if (f === 'apagar' || f === 'girar') {
        const hit = cena.pegar(ev.clientX, ev.clientY)
        this.sobre = hit ? hit.el : null
        if (f === 'girar') this.encaixe = hit ? this.encaixeEm(cena, ev) : null
        if (this.op?.tipo === 'apagar' && hit && !this.op.ids.includes(hit.el)) this.op.ids.push(hit.el)
      }
    },
    /** Soltou o botão: o Apagar apaga o que foi marcado. */
    soltar() {
      if (this.op?.tipo !== 'apagar') return
      const projeto = useProjetoStore(), ids = this.op.ids
      this.op = null
      if (!ids.length) return
      projeto.selecao = ids
      projeto.apagarSelecao()
    },

    // ---------- Mover (M) ----------
    apertarMover(cena, ev) {
      const projeto = useProjetoStore()
      if (this.op?.tipo === 'mover') {
        this.terminarMover()
        return true
      }
      const enc = this.encaixeEm(cena, ev)
      const hit = cena.pegarPonto(ev.clientX, ev.clientY)
      const id = enc?.id || hit?.el
      if (!id) return true
      if (!projeto.selecao.includes(id)) projeto.selecionar(id)
      const antes = [...projeto.selecao]
      projeto.guardar()
      let ids = antes
      if (ev.ctrlKey || ev.metaKey) {
        const novo = ed.colar(projeto.projeto, ed.copiar(projeto.projeto, antes))
        for (const [i, nid] of novo.ids.entries()) {
          const el = novo.projeto.elementos.find((o) => o.id === nid), orig = projeto.projeto.elementos.find((o) => o.id === antes[i])
          el.x = orig.x
        }
        projeto.projeto = novo.projeto
        ids = novo.ids
        projeto.selecao = ids
      }
      this.op = { tipo: 'mover', origem: enc?.p || hit.ponto, ids, delta: [0, 0, 0], guardou: true, copia: ids !== antes, antes, ...this.dadosDoArrasto(ids) }
      return true
    },
    /** Posições de partida, caixa do que se move, vizinhos e paredes que barram (parar ao encostar). */
    dadosDoArrasto(ids) {
      const projeto = useProjetoStore(), els = projeto.projeto.elementos
      const movidos = els.filter((el) => ids.includes(el.id))
      const base = Object.fromEntries(movidos.map((el) => [el.id, { x: el.x, y: el.y, z: el.z, L: el.L, A: el.A, P: el.P }]))
      const caixa = movidos.length ? uniao(movidos.map(caixaDe)) : null
      // o que está fora do cômodo entra sem bater na parede nem no móvel encostado nela (Pedro, 22/12)
      const deFora = !!caixa && projeto.foraDoComodo(caixa)
      const obst = caixa && !deFora ? obstaculosDoArrasto(els, ids, caixa, (o) => nomeElemento(projeto.projeto, o)) : []
      const faces = caixa ? projeto.paredesQueBarram(caixa) : []
      const vizinhas = els.filter((o) => !ids.includes(o.id) && this.visivel(o.id)).map((o) => ({ ...caixaDe(o), nome: nomeElemento(projeto.projeto, o) }))
      return { base, caixa, obst, faces, vizinhas, encostos: [], folgas: [] }
    },
    /** Arrastar o selecionado no Selecionar: um Mover que começa no ponto tocado e termina ao soltar. */
    iniciarArraste(ponto, ids, { eixo = null, tela = null } = {}) {
      const projeto = useProjetoStore()
      projeto.guardar()
      this.eixo = eixo
      this.op = { tipo: 'mover', origem: ponto, ids, delta: [0, 0, 0], guardou: true, copia: false, antes: ids, arrasto: true, tela, ...this.dadosDoArrasto(ids) }
    },
    moverMover(cena, ev) {
      const op = this.op
      if (op?.tipo !== 'mover') {
        this.encaixe = this.encaixeEm(cena, ev)
        return
      }
      if (this.digitado) return
      const r = cena.canvasRect(), o = op.tela || cena.projetar(op.origem)
      // no arrasto o ponto pego é qualquer um da peça: prendê-lo num canto sob o cursor dava posições quebradas; vale o alinhamento
      const enc = op.arrasto ? null : this.encaixeEm(cena, ev, op.ids)
      let delta
      // no arrasto a trava automática é só no piso (vermelho e verde); para subir, seta para cima
      const telas = op.arrasto ? cena.eixosTela().map((v, i) => (i === 1 ? [0, 0] : v)) : cena.eixosTela()
      const trava = this.eixo ? { eixo: this.eixo } : !enc && travarEixo(ev.clientX - r.left - o.x, ev.clientY - r.top - o.y, telas)
      // eixo travado vence o encaixe (como no SketchUp): o ponto encaixado só diz até onde ir naquele eixo
      if (trava) {
        const i = EIXOS.indexOf(trava.eixo), [ax, ay] = cena.eixosTela()[i]
        const mm = enc ? enc.p[i] - op.origem[i] : ((ev.clientX - r.left - o.x) * ax + (ev.clientY - r.top - o.y) * ay) / (ax * ax + ay * ay || 1)
        delta = EIXOS.map((_, k) => (k === i ? mm : 0))
      } else if (enc) delta = enc.p.map((v, i) => v - op.origem[i])
      else {
        const p = cena.noPlano(ev.clientX, ev.clientY, 'y', op.origem[1])
        delta = p ? [p[0] - op.origem[0], 0, p[2] - op.origem[2]] : op.delta
      }
      this.encaixe = enc
      delta = delta.map(arred)
      // (Pedro, 18/12) para na face do vizinho ou da parede; Alt atravessa
      op.vao = op.caixa && !ev.altKey ? this.vaoDoArrasto(cena, op, delta) : null
      const caixa = op.vao?.caixa || op.caixa
      if (op.caixa && !ev.altKey) {
        const r2 = pararAoEncostar(caixa, delta, op.obst, op.faces)
        delta = r2.delta
        op.encostos = r2.encostos
        if (!enc) this.alinharArrasto(cena, op, delta)
      } else op.encostos = []
      this.aplicarMover(delta, trava?.eixo || null)
      if (op.caixa) {
        const c = caixa, movida = { ...c, x0: c.x0 + delta[0], x1: c.x1 + delta[0], y0: c.y0 + delta[1], y1: c.y1 + delta[1], z0: c.z0 + delta[2], z1: c.z1 + delta[2] }
        op.movida = movida
        op.folgas = folgasNoSentido(movida, delta, op.obst, op.faces)
      }
    },
    /**
     * Peça solta maior que o vão, empurrada para dentro dele: apara as pontas para caber (ver encaixarNoVao).
     * Só entra quando o mouse passa do ponto de encostar, para dar para encostar na frente sem aparar; a barra
     * que já estava atravessada numa coluna é aparada assim que se move.
     */
    vaoDoArrasto(cena, op, delta) {
      if (op.ids.length !== 1 || op.copia) return null
      const projeto = useProjetoStore(), el = projeto.projeto.elementos.find((o) => o.id === op.ids[0])
      if (!['barra', 'painel'].includes(el?.tipo) || el.comp || el.formaL) return null
      const eixos = EIXOS.filter((k) => ['L', 'A', 'P'].includes(campoDoEixo({ ...el, ...op.base[el.id] }, k)))
      const parado = pararAoEncostar(op.caixa, delta, op.obst, op.faces).delta
      const passou = EIXOS.some((_, i) => Math.abs(delta[i]) - Math.abs(parado[i]) > imaNoEixo(cena, i) / 2)
      const obst = el.tipo === 'barra' ? obstaculosDoArrasto(projeto.projeto.elementos, op.ids, null) : op.obst
      if (!passou && obst.length === op.obst.length) return null
      const caixa = encaixarNoVao(op.caixa, delta, eixos, obst)
      if (!caixa) return null
      const medidas = {}
      for (const k of eixos) {
        const tam = Math.round(caixa[`${k}1`] - caixa[`${k}0`]), desvio = Math.round(caixa[`${k}0`] - op.caixa[`${k}0`])
        if (desvio || tam !== Math.round(op.caixa[`${k}1`] - op.caixa[`${k}0`])) medidas[k] = { campo: campoDoEixo(el, k), tam, desvio }
      }
      return { caixa, medidas }
    },
    /** Ímã do arrasto: nos eixos em que anda sem encostar, alinha as faces com as das peças vizinhas (muda delta). */
    alinharArrasto(cena, op, delta) {
      const partida = op.vao?.caixa || op.caixa
      const c = Object.fromEntries(EIXOS.flatMap((k, i) => [[`${k}0`, partida[`${k}0`] + delta[i]], [`${k}1`, partida[`${k}1`] + delta[i]]]))
      for (const [i, k] of EIXOS.entries()) {
        if (!delta[i] || op.encostos.some((e) => e.eixo === k)) continue
        const al = alinharNoEixo(c, k, op.vizinhas, imaNoEixo(cena, i))
        if (!al) continue
        // o ímã não pode empurrar a peça para dentro de outra
        const novo = EIXOS.map((_, j) => (j === i ? delta[i] + al.mm : delta[j]))
        if (pararAoEncostar(partida, novo, op.obst, op.faces, 0).delta[i] !== arred(novo[i])) continue
        delta[i] = arred(novo[i])
        op.encostos.push({ eixo: k, nome: al.nome, alinhado: !al.encostou })
      }
    },
    aplicarMover(delta, eixo) {
      const projeto = useProjetoStore(), op = this.op
      const minY = Math.min(...Object.values(op.base).map((b) => b.y))
      delta[1] = Math.max(-minY, delta[1])
      op.delta = delta
      op.eixo = eixo
      projeto.aplicar((p) => {
        for (const el of p.elementos) {
          const base = op.base[el.id]
          if (!base) continue
          EIXOS.forEach((k, i) => { el[k] = base[k] + delta[i] + (op.vao?.medidas[k]?.desvio || 0) })
          for (const c of ['L', 'A', 'P']) if (base[c] !== undefined) el[c] = base[c]
          for (const m of Object.values(op.vao?.medidas || {})) el[m.campo] = m.tam
        }
      })
    },
    terminarMover() {
      const projeto = useProjetoStore(), op = this.op
      this.op = null
      this.digitado = ''
      this.eixo = null
      this.encaixe = null
      const enc = op.encostos?.[0]
      const medidas = Object.values(op.vao?.medidas || {}).map((m) => m.tam)
      if (medidas.length) return projeto.avisar(`Encaixada no vão: ficou com ${medidas.join(' × ')} mm`)
      projeto.avisar(`${op.copia ? 'Cópia movida' : 'Movido'} ${arred(Math.hypot(...op.delta))} mm${enc ? `, ${enc.alinhado ? 'alinhado com' : 'encostado em'} ${enc.nome}` : ''}`)
    },

    // ---------- Empurrar/Puxar (P) ----------
    apertarEmpurrar(cena, ev) {
      const projeto = useProjetoStore()
      if (this.op?.tipo === 'empurrar') {
        this.terminarEmpurrar()
        return true
      }
      if (!this.face) return true
      const el = projeto.projeto.elementos.find((o) => o.id === this.face.id)
      projeto.guardar()
      const copias = projeto.copiasDe(el.id)
      const movel = this.pecasParaEsticar(el.id, ev.altKey)
      this.op = {
        tipo: 'empurrar', ...this.face, inicio: JSON.parse(JSON.stringify(el)), guardou: true, delta: 0,
        x0: ev.clientX, y0: ev.clientY, copias: Object.fromEntries(copias.map((c) => [c.id, JSON.parse(JSON.stringify(c))])),
        movel: movel.length > 1 ? JSON.parse(JSON.stringify(movel)) : null,
        livre: this.livreParaEsticar(movel.length > 1 ? movel : [el], this.face),
        vizinhas: this.dadosDoArrasto(movel.length > 1 ? movel.map((o) => o.id) : [el.id]).vizinhas,
      }
      return true
    },
    /**
     * Peças que o Empurrar/Puxar estica pela face clicada. (Pedro, 23/12) a seleção manda: com peças
     * selecionadas mexe só nelas (ou só na clicada, se ela está fora da seleção); sem seleção, no móvel inteiro.
     */
    pecasParaEsticar(id, soPeca) {
      const projeto = useProjetoStore(), els = projeto.projeto.elementos
      if (soPeca) return []
      if (!projeto.selecao.length) return pecasDoMovel(els, id)
      return projeto.selecao.includes(id) ? els.filter((o) => projeto.selecao.includes(o.id)) : []
    },
    /** Até onde a face pode ser puxada: o primeiro vizinho ou parede no caminho das peças que se mexem. */
    livreParaEsticar(pecas, { id, eixo, lado }) {
      const projeto = useProjetoStore(), els = projeto.projeto.elementos
      const caixas = pecasQueEsticam(pecas, id, eixo, lado).map(caixaDe)
      const ids = [...pecas.map((o) => o.id), ...projeto.copiasDe(id).map((o) => o.id)]
      return livreParaCrescer(caixas, eixo, lado, els, ids, projeto.paredesQueBarram(uniao(caixas)), (o) => nomeElemento(projeto.projeto, o))
    },
    moverEmpurrar(cena, ev) {
      const op = this.op
      if (op?.tipo !== 'empurrar') {
        const hit = cena.pegarPonto(ev.clientX, ev.clientY)
        this.face = hit ? { id: hit.el, ...eixoDaNormal(hit.normal) } : null
        return
      }
      if (this.digitado) return
      const i = EIXOS.indexOf(op.eixo), [ax, ay] = cena.eixosTela()[i]
      let mm = ((ev.clientX - op.x0) * ax + (ev.clientY - op.y0) * ay) / (ax * ax + ay * ay || 1) * op.lado
      const enc = this.encaixeEm(cena, ev, op.movel ? op.movel.map((o) => o.id) : [op.id])
      if (enc) {
        const c = caixaDe(op.inicio), face = op.lado > 0 ? c[`${op.eixo}1`] : c[`${op.eixo}0`]
        mm = (enc.p[i] - face) * op.lado
      }
      this.encaixe = enc
      op.atravessa = ev.altKey
      if (!enc && !op.atravessa && mm) {
        const c = caixaDe(op.inicio), k = op.eixo, anda = mm * op.lado
        const al = alinharNoEixo({ ...c, [`${k}0`]: c[`${k}0`] + anda, [`${k}1`]: c[`${k}1`] + anda }, k, op.vizinhas, imaNoEixo(cena, i), [op.lado])
        if (al) mm += al.mm * op.lado
      }
      this.aplicarEmpurrar(arred(mm))
    },
    aplicarEmpurrar(pedido) {
      const projeto = useProjetoStore(), op = this.op
      // (Pedro, 23/12) a peça não cresce para dentro de outra: para na face dela; Alt atravessa
      const parou = !op.atravessa && pedido > op.livre.mm ? op.livre.nome : null
      const mm = parou ? arred(op.livre.mm) : pedido
      op.parou = parou
      if (op.movel) return this.aplicarEsticar(mm)
      const r = empurrarPuxar(op.inicio, op.eixo, op.lado, mm)
      op.erro = r.erro
      if (r.erro) return projeto.avisar(r.erro)
      op.delta = mm
      projeto.aplicar((p) => {
        for (const el of p.elementos) {
          const base = el.id === op.id ? op.inicio : op.copias[el.id]
          if (!base) continue
          const rr = empurrarPuxar(base, op.eixo, op.lado, mm)
          if (!rr.erro) Object.assign(el, rr.patch)
        }
      })
      const n = Object.keys(op.copias).length
      projeto.avisar(`${mm >= 0 ? 'Puxou' : 'Empurrou'} ${Math.abs(mm)} mm${n > 1 ? ` · muda nas ${n} cópias do componente` : ''}${textoParou(parou)}`)
    },
    /** Empurrar/Puxar na face de um móvel: estica o móvel inteiro a partir das peças do início. */
    aplicarEsticar(mm) {
      const projeto = useProjetoStore(), op = this.op
      const r = esticarMovel(op.movel, op.id, op.eixo, op.lado, mm, op.movel)
      if (r.erro) return projeto.avisar(r.erro)
      op.delta = mm
      const base = Object.fromEntries(op.movel.map((o) => [o.id, o]))
      projeto.aplicar((p) => {
        for (const el of p.elementos) {
          if (!base[el.id]) continue
          const novo = { ...base[el.id], ...(r.patches[el.id] || {}) }
          for (const k of Object.keys(novo)) el[k] = typeof novo[k] === 'object' && novo[k] ? JSON.parse(JSON.stringify(novo[k])) : novo[k]
        }
      })
      projeto.avisar(`Móvel ${mm >= 0 ? 'esticado' : 'encolhido'} ${Math.abs(mm)} mm${textoParou(op.parou) || ' (selecione uma peça para esticar só ela)'}`)
    },
    terminarEmpurrar() {
      const projeto = useProjetoStore(), op = this.op
      this.op = null
      this.digitado = ''
      this.encaixe = null
      if (op.movel) {
        const ids = new Set(op.movel.map((o) => o.id)), cs = projeto.projeto.elementos.filter((o) => ids.has(o.id)).map(caixaDe)
        const t = (k) => Math.round(Math.max(...cs.map((c) => c[`${k}1`])) - Math.min(...cs.map((c) => c[`${k}0`])))
        return projeto.avisar(`Móvel: ${t('x')} × ${t('y')} × ${t('z')} mm${textoParou(op.parou)}`)
      }
      const el = projeto.projeto.elementos.find((o) => o.id === op.id)
      if (op.erro) return projeto.avisar(op.erro)
      if (el) projeto.avisar(`${nomeElemento(projeto.projeto, el)}: ${el.tipo === 'barra' ? el.L : `${el.L} × ${el.A} × ${el.P ?? el.e}`} mm${textoParou(op.parou)}`)
    },

    // ---------- Trena (T) ----------
    pontoDaTrena(cena, ev, de = null) {
      const enc = this.encaixeEm(cena, ev)
      this.encaixe = enc
      if (enc) return { p: enc.p, eixo: null }
      if (de) {
        const r = cena.canvasRect(), o = cena.projetar(de)
        const trava = travarEixo(ev.clientX - r.left - o.x, ev.clientY - r.top - o.y, cena.eixosTela())
        if (trava) return { p: de.map((v, i) => v + (EIXOS[i] === trava.eixo ? trava.mm : 0)), eixo: trava.eixo }
      }
      const hit = cena.pegarPonto(ev.clientX, ev.clientY)
      if (hit) return { p: hit.ponto, eixo: null }
      const chao = cena.noPlano(ev.clientX, ev.clientY, 'y', de ? de[1] : 0)
      return chao ? { p: chao, eixo: null } : null
    },
    apertarTrena(cena, ev) {
      if (this.op?.tipo === 'trena') {
        this.medicoes.push({ a: this.op.a, b: this.op.b, eixo: this.op.eixo })
        useProjetoStore().avisar(`Medida: ${arred(distancia(this.op.a, this.op.b))} mm`)
        this.op = null
        return true
      }
      const pt = this.pontoDaTrena(cena, ev)
      if (pt) this.op = { tipo: 'trena', a: pt.p, b: pt.p, eixo: null }
      return true
    },
    moverTrena(cena, ev) {
      const pt = this.pontoDaTrena(cena, ev, this.op?.tipo === 'trena' ? this.op.a : null)
      if (this.op?.tipo === 'trena' && pt) Object.assign(this.op, { b: pt.p, eixo: pt.eixo })
    },

    // ---------- caixa de medidas ----------
    /** Tecla digitada fora de um campo: número vai para a caixa de medidas; devolve true quando usou. */
    digitar(ev) {
      const espera = this.op && ['mover', 'empurrar', 'trena'].includes(this.op.tipo)
      const girando = this.ferramenta === 'girar' && useProjetoStore().selecao.length
      if (!espera && !girando) return false
      if (/^[0-9]$/.test(ev.key) || ev.key === ',' || ev.key === '.' || (ev.key === '-' && !this.digitado)) {
        this.digitado += ev.key
        return true
      }
      if (ev.key === 'Backspace' && this.digitado) {
        this.digitado = this.digitado.slice(0, -1)
        return true
      }
      if (ev.key === 'Enter' && this.digitado) {
        this.confirmarMedida()
        return true
      }
      return false
    },
    /** Enter na caixa de medidas: aplica o valor digitado na operação em andamento. */
    confirmarMedida() {
      const v = lerMedida(this.digitado)
      const projeto = useProjetoStore()
      this.digitado = ''
      if (v === null) return projeto.avisar('Digite só o número, em mm (ou graus no Girar)')
      const op = this.op
      if (this.ferramenta === 'girar' && !op) {
        if (v % 90) return projeto.avisar('No montador o giro é de 90 em 90 graus')
        const vezes = ((v / 90) % 4 + 4) % 4
        for (let k = 0; k < vezes; k++) projeto.girarSelecao(this.pivoGiro)
        return projeto.avisar(`Girado ${v}°`)
      }
      if (op?.tipo === 'mover') {
        const tam = Math.hypot(...op.delta)
        const dir = tam ? op.delta.map((d) => d / tam) : op.eixo ? EIXOS.map((k) => (k === op.eixo ? 1 : 0)) : [1, 0, 0]
        this.aplicarMover(dir.map((d) => arred(d * v)), op.eixo)
        return this.terminarMover()
      }
      if (op?.tipo === 'empurrar') {
        this.aplicarEmpurrar(v)
        return this.terminarEmpurrar()
      }
      if (op?.tipo === 'trena') {
        const tam = distancia(op.a, op.b) || 1
        projeto.avisar(`De ${arred(tam)} mm para ${v} mm: no SketchUp isso muda a escala; aqui a trena só mede`)
      }
    },
    /** Setas no Mover travam o eixo, como no SketchUp (direita vermelho, esquerda verde, cima azul). */
    travarPorSeta(tecla) {
      if (this.op?.tipo !== 'mover') return false
      const eixo = { ArrowRight: 'x', ArrowLeft: 'z', ArrowUp: 'y', ArrowDown: null }[tecla]
      if (eixo === undefined) return false
      this.eixo = this.eixo === eixo ? null : eixo
      if (this.eixo) useProjetoStore().avisar(`Travado: ${NOMES_EIXO[this.eixo].replace('No eixo', 'eixo')}`)
      return true
    },

    // ---------- ocultar e isolar ----------
    ocultar(ids) {
      this.ocultos = [...new Set([...this.ocultos, ...ids])]
      useProjetoStore().selecionar(null)
    },
    isolar(ids) {
      this.isolados = [...ids]
      this.ocultos = []
    },
    /** Elemento que acabou de entrar aparece mesmo com outros isolados. */
    mostrarNovos(ids) {
      if (this.isolados) this.isolados = [...new Set([...this.isolados, ...ids])]
      this.ocultos = this.ocultos.filter((id) => !ids.includes(id))
    },
    mostrarTudo() {
      this.ocultos = []
      this.isolados = null
    },
    /** Seleção por janela (retângulo em px dentro do canvas). */
    selecionarJanela(cena, janela, somar) {
      const projeto = useProjetoStore()
      const ids = selecaoPorJanela(this.caixas(), janela, cena.projetar)
      projeto.selecao = somar ? [...new Set([...projeto.selecao, ...ids])] : ids
      projeto.eixoTeclado = null
    },
  },
})
