<script setup>
// Desenho por cima do 3D (SVG, sem pegar o mouse): encaixe, linhas dos eixos, face do Empurrar/Puxar,
// trena, janela de seleção, cotas e o contorno das outras cópias de um componente.
import { computed } from 'vue'
import { nomeElemento, useProjetoStore } from '../stores/projeto.js'
import { useFerramentasStore } from '../stores/ferramentas.js'
import { caixaDe } from '../nucleo/edicao.js'
import { cadeiasDoConjunto, cadeiasDoElemento, entraNaCadeia, tracosDaCadeia } from '../nucleo/cotas.js'
import { medida } from '@/services/medidas'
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
  const d = { linhas: [], rotulos: [], faces: [], pontos: [], numeros: [] }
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
  const aparada = Object.values(op.vao?.medidas || {}).map((m) => m.tam)
  if (aparada.length) return void d.rotulos.push({ ...tela([meio('x'), c.y1, meio('z')]), texto: `Encaixada no vão: ${aparada.join(' × ')} mm`, dy: -18, dica: true })
  const enc = op.encostos?.[0]
  if (enc) d.rotulos.push({ ...tela([meio('x'), c.y1, meio('z')]), texto: `${enc.alinhado ? 'Alinhado com' : 'Encostado em'} ${enc.nome}`, dy: -18, dica: true })
}

/** Cadeias de cotas do conjunto e, em azul, as da seleção; só mudam com o projeto, não com a câmera. */
const cadeias = computed(() => {
  if (!f.cotas) return []
  const visiveis = projeto.projeto.elementos.filter((el) => f.visivel(el.id))
  const itens = visiveis.filter(entraNaCadeia).map((el) => ({ caixa: caixaDe(el), rot: el.rot || 0 }))
  const marcados = visiveis.filter((el) => projeto.selecao.includes(el.id))
  const daSelecao = !marcados.length || marcados.length === itens.length ? [] : marcados.length === 1
    ? cadeiasDoElemento(caixaDe(marcados[0]), projeto.pecas.filter((p) => p.el === marcados[0].id), marcados[0].rot)
    : cadeiasDoConjunto(marcados.map((el) => ({ caixa: caixaDe(el), rot: el.rot || 0 })))
  return [
    ...cadeiasDoConjunto(itens).map((c) => ({ ...tracosDaCadeia(c), cor: 'var(--montador-medida)' })),
    ...daSelecao.map((c) => ({ ...tracosDaCadeia(c), cor: 'var(--destaque)' })),
  ]
})

/** Lugar do número no trecho: o meio, ou o mais perto dele que não cubra um número já posto. */
function lugarDoNumero(p, q, texto, giro, postos) {
  const meia = texto.length * 3.6 + 4, folga = Math.max(0, 0.5 - meia / Math.hypot(q.x - p.x, q.y - p.y)), r = (giro * Math.PI) / 180
  for (const dy of [-5, 14]) {
    for (const passo of [0, 0.25, -0.25, 0.5, -0.5, 0.75, -0.75, 1, -1]) {
      const t = 0.5 + passo * folga, x = p.x + (q.x - p.x) * t, y = p.y + (q.y - p.y) * t
      const centro = { cx: x + Math.sin(r) * (4 - dy), cy: y - Math.cos(r) * (4 - dy), rx: meia * Math.abs(Math.cos(r)) + 7 * Math.abs(Math.sin(r)), ry: meia * Math.abs(Math.sin(r)) + 7 * Math.abs(Math.cos(r)) }
      if (!postos.some((n) => Math.abs(n.cx - centro.cx) < n.rx + centro.rx && Math.abs(n.cy - centro.cy) < n.ry + centro.ry)) return { x, y, dy, ...centro }
    }
  }
  return null
}

/** Projeta as cadeias na tela: linha, risco a 45° em cada divisa e o número ao longo do trecho. */
function cotas(d) {
  for (const c of cadeias.value) {
    const [a, b] = c.linha.map(tela), comp = Math.hypot(b.x - a.x, b.y - a.y)
    if (comp < 12) continue // de topo para quem olha
    d.linhas.push({ a, b, cor: c.cor })
    for (const [p, q] of c.chamadas) d.linhas.push({ a: tela(p), b: tela(q), cor: c.cor, chamada: true })
    const u = [(b.x - a.x) / comp, (b.y - a.y) / comp], risco = [(u[0] - u[1]) * 5, (u[1] + u[0]) * 5]
    for (const m of c.marcas) {
      const p = tela(m)
      d.linhas.push({ a: { x: p.x - risco[0], y: p.y - risco[1] }, b: { x: p.x + risco[0], y: p.y + risco[1] }, cor: c.cor })
    }
    // o número acompanha a linha e nunca fica de cabeça para baixo
    let giro = (Math.atan2(u[1], u[0]) * 180) / Math.PI
    if (giro > 90 || giro <= -90) giro += 180
    for (const t of c.trechos) {
      const p = tela(t.a), q = tela(t.b), texto = medida(t.mm)
      if (Math.hypot(q.x - p.x, q.y - p.y) < texto.length * 7 + 6) continue // não cabe: aparece ao aproximar
      const lugar = lugarDoNumero(p, q, texto, giro, d.numeros)
      if (lugar) d.numeros.push({ ...lugar, giro, texto, cor: c.cor })
    }
  }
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
    <polygon v-for="(fc, i) in desenho.faces" :key="`f${i}`" class="camada__face" :points="fc.pontos.map((p) => `${p.x},${p.y}`).join(' ')" :style="{ stroke: fc.cor, fill: fc.cor }" />
    <line
      v-for="(l, i) in desenho.linhas"
      :key="`l${i}`"
      :x1="l.a.x" :y1="l.a.y" :x2="l.b.x" :y2="l.b.y"
      :class="{ 'camada__tracejada': l.tracejada, 'camada__grossa': l.grossa, 'camada__fina': l.fina, 'camada__chamada': l.chamada }"
      :style="{ stroke: l.cor }"
    />
    <text
      v-for="(n, i) in desenho.numeros"
      :key="`n${i}`"
      class="camada__numero"
      :transform="`translate(${n.x} ${n.y}) rotate(${n.giro})`"
      :dy="n.dy"
      :style="{ fill: n.cor }"
    >{{ n.texto }}</text>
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
.camada__chamada {
  stroke-width: 1;
  opacity: 0.4;
}
.camada__numero {
  font: 600 12px var(--fonte-mono);
  text-anchor: middle;
  paint-order: stroke;
  stroke: var(--montador-cena-fundo);
  stroke-width: 4px;
  stroke-linejoin: round;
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
