<script setup>
// "Montar no vão": divisórias, prateleiras, portas e fundo alinhados, e o mapa dos vãos.
import { computed, ref, watch } from 'vue'
import { useProjetoStore } from '../stores/projeto.js'
import { vaoDe } from '../nucleo/vaos.js'
import OpcoesBotoes from './OpcoesBotoes.vue'
import BotaoMontador from './BotaoMontador.vue'
import CampoMedida from './CampoMedida.vue'

const store = useProjetoStore()
const v = computed(() => vaoDe(store.projeto.elementos, store.ativo))
const marcadas = ref([])
const modo = ref('prat')
const gavetas = ref(3)
const prats = ref(2)
const modulos = ref(2)
const juntar = ref(true)
const ATE_4 = [0, 1, 2, 3, 4].map((n) => [n, String(n)])
const PORTAS = [[0, 'Nenhuma'], [1, '1'], [2, '2'], ['vao', '1 por vão']]
const MODOS = [['prat', 'Prateleiras'], ['aberto', 'Sem frente'], ['pe', 'Porta ←'], ['pd', 'Porta →'], ['pc', 'Basculante ↑'], ['p2', '2 portas'], ['gav', 'Gavetas'], ['mod', 'Dividir em módulos']]
const MODULOS = [1, 2, 3, 4, 5].map((n) => [n, String(n)])
const LARGURA_MAPA = 220
const ALTURA_MAPA = 300

watch(() => store.ativo?.id, () => (marcadas.value = []))

/** Escala do mapa para caber na largura do painel (e até 200 px de altura). */
const escala = computed(() => {
  if (!v.value) return 1
  const { V } = v.value
  return Math.min(LARGURA_MAPA / (V.x1 - V.x0), ALTURA_MAPA / (V.y1 - V.y0))
})

/** Posição da célula no mapa (y para cima, como no móvel). */
function estiloCelula(r) {
  const s = escala.value, { V } = v.value
  return { left: `${(r.a - V.x0) * s}px`, bottom: `${(r.c - V.y0) * s}px`, width: `${(r.b - r.a) * s - 2}px`, height: `${(r.d - r.c) * s - 2}px` }
}

/** O que já ocupa o módulo, para o rótulo do mapa: frente e prateleiras de dentro. */
function conteudo(r) {
  const els = r.fills.map((id) => store.projeto.elementos.find((o) => o.id === id)).filter(Boolean)
  const gav = els.find((o) => o.tipo === 'gavetas')
  const frente = gav ? `${gav.G} gav.` : els.length > 1 ? '2 portas' : els.length ? 'Porta' : ''
  const prat = r.soltas.length ? `${r.soltas.length} prat.` : ''
  return [frente, prat].filter(Boolean).join(' · ') || 'Aberto'
}

/** Marca ou desmarca um módulo no mapa. */
const alternar = (i) => (marcadas.value = marcadas.value.includes(i) ? marcadas.value.filter((x) => x !== i) : [...marcadas.value, i])

/** Marca de uma vez os módulos dados; se já estavam todos marcados, desmarca. */
function marcarVarios(idx) {
  const todos = idx.every((i) => marcadas.value.includes(i))
  marcadas.value = todos ? marcadas.value.filter((i) => !idx.includes(i)) : [...new Set([...marcadas.value, ...idx])]
}

/** Colunas do vão, com a posição do título em cima do mapa. */
const colunas = computed(() => (v.value ? v.value.vaos.map(([a, b], k) => ({ k, a, b, idx: v.value.celulas.map((r, i) => (r.a > a - 1 && r.b < b + 1 ? i : -1)).filter((i) => i >= 0) })) : []))

/** Linhas que se repetem em mais de uma coluna (mesma altura de baixo e de cima), com o título à esquerda. */
const linhas = computed(() => {
  if (!v.value || v.value.vaos.length < 2) return []
  const chave = (r) => `${Math.round(r.c / 5)}-${Math.round(r.d / 5)}`
  const grupos = new Map()
  v.value.celulas.forEach((r, i) => grupos.set(chave(r), [...(grupos.get(chave(r)) || []), i]))
  return [...grupos.values()].filter((idx) => idx.length > 1).map((idx) => ({ c: v.value.celulas[idx[0]].c, d: v.value.celulas[idx[0]].d, idx })).sort((p, q) => q.c - p.c)
})
const estiloColuna = (c) => ({ left: `${(c.a - v.value.V.x0) * escala.value}px`, width: `${(c.b - c.a) * escala.value - 2}px` })
const estiloLinha = (l) => ({ bottom: `${(l.c - v.value.V.y0) * escala.value}px`, height: `${(l.d - l.c) * escala.value - 2}px` })

