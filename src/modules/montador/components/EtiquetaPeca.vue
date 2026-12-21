<script setup>
// Etiqueta térmica 100 × 50 mm da peça (protótipo v16): código, medidas, material, chapa de origem,
// lados com fita desenhados, usinagem e a miniatura do móvel com a peça no lugar.
// (Pedro, 21/12) com link, o QR entra à direita no lugar da miniatura e abre a peça no celular.
import { computed } from 'vue'
import { medidas } from '@/services/medidas'
import { qrDoTexto } from '../nucleo/qr.js'
import MiniPeca from './MiniPeca.vue'

const props = defineProps({ etiqueta: { type: Object, required: true }, pecas: { type: Array, required: true }, link: { type: String, default: '' } })
const peca = computed(() => props.pecas.find((p) => p.n === props.etiqueta.n))
const qr = computed(() => (props.link ? qrDoTexto(props.link) : null))
const LADOS = { t: [4, 4, 56, 4], r: [56, 4, 56, 30], b: [4, 30, 56, 30], l: [4, 4, 4, 30] }
</script>

<template>
  <article class="et" :class="{ 'et--qr': qr }" :aria-label="`Etiqueta ${etiqueta.cod}`">
    <div class="et__dados">
    <div class="et__topo">
      <b class="et__cod">{{ etiqueta.cod }}</b>
      <span class="et__nome"><b>{{ etiqueta.nome }}</b><span>{{ etiqueta.el_nome }}</span></span>
      <MiniPeca v-if="!qr" :pecas="pecas" :el="etiqueta.el" :id="etiqueta.id" :tamanho="40" />
    </div>
    <b class="et__medidas">{{ peca ? medidas(peca.c, peca.l, peca.esp) : `${etiqueta.medidas} mm` }}</b>
    <span class="et__linha">{{ etiqueta.material }}<template v-if="etiqueta.chapa"> · {{ etiqueta.chapa }}</template></span>
    <div class="et__fita">
      <svg viewBox="0 0 60 34" width="42" height="24" aria-hidden="true">
        <rect x="4" y="4" width="52" height="26" class="et__peca" />
        <line v-for="l in etiqueta.lados_fita" :key="l" :x1="LADOS[l][0]" :y1="LADOS[l][1]" :x2="LADOS[l][2]" :y2="LADOS[l][3]" class="et__lado" />
      </svg>
      <span class="et__linha">Fita: {{ etiqueta.fita }}</span>
    </div>
    <span v-if="etiqueta.usinagem" class="et__linha et__usinagem">{{ etiqueta.usinagem }}</span>
    </div>
    <div v-if="qr" class="et__qr">
      <svg :viewBox="`-1 -1 ${qr.tam + 2} ${qr.tam + 2}`" role="img" :aria-label="`QR code da peça ${etiqueta.cod}`" shape-rendering="crispEdges">
        <rect x="-1" y="-1" :width="qr.tam + 2" :height="qr.tam + 2" class="et__qr-fundo" />
        <path :d="qr.d" class="et__qr-mod" />
      </svg>
      <small>Escaneie para ver onde vai</small>
    </div>
  </article>
</template>

<style scoped>
.et.et--qr {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 32%;
  gap: 8px;
}
.et__dados {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  overflow: hidden;
}
.et__qr {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
}
.et__qr svg {
  width: 100%;
  height: auto;
}
.et__qr-fundo {
  fill: var(--cartao);
}
.et__qr-mod {
  fill: var(--texto);
}
.et__qr small {
  font-size: 9px;
  line-height: 1.15;
  text-align: center;
  color: var(--texto-suave);
}
.et {
  aspect-ratio: 2 / 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  overflow: hidden;
  font-size: 11px;
  color: var(--texto);
  background: var(--cartao);
  border: 1px dashed var(--texto-suave);
  border-radius: calc(var(--raio-cartao) / 2);
}
.et__topo {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}
.et__cod {
  font-size: 20px;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}
.et__nome {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.et__nome b {
  font-size: 12px;
}
.et__nome span,
.et__linha {
  color: var(--texto-suave);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.et__medidas {
  font-size: 14px;
  font-variant-numeric: tabular-nums;
}
.et__fita {
  display: flex;
  align-items: center;
  gap: 6px;
}
.et__peca {
  fill: none;
  stroke: var(--texto-suave);
  stroke-width: 1;
}
.et__lado {
  stroke: var(--montador-destaque);
  stroke-width: 4;
  stroke-linecap: round;
}
.et__usinagem {
  white-space: normal;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
}
</style>
