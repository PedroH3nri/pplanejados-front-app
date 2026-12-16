<script setup>
// Etapa 2 do editor da planta: cada parede vista de frente, com pontos de elétrica, hidráulica e gás,
// vigas, rebaixos, canos, revestimento, altura do teto por canto e os trechos livres para balcão e aéreo.
import { computed, ref } from 'vue'
import { medida, unidade } from '@/services/medidas'
import { usePlantaStore } from '../stores/planta.js'
import { AEREO_DESDE, BALCAO_ATE, LETRAS, alturaCanto, paredes, trechosLivres } from '../nucleo/planta.js'
import { ABERTURAS, COR_PONTO, DETALHES, PECAS, PONTOS, alturaDaPeca, infoPonto, larguraDaPeca, pecasQueBatem } from '../nucleo/desenhoPlanta.js'
import { resumoDoPonto, tamanhoDoPonto } from '../nucleo/pontosParede.js'
import CampoMedida from './CampoMedida.vue'
import BotaoMontador from './BotaoMontador.vue'
import PainelItemPlanta from './PainelItemPlanta.vue'

const pl = usePlantaStore()
const svg = ref(null)
const ps = computed(() => paredes(pl.planta.cantos))
const n = computed(() => ps.value.length)
const i = computed(() => Math.min(pl.parede, n.value - 1))
const w = computed(() => ps.value[i.value])
const L = computed(() => w.value.comprimento)
const h0 = computed(() => alturaCanto(pl.planta, i.value))
const h1 = computed(() => alturaCanto(pl.planta, i.value + 1))
const topo = computed(() => Math.max(h0.value, h1.value))
const vb = computed(() => [-700, -350, L.value + 1400, topo.value + 1100])
const fs = computed(() => Math.max(vb.value[2] / 760, vb.value[3] / 620) * 12)
const Y = (altura) => topo.value - altura
const tetoEm = (x) => h0.value + ((h1.value - h0.value) * Math.max(0, Math.min(L.value, x))) / L.value
const txt = (mm) => `${medida(mm)} ${unidade.value}`
const sel = (tipo, id) => pl.sel?.tipo === tipo && pl.sel.id === id

