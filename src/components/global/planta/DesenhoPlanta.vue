<script setup>
// Planta baixa (usada no montador e na proposta do orçamento) desenhada em SVG (vista de cima, parede do fundo em cima): paredes, portas, janelas,
// pilares, pontos, medidas e, na proposta, os móveis. Também recebe os cliques do desenho livre.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { medida, unidade } from '@/services/medidas'
import { LETRAS, anguloInterno, paredes } from '@/modules/montador/nucleo/planta.js'
import { COR_PONTO, PECAS, PONTOS, cotasColuna, externo, larguraDaPeca, pontoDoDesenho } from '@/modules/montador/nucleo/desenhoPlanta.js'

const props = defineProps({
  planta: { type: Object, required: true },
  sel: { type: Object, default: null },
  rascunho: { type: Array, default: () => [] },
  desenhando: { type: Boolean, default: false },
  verMedidas: { type: Boolean, default: true },
  verPontos: { type: Boolean, default: true },
  moveis: { type: Array, default: () => [] },
  interativo: { type: Boolean, default: true },
  arrastavel: { type: Boolean, default: false },
  fantasma: { type: Object, default: null },
  esquadro: { type: Boolean, default: true },
  pausado: { type: Boolean, default: false },
  cheia: { type: Boolean, default: false },
  ramos: { type: Array, default: () => [] },
  ativo: { type: Number, default: null },
  soInternas: { type: Boolean, default: false },
  reservaDireita: { type: Number, default: 0 },
})
const emit = defineEmits(['parede', 'item', 'clique', 'inicio-arraste', 'arraste-angulo', 'arraste-item', 'mover-ponto', 'arraste-canto', 'arraste-interna', 'dividir'])
const arraste = ref(null)
const svg = ref(null)
const mouse = ref(null)

const t = computed(() => props.planta.espessura || 150)
const ps = computed(() => paredes(props.planta.cantos))
const ext = computed(() => externo(props.planta.cantos, t.value))
const vbParado = ref(null)
const vista = ref(null)
const tam = ref({ w: 0, h: 0 })
let observador = null
onMounted(() => {
  if (!props.cheia || typeof ResizeObserver === 'undefined') return
  observador = new ResizeObserver(([e]) => { tam.value = { w: e.contentRect.width, h: e.contentRect.height } })
  observador.observe(svg.value)
})
onBeforeUnmount(() => observador?.disconnect())

/** Área do desenho livre: sempre cabe o que foi marcado com folga proporcional, então o cômodo cresce sem limite. */
const vbDesenho = computed(() => {
  const pts = [...(props.soInternas ? props.planta.cantos : [[0, 0], [6000, 4500], ...props.rascunho]), ...props.ramos.flat()]
  const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1])
  const x0 = Math.min(...xs), z0 = Math.min(...zs), w = Math.max(...xs) - x0, h = Math.max(...zs) - z0
  const folga = Math.max(1000, 0.35 * Math.max(w, h))
  return [x0 - folga, z0 - folga, w + 2 * folga, h + 2 * folga]
})
const vbConteudo = computed(() => {
  if (props.desenhando) return vbDesenho.value
  const xs = ext.value.map((p) => p[0]), zs = ext.value.map((p) => p[1])
  return [Math.min(...xs) - 900, Math.min(...zs) - 900, Math.max(...xs) - Math.min(...xs) + 1800, Math.max(...zs) - Math.min(...zs) + 1800]
})
/** Na tela cheia, a vista ocupa a tela toda (mm por pixel) e o conteúdo fica centrado na parte livre do painel. */
const escalaAuto = computed(() => {
  const c = vbConteudo.value, { w, h } = tam.value, livre = Math.max(200, w - props.reservaDireita)
  const s = Math.max(c[2] / livre, c[3] / Math.max(1, h))
  return { x: c[0] + c[2] / 2 - (livre / 2) * s, y: c[1] + c[3] / 2 - (h / 2) * s, s }
})
const vb = computed(() => {
  if (vbParado.value) return vbParado.value
  const { w, h } = tam.value
  if (!props.cheia || !w || !h) return vbConteudo.value
  const v = vista.value || escalaAuto.value
  return [v.x, v.y, w * v.s, h * v.s]
})
/** Volta a vista para o cômodo inteiro (sem o arraste e o zoom feitos à mão). */
function enquadrar() {
  vista.value = null
}
watch(() => props.desenhando, enquadrar)
watch(() => props.rascunho.length, () => {
  const v = vista.value, q = props.rascunho[props.rascunho.length - 1]
  if (!v || !q) return
  const [x, y, w, h] = vb.value, m = 0.08 * Math.min(w, h)
  if (q[0] < x + m || q[0] > x + w - m || q[1] < y + m || q[1] > y + h - m) vista.value = { ...v, x: v.x + (q[0] - (x + w / 2)) / 2, y: v.y + (q[1] - (y + h / 2)) / 2 }
})

