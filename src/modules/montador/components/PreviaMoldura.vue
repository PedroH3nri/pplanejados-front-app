<script setup>
// Prévia da frente com o modelo de moldura: as mesmas faces do 3D (molduraSolidos), vistas de frente
// um pouco de lado, com o rebaixo exagerado para o desenho aparecer em tamanho de cartão.
import { computed } from 'vue'
import { extZ, molduraSolidos } from '../nucleo/solidos.js'

const props = defineProps({
  modelo: { type: Object, required: true },
  largura: { type: Number, default: 450 },
  altura: { type: Number, default: 700 },
  rotulo: { type: String, default: '' },
})

const E = 18, RELEVO = 12, EXAGERO = 3, OBLIQUO = 0.5

/** Ponto 3D na tela: y para cima; só o relevo (de 12 mm para cima) ganha profundidade, exagerada. */
const fundo = (z) => Math.max(0, z - RELEVO) * EXAGERO * OBLIQUO
const tela = ([x, y, z]) => [x + fundo(z), props.altura - y - fundo(z)]

/** Faces da frente, do fundo para a frente, com o tom pela altura e pela inclinação. */
const faces = computed(() => {
  const solidos = molduraSolidos(0, props.largura, 0, props.altura, E, { modeloMoldura: props.modelo }, extZ)
  return solidos
    .flat()
    .filter((f) => f.length >= 3)
    .map((f) => {
      const zs = f.map((q) => q[2]), z = Math.max(...zs), plana = Math.max(...zs) - Math.min(...zs) < 0.01
      const meio = f.reduce((m, q) => [m[0] + q[0] / f.length, m[1] + q[1] / f.length], [0, 0])
      return { pts: f.map(tela).map((p) => p.join(',')).join(' '), z, plana, ordem: z + (plana ? 0.001 : 0) - meio[1] * 1e-6, alta: plana && z >= E - 0.01 }
    })
    .filter((f) => f.plana || f.z > 0.01)
    .sort((a, b) => a.ordem - b.ordem)
})
const caixa = computed(() => `-8 ${-fundo(E) - 8} ${props.largura + fundo(E) + 16} ${props.altura + fundo(E) + 16}`)
</script>

<template>
  <svg class="pm" :viewBox="caixa" role="img" :aria-label="rotulo || `Prévia da moldura ${modelo.nome || ''}`">
    <polygon v-for="(f, i) in faces" :key="i" :points="f.pts" :class="f.plana ? (f.alta ? 'pm__alta' : 'pm__funda') : 'pm__parede'" />
  </svg>
</template>

<style scoped>
.pm {
  display: block;
  width: 100%;
  height: 100%;
}
.pm polygon {
  stroke: var(--montador-linha, var(--linha));
  stroke-width: 1;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
}
.pm .pm__alta {
  fill: var(--cartao);
  stroke: var(--cartao);
}
.pm .pm__funda {
  fill: var(--superficie);
  stroke: var(--superficie);
}
.pm .pm__parede {
  fill: var(--linha);
}
</style>