const parede = computed(() => `0,${Y(0)} ${L.value},${Y(0)} ${L.value},${Y(h1.value)} 0,${Y(h0.value)}`)
const naParede = (lista) => pl.planta[lista].filter((o) => o.parede === i.value)
const revestimentos = computed(() => naParede('detalhes').filter((d) => d.tipo === 'revestimento'))
const blocos = computed(() => [
  ...naParede('detalhes').filter((d) => d.tipo !== 'revestimento').map((d) => {
    const x1 = d.x + d.largura, t0 = tetoEm(d.x), t1 = tetoEm(x1)
    const pontos = d.tipo === 'cano'
      ? [[d.x, Y(0)], [x1, Y(0)], [x1, Y(d.altura)], [d.x, Y(d.altura)]]
      : [[d.x, Y(t0)], [x1, Y(t1)], [x1, Y(t1 - d.altura)], [d.x, Y(t0 - d.altura)]]
    const ys = pontos.map((p) => p[1])
    return { tipo: 'detalhe', id: d.id, x: d.x, y: Math.min(...ys), w: d.largura, h: Math.max(...ys) - Math.min(...ys), pontos: pontos.map((p) => p.join(',')).join(' '), rotulo: DETALHES[d.tipo], cls: 'det' }
  }),
  ...naParede('aberturas').map((o) => {
    const base = o.tipo === 'janela' ? o.peitoril || 0 : 0
    return { tipo: 'abertura', id: o.id, x: o.x, y: Y(base + o.altura), w: o.largura, h: o.altura, rotulo: ABERTURAS[o.tipo], cls: 'vao' }
  }),
  ...naParede('pilares').map((p) => {
    const t = tetoEm(p.x + p.largura / 2)
    return { tipo: 'pilar', id: p.id, x: p.x, y: Y(t), w: p.largura, h: t, rotulo: 'Pilar', cls: 'pilar' }
  }),
  ...naParede('pontos').filter((q) => PECAS[q.tipo]).map((q) => {
    const w = larguraDaPeca(q), h = alturaDaPeca(q), base = PECAS[q.tipo].base || 0
    return { tipo: 'ponto', id: q.id, x: q.x - w / 2, y: Y(base + h), w, h, rotulo: PECAS[q.tipo].rotulo, cls: q.tipo === 'box' ? 'peca alta__peca--box' : 'peca' }
  }),
])
const pontos = computed(() => naParede('pontos').filter((q) => PONTOS[q.tipo]).map((q) => {
  const t = tamanhoDoPonto(q), z = q.ocupa ? t.zona : 0
  return { ...q, cy: Y(q.y + t.A / 2 + z) - fs.value * 1.3, cor: `var(${COR_PONTO[q.tipo]})`, sigla: PONTOS[q.tipo].sigla, medido: !!q.ocupa, caixa: { x: q.x - t.L / 2, y: Y(q.y + t.A / 2), w: t.L, h: t.A }, zonaCaixa: z ? { x: q.x - t.L / 2 - z, y: Y(q.y + t.A / 2 + z), w: t.L + 2 * z, h: t.A + 2 * z } : null }
}))
/** Peças da hidráulica por cômodo, para a paleta. */
const gruposDePeca = [...new Set(Object.values(PECAS).map((p) => p.comodo))].map((c) => [c, Object.entries(PECAS).filter(([, p]) => p.comodo === c)])
/** O que ainda falta marcar para o Gerar ambiente usar o motor do banheiro ou da lavanderia. */
const faltaPeca = computed(() => {
  const tem = new Set(pl.planta.pontos.map((q) => q.tipo))
  if (!['vaso', 'cuba', 'maquina', 'tanque', 'box', 'secadora', 'aquecedor'].some((k) => tem.has(k))) return ''
  const lav = ['maquina', 'tanque', 'secadora', 'aquecedor'].some((k) => tem.has(k)), falta = (lav ? ['maquina', 'tanque'] : ['vaso', 'cuba']).filter((k) => !tem.has(k))
  return falta.length ? `Falta marcar: ${falta.map((k) => PECAS[k].rotulo.toLowerCase()).join(' e ')}. Sem isso, o Gerar ambiente usa o gerador antigo.` : ''
})
const batem = computed(() => pecasQueBatem(pl.planta))
const livres = computed(() => trechosLivres(pl.planta, i.value))
const cotas = computed(() => {
  const quebras = [0, L.value, ...naParede('aberturas').flatMap((o) => [o.x, o.x + o.largura]), ...naParede('pilares').flatMap((p) => [p.x, p.x + p.largura])]
    .map((v) => Math.max(0, Math.min(L.value, v))).sort((a, b) => a - b).filter((v, k, a) => k === 0 || v - a[k - 1] > 1)
  const yc = topo.value + 260, out = []
  for (let k = 1; k < quebras.length; k++) {
    const a = quebras[k - 1], b = quebras[k]
    out.push({ d: `M${a} ${yc} L${b} ${yc} M${a} ${yc - 60} L${a} ${yc + 60} M${b} ${yc - 60} L${b} ${yc + 60}`, x: (a + b) / 2, y: yc - fs.value * 0.5, txt: txt(b - a) })
  }
  out.push({ d: `M0 ${yc + 380} L${L.value} ${yc + 380} M0 ${yc + 320} L0 ${yc + 440} M${L.value} ${yc + 320} L${L.value} ${yc + 440}`, x: L.value / 2, y: yc + 380 - fs.value * 0.5, txt: `${txt(L.value)} (parede ${LETRAS[i.value]})` })
  return out
})
const abas = computed(() => ps.value.map((p) => ({ i: p.i, rotulo: `${LETRAS[p.i]} · ${medida(p.comprimento)}` })))
const faixa = (lista) => (lista.length ? lista.map(([a, b]) => `${medida(a)} a ${txt(b)}`).join(' · ') : 'Nenhum trecho livre')

/** Clique na parede: marca o ponto escolhido na paleta, ou tira a seleção. */
function clicar(ev) {
  const m = svg.value?.getScreenCTM()
  if (!pl.colocando || !m) {
    pl.sel = null
    return
  }
  const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(m.inverse())
  const altura = topo.value - p.y
  if (p.x < 0 || p.x > L.value || altura < 0 || altura > tetoEm(p.x)) return
  pl.colocarPonto(p.x, altura)
}

/** Abre o modal do ponto sem chegar ao clique da parede. */
function abrirPonto(id, ev) {
  if (pl.colocando) return
  ev.stopPropagation()
  pl.abrirPonto(i.value, id)
}