/** Roda do mouse: aproxima ou afasta em torno do ponteiro, sem limite de tamanho. */
function rolar(ev) {
  if (!props.cheia || !tam.value.w) return
  ev.preventDefault()
  const p = noDesenho(ev)
  if (!p) return
  const v = vista.value || escalaAuto.value, c = vbConteudo.value
  const k = Math.exp(Math.max(-0.3, Math.min(0.3, ev.deltaY / 600)))
  const s = Math.min(Math.max(1, v.s * k), (Math.max(c[2], c[3]) * 4) / Math.min(tam.value.w, tam.value.h))
  vista.value = { x: p[0] - (p[0] - v.x) * (s / v.s), y: p[1] - (p[1] - v.y) * (s / v.s), s }
}
/** Grade de 500 mm que fica mais larga (5 m, 50 m) quando o desenho é afastado. */
const grade = computed(() => {
  let g = 500
  while (vb.value[2] / g > 60) g *= 10
  return g
})
const fs = computed(() => (props.cheia && tam.value.w ? (vb.value[2] / tam.value.w) * 13 : Math.max(vb.value[2] / 760, vb.value[3] / 600) * 13))
const pts = (lista) => lista.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')
const somar = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k]
const texto = (mm) => `${medida(mm)} ${unidade.value}`

/** Ângulo de texto que acompanha a parede sem ficar de cabeça para baixo. */
function giro(u) {
  let a = (Math.atan2(u[1], u[0]) * 180) / Math.PI
  if (a > 90 || a <= -90) a += 180
  return Math.round(a)
}

const corpoParedes = computed(() => ps.value.map((w, i) => ({
  i, pontos: pts([w.a, w.b, ext.value[(i + 1) % ps.value.length], ext.value[i]]),
  on: props.sel?.tipo === 'parede' && props.sel.i === i,
  letra: somar(somar(w.a, w.u, w.comprimento / 2), w.n, -fs.value * 2.2),
})))

// Anel das paredes num traço só (contorno de fora e de dentro): as quinas saem limpas, sem emenda entre paredes.
const anel = computed(() => `M${pts(ext.value)} Z M${pts(props.planta.cantos)} Z`)

const cotas = computed(() => ps.value.map((w) => {
  const off = t.value + 380, a = somar(w.a, w.n, off), b = somar(w.b, w.n, off), tk = [w.n[0] * 90, w.n[1] * 90]
  const d = `M${a} L${b} M${somar(a, tk, -1)} L${somar(a, tk)} M${somar(b, tk, -1)} L${somar(b, tk)} M${somar(w.a, w.n, t.value + 60)} L${somar(a, tk)} M${somar(w.b, w.n, t.value + 60)} L${somar(b, tk)}`
  const m = somar([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], w.n, fs.value * 0.5)
  return { d, x: m[0], y: m[1], giro: giro(w.u), txt: texto(w.comprimento) }
}))

const angulos = computed(() => ps.value.map((w, i) => {
  const ang = anguloInterno(props.planta.cantos, i)
  if (Math.abs(ang - 90) < 0.05) return null
  const prev = ps.value[(i - 1 + ps.value.length) % ps.value.length], bis = [w.u[0] - prev.u[0], w.u[1] - prev.u[1]], k = Math.hypot(...bis) || 1
  const p = somar(w.a, [bis[0] / k, bis[1] / k], fs.value * 3)
  return { x: p[0], y: p[1], txt: `${(Math.round(ang * 10) / 10).toLocaleString('pt-BR')}°` }
}).filter(Boolean))

const aberturas = computed(() => props.planta.aberturas.filter((o) => ps.value[o.parede]).map((o) => {
  const w = ps.value[o.parede], e = t.value, p0 = somar(w.a, w.u, o.x), p1 = somar(w.a, w.u, o.x + o.largura)
  let d = ''
  if (o.tipo === 'janela') d = `M${somar(p0, w.n, e * 0.4)} L${somar(p1, w.n, e * 0.4)} M${somar(p0, w.n, e * 0.6)} L${somar(p1, w.n, e * 0.6)}`
  else if (o.tipo === 'porta') {
    const fora = o.abre === 'fora', bse = fora ? [w.n[0] * e, w.n[1] * e] : [0, 0], dir = fora ? w.n : [-w.n[0], -w.n[1]]
    const h = somar(o.lado === 'esq' ? p0 : p1, bse), outro = somar(o.lado === 'esq' ? p1 : p0, bse), f = somar(h, dir, o.largura)
    const cr = (f[0] - h[0]) * (outro[1] - h[1]) - (f[1] - h[1]) * (outro[0] - h[0])
    d = `M${h} L${f} A${o.largura} ${o.largura} 0 0 ${cr > 0 ? 1 : 0} ${outro}`
  } else if (o.tipo === 'correr') {
    const m1 = somar(w.a, w.u, o.x + o.largura * 0.55), m2 = somar(w.a, w.u, o.x + o.largura * 0.45)
    d = `M${somar(p0, w.n, e * 0.35)} L${somar(m1, w.n, e * 0.35)} M${somar(m2, w.n, e * 0.65)} L${somar(p1, w.n, e * 0.65)}`
  }
  return { id: o.id, pontos: pts([p0, p1, somar(p1, w.n, e), somar(p0, w.n, e)]), d, on: props.sel?.tipo === 'abertura' && props.sel.id === o.id }
}))

