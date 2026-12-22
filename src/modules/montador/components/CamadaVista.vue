<script setup>
// Desenho por cima do 3D (SVG, sem pegar o mouse): encaixe, linhas dos eixos, face do Empurrar/Puxar,
// trena, janela de seleção, cotas e o contorno das outras cópias de um componente.
import { computed } from 'vue'
import { nomeElemento, useProjetoStore } from '../stores/projeto.js'
import { useFerramentasStore } from '../stores/ferramentas.js'
import { caixaDe } from '../nucleo/edicao.js'
import { arestas, distancia, faceDaCaixa, NOMES_EIXO, TIPOS_ENCAIXE } from '../nucleo/inferencia.js'

const props = defineProps({ projetar: { type: Function, required: true }, janela: { type: Object, default: null }, rotuloGuia: { type: Function, default: () => null } })
const projeto = useProjetoStore()
const f = useFerramentasStore()
const COR_EIXO = { x: 'var(--montador-eixo-x)', y: 'var(--montador-eixo-y)', z: 'var(--montador-eixo-z)' }

const caixaDoId = (id) => {
  const el = projeto.projeto.elementos.find((o) => o.id === id)
  return el ? caixaDe(el) : null
}
const tela = (p) => props.projetar(p)
const linhasDaCaixa = (c) => arestas(c).map(([a, b]) => [tela(a), tela(b)])

/** Tudo o que a camada desenha, refeito a cada quadro da câmera (tick). */
const desenho = computed(() => {
  void f.tick
  const d = { linhas: [], rotulos: [], faces: [], pontos: [] }
  const op = f.op

  for (const id of projeto.selecao) {
    const el = projeto.projeto.elementos.find((o) => o.id === id)
    if (!el?.comp) continue
    for (const c of projeto.copiasDe(id)) {
      if (projeto.selecao.includes(c.id) || !f.visivel(c.id)) continue
      for (const [a, b] of linhasDaCaixa(caixaDe(c))) d.linhas.push({ a, b, cor: 'var(--destaque)', tracejada: true, fina: true })
    }
  }

  if (f.sobre && ['apagar', 'girar'].includes(f.ferramenta)) {
    const c = caixaDoId(f.sobre)
    const marcados = op?.tipo === 'apagar' ? op.ids : [f.sobre]
    for (const id of marcados) {
      const cx = caixaDoId(id)
      if (cx) for (const [a, b] of linhasDaCaixa(cx)) d.linhas.push({ a, b, cor: f.ferramenta === 'apagar' ? 'var(--erro)' : 'var(--destaque)' })
    }
    if (c && f.ferramenta === 'apagar') d.rotulos.push({ ...tela([(c.x0 + c.x1) / 2, c.y1, (c.z0 + c.z1) / 2]), texto: 'Apagar', dy: -14 })
  }

  const face = op?.tipo === 'empurrar' ? op : f.ferramenta === 'empurrar' ? f.face : null
  if (face) {
    const c = caixaDoId(face.id)
    if (c) d.faces.push({ pontos: faceDaCaixa(c, face.eixo, face.lado).map(tela), cor: 'var(--destaque)' })
  }

  if (op?.tipo === 'mover') {
    const fim = op.origem.map((v, i) => v + op.delta[i])
    const soUm = op.delta.filter((v) => v !== 0).length === 1
    const eixo = op.eixo || (soUm ? ['x', 'y', 'z'][op.delta.findIndex((v) => v !== 0)] : null)
    d.linhas.push({ a: tela(op.origem), b: tela(fim), cor: eixo ? COR_EIXO[eixo] : 'var(--texto)', tracejada: !eixo, grossa: true })
    d.pontos.push({ ...tela(op.origem), tipo: 'origem' })
    if (eixo && !f.encaixe) d.rotulos.push({ ...tela(fim), texto: NOMES_EIXO[eixo], dy: 22 })
    const andou = Math.hypot(...op.delta)
    if (andou >= 1) {
      const a = tela(op.origem), b = tela(fim)
      d.rotulos.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, texto: `${Math.round(andou)} mm`, medida: true })
    }
    folgasDoArrasto(d, op)
  }
  if (f.ferramenta === 'girar' && f.sobre && f.encaixe && projeto.selecao.includes(f.encaixe.id)) {
    d.rotulos.push({ ...tela(f.encaixe.p), texto: 'Gira em volta daqui', dy: 18, dica: true })
  }
  if (op?.tipo === 'trena') d.linhas.push({ a: tela(op.a), b: tela(op.b), cor: op.eixo ? COR_EIXO[op.eixo] : 'var(--texto)', tracejada: true, grossa: true })
  for (const m of [...f.medicoes, ...(op?.tipo === 'trena' ? [op] : [])]) {
    const a = tela(m.a), b = tela(m.b)
    d.linhas.push({ a, b, cor: m.eixo ? COR_EIXO[m.eixo] : 'var(--texto)', tracejada: true })
    d.pontos.push({ ...a, tipo: 'trena' }, { ...b, tipo: 'trena' })
    if (distancia(m.a, m.b) > 1) d.rotulos.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, texto: `${Math.round(distancia(m.a, m.b))} mm`, medida: true })
  }

  if (f.encaixe) {
    const p = tela(f.encaixe.p)
    d.pontos.push({ ...p, tipo: f.encaixe.tipo })
    const dono = op?.tipo === 'mover' && f.encaixe.id && projeto.projeto.elementos.find((o) => o.id === f.encaixe.id)
    const nome = TIPOS_ENCAIXE[f.encaixe.tipo].nome
    d.rotulos.push({ ...p, texto: dono ? `${nome} de ${nomeElemento(projeto.projeto, dono)}` : nome, dy: -16, dica: true })
  }

  if (f.cotas) cotas(d)
  return d
})