/** Larguras internas das colunas, em mm. */
const larguras = computed(() => (v.value ? v.value.vaos.map(([a, b]) => Math.round(b - a)) : []))

/** Muda a largura de uma coluna; a última (ou a anterior, se for a última) compensa a diferença. */
function mudarLargura(k, w) {
  const ws = [...larguras.value]
  const outra = k === ws.length - 1 ? k - 1 : ws.length - 1
  ws[outra] += ws[k] - w
  ws[k] = w
  store.montarNoVao('larguras', ws)
}

/** Aplica o conteúdo escolhido aos vãos marcados. */
function aplicar() {
  const N = modo.value === 'mod' ? modulos.value : prats.value
  store.montarNoVao('regiao', { modo: modo.value, G: gavetas.value, N, juntar: juntar.value && marcadas.value.length > 1 }, marcadas.value)
  marcadas.value = []
}
</script>

<template>
  <section v-if="v" class="vao">
    <p class="vao__info">Vão interno de {{ Math.round(v.V.x1 - v.V.x0) }} × {{ Math.round(v.V.y1 - v.V.y0) }} × {{ Math.round(v.V.z1 - v.V.z0) }} mm</p>
    <span class="vao__rotulo">Divisórias (colunas)</span>
    <OpcoesBotoes rotulo="Divisórias" :opcoes="ATE_4" :model-value="v.divs.length" @update:model-value="store.montarNoVao('div', $event)" />
    <template v-if="v.vaos.length > 1">
      <span class="vao__rotulo">Largura de cada coluna</span>
      <div class="vao__larguras">
        <CampoMedida v-for="(w, k) in larguras" :key="k" :rotulo="`Coluna ${k + 1}`" :model-value="w" :minimo="100" @update:model-value="mudarLargura(k, $event)" @passo="(dir, p) => mudarLargura(k, w + dir * p)" />
      </div>
    </template>
    <span class="vao__rotulo">Módulos por coluna</span>
    <OpcoesBotoes rotulo="Módulos" :opcoes="MODULOS" :model-value="v.vaos.length ? Math.round(v.prats.length / v.vaos.length) + 1 : 1" @update:model-value="store.montarNoVao('prat', $event - 1)" />
    <span class="vao__rotulo">Portas na frente do conjunto</span>
    <OpcoesBotoes rotulo="Portas" :opcoes="PORTAS" :model-value="null" @update:model-value="store.montarNoVao('porta', $event)" />
    <span class="vao__rotulo">Fundo</span>
    <OpcoesBotoes rotulo="Fundo" :opcoes="[[0, 'Sem fundo'], [1, 'HDF 3 mm atrás']]" :model-value="v.fundos.length ? 1 : 0" @update:model-value="store.montarNoVao('fundo', $event)" />
    <span class="vao__rotulo">Mapa dos módulos</span>
    <p class="vao__info">Clique para marcar um ou mais módulos. O título marca a coluna ou a linha inteira.</p>
    <div class="vao__grade">
      <button type="button" class="vao__todos" title="Marcar todos" @click="marcarVarios(v.celulas.map((_, i) => i))">Todos</button>
      <div class="vao__titulos" :style="{ width: `${(v.V.x1 - v.V.x0) * escala}px` }">
        <button v-for="c in colunas" :key="c.k" type="button" class="vao__titulo" :aria-pressed="c.idx.every((i) => marcadas.includes(i))" :style="estiloColuna(c)" :title="`Marcar a coluna ${c.k + 1}`" @click="marcarVarios(c.idx)">{{ (c.b - c.a) * escala >= 48 ? `Col. ${c.k + 1}` : c.k + 1 }}</button>
      </div>
      <div class="vao__linhas" :style="{ height: `${(v.V.y1 - v.V.y0) * escala}px` }">
        <button v-for="(l, j) in linhas" :key="j" type="button" class="vao__titulo vao__titulo--linha" :aria-pressed="l.idx.every((i) => marcadas.includes(i))" :style="estiloLinha(l)" :title="`Marcar a linha ${j + 1}`" @click="marcarVarios(l.idx)">{{ j + 1 }}</button>
      </div>
      <div class="vao__mapa" :style="{ width: `${(v.V.x1 - v.V.x0) * escala}px`, height: `${(v.V.y1 - v.V.y0) * escala}px` }">
        <button v-for="(r, i) in v.celulas" :key="i" type="button" class="vao__celula" :aria-pressed="marcadas.includes(i)" :style="estiloCelula(r)" :title="`${Math.round(r.b - r.a)} × ${Math.round(r.d - r.c)} mm`" @click="alternar(i)">{{ conteudo(r) }}</button>
      </div>
    </div>
    <template v-if="marcadas.length">
      <p class="vao__info">{{ marcadas.length }} {{ marcadas.length === 1 ? 'módulo marcado' : 'módulos marcados' }}</p>
      <OpcoesBotoes v-model="modo" rotulo="O que pôr nos módulos" :opcoes="MODOS" />
      <OpcoesBotoes v-if="modo === 'gav'" v-model="gavetas" rotulo="Quantas gavetas" :opcoes="[1, 2, 3, 4, 5].map((n) => [n, `${n}`])" />
      <OpcoesBotoes v-if="modo === 'prat'" v-model="prats" rotulo="Prateleiras em cada módulo" :opcoes="[0, 1, 2, 3, 4, 5].map((n) => [n, `${n}`])" />
      <p v-if="modo === 'prat'" class="vao__info">As prateleiras ficam dentro do módulo, com espaços iguais, e a porta ou gaveta dele continua.</p>
      <OpcoesBotoes v-if="modo === 'mod'" v-model="modulos" rotulo="Em quantos módulos" :opcoes="[2, 3, 4, 5].map((n) => [n, `${n}`])" />
      <p v-if="modo === 'mod'" class="vao__info">Cada módulo marcado vira {{ modulos }} módulos no mapa, cada um com a sua frente.</p>
      <OpcoesBotoes v-if="marcadas.length > 1 && modo !== 'prat' && modo !== 'mod'" v-model="juntar" rotulo="Vários vãos" :opcoes="[[true, 'Juntar em um vão'], [false, 'Um em cada']]" />
      <div class="vao__acoes">
        <BotaoMontador primario @click="aplicar">Aplicar</BotaoMontador>
        <BotaoMontador @click="marcadas = []">Desmarcar</BotaoMontador>
      </div>
    </template>
  </section>