const pilares = computed(() => props.planta.pilares.filter((p) => ps.value[p.parede]).map((p) => {
  const w = ps.value[p.parede], p0 = somar(w.a, w.u, p.x), p1 = somar(w.a, w.u, p.x + p.largura)
  return { id: p.id, pontos: pts([p0, p1, somar(p1, w.n, -p.prof), somar(p0, w.n, -p.prof)]), on: props.sel?.tipo === 'pilar' && props.sel.id === p.id }
}))

/** Peças da hidráulica vistas de cima: o volume encostado na parede, com a sigla no meio. */
const pecas = computed(() => props.planta.pontos.filter((q) => PECAS[q.tipo] && ps.value[q.parede]).map((q) => {
  const w = ps.value[q.parede], l = larguraDaPeca(q), f = q.tipo === 'box' ? q.prof : PECAS[q.tipo].P
  const p0 = somar(w.a, w.u, q.x - l / 2), p1 = somar(w.a, w.u, q.x + l / 2), c = somar(somar(w.a, w.u, q.x), w.n, -f / 2)
  return { id: q.id, pontos: pts([p0, p1, somar(p1, w.n, -f), somar(p0, w.n, -f)]), x: c[0], y: c[1], sigla: PECAS[q.tipo].sigla, box: q.tipo === 'box', on: props.sel?.tipo === 'ponto' && props.sel.id === q.id }
}))

const pontos = computed(() => (props.verPontos ? props.planta.pontos.filter((q) => PONTOS[q.tipo] && ps.value[q.parede]) : []).map((q) => {
  const w = ps.value[q.parede], c = somar(somar(w.a, w.u, q.x), w.n, -90)
  return { id: q.id, x: c[0], y: c[1], cor: `var(${COR_PONTO[q.tipo]})`, sigla: PONTOS[q.tipo].sigla }
}))

const alcas = computed(() => (props.arrastavel && !props.desenhando ? props.planta.cantos.map((c, i) => ({ i, x: c[0], y: c[1], ativa: arraste.value?.tipo === 'canto' && arraste.value.i === i })) : []))
const alcasInterna = computed(() => {
  const w = props.arrastavel && !props.desenhando && props.sel?.tipo === 'interna' && (props.planta.internas || []).find((o) => o.id === props.sel.id)
  return w ? w.pontos.map((p, k) => ({ k, id: w.id, x: p[0], y: p[1], ativa: arraste.value?.tipo === 'interna' && arraste.value.k === k })) : []
})
const anguloAtivo = computed(() => {
  const a = arraste.value
  if (!['angulo', 'canto'].includes(a?.tipo) || !a.movido) return null
  const c = props.planta.cantos[a.i]
  return { x: c[0], y: c[1] - fs.value * 1.6, txt: `${(Math.round(anguloInterno(props.planta.cantos, a.i) * 10) / 10).toLocaleString('pt-BR')}°` }
})
// Colunas soltas: retângulo ou círculo pelo centro; a selecionada mostra as cotas até as paredes.
const colunas = computed(() => (props.planta.colunas || []).map((c) => ({
  id: c.id, x: c.x, z: c.z, redonda: c.formato === 'redonda', rx: c.largura / 2, rz: (c.formato === 'redonda' ? c.largura : c.prof) / 2,
  on: props.sel?.tipo === 'coluna' && props.sel.id === c.id,
})))
const cotasDaColuna = computed(() => {
  const c = props.sel?.tipo === 'coluna' && (props.planta.colunas || []).find((o) => o.id === props.sel.id)
  if (!c) return []
  return cotasColuna(props.planta, c).filter((q) => q.mm > 0).map((q) => {
    const m = [(q.de[0] + q.ate[0]) / 2, (q.de[1] + q.ate[1]) / 2], deitada = Math.abs(q.ate[1] - q.de[1]) < 1
    return { d: `M${q.de} L${q.ate}`, x: m[0] + (deitada ? 0 : fs.value * 0.8), y: m[1] - (deitada ? fs.value * 0.6 : 0), giro: deitada ? 0 : -90, txt: texto(q.mm) }
  })
})
const fantasmaColuna = computed(() => (props.fantasma?.tipo === 'coluna' ? props.fantasma : null))

const fantasmaD = computed(() => {
  const f = props.fantasma, w = f && ps.value[f.parede]
  if (!w) return null
  const p0 = somar(w.a, w.u, f.x), p1 = somar(w.a, w.u, f.x + f.largura)
  const fundo = f.tipo === 'pilar' ? [-f.prof, 0] : [0, t.value]
  return pts([somar(p0, w.n, fundo[0]), somar(p1, w.n, fundo[0]), somar(p1, w.n, fundo[1]), somar(p0, w.n, fundo[1])])
})

