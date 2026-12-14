<script setup>
// Folha "Planta do cômodo" da proposta: planta baixa com os móveis desenhados dentro, legenda dos
// pontos, lista dos móveis e a vista do ambiente. Usada na prévia do montador e na proposta impressa.
import { computed } from 'vue'
import { medidas } from '@/services/medidas'
import { area } from '@/modules/montador/nucleo/planta.js'
import { COR_PONTO, PONTOS } from '@/modules/montador/nucleo/desenhoPlanta.js'
import DesenhoPlanta from './DesenhoPlanta.vue'

const props = defineProps({
  planta: { type: Object, required: true },
  titulo: { type: String, default: 'Planta do cômodo' },
  subtitulo: { type: String, default: '' },
  foto: { type: String, default: null },
  verMedidas: { type: Boolean, default: true },
  verPontos: { type: Boolean, default: false },
})

const moveis = computed(() => props.planta.moveis || [])
const areaM2 = computed(() => (area(props.planta.cantos) / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 2 }))
const legenda = computed(() => [...new Set((props.planta.pontos || []).map((q) => q.tipo).filter((t) => PONTOS[t]))].map((t) => ({ t, ...PONTOS[t], cor: `var(${COR_PONTO[t]})` })))
const fotoSegura = computed(() => (props.foto?.startsWith('data:image/') ? props.foto : null))
</script>

<template>
  <article class="fp">
    <header class="fp__cabeca">
      <b>{{ titulo }}</b>
      <span>{{ subtitulo ? `${subtitulo} · ` : '' }}{{ areaM2 }} m² de piso</span>
    </header>
    <div class="fp__corpo">
      <div class="fp__planta">
        <DesenhoPlanta :planta="planta" :moveis="moveis" :ver-medidas="verMedidas" :ver-pontos="verPontos" :interativo="false" />
      </div>
      <aside class="fp__lado">
        <section v-if="moveis.length">
          <h4>Móveis</h4>
          <ul>
            <li v-for="(m, i) in moveis" :key="i"><b>{{ m.nome }}</b><span>{{ medidas(m.x1 - m.x0, m.z1 - m.z0) }} vistos de cima</span></li>
          </ul>
        </section>
        <section v-if="verPontos && legenda.length">
          <h4>Pontos</h4>
          <ul class="fp__legenda">
            <li v-for="l in legenda" :key="l.t"><i :style="{ background: l.cor }">{{ l.sigla }}</i>{{ l.rotulo }}</li>
          </ul>
        </section>
        <figure v-if="fotoSegura" class="fp__foto">
          <img :src="fotoSegura" alt="Vista do ambiente com os móveis">
          <figcaption>Vista do ambiente</figcaption>
        </figure>
        <p class="fp__nota">Medidas da obra, a conferir antes da produção.</p>
      </aside>
    </div>
  </article>
</template>

<style scoped>
.fp { display: flex; flex-direction: column; gap: 10px; color: var(--texto); background: var(--cartao); height: 100%; }
.fp__cabeca { display: flex; flex-direction: column; gap: 2px; border-bottom: 2px solid var(--texto); padding-bottom: 6px; }
.fp__cabeca b { font-size: 16px; }
.fp__cabeca span { font-size: 12px; color: var(--texto-suave); }
.fp__corpo { flex: 1; min-height: 0; display: grid; grid-template-columns: 1fr 210px; gap: 14px; }
.fp__planta { min-height: 0; }
.fp__lado { display: flex; flex-direction: column; gap: 12px; font-size: 12px; }
.fp__lado h4 { margin: 0 0 4px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.04em; color: var(--texto-suave); }
.fp__lado ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 4px; }
.fp__lado li { display: grid; }
.fp__lado li span { color: var(--texto-suave); }
.fp__legenda li { display: flex; gap: 6px; align-items: center; }
.fp__legenda i { font-style: normal; font-size: 9px; font-weight: 700; color: var(--sobre-destaque); border-radius: 999px; min-width: 18px; height: 18px; display: inline-grid; place-items: center; padding: 0 3px; }
.fp__foto { margin: 0; display: grid; gap: 4px; }
.fp__foto img { width: 100%; border: 1px solid var(--linha); border-radius: var(--raio-pequeno); }
.fp__foto figcaption, .fp__nota { color: var(--texto-suave); font-size: 11px; margin: 0; }
</style>
