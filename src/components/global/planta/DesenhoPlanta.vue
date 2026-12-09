<script setup>
// Planta baixa (usada no montador e na proposta do orçamento) desenhada em SVG (vista de cima, parede do fundo em cima): paredes, portas, janelas,
// pilares, pontos, medidas e, na proposta, os móveis. Também recebe os cliques do desenho livre.
import { computed, ref, watch } from 'vue'
import { medida, unidade } from '@/services/medidas'
import { LETRAS, anguloEditavel, anguloInterno, paredes } from '@/modules/montador/nucleo/planta.js'
import { COR_PONTO, PONTOS, externo, pontoDoDesenho } from '@/modules/montador/nucleo/desenhoPlanta.js'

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
})
const emit = defineEmits(['parede', 'item', 'clique', 'inicio-arraste', 'arraste-angulo', 'arraste-item'])
const arraste = ref(null)
const svg = ref(null)
const mouse = ref(null)

const t = computed(() => props.planta.espessura || 150)
const ps = computed(() => paredes(props.planta.cantos))
const ext = computed(() => externo(props.planta.cantos, t.value))
const vbParado = ref(null)
const vbZoom = ref(null)
/** Área do desenho livre: sempre cabe o que foi marcado com folga proporcional, então o cômodo cresce sem limite. */
const vbDesenho = computed(() => {
  const pts = [[0, 0], [6000, 4500], ...props.rascunho]
  const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1])
  const x0 = Math.min(...xs), z0 = Math.min(...zs), w = Math.max(...xs) - x0, h = Math.max(...zs) - z0
  const folga = Math.max(1000, 0.35 * Math.max(w, h))
  return [x0 - folga, z0 - folga, w + 2 * folga, h + 2 * folga]
})
const vb = computed(() => {
  if (vbParado.value) return vbParado.value
  if (props.desenhando) return vbZoom.value || vbDesenho.value
  const xs = ext.value.map((p) => p[0]), zs = ext.value.map((p) => p[1])
  return [Math.min(...xs) - 900, Math.min(...zs) - 900, Math.max(...xs) - Math.min(...xs) + 1800, Math.max(...zs) - Math.min(...zs) + 1800]
})
watch(() => props.desenhando, () => { vbZoom.value = null })
watch(() => props.rascunho.length, () => {
  const z = vbZoom.value, q = props.rascunho[props.rascunho.length - 1]
  if (!z || !q) return
  const m = 0.1 * Math.min(z[2], z[3])
  if (q[0] > z[0] + m && q[0] < z[0] + z[2] - m && q[1] > z[1] + m && q[1] < z[1] + z[3] - m) return
  const d = vbDesenho.value, x0 = Math.min(z[0], d[0]), z0 = Math.min(z[1], d[1])
  vbZoom.value = [x0, z0, Math.max(z[0] + z[2], d[0] + d[2]) - x0, Math.max(z[1] + z[3], d[1] + d[3]) - z0]
})

/** Roda do mouse no desenho livre: aproxima ou afasta em torno do ponteiro, sem limite de tamanho. */
function rolar(ev) {
  if (!props.desenhando) return
  ev.preventDefault()
  const p = noDesenho(ev)
  if (!p) return
  const v = vb.value, d = vbDesenho.value
  const k = Math.exp(Math.max(-0.3, Math.min(0.3, ev.deltaY / 600)))
  const w = Math.min(Math.max(1500, v[2] * k), Math.max(d[2], d[3]) * 4), h = (v[3] * w) / v[2]
  vbZoom.value = [p[0] - ((p[0] - v[0]) * w) / v[2], p[1] - ((p[1] - v[1]) * h) / v[3], w, h]
}
/** Grade de 500 mm que fica mais larga (5 m, 50 m) quando o desenho é afastado. */
const grade = computed(() => {
  let g = 500
  while (vb.value[2] / g > 60) g *= 10
  return g
})
const fs = computed(() => Math.max(vb.value[2] / 760, vb.value[3] / 600) * 13)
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

const pontos = computed(() => (props.verPontos ? props.planta.pontos.filter((q) => ps.value[q.parede]) : []).map((q) => {
  const w = ps.value[q.parede], c = somar(somar(w.a, w.u, q.x), w.n, -90)
  return { id: q.id, x: c[0], y: c[1], cor: `var(${COR_PONTO[q.tipo]})`, sigla: PONTOS[q.tipo].sigla }
}))

const alcas = computed(() => (props.arrastavel && !props.desenhando ? ps.value.filter((w) => anguloEditavel(ps.value.length, w.i)).map((w) => ({ i: w.i, x: w.b[0], y: w.b[1], ativa: arraste.value?.tipo === 'angulo' && arraste.value.i === w.i })) : []))
const anguloAtivo = computed(() => {
  const a = arraste.value
  if (a?.tipo !== 'angulo' || !a.movido) return null
  const c = props.planta.cantos[a.i]
  return { x: c[0], y: c[1] - fs.value * 1.6, txt: `${(Math.round(anguloInterno(props.planta.cantos, a.i) * 10) / 10).toLocaleString('pt-BR')}°` }
})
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