/** Começa a arrastar a alça de um canto ou um item da parede (clique sem mover continua sendo seleção). */
function apertar(ev, alvo) {
  if (!props.arrastavel || props.desenhando || ev.button !== 0) return
  ev.stopPropagation()
  arraste.value = { ...alvo, x0: ev.clientX, y0: ev.clientY, movido: false }
  vbParado.value = vb.value
  svg.value?.setPointerCapture?.(ev.pointerId)
}

/** Aperta um ponto do desenho livre: arrastando, gira e estica a parede; sem mover, vale como clique. */
function apertarPonto(ev, ramo, i) {
  if (ev.button !== 0) return
  ev.stopPropagation()
  arraste.value = { tipo: 'ponto', ramo, i, x0: ev.clientX, y0: ev.clientY, movido: false }
  vbParado.value = vb.value
  svg.value?.setPointerCapture?.(ev.pointerId)
}

/** Aperta o fundo: arrastando, move a vista (o clique sem mover continua valendo). */
function apertarFundo(ev) {
  if (!props.cheia || ev.button !== 0 || arraste.value) return
  arraste.value = { tipo: 'vista', x0: ev.clientX, y0: ev.clientY, movido: false, v0: vista.value || escalaAuto.value, id: ev.pointerId }
}

let semClique = false
/** Move o que está sendo arrastado (precisa andar 4 px para contar como arraste). */
function arrastar(ev) {
  const a = arraste.value
  if (!a) return
  if (!a.movido) {
    if (Math.hypot(ev.clientX - a.x0, ev.clientY - a.y0) < 4) return
    a.movido = true
    if (a.tipo === 'vista') svg.value?.setPointerCapture?.(a.id)
    else if (a.tipo !== 'ponto') emit('inicio-arraste')
  }
  if (a.tipo === 'vista') {
    vista.value = { ...a.v0, x: a.v0.x - (ev.clientX - a.x0) * a.v0.s, y: a.v0.y - (ev.clientY - a.y0) * a.v0.s }
    return
  }
  const p = noDesenho(ev)
  if (!p) return
  if (a.tipo === 'ponto') emit('mover-ponto', { ramo: a.ramo, i: a.i }, p, !ev.shiftKey)
  else if (a.tipo === 'canto') emit('arraste-canto', a.i, p, !ev.shiftKey)
  else if (a.tipo === 'interna') emit('arraste-interna', a.id, a.k, p, !ev.shiftKey)
  else if (a.tipo === 'angulo') emit('arraste-angulo', a.i, p, !ev.shiftKey)
  else emit('arraste-item', a.tipo, a.id, p)
}

/** Solta: sem arraste, vale como clique de seleção. */
function soltar(ev) {
  const a = arraste.value
  arraste.value = null
  vbParado.value = null
  if (svg.value?.hasPointerCapture?.(ev.pointerId)) svg.value.releasePointerCapture(ev.pointerId)
  if (a && !a.movido && !['angulo', 'canto', 'interna', 'ponto', 'vista'].includes(a.tipo)) emit('item', a.tipo, a.id)
  if (a?.movido) {
    semClique = true
    ev.stopPropagation()
  }
}

/** Ângulo mostrado enquanto um ponto do desenho livre é arrastado: entre as duas paredes do canto, ou da parede com a horizontal. */
const anguloPonto = computed(() => {
  const a = arraste.value, r = a?.ramo == null ? props.rascunho : props.ramos[a.ramo] || []
  if (a?.tipo !== 'ponto' || !a.movido || !r[a.i]) return null
  const p = r[a.i], viz = r[a.i - 1] || r[a.i + 1]
  if (!viz) return null
  const graus = (u, v) => Math.atan2(v[1] - u[1], v[0] - u[0]) * 180 / Math.PI
  let ang
  if (r[a.i - 1] && r[a.i + 1]) ang = Math.abs(((graus(p, r[a.i - 1]) - graus(p, r[a.i + 1]) + 540) % 360) - 180)
  else {
    const o = r[a.i - 2] || r[a.i + 2]
    ang = o ? Math.abs(((graus(viz, p) - graus(viz, o) + 540) % 360) - 180) : ((Math.round(-graus(viz, p)) % 360) + 360) % 360
  }
  return { x: p[0], y: p[1] - fs.value * 1.7, txt: `${(Math.round(ang * 10) / 10).toLocaleString('pt-BR')}°` }
})

const moveisDesenho = computed(() => props.moveis.map((m, i) => ({ ...m, i, cx: (m.x0 + m.x1) / 2, cy: (m.z0 + m.z1) / 2, cabe: Math.min(m.x1 - m.x0, m.z1 - m.z0) > fs.value * 1.6 })))