/** No arrasto: quanto falta até o vizinho ou a parede no sentido do movimento, e em quem encostou. */
function folgasDoArrasto(d, op) {
  const c = op.movida
  if (!c) return
  const meio = (k) => (c[`${k}0`] + c[`${k}1`]) / 2
  for (const g of op.folgas || []) {
    if (g.mm <= 0 || g.mm > 4000) continue
    const k = g.eixo, face = g.sentido > 0 ? c[`${k}1`] : c[`${k}0`]
    const a = [meio('x'), c.y0 + 1, meio('z')], b = [...a]
    a[k === 'x' ? 0 : 2] = face
    b[k === 'x' ? 0 : 2] = face + g.sentido * g.mm
    const [ta, tb] = [tela(a), tela(b)]
    d.linhas.push({ a: ta, b: tb, cor: COR_EIXO[k], tracejada: true, fina: true })
    d.rotulos.push({ x: (ta.x + tb.x) / 2, y: (ta.y + tb.y) / 2, texto: `${g.mm} mm até ${g.nome}`, dica: true })
  }
  const enc = op.encostos?.[0]
  if (enc) d.rotulos.push({ ...tela([meio('x'), c.y1, meio('z')]), texto: `Encostado em ${enc.nome}`, dy: -18, dica: true })
}

/** Cotas de largura, altura e profundidade da seleção (ou de tudo o que está visível). */
function cotas(d) {
  const ids = projeto.selecao.length ? projeto.selecao : projeto.projeto.elementos.filter((el) => f.visivel(el.id)).map((el) => el.id)
  const cs = ids.map(caixaDoId).filter(Boolean)
  if (!cs.length) return
  const c = ['x0', 'y0', 'z0'].reduce((m, k) => ({ ...m, [k]: Math.min(...cs.map((b) => b[k])) }), {})
  for (const k of ['x1', 'y1', 'z1']) c[k] = Math.max(...cs.map((b) => b[k]))
  const off = 0.08 * Math.max(c.x1 - c.x0, c.y1 - c.y0, c.z1 - c.z0) + 60
  const cota = (a, b, ext, texto) => {
    const a2 = a.map((v, i) => v + ext[i]), b2 = b.map((v, i) => v + ext[i])
    const [ta, tb, ta2, tb2] = [a, b, a2, b2].map(tela)
    d.linhas.push({ a: ta, b: ta2, cor: 'var(--montador-medida)', fina: true }, { a: tb, b: tb2, cor: 'var(--montador-medida)', fina: true }, { a: ta2, b: tb2, cor: 'var(--montador-medida)', seta: true })
    d.rotulos.push({ x: (ta2.x + tb2.x) / 2, y: (ta2.y + tb2.y) / 2, texto, medida: true })
  }
  cota([c.x0, c.y0, c.z1], [c.x1, c.y0, c.z1], [0, 0, off], `${Math.round(c.x1 - c.x0)}`)
  cota([c.x1, c.y0, c.z1], [c.x1, c.y1, c.z1], [off, 0, 0], `${Math.round(c.y1 - c.y0)}`)
  cota([c.x1, c.y0, c.z0], [c.x1, c.y0, c.z1], [off, 0, 0], `${Math.round(c.z1 - c.z0)}`)
}

/** Etiqueta da guia de movimentação, embaixo da seleção (acompanha a câmera pelo tick). */
const guia = computed(() => {
  void f.tick
  return props.rotuloGuia()
})