/** Move o que está sendo arrastado (precisa andar 4 px para contar como arraste). */
function arrastar(ev) {
  const a = arraste.value
  if (!a) return
  if (!a.movido) {
    if (Math.hypot(ev.clientX - a.x0, ev.clientY - a.y0) < 4) return
    a.movido = true
    emit('inicio-arraste')
  }
  const p = noDesenho(ev)
  if (!p) return
  if (a.tipo === 'angulo') emit('arraste-angulo', a.i, p, !ev.shiftKey)
  else emit('arraste-item', a.tipo, a.id, p)
}

/** Solta: sem arraste, vale como clique de seleção. */
function soltar(ev) {
  const a = arraste.value
  arraste.value = null
  vbParado.value = null
  svg.value?.releasePointerCapture?.(ev.pointerId)
  if (a && !a.movido && a.tipo !== 'angulo') emit('item', a.tipo, a.id)
  if (a?.movido) ev.stopPropagation()
}

const moveisDesenho = computed(() => props.moveis.map((m, i) => ({ ...m, i, cx: (m.x0 + m.x1) / 2, cy: (m.z0 + m.z1) / 2, cabe: Math.min(m.x1 - m.x0, m.z1 - m.z0) > fs.value * 1.6 })))

const rascunhoD = computed(() => {
  const r = props.rascunho
  if (!r.length) return ''
  const fim = mouse.value && !props.pausado ? ` L${mouse.value.join(' ')}` : ''
  return `M${r.map((p) => p.join(' ')).join(' L')}${fim}`
})

/** Medida de cada parede do desenho livre, e da que está sendo desenhada até o mouse. */
const medidasRascunho = computed(() => {
  const r = props.rascunho, pts = mouse.value && r.length && !props.pausado ? [...r, mouse.value] : r
  return pts.slice(1).map((b, k) => {
    const a = pts[k], dx = b[0] - a[0], dz = b[1] - a[1], c = Math.hypot(dx, dz)
    if (c < 1) return null
    const nx = dz / c, nz = -dx / c, m = [(a[0] + b[0]) / 2 + nx * fs.value * 1.4, (a[1] + b[1]) / 2 + nz * fs.value * 1.4]
    return { x: m[0], y: m[1], giro: giro([dx / c, dz / c]), txt: texto(c), atual: k === pts.length - 2 && !!mouse.value && !props.pausado }
  }).filter(Boolean)
})

/** Ponto do mouse em mm no desenho. */
function noDesenho(ev) {
  const m = svg.value?.getScreenCTM()
  if (!m) return null
  const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(m.inverse())
  return [p.x, p.y]
}

/** Clique no fundo: no desenho livre vira canto novo. */
function clicar(ev) {
  if (!props.desenhando) return
  const p = noDesenho(ev)
  if (p) emit('clique', p)
}

/** Acompanha o mouse para mostrar a próxima parede do desenho livre (com a medida dela). */
function mover(ev) {
  if (!props.desenhando) return
  const p = noDesenho(ev)
  if (!p) return
  mouse.value = pontoDoDesenho(p, props.rascunho[props.rascunho.length - 1], props.esquadro)
}

defineExpose({ noDesenho })

/** Escolhe parede ou item, sem chegar ao fundo. */
const pegar = (fn) => (ev) => {
  if (!props.interativo || props.desenhando) return
  ev.stopPropagation()
  fn()
}
</script>