/** Linhas do desenho livre: o contorno (ou a planta fechada, nas paredes internas) e cada parede interna. */
const linhasDesenho = computed(() => {
  const contorno = props.soInternas ? [...props.planta.cantos, props.planta.cantos[0]] : props.rascunho
  return [
    { ramo: null, pts: contorno, ativa: !props.soInternas && props.ativo === null && !props.pausado, fixa: props.soInternas },
    ...props.ramos.map((pts, k) => ({ ramo: k, pts, ativa: props.ativo === k && !props.pausado, fixa: false })),
  ].filter((l) => l.pts.length)
})
const linhaAtiva = computed(() => linhasDesenho.value.find((l) => l.ativa) || null)
const caminho = (pts) => `M${pts.map((p) => p.join(' ')).join(' L')}`
const tracos = computed(() => linhasDesenho.value.map((l) => ({ ...l, d: caminho(l.ativa && mouse.value ? [...l.pts, mouse.value] : l.pts) })))
const pontosDesenho = computed(() => linhasDesenho.value.filter((l) => !l.fixa).flatMap((l) => l.pts.map((p, i) => {
  const ultimo = i === l.pts.length - 1, inicio = l.ramo === null && i === 0
  const continua = props.pausado && ultimo && (l.ramo !== null || !props.soInternas)
  const ativo = arraste.value?.tipo === 'ponto' && arraste.value.ramo === l.ramo && arraste.value.i === i
  return { key: `${l.ramo ?? 'c'}-${i}`, ramo: l.ramo, i, p, inicio, continua, ativo, interna: l.ramo !== null }
})))

/** Medida de cada parede do desenho livre, e da que está sendo desenhada até o mouse. */
const medidasRascunho = computed(() => linhasDesenho.value.flatMap((l) => {
  const pts = l.ativa && mouse.value ? [...l.pts, mouse.value] : l.pts
  if (l.fixa) return []
  return pts.slice(1).map((b, k) => {
    const a = pts[k], dx = b[0] - a[0], dz = b[1] - a[1], c = Math.hypot(dx, dz)
    if (c < 1) return null
    const nx = dz / c, nz = -dx / c, m = [(a[0] + b[0]) / 2 + nx * fs.value * 1.4, (a[1] + b[1]) / 2 + nz * fs.value * 1.4]
    return { x: m[0], y: m[1], giro: giro([dx / c, dz / c]), txt: texto(c), atual: l.ativa && k === pts.length - 2 && !!mouse.value }
  }).filter(Boolean)
}))

/** Paredes internas da planta fechada, com a medida de cada trecho. */
const internas = computed(() => (props.planta.internas || []).map((w) => ({
  id: w.id, d: caminho(w.pontos), e: w.espessura || 100, on: props.sel?.tipo === 'interna' && props.sel.id === w.id,
  medidas: w.pontos.slice(1).map((b, k) => {
    const a = w.pontos[k], dx = b[0] - a[0], dz = b[1] - a[1], c = Math.hypot(dx, dz) || 1, off = (w.espessura || 100) / 2 + fs.value * 0.9
    const m = [(a[0] + b[0]) / 2 + (dz / c) * off, (a[1] + b[1]) / 2 - (dx / c) * off]
    return { x: m[0], y: m[1], giro: giro([dx / c, dz / c]), txt: texto(c) }
  }),
})))

/** Ponto do mouse em mm no desenho. */
function noDesenho(ev) {
  const m = svg.value?.getScreenCTM()
  if (!m) return null
  const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(m.inverse())
  return [p.x, p.y]
}

/** Clique no fundo: no desenho livre vira canto novo. */
function clicar(ev) {
  if (semClique) {
    semClique = false
    return
  }
  if (!props.desenhando) return
  const p = noDesenho(ev)
  if (p) emit('clique', p, fs.value * 0.8)
}

/** Acompanha o mouse para mostrar a próxima parede do desenho livre (com a medida dela). */
function mover(ev) {
  if (!props.desenhando || arraste.value?.movido) return
  const p = noDesenho(ev)
  if (!p) return
  const l = linhaAtiva.value
  mouse.value = pontoDoDesenho(p, l?.pts[l.pts.length - 1], props.esquadro)
}

defineExpose({ noDesenho, enquadrar, manual: computed(() => !!vista.value) })

/** Escolhe parede ou item, sem chegar ao fundo. */
const pegar = (fn) => (ev) => {
  if (!props.interativo || props.desenhando) return
  ev.stopPropagation()
  fn()
}
</script>

