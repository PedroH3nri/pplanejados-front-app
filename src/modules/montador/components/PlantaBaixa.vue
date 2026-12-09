<script setup>
// Etapa 1 do editor da planta: forma do cômodo, comprimento das paredes, ângulos, portas, janelas e pilares.
import { computed, onBeforeUnmount, ref } from 'vue'
import { medida, unidade } from '@/services/medidas'
import { usePlantaStore } from '../stores/planta.js'
import { LETRAS, anguloEditavel, anguloInterno, area, paredes } from '../nucleo/planta.js'
import { ABERTURAS, paredeMaisPerta } from '../nucleo/desenhoPlanta.js'
import CampoMedida from './CampoMedida.vue'
import BotaoMontador from './BotaoMontador.vue'
import DesenhoPlanta from '@/components/global/planta/DesenhoPlanta.vue'
import PainelItemPlanta from './PainelItemPlanta.vue'

const pl = usePlantaStore()
const desenho = ref(null)
const novo = ref(null)
const LARGURA_NOVO = { pilar: 300, janela: 1200, vao: 900, correr: 1600, porta: 800 }
const NA_PAREDE = [...Object.entries(ABERTURAS), ['pilar', 'Pilar']]

const ps = computed(() => paredes(pl.planta.cantos))
const n = computed(() => ps.value.length)
const cantos = computed(() => ps.value.map((_, i) => ({
  i, rotulo: `${LETRAS[(i - 1 + n.value) % n.value]}/${LETRAS[i]}`, graus: Math.round(anguloInterno(pl.planta.cantos, i) * 10) / 10, editavel: anguloEditavel(n.value, i),
})))
const paredeSel = computed(() => (pl.sel?.tipo === 'parede' ? pl.sel.i : null))
const itensDaParede = computed(() => {
  const i = paredeSel.value
  if (i === null) return []
  return [
    ...pl.planta.aberturas.filter((o) => o.parede === i).map((o) => ({ tipo: 'abertura', id: o.id, rotulo: ABERTURAS[o.tipo], det: `${medida(o.largura)} ${unidade.value}, a ${medida(o.x)} do canto` })),
    ...pl.planta.pilares.filter((p) => p.parede === i).map((p) => ({ tipo: 'pilar', id: p.id, rotulo: 'Pilar', det: `${medida(p.largura)} × ${medida(p.prof)} ${unidade.value}` })),
  ]
})
const dicaDesenho = computed(() => {
  const k = pl.rascunho.length
  if (!k) return 'Clique no primeiro canto do cômodo para começar a desenhar. Role o mouse para afastar ou aproximar.'
  const marcados = `${k} ${k > 1 ? 'cantos marcados' : 'canto marcado'}.`
  if (pl.pausado) return `${marcados} Parede cancelada. Clique no último ponto (piscando) para continuar, ou no primeiro (verde) para fechar.`
  return `${marcados} Clique no próximo canto, ou no primeiro (verde) para fechar. Esc cancela a parede em andamento; Ctrl+Z tira o último ponto.`
})
const areaM2 = computed(() => (area(pl.planta.cantos) / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 2 }))

/** Começa a arrastar um item novo da paleta (sem arrastar, o clique põe na parede selecionada). */
function pegarNovo(tipo, ev) {
  if (ev.button !== 0 || pl.desenhando) return
  ev.preventDefault()
  novo.value = { tipo, x0: ev.clientX, y0: ev.clientY, movido: false, p: null, fantasma: null }
  window.addEventListener('pointermove', moverNovo)
  window.addEventListener('pointerup', soltarNovo, { once: true })
}

/** Mostra onde o item novo vai ficar (na parede mais perto do mouse). */
function moverNovo(ev) {
  const n = novo.value
  if (!n) return
  if (!n.movido && Math.hypot(ev.clientX - n.x0, ev.clientY - n.y0) < 4) return
  n.movido = true
  const p = desenho.value?.noDesenho(ev)
  const alvo = p && paredeMaisPerta(pl.planta.cantos, p, LARGURA_NOVO[n.tipo])
  n.p = alvo ? p : null
  n.fantasma = alvo ? { tipo: n.tipo, ...alvo, largura: LARGURA_NOVO[n.tipo], prof: 250 } : null
}

