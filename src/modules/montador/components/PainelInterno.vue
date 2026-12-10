<script setup>
// Interno do guarda-roupa: desenho de frente da caixa sem portas, com cada coluna clicável para
// escolher cabideiro, gaveteiro interno, prateleiras ou sapateira.
import { computed, ref, watch } from 'vue'
import { useProjetoStore } from '../stores/projeto.js'
import { pecasDoElemento } from '../nucleo/geometria.js'
import { avisosDoInterno, itemDaColuna, MINIMO_INTERNO, nomeDoItem, TIPOS_INTERNO } from '../nucleo/interno.js'
import OpcoesBotoes from './OpcoesBotoes.vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'

const store = useProjetoStore()
const el = computed(() => store.ativo)
const coluna = ref(0)
const LARGURA = 240, ALTURA = 220
const DESENHO = new Set(['lateral', 'basetampo', 'divisoria', 'prateleira', 'rodape', 'calco', 'gav-frente', 'tubo-cabide', 'batente'])
const OPCOES = TIPOS_INTERNO.map(([valor, rotulo]) => ({ valor, rotulo }))

watch(() => el.value?.id, () => (coluna.value = 0))

const D = computed(() => el.value.D || 0)
const escala = computed(() => Math.min(LARGURA / el.value.L, ALTURA / el.value.A))
const lv = computed(() => (el.value.L - 2 * el.value.e - D.value * el.value.e) / (D.value + 1))
const altoDoVao = computed(() => el.value.A - (el.value.R || 0) - 2 * el.value.e)
const item = computed(() => itemDaColuna(el.value, coluna.value))
const avisos = computed(() => avisosDoInterno(el.value))

/** Peças vistas de frente, sem portas nem puxadores, em coordenadas do desenho (y para baixo). */
const pecas = computed(() => {
  const s = escala.value, A = el.value.A
  return pecasDoElemento({ ...el.value, n: 0 })
    .filter((p) => DESENHO.has(p.g))
    .map((p) => ({ g: p.g, x: p.x0 * s, y: (A - p.y1) * s, w: Math.max(1, (p.x1 - p.x0) * s), h: Math.max(1, (p.y1 - p.y0) * s) }))
})

/** Retângulo clicável da coluna v no desenho. */
function areaDaColuna(v) {
  const s = escala.value, { e, A } = el.value, R = el.value.R || 0
  return { left: `${(e + v * (lv.value + e)) * s}px`, top: `${e * s}px`, width: `${lv.value * s}px`, height: `${(A - R - 2 * e) * s}px` }
}

/** Troca o interno da coluna escolhida (as outras ficam como estão). */
function mudar(parcial) {
  const atual = Array.from({ length: D.value + 1 }, (_, v) => itemDaColuna(el.value, v))
  atual[coluna.value] = { ...atual[coluna.value], ...parcial }
  store.atualizar(el.value.id, { interno: atual })
}
</script>

<template>
  <section v-if="el" class="int">
    <p class="int__info">Clique numa coluna para escolher o que vai dentro. A tecla <kbd class="m-tecla">X</kbd> mostra por dentro no 3D.</p>
    <div class="int__mapa" :style="{ width: `${el.L * escala}px`, height: `${el.A * escala}px` }">
      <svg class="int__svg" :width="el.L * escala" :height="el.A * escala" aria-hidden="true">
        <rect v-for="(p, i) in pecas" :key="i" :class="`int__p int__p--${p.g}`" :x="p.x" :y="p.y" :width="p.w" :height="p.h" />
      </svg>
      <button v-for="v in D + 1" :key="v" type="button" class="int__coluna" :aria-pressed="coluna === v - 1" :aria-label="`Coluna ${v}: ${nomeDoItem(itemDaColuna(el, v - 1))}`" :style="areaDaColuna(v - 1)" @click="coluna = v - 1">
        <span class="int__nome">{{ nomeDoItem(itemDaColuna(el, v - 1)) }}</span>
      </button>
    </div>
    <SelectBusca id="interno-tipo" :model-value="item.tipo" :rotulo="D ? `Coluna ${coluna + 1}` : 'Interno'" vazio="Escolha o interno" :opcoes="OPCOES" @update:model-value="mudar({ tipo: $event })" />
    <template v-if="item.tipo === 'cabideiro_gaveteiro'">
      <p class="m-rotulo">Gavetas internas</p>
      <OpcoesBotoes rotulo="Gavetas internas" :opcoes="[2, 3, 4].map((n) => [n, `${n}`])" :model-value="item.gavetas || 3" @update:model-value="mudar({ gavetas: $event })" />
    </template>
    <template v-if="item.tipo === 'prateleiras'">
      <p class="m-rotulo">Prateleiras</p>
      <OpcoesBotoes rotulo="Prateleiras" :opcoes="[0, 1, 2, 3, 4, 5, 6].map((n) => [n, `${n}`])" :model-value="item.n ?? 0" @update:model-value="mudar({ n: $event })" />
    </template>
    <p class="m-nota">Vão de {{ Math.round(lv) }} × {{ Math.round(altoDoVao) }} mm.{{ MINIMO_INTERNO[item.tipo] ? ` ${TIPOS_INTERNO.find(([t]) => t === item.tipo)[1]} pede ${MINIMO_INTERNO[item.tipo]} mm de altura.` : '' }}{{ item.tipo === 'cabideiro_gaveteiro' ? ' Gavetas com frente 20 mm atrás da porta e calço de 22 mm para passar da dobradiça.' : '' }}</p>
    <p v-for="a in avisos" :key="a" class="int__aviso" role="status">{{ a }}</p>
  </section>
</template>

<style scoped>
.int {
  display: grid;
  gap: 8px;
}
.int__info {
  font-size: 12px;
  color: var(--texto-suave);
  margin: 0;
}
.int__mapa {
  position: relative;
  justify-self: center;
}
.int__svg {
  display: block;
}
.int__p {
  fill: var(--montador-sutil);
  stroke: var(--texto-suave);
  stroke-width: 0.5;
}
.int__p--tubo-cabide {
  fill: var(--texto-suave);
  stroke: none;
}
.int__p--gav-frente {
  fill: var(--cartao);
}
.int__p--calco,
.int__p--batente {
  fill: var(--linha);
  stroke: none;
}
.int__coluna {
  position: absolute;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 4px 0 0;
  font: inherit;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 2px;
  cursor: pointer;
  transition: border-color var(--tempo) ease;
}
.int__coluna:hover {
  border-color: var(--texto-suave);
}
.int__coluna:focus-visible {
  outline: 2px solid var(--destaque);
  outline-offset: 1px;
}
.int__coluna[aria-pressed='true'] {
  border: 2px solid var(--destaque);
}
.int__nome {
  font-size: 10px;
  line-height: 1.2;
  color: var(--texto);
  background: var(--cartao);
  border-radius: 2px;
  padding: 1px 3px;
  text-align: center;
}
.int__aviso {
  font-size: 12px;
  color: var(--texto);
  background: var(--alerta-suave);
  border-left: 3px solid var(--alerta);
  border-radius: 2px;
  padding: 6px 8px;
  margin: 0;
}
@media (prefers-reduced-motion: reduce) {
  .int__coluna {
    transition: none;
  }
}
</style>