<template>
  <svg ref="svg" class="pl" :class="{ 'pl--desenho': desenhando, 'pl--pausado': desenhando && pausado, 'pl--cheia': cheia, 'pl--movendo': arraste?.tipo === 'vista' && arraste.movido }" :viewBox="vb.join(' ')" role="img" aria-label="Planta baixa do cômodo" @click="clicar" @mousemove="mover" @mouseleave="mouse = null" @wheel="rolar" @pointerdown="apertarFundo" @pointermove="arrastar" @pointerup="soltar" @pointercancel="soltar">
    <defs>
      <pattern id="pl-grade" :width="grade" :height="grade" patternUnits="userSpaceOnUse"><path :d="`M${grade} 0 L0 0 0 ${grade}`" class="pl__grade" /></pattern>
    </defs>
    <rect v-if="desenhando || cheia" :x="vb[0]" :y="vb[1]" :width="vb[2]" :height="vb[3]" fill="url(#pl-grade)" />
    <template v-if="!desenhando">
      <polygon :points="pts(planta.cantos)" class="pl__piso" />
      <g v-for="m in moveisDesenho" :key="`m${m.i}`" class="pl__movel">
        <rect :x="m.x0" :y="m.z0" :width="m.x1 - m.x0" :height="m.z1 - m.z0" />
        <text v-if="m.cabe" :x="m.cx" :y="m.cy" :font-size="fs * 0.8" text-anchor="middle" dominant-baseline="middle">{{ m.nome }}</text>
      </g>
      <g v-for="w in internas" :key="w.id" class="pl__interna" :class="{ 'pl__interna--on': w.on, 'pl__clica': interativo }" @click="pegar(() => emit('item', 'interna', w.id))($event)">
        <path :d="w.d" :stroke-width="w.e" />
        <template v-if="verMedidas"><text v-for="(m, k) in w.medidas" :key="k" :x="m.x" :y="m.y" :font-size="fs * 0.85" class="pl__interna-medida" text-anchor="middle" dominant-baseline="middle" :transform="`rotate(${m.giro} ${m.x} ${m.y})`">{{ m.txt }}</text></template>
      </g>
      <path :d="anel" class="pl__anel" fill-rule="evenodd" />
      <polygon v-for="w in corpoParedes" :key="`w${w.i}`" :points="w.pontos" class="pl__parede" :class="{ 'pl__parede--on': w.on, 'pl__clica': interativo }" @click="pegar(() => emit('parede', w.i))($event)" @dblclick="pegar(() => emit('dividir', w.i, noDesenho($event)))($event)"><title v-if="arrastavel">Parede {{ LETRAS[w.i] }}: duplo clique põe um canto novo aqui</title></polygon>
      <g v-for="o in aberturas" :key="o.id" :class="{ 'pl__clica': interativo, 'pl__arrasta': arrastavel }" @pointerdown="apertar($event, { tipo: 'abertura', id: o.id })" @click="arrastavel || pegar(() => emit('item', 'abertura', o.id))($event)">
        <polygon :points="o.pontos" class="pl__vao" :class="{ 'pl__vao--on': o.on }" />
        <path v-if="o.d" :d="o.d" class="pl__traco" />
      </g>
      <polygon v-for="p in pilares" :key="p.id" :points="p.pontos" class="pl__pilar" :class="{ 'pl__pilar--on': p.on, 'pl__clica': interativo, 'pl__arrasta': arrastavel }" @pointerdown="apertar($event, { tipo: 'pilar', id: p.id })" @click="arrastavel || pegar(() => emit('item', 'pilar', p.id))($event)" />
      <g v-for="c in colunas" :key="c.id" class="pl__coluna" :class="{ 'pl__coluna--on': c.on, 'pl__clica': interativo, 'pl__arrasta': arrastavel }" @pointerdown="apertar($event, { tipo: 'coluna', id: c.id })" @click="arrastavel || pegar(() => emit('item', 'coluna', c.id))($event)">
        <ellipse v-if="c.redonda" :cx="c.x" :cy="c.z" :rx="c.rx" :ry="c.rz" />
        <rect v-else :x="c.x - c.rx" :y="c.z - c.rz" :width="c.rx * 2" :height="c.rz * 2" />
        <title v-if="arrastavel">Coluna: arraste para mover</title>
      </g>
      <g v-for="(q, k) in cotasDaColuna" :key="`cc${k}`" class="pl__cota-coluna">
        <path :d="q.d" />
        <text :x="q.x" :y="q.y" :font-size="fs * 0.85" text-anchor="middle" dominant-baseline="middle" :transform="`rotate(${q.giro} ${q.x} ${q.y})`">{{ q.txt }}</text>
      </g>
      <rect v-if="fantasmaColuna" :x="fantasmaColuna.x - 150" :y="fantasmaColuna.z - 150" width="300" height="300" class="pl__fantasma" />
      <polygon v-if="fantasmaD" :points="fantasmaD" class="pl__fantasma" />
      <g v-for="q in pecas" :key="q.id" class="pl__peca" :class="{ 'pl__peca--box': q.box, 'pl__peca--on': q.on, 'pl__clica': interativo }" @click="pegar(() => emit('item', 'ponto', q.id))($event)">
        <polygon :points="q.pontos" />
        <text :x="q.x" :y="q.y" :font-size="fs * 0.7" text-anchor="middle" dominant-baseline="central">{{ q.sigla }}</text>
      </g>
      <g v-for="q in pontos" :key="q.id" class="pl__ponto">
        <circle :cx="q.x" :cy="q.y" :r="fs * 0.55" :fill="q.cor" />
        <text :x="q.x" :y="q.y" :font-size="fs * 0.5" text-anchor="middle" dominant-baseline="central">{{ q.sigla }}</text>
      </g>
      <text v-for="w in corpoParedes" :key="`l${w.i}`" :x="w.letra[0]" :y="w.letra[1]" :font-size="fs * 1.1" class="pl__letra" text-anchor="middle" dominant-baseline="middle">{{ LETRAS[w.i] }}</text>
      <template v-if="verMedidas">
        <g v-for="(c, i) in cotas" :key="`c${i}`" class="pl__cota">
          <path :d="c.d" />
          <text :x="c.x" :y="c.y" :font-size="fs" text-anchor="middle" dominant-baseline="middle" :transform="`rotate(${c.giro} ${c.x} ${c.y})`">{{ c.txt }}</text>
        </g>
        <text v-for="(a, i) in angulos" :key="`a${i}`" :x="a.x" :y="a.y" :font-size="fs * 0.85" class="pl__angulo" text-anchor="middle" dominant-baseline="middle">{{ a.txt }}</text>
      </template>
      <g v-for="h in alcasInterna" :key="`hi${h.k}`" class="pl__alca" :class="{ 'pl__alca--ativa': h.ativa }" @pointerdown="apertar($event, { tipo: 'interna', id: h.id, k: h.k })" @click.stop>
        <title>Arraste para mover este ponto da parede interna (Shift: sem ímã)</title>
        <circle :cx="h.x" :cy="h.y" :r="fs * 0.9" class="pl__alca-area" />
        <circle :cx="h.x" :cy="h.y" :r="fs * 0.45" class="pl__alca-ponto" />
      </g>
      <g v-for="h in alcas" :key="`h${h.i}`" class="pl__alca" :class="{ 'pl__alca--ativa': h.ativa }" @pointerdown="apertar($event, { tipo: 'canto', i: h.i })" @click.stop>
        <title>Arraste para mover o canto {{ LETRAS[(h.i - 1 + ps.length) % ps.length] }}/{{ LETRAS[h.i] }}: as duas paredes giram e esticam (Shift: sem ímã)</title>
        <circle :cx="h.x" :cy="h.y" :r="fs * 0.9" class="pl__alca-area" />
        <circle :cx="h.x" :cy="h.y" :r="fs * 0.45" class="pl__alca-ponto" />
      </g>
      <text v-if="anguloAtivo" :x="anguloAtivo.x" :y="anguloAtivo.y" :font-size="fs * 1.1" class="pl__angulo-ativo" text-anchor="middle">{{ anguloAtivo.txt }}</text>
    </template>
    <template v-else>
      <path v-for="l in tracos" :key="`t${l.ramo ?? 'c'}`" :d="l.d" class="pl__rascunho" :class="{ 'pl__rascunho--fixo': l.fixa, 'pl__rascunho--interna': l.ramo !== null }" />
      <circle v-for="q in pontosDesenho" :key="q.key" :cx="q.p[0]" :cy="q.p[1]" :r="fs * (q.inicio ? 0.8 : q.continua ? 0.75 : 0.5)" class="pl__canto" :class="{ 'pl__canto--inicio': q.inicio, 'pl__canto--interna': q.interna, 'pl__canto--continua': q.continua, 'pl__canto--ativo': q.ativo }" @pointerdown="apertarPonto($event, q.ramo, q.i)"><title>{{ q.continua ? 'Clique para continuar daqui; arraste para girar a parede' : 'Arraste para girar e esticar a parede (Shift solta o ímã)' }}</title></circle>
      <text v-if="anguloPonto" :x="anguloPonto.x" :y="anguloPonto.y" :font-size="fs * 1.1" class="pl__angulo-ativo" text-anchor="middle">{{ anguloPonto.txt }}</text>
      <circle v-if="mouse && !pausado" :cx="mouse[0]" :cy="mouse[1]" :r="fs * 0.32" class="pl__mira" />
      <text v-for="(m, i) in medidasRascunho" :key="`r${i}`" :x="m.x" :y="m.y" :font-size="fs * (m.atual ? 1.3 : 1)" class="pl__medida" :class="{ 'pl__medida--atual': m.atual }" text-anchor="middle" dominant-baseline="middle" :transform="`rotate(${m.giro} ${m.x} ${m.y})`">{{ m.txt }}</text>
    </template>
  </svg>