const janelaRet = computed(() => {
  const j = props.janela
  if (!j) return null
  return { x: Math.min(j.x0, j.x1), y: Math.min(j.y0, j.y1), w: Math.abs(j.x1 - j.x0), h: Math.abs(j.y1 - j.y0), cruzando: j.x1 < j.x0 }
})
const COR_PONTO = { extremidade: 'var(--montador-eixo-z)', meio: 'var(--montador-encaixe-meio)', aresta: 'var(--montador-eixo-x)', origem: 'var(--texto)', trena: 'var(--texto)' }
</script>

<template>
  <svg class="camada" aria-hidden="true">
    <defs>
      <marker id="cota-ponta" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M0 0 10 5 0 10Z" fill="var(--montador-medida)" />
      </marker>
    </defs>
    <polygon v-for="(fc, i) in desenho.faces" :key="`f${i}`" class="camada__face" :points="fc.pontos.map((p) => `${p.x},${p.y}`).join(' ')" :style="{ stroke: fc.cor, fill: fc.cor }" />
    <line
      v-for="(l, i) in desenho.linhas"
      :key="`l${i}`"
      :x1="l.a.x" :y1="l.a.y" :x2="l.b.x" :y2="l.b.y"
      :class="{ 'camada__tracejada': l.tracejada, 'camada__grossa': l.grossa, 'camada__fina': l.fina }"
      :style="{ stroke: l.cor }"
      :marker-start="l.seta ? 'url(#cota-ponta)' : null"
      :marker-end="l.seta ? 'url(#cota-ponta)' : null"
    />
    <rect v-if="janelaRet" class="camada__janela" :class="{ 'camada__janela--cruzando': janelaRet.cruzando }" :x="janelaRet.x" :y="janelaRet.y" :width="janelaRet.w" :height="janelaRet.h" />
    <template v-for="(p, i) in desenho.pontos" :key="`p${i}`">
      <rect v-if="p.tipo === 'aresta'" class="camada__ponto" :x="p.x - 5" :y="p.y - 5" width="10" height="10" :style="{ fill: COR_PONTO[p.tipo] }" />
      <circle v-else class="camada__ponto" :cx="p.x" :cy="p.y" :r="p.tipo === 'trena' || p.tipo === 'origem' ? 3.5 : 6" :style="{ fill: COR_PONTO[p.tipo] }" />
    </template>
  </svg>
  <span
    v-for="(r, i) in desenho.rotulos"
    :key="`r${i}`"
    class="camada__rotulo"
    :class="{ 'camada__rotulo--medida': r.medida, 'camada__rotulo--dica': r.dica }"
    :style="{ left: `${r.x}px`, top: `${r.y + (r.dy || 0)}px` }"
  >{{ r.texto }}</span>
  <div v-if="guia" class="camada__guia" :style="{ left: `${guia.x}px`, top: `${guia.y + 34}px` }">{{ guia.texto }}</div>
</template>

<style scoped>
.camada {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  overflow: visible;
}
line {
  stroke-width: 1.5;
}
.camada__grossa {
  stroke-width: 2.5;
}
.camada__fina {
  stroke-width: 1;
  opacity: 0.8;
}
.camada__tracejada {
  stroke-dasharray: 6 4;
}
.camada__face {
  fill-opacity: 0.18;
  stroke-width: 2;
  stroke-dasharray: 2 3;
  animation: camada-surgir var(--tempo) var(--curva) both;
}
.camada__ponto {
  stroke: var(--cartao);
  stroke-width: 1.5;
  animation: camada-surgir var(--tempo) var(--curva) both;
}
.camada__janela {
  fill: var(--destaque);
  fill-opacity: 0.08;
  stroke: var(--destaque);
  stroke-width: 1;
}
.camada__janela--cruzando {
  stroke-dasharray: 5 4;
  fill: var(--montador-eixo-z);
  stroke: var(--montador-eixo-z);
}
.camada__rotulo {
  position: absolute;
  transform: translate(-50%, -50%);
  pointer-events: none;
  font: 12px/18px var(--fonte-mono);
  color: var(--texto);
  background: var(--cartao);
  border: 1px solid var(--linha);
  border-radius: var(--raio);
  padding: 0 6px;
  white-space: nowrap;
}
.camada__guia {
  position: absolute;
  transform: translateX(-50%);
  pointer-events: none;
  font: 12px var(--fonte-mono);
  line-height: 20px;
  color: var(--texto-suave);
  background: var(--cartao);
  border: 1px solid var(--linha);
  border-radius: var(--raio);
  padding: 0 6px;
  white-space: nowrap;
}
.camada__rotulo--medida {
  font-weight: 600;
  color: var(--montador-medida);
}
.camada__rotulo--dica {
  font-family: inherit;
  color: var(--texto-suave);
  animation: camada-surgir var(--tempo) var(--curva) both;
}
@keyframes camada-surgir {
  from {
    opacity: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .camada__face,
  .camada__ponto,
  .camada__rotulo--dica {
    animation: none;
  }
}
</style>