/** Solta o item novo na parede, ou só põe na parede selecionada se foi um clique. */
function soltarNovo() {
  window.removeEventListener('pointermove', moverNovo)
  const n = novo.value
  novo.value = null
  if (!n) return
  if (!n.movido) pl.adicionarNaParede(n.tipo, paredeSel.value ?? 0)
  else if (n.p) pl.soltarNovo(n.tipo, n.p)
}
onBeforeUnmount(() => window.removeEventListener('pointermove', moverNovo))

/** Digitação do ângulo de um canto (aceita vírgula). */
function digitarAngulo(i, ev) {
  const v = Number(String(ev.target.value).replace(',', '.'))
  if (ev.target.value !== '' && v > 10 && v < 350) pl.angulo(i, v)
  ev.target.value = String(Math.round(anguloInterno(pl.planta.cantos, i) * 10) / 10)
}
</script>

<template>
  <div class="etapa">
    <div class="etapa__desenho">
      <DesenhoPlanta ref="desenho" :planta="pl.planta" :esquadro="pl.esquadro" :pausado="pl.pausado" :sel="pl.sel" :rascunho="pl.rascunho" :desenhando="pl.desenhando" :ver-pontos="false" arrastavel :fantasma="novo?.fantasma" @parede="pl.selecionarParede" @item="pl.selecionar" @clique="pl.cliqueDesenho" @inicio-arraste="pl.comecarArraste()" @arraste-angulo="pl.arrastarAngulo" @arraste-item="pl.arrastarItem" />
      <p v-if="pl.desenhando" class="etapa__dica" role="status">
        {{ dicaDesenho }}
      </p>
      <p v-else class="etapa__dica">Área do piso: {{ areaM2 }} m². Arraste pilar, porta ou janela da paleta até a parede; arraste o que já está para mudar de lugar. Os pontos azuis nos cantos giram a parede (ímã a cada 45°, Shift solta o ímã).</p>
    </div>

    <aside class="etapa__painel" aria-label="Planta baixa">
      <PainelItemPlanta v-if="pl.item" />
      <template v-else>
        <section class="grupo">
          <h3>Desenho do cômodo</h3>
          <template v-if="pl.desenhando">
            <p class="grupo__nota">Clique em cada canto, na grade de 50 mm. A medida da parede aparece enquanto você desenha. Feche clicando no primeiro ponto, em verde. Esc cancela a parede em andamento (as feitas ficam); Ctrl+Z tira o último ponto. Role o mouse para afastar e desenhar cômodos de qualquer tamanho.</p>
            <label class="grupo__marca"><input v-model="pl.esquadro" type="checkbox"> Esquadro (paredes a 90°)</label>
            <BotaoMontador v-if="pl.pausado" @click="pl.continuarDesenho()">Continuar o desenho</BotaoMontador>
            <BotaoMontador v-if="pl.rascunho.length" @click="pl.voltarPonto()">Desfazer o último ponto</BotaoMontador>
            <BotaoMontador v-if="!pl.nova" @click="pl.pararDesenho()">Desistir e manter a planta</BotaoMontador>
          </template>
          <template v-else>
            <BotaoMontador @click="pl.redesenhar()">Redesenhar à mão</BotaoMontador>
            <p class="grupo__nota">Redesenhar recomeça as paredes; o que não couber sai.</p>
          </template>
        </section>

        <template v-if="!pl.desenhando">
        <section class="grupo">
          <h3>{{ paredeSel !== null ? `Na parede ${LETRAS[paredeSel]}` : 'Portas, janelas e pilares' }}</h3>
          <div class="grupo__opcoes">
            <button v-for="[k, r] in NA_PAREDE" :key="k" type="button" class="op op--arrasta" :aria-label="`${r}: arraste até a parede ou clique para pôr na parede ${LETRAS[paredeSel ?? 0]}`" @pointerdown="pegarNovo(k, $event)" @keydown.enter.prevent="pl.adicionarNaParede(k, paredeSel ?? 0)" @keydown.space.prevent="pl.adicionarNaParede(k, paredeSel ?? 0)">⠿ {{ r }}</button>
          </div>
          <p class="grupo__nota">Arraste até a parede do desenho, ou clique para pôr na parede {{ LETRAS[paredeSel ?? 0] }}.</p>
          <button v-for="it in itensDaParede" :key="it.id" type="button" class="item" @click="pl.selecionar(it.tipo, it.id)"><b>{{ it.rotulo }}</b><span>{{ it.det }}</span></button>
        </section>

        <section class="grupo">
          <h3>Paredes</h3>
          <CampoMedida v-for="w in ps" :key="w.i" :rotulo="`Parede ${LETRAS[w.i]}`" :model-value="Math.round(w.comprimento)" :minimo="10" @update:model-value="pl.comprimento(w.i, $event)" @passo="(d, p) => pl.comprimento(w.i, w.comprimento + d * p)" />
          <p class="grupo__nota">A parede paralela do outro lado acompanha, para o cômodo continuar fechado.</p>
        </section>

        <section class="grupo">
          <h3>Cantos</h3>
          <label v-for="c in cantos" :key="c.i" class="canto">
            <span>Canto {{ c.rotulo }}</span>
            <input v-if="c.editavel" class="canto__input" type="text" inputmode="decimal" :value="c.graus" :aria-label="`Ângulo do canto ${c.rotulo}`" @change="digitarAngulo(c.i, $event)">
            <span v-else class="canto__calc" :title="`A parede ${LETRAS[n - 1]} fecha o cômodo: este ângulo sai das outras paredes`">{{ c.graus.toLocaleString('pt-BR') }}° calculado</span>
            <span class="canto__un" aria-hidden="true">{{ c.editavel ? '°' : '' }}</span>
          </label>
          <p class="grupo__nota">Ângulo medido por dentro do cômodo (90° é esquadro). A parede {{ LETRAS[n - 1] }} fecha o cômodo.</p>
        </section>

        <section class="grupo">
          <h3>Geral</h3>
          <CampoMedida rotulo="Pé-direito padrão" :model-value="pl.planta.pe_direito" :minimo="500" @update:model-value="pl.geral('pe_direito', Math.min(10000, $event))" @passo="(d, p) => pl.geral('pe_direito', Math.min(10000, Math.max(500, pl.planta.pe_direito + d * p)))" />
          <CampoMedida rotulo="Espessura das paredes" :model-value="pl.planta.espessura" :minimo="50" @update:model-value="pl.geral('espessura', Math.min(600, $event))" @passo="(d, p) => pl.geral('espessura', Math.min(600, Math.max(50, pl.planta.espessura + d * p)))" />
        </section>
        </template>
      </template>
    </aside>
  </div>
</template>

<style scoped src="./planta-etapa.css"></style>

<style scoped>
.op--arrasta { cursor: grab; touch-action: none; }
.op--arrasta:active { cursor: grabbing; }
.canto { display: grid; grid-template-columns: 1fr 80px 14px; align-items: center; gap: 6px; font-size: 13px; }
.canto__input { font: inherit; font-size: 13px; text-align: right; color: var(--texto); background: var(--cartao); border: 1px solid var(--linha); border-radius: var(--raio-pequeno); padding: 5px 8px; transition: background var(--tempo) ease, border-color var(--tempo) ease, box-shadow var(--tempo) ease; }
.canto__input:hover { background: var(--superficie); border-color: var(--texto-suave); }
.canto__input:focus-visible { outline: none; border-color: var(--destaque); box-shadow: 0 0 0 3px var(--anel-foco); }
.canto__calc { grid-column: 2 / 4; font-size: 12px; color: var(--texto-suave); text-align: right; }
.canto__un { color: var(--texto-suave); }
@media (prefers-reduced-motion: reduce) {
  .canto__input { transition: none; }
}
</style>