</template>

<style scoped>
.vao {
  display: grid;
  gap: 8px;
}
.vao h3 {
  font-size: 13px;
  font-weight: 600;
  color: var(--texto);
  margin: 0;
}
.vao__info {
  font-size: 12px;
  color: var(--texto-suave);
  margin: 0;
}
.vao__rotulo {
  font-size: 13px;
  font-weight: 600;
  color: var(--texto);
  margin: 4px 0 -4px;
}
.vao__grade {
  display: grid;
  grid-template-columns: 22px auto;
  grid-template-rows: 22px auto;
  gap: 4px;
  justify-content: start;
}
.vao__titulos,
.vao__linhas {
  position: relative;
}
.vao__titulo,
.vao__todos {
  position: absolute;
  font: inherit;
  font-size: 10px;
  color: var(--texto-suave);
  background: var(--fundo);
  border: 1px solid var(--linha);
  border-radius: var(--raio);
  margin: 1px;
  height: 20px;
  cursor: pointer;
  transition: background var(--tempo) ease, border-color var(--tempo) ease, color var(--tempo) ease;
}
.vao__todos {
  position: static;
  width: 20px;
  padding: 0;
  font-size: 8px;
}
.vao__titulo--linha {
  width: 20px;
  height: auto;
}
.vao__titulo:hover,
.vao__todos:hover {
  background: var(--montador-hover);
  color: var(--texto);
}
.vao__titulo[aria-pressed='true'] {
  color: var(--destaque);
  border-color: var(--destaque);
  background: var(--destaque-suave);
}
.vao__larguras {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.vao__mapa {
  position: relative;
  border: 1px solid var(--linha);
  border-radius: var(--raio);
}
.vao__celula {
  position: absolute;
  font: inherit;
  font-size: 10px;
  color: var(--texto-suave);
  background: var(--cartao);
  border: 1px dashed var(--linha);
  margin: 1px;
  cursor: pointer;
  transition: background var(--tempo) ease, border-color var(--tempo) ease, color var(--tempo) ease;
}
.vao__celula:hover {
  background: var(--montador-hover);
  color: var(--texto);
}
.vao__celula[aria-pressed='true'] {
  color: var(--destaque);
  background: var(--destaque-suave);
  border: 1px solid var(--destaque);
}
.vao__acoes {
  display: flex;
  gap: 8px;
}
@media (prefers-reduced-motion: reduce) {
  .vao__celula,
  .vao__titulo,
  .vao__todos {
    transition: none;
  }
}
</style>