/** Seleciona um item sem chegar ao clique da parede. */
const escolher = (tipo, id) => (ev) => {
  if (pl.colocando) return
  ev.stopPropagation()
  pl.selecionar(tipo, id)
}

/** Altura do teto num canto da parede (0 = canto esquerdo, 1 = direito). */
const mudarTeto = (lado, mm) => pl.alturaCanto(i.value + lado, Math.min(10000, Math.max(500, mm)))
</script>

<template>
  <div class="etapa">
    <div class="etapa__desenho">
      <div class="abas" role="tablist" aria-label="Paredes">
        <button v-for="a in abas" :key="a.i" type="button" role="tab" class="op" :aria-selected="a.i === i" :aria-pressed="a.i === i" @click="pl.parede = a.i; pl.sel = null">{{ a.rotulo }}</button>
      </div>
      <svg ref="svg" class="alta" :class="{ 'alta--pondo': pl.colocando }" :viewBox="vb.join(' ')" role="img" :aria-label="`Parede ${LETRAS[i]} vista de frente`" @click="clicar">
        <rect x="0" :y="Y(BALCAO_ATE)" :width="L" :height="BALCAO_ATE" class="alta__zona" />
        <rect x="0" :y="Y(Math.min(h0, h1))" :width="L" :height="Math.max(0, Math.min(h0, h1) - AEREO_DESDE)" class="alta__zona alta__zona--aereo" />
        <polygon :points="parede" class="alta__parede" />
        <rect v-for="d in revestimentos" :key="d.id" :x="d.x" :y="Y(d.altura)" :width="d.largura" :height="d.altura" class="alta__revest" :class="{ 'alta__revest--on': sel('detalhe', d.id) }" @click="escolher('detalhe', d.id)($event)" />
        <g v-for="b in blocos" :key="b.id" class="alta__bloco" @click="escolher(b.tipo, b.id)($event)">
          <polygon v-if="b.pontos" :points="b.pontos" :class="[`alta__${b.cls}`, { 'alta__on': sel(b.tipo, b.id) }]" />
          <rect v-else :x="b.x" :y="b.y" :width="b.w" :height="b.h" :class="[`alta__${b.cls}`, { 'alta__on': sel(b.tipo, b.id) }]" />
          <text v-if="b.rotulo && b.w > fs * 4" :x="b.x + b.w / 2" :y="b.y + b.h / 2" :font-size="fs" text-anchor="middle" dominant-baseline="middle">{{ b.rotulo }}</text>
        </g>
        <g v-for="q in pontos" :key="q.id" class="alta__ponto" :class="{ 'alta__ponto--on': sel('ponto', q.id) }" role="button" tabindex="0" :aria-label="`${PONTOS[q.tipo].rotulo}: abrir os dados`" @click="abrirPonto(q.id, $event)" @keydown.enter.prevent="abrirPonto(q.id, $event)">
          <rect v-if="q.zonaCaixa" class="alta__ponto-zona" :x="q.zonaCaixa.x" :y="q.zonaCaixa.y" :width="q.zonaCaixa.w" :height="q.zonaCaixa.h" />
          <rect class="alta__ponto-caixa" :class="{ 'alta__ponto-caixa--a-medir': !q.medido }" :x="q.caixa.x" :y="q.caixa.y" :width="q.caixa.w" :height="q.caixa.h" :style="{ fill: q.cor, stroke: q.cor }" />
          <circle :cx="q.x" :cy="q.cy" :r="fs * 1.1" :fill="q.cor" />
          <text :x="q.x" :y="q.cy" :font-size="fs * 0.85" text-anchor="middle" dominant-baseline="central">{{ q.sigla }}</text>
        </g>
        <g class="alta__cota">
          <g v-for="(c, k) in cotas" :key="k"><path :d="c.d" /><text :x="c.x" :y="c.y" :font-size="fs" text-anchor="middle">{{ c.txt }}</text></g>
          <path :d="`M-250 ${Y(h0)} L-250 ${Y(0)} M-310 ${Y(h0)} L-190 ${Y(h0)} M-310 ${Y(0)} L-190 ${Y(0)}`" />
          <text :x="-250 - fs * 0.6" :y="Y(h0 / 2)" :font-size="fs" text-anchor="middle" :transform="`rotate(-90 ${-250 - fs * 0.6} ${Y(h0 / 2)})`">Pé-direito {{ txt(h0) }}</text>
          <template v-if="Math.abs(h1 - h0) > 1">
            <path :d="`M${L + 250} ${Y(h1)} L${L + 250} ${Y(0)} M${L + 190} ${Y(h1)} L${L + 310} ${Y(h1)} M${L + 190} ${Y(0)} L${L + 310} ${Y(0)}`" />
            <text :x="L + 250 + fs * 1.2" :y="Y(h1 / 2)" :font-size="fs" text-anchor="middle" :transform="`rotate(-90 ${L + 250 + fs * 1.2} ${Y(h1 / 2)})`">Pé-direito {{ txt(h1) }}</text>
          </template>
        </g>
      </svg>
      <p class="etapa__dica" role="status">{{ pl.colocando ? `Clique na parede onde fica ${PECAS[pl.colocando] ? 'a peça' : 'o ponto'}: ${infoPonto(pl.colocando).rotulo.toLowerCase()}.` : 'Vista de dentro do cômodo; a esquerda é a de quem olha a parede. Faixas: até 950 mm é balcão, de 1.500 mm para cima é aéreo.' }}</p>
    </div>

    <aside class="etapa__painel" aria-label="Paredes">
      <PainelItemPlanta v-if="pl.item" />
      <template v-else>
        <section class="grupo">
          <h3>Pontos na parede {{ LETRAS[i] }}</h3>
          <BotaoMontador primario @click="pl.abrirPonto(i)">+ Adicionar ponto</BotaoMontador>
          <button v-for="q in pontos" :key="q.id" type="button" class="item" @click="pl.abrirPonto(i, q.id)"><b>{{ PONTOS[q.tipo].rotulo }}</b><span>{{ resumoDoPonto(pl.planta, q) }}</span></button>
          <p class="grupo__nota">Clique num ponto (aqui ou na parede) para ver e mudar os dados dele.</p>
        </section>
        <section class="grupo">
          <h3>Peças da hidráulica</h3>
          <template v-for="[comodo, lista] in gruposDePeca" :key="comodo">
            <p class="grupo__sub">{{ comodo }}</p>
            <div class="grupo__opcoes">
              <button v-for="[k, t] in lista" :key="k" type="button" class="op op--ponto" :aria-pressed="pl.colocando === k" @click="pl.escolherPonto(k)"><i class="op__peca">{{ t.sigla }}</i>{{ t.rotulo }}</button>
            </div>
          </template>
          <p class="grupo__nota">Onde a obra já tem cada peça. O Gerar ambiente monta o banheiro em volta do vaso e da cuba (sem box vira lavabo) e a lavanderia em volta da máquina e do tanque.</p>
          <p v-if="faltaPeca" class="grupo__aviso" role="status">{{ faltaPeca }}</p>
          <p v-for="t in batem" :key="t" class="grupo__aviso" role="status">{{ t }}: afaste uma delas.</p>
        </section>
        <section class="grupo">
          <h3>Detalhes</h3>
          <div class="grupo__opcoes">
            <button v-for="(r, k) in DETALHES" :key="k" type="button" class="op" @click="pl.adicionarDetalhe(k)">+ {{ r }}</button>
          </div>
        </section>
        <section class="grupo">
          <h3>Teto</h3>
          <CampoMedida :rotulo="`Pé-direito no canto ${LETRAS[(i - 1 + n) % n]}/${LETRAS[i]}`" :model-value="h0" :minimo="500" @update:model-value="mudarTeto(0, $event)" @passo="(d, p) => mudarTeto(0, h0 + d * p)" />
          <CampoMedida :rotulo="`Pé-direito no canto ${LETRAS[i]}/${LETRAS[(i + 1) % n]}`" :model-value="h1" :minimo="500" @update:model-value="mudarTeto(1, $event)" @passo="(d, p) => mudarTeto(1, h1 + d * p)" />
          <p class="grupo__nota">Alturas diferentes nos dois cantos deixam o teto inclinado nesta parede.</p>
        </section>
        <section class="grupo">
          <h3>Trechos livres</h3>
          <dl class="livres">
            <dt>Balcão (até 950 mm)</dt><dd>{{ faixa(livres.balcao) }}</dd>
            <dt>Aéreo (de 1.500 mm para cima)</dt><dd>{{ faixa(livres.aereo) }}</dd>
            <dt>Altura livre até o teto</dt><dd>{{ txt(livres.altura_livre) }}</dd>
          </dl>
        </section>
      </template>
    </aside>
  </div>
