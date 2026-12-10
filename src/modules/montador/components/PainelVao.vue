<script setup>
// "Montar no vão": divisórias, prateleiras, portas e fundo alinhados, e o mapa dos vãos.
import { computed, ref, watch } from 'vue'
import { useProjetoStore } from '../stores/projeto.js'
import { vaoDe } from '../nucleo/vaos.js'
import OpcoesBotoes from './OpcoesBotoes.vue'
import BotaoMontador from './BotaoMontador.vue'

const store = useProjetoStore()
const v = computed(() => vaoDe(store.projeto.elementos, store.ativo))
const marcadas = ref([])
const modo = ref('pe')
const gavetas = ref(3)
const prats = ref(1)
const juntar = ref(true)
const ATE_4 = [0, 1, 2, 3, 4].map((n) => [n, String(n)])
const PORTAS = [[0, 'Nenhuma'], [1, '1'], [2, '2'], ['vao', '1 por vão']]
const MODOS = [['aberto', 'Aberto'], ['prat', 'Prateleiras'], ['pe', 'Porta ←'], ['pd', 'Porta →'], ['pc', 'Basculante ↑'], ['p2', '2 portas'], ['gav', 'Gavetas']]
const LARGURA_MAPA = 240

watch(() => store.ativo?.id, () => (marcadas.value = []))

/** Escala do mapa para caber na largura do painel (e até 200 px de altura). */
const escala = computed(() => {
  if (!v.value) return 1
  const { V } = v.value
  return Math.min(LARGURA_MAPA / (V.x1 - V.x0), 200 / (V.y1 - V.y0))
})

/** Posição da célula no mapa (y para cima, como no móvel). */
function estiloCelula(r) {
  const s = escala.value, { V } = v.value
  return { left: `${(r.a - V.x0) * s}px`, bottom: `${(r.c - V.y0) * s}px`, width: `${(r.b - r.a) * s - 2}px`, height: `${(r.d - r.c) * s - 2}px` }
}

/** O que já ocupa a célula, para o rótulo do mapa. */
function conteudo(r) {
  const tipos = r.fills.map((id) => store.projeto.elementos.find((o) => o.id === id)?.tipo)
  return tipos.includes('gavetas') ? 'Gavetas' : tipos.length ? 'Porta' : 'Aberto'
}

/** Marca ou desmarca um vão no mapa. */
const alternar = (i) => (marcadas.value = marcadas.value.includes(i) ? marcadas.value.filter((x) => x !== i) : [...marcadas.value, i])

/** Aplica o conteúdo escolhido aos vãos marcados. */
function aplicar() {
  store.montarNoVao('regiao', { modo: modo.value, G: gavetas.value, N: prats.value, juntar: juntar.value && marcadas.value.length > 1 }, marcadas.value)
  marcadas.value = []
}
</script>

<template>
  <section v-if="v" class="vao">
    <p class="vao__info">Vão interno de {{ Math.round(v.V.x1 - v.V.x0) }} × {{ Math.round(v.V.y1 - v.V.y0) }} × {{ Math.round(v.V.z1 - v.V.z0) }} mm</p>
    <span class="vao__rotulo">Divisórias (vãos iguais)</span>
    <OpcoesBotoes rotulo="Divisórias" :opcoes="ATE_4" :model-value="v.divs.length" @update:model-value="store.montarNoVao('div', $event)" />
    <span class="vao__rotulo">Prateleiras por vão</span>
    <OpcoesBotoes rotulo="Prateleiras" :opcoes="ATE_4" :model-value="v.vaos.length ? Math.round(v.prats.length / v.vaos.length) : 0" @update:model-value="store.montarNoVao('prat', $event)" />
    <span class="vao__rotulo">Portas na frente do conjunto</span>
    <OpcoesBotoes rotulo="Portas" :opcoes="PORTAS" :model-value="null" @update:model-value="store.montarNoVao('porta', $event)" />
    <span class="vao__rotulo">Fundo</span>
    <OpcoesBotoes rotulo="Fundo" :opcoes="[[0, 'Sem fundo'], [1, 'HDF 3 mm atrás']]" :model-value="v.fundos.length ? 1 : 0" @update:model-value="store.montarNoVao('fundo', $event)" />
    <span class="vao__rotulo">Mapa dos módulos: clique para marcar um ou mais</span>
    <div class="vao__mapa" :style="{ width: `${(v.V.x1 - v.V.x0) * escala}px`, height: `${(v.V.y1 - v.V.y0) * escala}px` }">
      <button v-for="(r, i) in v.celulas" :key="i" type="button" class="vao__celula" :aria-pressed="marcadas.includes(i)" :style="estiloCelula(r)" @click="alternar(i)">{{ conteudo(r) }}</button>
    </div>
    <template v-if="marcadas.length">
      <OpcoesBotoes v-model="modo" rotulo="Conteúdo do vão" :opcoes="MODOS" />
      <OpcoesBotoes v-if="modo === 'gav'" v-model="gavetas" rotulo="Quantas gavetas" :opcoes="[1, 2, 3, 4, 5].map((n) => [n, `${n}`])" />
      <OpcoesBotoes v-if="modo === 'prat'" v-model="prats" rotulo="Prateleiras dentro do vão" :opcoes="[1, 2, 3, 4, 5].map((n) => [n, `${n}`])" />
      <p v-if="modo === 'prat'" class="vao__info">Cada vão marcado vira {{ prats + 1 }} módulos; depois dá para marcar cada módulo e pôr porta, gaveta ou mais prateleiras.</p>
      <OpcoesBotoes v-if="marcadas.length > 1 && modo !== 'prat'" v-model="juntar" rotulo="Vários vãos" :opcoes="[[true, 'Juntar em um vão'], [false, 'Um em cada']]" />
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
  .vao__celula {
    transition: none;
  }
}
</style>