</template>

<style scoped>
.pl { width: 100%; height: 100%; display: block; user-select: none; }
.pl--desenho { cursor: crosshair; }
.pl--pausado { cursor: default; }
.pl--cheia:not(.pl--desenho) { cursor: grab; }
.pl--movendo, .pl--movendo.pl--desenho { cursor: grabbing; }
.pl__canto { cursor: move; transition: r var(--tempo) ease; }
.pl__canto--ativo { stroke: var(--anel-foco); stroke-width: 8; vector-effect: non-scaling-stroke; }
.pl__grade { fill: none; stroke: var(--montador-grade); stroke-width: 1; vector-effect: non-scaling-stroke; }
.pl__piso { fill: var(--montador-piso); opacity: 0.45; }
.pl__anel { fill: var(--texto-suave); }
.pl__parede { fill: transparent; transition: fill var(--tempo) ease; }
.pl__clica { cursor: pointer; }
.pl__parede.pl__clica:hover { fill: var(--texto); }
.pl__parede--on, .pl__parede--on.pl__clica:hover { fill: var(--destaque); }
.pl__vao { fill: var(--cartao); stroke: var(--texto-suave); stroke-width: 10; transition: fill var(--tempo) ease; }
.pl__clica:hover .pl__vao { fill: var(--destaque-suave); }
.pl__vao--on { fill: var(--destaque-suave); stroke: var(--destaque); }
.pl__traco { fill: none; stroke: var(--texto); stroke-width: 12; }
.pl__peca polygon { fill: var(--superficie); stroke: var(--texto-suave); stroke-width: 10; transition: fill var(--tempo) ease; }
.pl__peca text { fill: var(--texto-suave); font-weight: 600; pointer-events: none; }
.pl__peca--box polygon { fill-opacity: 0.6; stroke-dasharray: 50 30; }
.pl__peca.pl__clica:hover polygon { fill: var(--destaque-suave); }
.pl__peca--on polygon { stroke: var(--destaque); stroke-width: 18; }
.pl__pilar { fill: var(--linha); stroke: var(--texto-suave); stroke-width: 10; transition: fill var(--tempo) ease; }
.pl__pilar.pl__clica:hover { fill: var(--texto-suave); }
.pl__pilar--on { fill: var(--destaque); }
.pl__coluna rect, .pl__coluna ellipse { fill: var(--linha); stroke: var(--texto-suave); stroke-width: 10; transition: fill var(--tempo) ease; }
.pl__coluna.pl__clica:hover rect, .pl__coluna.pl__clica:hover ellipse { fill: var(--texto-suave); }
.pl__coluna--on rect, .pl__coluna--on ellipse { fill: var(--destaque); }
.pl__cota-coluna path { stroke: var(--destaque); stroke-width: 1.5; stroke-dasharray: 6 4; vector-effect: non-scaling-stroke; }
.pl__cota-coluna text { fill: var(--destaque); font-weight: 600; pointer-events: none; }
.pl__ponto text { fill: var(--sobre-destaque); font-weight: 700; }
.pl__letra { fill: var(--texto); font-weight: 700; }
.pl__cota path { fill: none; stroke: var(--texto-suave); stroke-width: 8; }
.pl__cota text, .pl__angulo { fill: var(--texto); }
.pl__angulo { fill: var(--alerta); font-weight: 600; }
.pl__movel rect { fill: var(--montador-selecao); fill-opacity: 0.45; stroke: var(--destaque); stroke-width: 14; }
.pl__movel text { fill: var(--texto); font-weight: 600; }
.pl__arrasta { cursor: grab; touch-action: none; }
.pl__arrasta:active { cursor: grabbing; }
.pl__fantasma { fill: var(--destaque-suave-forte); stroke: var(--destaque); stroke-width: 12; stroke-dasharray: 40 24; pointer-events: none; }
.pl__alca { cursor: grab; touch-action: none; }
.pl__alca-area { fill: var(--destaque); fill-opacity: 0; transition: fill-opacity var(--tempo) ease; }
.pl__alca-ponto { fill: var(--cartao); stroke: var(--destaque); stroke-width: 14; transition: fill var(--tempo) ease; }
.pl__alca:hover .pl__alca-area, .pl__alca--ativa .pl__alca-area { fill-opacity: 0.2; }
.pl__alca:hover .pl__alca-ponto, .pl__alca--ativa .pl__alca-ponto { fill: var(--destaque); }
.pl__alca--ativa { cursor: grabbing; }
.pl__angulo-ativo { fill: var(--destaque); font-weight: 700; paint-order: stroke; stroke: var(--cartao); stroke-width: 30; }
.pl__rascunho { fill: none; stroke: var(--destaque); stroke-width: 3; vector-effect: non-scaling-stroke; stroke-linejoin: round; }
.pl__canto { fill: var(--destaque); }
.pl__mira { fill: none; stroke: var(--destaque); stroke-width: 2; vector-effect: non-scaling-stroke; pointer-events: none; }
.pl__medida { fill: var(--texto); font-weight: 600; paint-order: stroke; stroke: var(--cartao); stroke-width: 24; pointer-events: none; }
.pl__medida--atual { fill: var(--destaque); font-weight: 700; }
.pl__canto--inicio { fill: var(--ok); }
.pl__rascunho--fixo { stroke: var(--texto-suave); stroke-width: 6; }
.pl__interna path { fill: none; stroke: var(--texto-suave); stroke-linecap: square; stroke-linejoin: miter; transition: stroke var(--tempo) ease; }
.pl__interna.pl__clica:hover path { stroke: var(--texto); }
.pl__interna--on path, .pl__interna--on.pl__clica:hover path { stroke: var(--destaque); }
.pl__interna-medida { fill: var(--texto-suave); font-weight: 600; pointer-events: none; }
.pl__canto--continua { cursor: pointer; stroke: var(--destaque-suave); stroke-width: 6; vector-effect: non-scaling-stroke; animation: pl-chama 1.2s ease-in-out infinite alternate; }
@keyframes pl-chama { to { stroke-width: 12; } }
@media (prefers-reduced-motion: reduce) { .pl__canto--continua { animation: none; } }
@media (prefers-reduced-motion: reduce) {
  .pl__parede, .pl__vao, .pl__pilar, .pl__peca polygon, .pl__coluna rect, .pl__coluna ellipse, .pl__alca-area, .pl__alca-ponto { transition: none; }
}
</style>