</template>

<style scoped src="./planta-etapa.css"></style>

<style scoped>
.etapa__desenho { grid-template-rows: auto 1fr auto; gap: 8px; }
.abas { display: flex; flex-wrap: wrap; gap: 6px; }
.alta { width: 100%; height: 100%; min-height: 0; display: block; user-select: none; }
.alta--pondo { cursor: crosshair; }
.alta__zona { fill: var(--ok-suave); }
.alta__zona--aereo { fill: var(--destaque-suave); }
.alta__parede { fill: var(--montador-parede); fill-opacity: 0.6; stroke: var(--texto-suave); stroke-width: 14; }
.alta__revest { fill: var(--alerta-suave); fill-opacity: 0.7; stroke: var(--alerta); stroke-width: 6; stroke-dasharray: 40 30; cursor: pointer; }
.alta__revest--on { stroke: var(--destaque); stroke-width: 12; }
.alta__bloco { cursor: pointer; }
.alta__bloco text { fill: var(--texto); pointer-events: none; }
.alta__vao { fill: var(--cartao); stroke: var(--texto-suave); stroke-width: 10; transition: fill var(--tempo) ease; }
.alta__det { fill: var(--texto-suave); fill-opacity: 0.35; stroke: var(--texto-suave); stroke-width: 8; transition: fill-opacity var(--tempo) ease; }
.alta__peca { fill: var(--superficie); stroke: var(--texto-suave); stroke-width: 10; transition: fill var(--tempo) ease; }
.alta__peca--box { fill-opacity: 0.6; stroke-dasharray: 50 30; }
.alta__bloco:hover .alta__peca { fill: var(--destaque-suave); }
.alta__pilar { fill: var(--texto-suave); fill-opacity: 0.6; stroke: var(--texto-suave); stroke-width: 8; }
.alta__bloco:hover .alta__vao { fill: var(--destaque-suave); }
.alta__bloco:hover .alta__det { fill-opacity: 0.55; }
.alta__on { stroke: var(--destaque); stroke-width: 18; }
.alta__ponto { cursor: pointer; outline: none; }
.alta__ponto-caixa { fill-opacity: 0.3; stroke-width: 1.5; vector-effect: non-scaling-stroke; }
.alta__ponto-caixa--a-medir { stroke-dasharray: 3 3; }
.alta__ponto-zona { fill: none; stroke: var(--alerta); stroke-width: 1.5; stroke-dasharray: 4 3; vector-effect: non-scaling-stroke; }
.alta__ponto:focus-visible circle { stroke: var(--destaque); stroke-width: 18; }
.alta__ponto text { fill: var(--sobre-destaque); font-weight: 600; pointer-events: none; }
.alta__ponto circle { stroke: var(--cartao); stroke-width: 10; transition: stroke var(--tempo) ease; }
.alta__ponto:hover circle, .alta__ponto--on circle { stroke: var(--destaque); stroke-width: 18; }
.alta__cota path { fill: none; stroke: var(--texto-suave); stroke-width: 8; }
.alta__cota text { fill: var(--texto); }
.op--ponto { display: inline-flex; gap: 6px; align-items: center; }
.grupo__sub { margin: 0; font-size: 12px; color: var(--texto-suave); }
.grupo__aviso { margin: 0; font-size: 12px; color: var(--alerta); background: var(--alerta-suave); border-radius: var(--raio-pequeno); padding: 6px 8px; }
.op--ponto i.op__peca { background: var(--texto-suave); border-radius: var(--raio-pequeno); }
.op--ponto i { font-style: normal; font-size: 11px; font-weight: 600; color: var(--sobre-destaque); border-radius: 999px; min-width: 20px; height: 20px; display: inline-grid; place-items: center; padding: 0 4px; }
.livres { margin: 0; display: grid; gap: 4px; font-size: 13px; }
.livres dt { color: var(--texto-suave); font-size: 12px; }
.livres dd { margin: 0 0 4px; }
@media (prefers-reduced-motion: reduce) {
  .alta__vao, .alta__det, .alta__peca, .alta__ponto circle { transition: none; }
}
</style>
