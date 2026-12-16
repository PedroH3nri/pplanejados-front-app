<script setup>
// Cor das paredes no editor da planta: uma tinta para todas ou uma própria na parede escolhida.
import { computed } from 'vue'
import { usePlantaStore } from '../stores/planta.js'
import { CORES_PAREDE } from '../nucleo/paredes3d.js'
import { LETRAS } from '../nucleo/planta.js'

const props = defineProps({ parede: { type: [Number, String], default: 'todas' } })
const pl = usePlantaStore()
const todas = computed(() => props.parede === 'todas')
const propria = computed(() => (todas.value ? '' : pl.planta.coresParede?.[props.parede] || ''))
const atual = computed(() => (todas.value ? pl.planta.corParede || '' : propria.value || pl.planta.corParede || ''))
const nomeDa = (hex) => CORES_PAREDE.find(([h]) => h === hex)?.[1] || 'Padrão'
const nota = computed(() => {
  if (todas.value) return `${nomeDa(atual.value)} em todas as paredes. Trocar aqui tira as cores próprias de cada parede.`
  return propria.value ? `${nomeDa(propria.value)} só na parede ${LETRAS[props.parede]}.` : `Segue a cor de todas (${nomeDa(atual.value)}).`
})

/** Pinta todas as paredes (limpa as próprias) ou só a escolhida ('' volta à cor de todas). */
function pintar(cor) {
  pl.mudar((p) => {
    if (todas.value) {
      p.corParede = cor || undefined
      delete p.coresParede
      return
    }
    const cores = { ...(p.coresParede || {}) }
    if (cor) cores[props.parede] = cor
    else delete cores[props.parede]
    p.coresParede = cores
  })
}
</script>

<template>
  <div class="cores">
    <div class="cores__tintas" role="group" :aria-label="todas ? 'Cor de todas as paredes' : `Cor da parede ${LETRAS[parede]}`">
      <button v-for="[hex, nome] in CORES_PAREDE" :key="nome" type="button" class="cores__tinta" :class="{ 'cores__tinta--padrao': !hex }" :style="hex ? { background: hex } : null" :aria-pressed="(todas ? atual : propria) === hex" :title="!todas && !hex ? 'Seguir a cor de todas' : nome" :aria-label="!todas && !hex ? 'Seguir a cor de todas' : nome" @click="pintar(hex)" />
    </div>
    <p class="m-nota">{{ nota }} Aparece no 3D e na folha da proposta.</p>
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
