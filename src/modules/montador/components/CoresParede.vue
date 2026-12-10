<script setup>
// Cor das paredes do cômodo: uma tinta para todas e, se quiser, uma própria em cada parede.
import { computed, ref } from 'vue'
import { useProjetoStore } from '../stores/projeto.js'
import { CORES_PAREDE } from '../nucleo/paredes3d.js'
import { LETRAS } from '../nucleo/planta.js'

const store = useProjetoStore()
const planta = computed(() => store.projeto.amb?.planta || null)
const parede = ref('todas')
const opcoesParede = computed(() => [['todas', 'Todas'], ...(planta.value?.cantos || []).map((_, i) => [i, LETRAS[i]])])
const atual = computed(() => (parede.value === 'todas' ? planta.value?.corParede || '' : planta.value?.coresParede?.[parede.value] || ''))

/** Pinta todas as paredes (limpa as próprias) ou só a escolhida ('' volta ao padrão). */
function pintar(cor) {
  store.mudar((p) => {
    const pl = p.amb.planta
    if (parede.value === 'todas') {
      pl.corParede = cor || undefined
      delete pl.coresParede
    } else {
      pl.coresParede = { ...(pl.coresParede || {}), [parede.value]: cor || undefined }
    }
  })
}
</script>

<template>
  <div v-if="planta" class="cores">
    <span class="cores__rotulo">Cor das paredes</span>
    <div class="cores__paredes" role="group" aria-label="Qual parede">
      <button v-for="[v, t] in opcoesParede" :key="v" type="button" class="cores__parede" :aria-pressed="parede === v" @click="parede = v">{{ t }}</button>
    </div>
    <div class="cores__tintas" role="group" aria-label="Cor">
      <button v-for="[hex, nome] in CORES_PAREDE" :key="nome" type="button" class="cores__tinta" :class="{ 'cores__tinta--padrao': !hex }" :style="hex ? { background: hex } : null" :aria-pressed="atual === hex" :title="nome" :aria-label="nome" @click="pintar(hex)" />
    </div>
    <p class="m-nota">{{ CORES_PAREDE.find(([h]) => h === atual)?.[1] || 'Padrão' }}{{ parede === 'todas' ? ' em todas as paredes' : ` na parede ${LETRAS[parede]}` }}. Aparece no 3D, no modo Móvel e no Ambiente.</p>
  </div>
</template>

<style scoped>
.cores {
  display: grid;
  gap: 6px;
}
.cores__rotulo {
  font-size: 13px;
  font-weight: 600;
}
.cores__paredes,
.cores__tintas {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.cores__parede {
  min-width: 30px;
  padding: 3px 8px;
  border: 1px solid var(--linha);
  border-radius: var(--raio);
  background: var(--superficie);
  color: var(--texto);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  transition: border-color var(--tempo) var(--curva), background var(--tempo) var(--curva);
}
.cores__parede:hover {
  border-color: var(--destaque);
}
.cores__parede[aria-pressed='true'] {
  background: var(--destaque);
  border-color: var(--destaque);
  color: var(--sobre-destaque);
}
.cores__tinta {
  width: 26px;
  height: 26px;
  border: 1px solid var(--linha);
  border-radius: 50%;
  cursor: pointer;
  transition: transform var(--tempo) var(--curva), box-shadow var(--tempo) var(--curva);
}
.cores__tinta--padrao {
  background: var(--montador-parede);
}
.cores__tinta:hover {
  transform: scale(1.1);
}
.cores__tinta[aria-pressed='true'] {
  box-shadow: 0 0 0 2px var(--superficie), 0 0 0 4px var(--destaque);
}
@media (prefers-reduced-motion: reduce) {
  .cores__parede,
  .cores__tinta {
    transition: none;
  }
}
</style>