<template>
  <svg ref="svg" class="pl" :class="{ 'pl--desenho': desenhando, 'pl--pausado': desenhando && pausado }" :viewBox="vb.join(' ')" role="img" aria-label="Planta baixa do cômodo" @click="clicar" @mousemove="mover" @mouseleave="mouse = null" @wheel="rolar" @pointermove="arrastar" @pointerup="soltar" @pointercancel="soltar">
    <defs>
      <pattern id="pl-grade" :width="grade" :height="grade" patternUnits="userSpaceOnUse"><path :d="`M${grade} 0 L0 0 0 ${grade}`" class="pl__grade" /></pattern>
    </defs>
    <rect v-if="desenhando" :x="vb[0]" :y="vb[1]" :width="vb[2]" :height="vb[3]" fill="url(#pl-grade)" />
    <template v-if="!desenhando">
      <polygon :points="pts(planta.cantos)" class="pl__piso" />
      <g v-for="m in moveisDesenho" :key="`m${m.i}`" class="pl__movel">
        <rect :x="m.x0" :y="m.z0" :width="m.x1 - m.x0" :height="m.z1 - m.z0" />
        <text v-if="m.cabe" :x="m.cx" :y="m.cy" :font-size="fs * 0.8" text-anchor="middle" dominant-baseline="middle">{{ m.nome }}</text>
      </g>
      <polygon v-for="w in corpoParedes" :key="`w${w.i}`" :points="w.pontos" class="pl__parede" :class="{ 'pl__parede--on': w.on, 'pl__clica': interativo }" @click="pegar(() => emit('parede', w.i))($event)" />
      <g v-for="o in aberturas" :key="o.id" :class="{ 'pl__clica': interativo, 'pl__arrasta': arrastavel }" @pointerdown="apertar($event, { tipo: 'abertura', id: o.id })" @click="arrastavel || pegar(() => emit('item', 'abertura', o.id))($event)">
        <polygon :points="o.pontos" class="pl__vao" :class="{ 'pl__vao--on': o.on }" />
        <path v-if="o.d" :d="o.d" class="pl__traco" />
      </g>
      <polygon v-for="p in pilares" :key="p.id" :points="p.pontos" class="pl__pilar" :class="{ 'pl__pilar--on': p.on, 'pl__clica': interativo, 'pl__arrasta': arrastavel }" @pointerdown="apertar($event, { tipo: 'pilar', id: p.id })" @click="arrastavel || pegar(() => emit('item', 'pilar', p.id))($event)" />
      <polygon v-if="fantasmaD" :points="fantasmaD" class="pl__fantasma" />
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
      <g v-for="h in alcas" :key="`h${h.i}`" class="pl__alca" :class="{ 'pl__alca--ativa': h.ativa }" @pointerdown="apertar($event, { tipo: 'angulo', i: h.i })" @click.stop>
        <title>Arraste para mudar o ângulo do canto {{ LETRAS[(h.i - 1 + ps.length) % ps.length] }}/{{ LETRAS[h.i] }} (Shift: sem ímã)</title>
        <circle :cx="h.x" :cy="h.y" :r="fs * 0.9" class="pl__alca-area" />
        <circle :cx="h.x" :cy="h.y" :r="fs * 0.45" class="pl__alca-ponto" />
      </g>
      <text v-if="anguloAtivo" :x="anguloAtivo.x" :y="anguloAtivo.y" :font-size="fs * 1.1" class="pl__angulo-ativo" text-anchor="middle">{{ anguloAtivo.txt }}</text>
    </template>
    <template v-else>
      <path v-if="rascunhoD" :d="rascunhoD" class="pl__rascunho" />
      <circle v-for="(p, i) in rascunho" :key="i" :cx="p[0]" :cy="p[1]" :r="fs * (i === 0 ? 0.8 : pausado && i === rascunho.length - 1 ? 0.75 : 0.4)" class="pl__canto" :class="{ 'pl__canto--inicio': i === 0, 'pl__canto--continua': pausado && i === rascunho.length - 1 }"><title v-if="pausado && i === rascunho.length - 1">Clique para continuar daqui</title></circle>
      <circle v-if="mouse && !pausado" :cx="mouse[0]" :cy="mouse[1]" :r="fs * 0.32" class="pl__mira" />
      <text v-for="(m, i) in medidasRascunho" :key="`r${i}`" :x="m.x" :y="m.y" :font-size="fs * (m.atual ? 1.3 : 1)" class="pl__medida" :class="{ 'pl__medida--atual': m.atual }" text-anchor="middle" dominant-baseline="middle" :transform="`rotate(${m.giro} ${m.x} ${m.y})`">{{ m.txt }}</text>
    </template>
  </svg>
</template>

<style scoped>
.pl { width: 100%; height: 100%; display: block; user-select: none; }
.pl--desenho { cursor: crosshair; }
.pl--pausado { cursor: default; }
.pl__grade { fill: none; stroke: var(--montador-grade); stroke-width: 1; vector-effect: non-scaling-stroke; }
.pl__piso { fill: var(--montador-piso); opacity: 0.45; }
.pl__parede { fill: var(--texto-suave); stroke: var(--texto-suave); stroke-width: 4; transition: fill var(--tempo) ease; }
.pl__clica { cursor: pointer; }
.pl__parede.pl__clica:hover { fill: var(--texto); stroke: var(--texto); }
.pl__parede--on, .pl__parede--on.pl__clica:hover { fill: var(--destaque); stroke: var(--destaque); }
.pl__vao { fill: var(--cartao); stroke: var(--texto-suave); stroke-width: 10; transition: fill var(--tempo) ease; }
.pl__clica:hover .pl__vao { fill: var(--destaque-suave); }
.pl__vao--on { fill: var(--destaque-suave); stroke: var(--destaque); }
.pl__traco { fill: none; stroke: var(--texto); stroke-width: 12; }
.pl__pilar { fill: var(--linha); stroke: var(--texto-suave); stroke-width: 10; transition: fill var(--tempo) ease; }
.pl__pilar.pl__clica:hover { fill: var(--texto-suave); }
.pl__pilar--on { fill: var(--destaque); }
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
.pl__canto--continua { cursor: pointer; stroke: var(--destaque-suave); stroke-width: 6; vector-effect: non-scaling-stroke; animation: pl-chama 1.2s ease-in-out infinite alternate; }
@keyframes pl-chama { to { stroke-width: 12; } }
@media (prefers-reduced-motion: reduce) { .pl__canto--continua { animation: none; } }
@media (prefers-reduced-motion: reduce) {
  .pl__parede, .pl__vao, .pl__pilar, .pl__alca-area, .pl__alca-ponto { transition: none; }
}
</style>
