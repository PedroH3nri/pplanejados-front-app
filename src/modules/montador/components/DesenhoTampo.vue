<script setup>
// Projeto do tampo de pedra para a marmoraria (protótipo v22): vista de cima com parede, rodabanca,
// saia, recortes e cotas em mm. Rótulos em HTML por cima do SVG para o texto não deformar.
import { computed } from 'vue'
import { desenhoTampo } from '../nucleo/desenhos.js'

const props = defineProps({ pedido: { type: Object, required: true } })
const d = computed(() => desenhoTampo(props.pedido))
const hachura = `hach-${props.pedido.el}`
</script>

<template>
  <figure class="dt" :style="{ aspectRatio: d.proporcao }" :aria-label="`Desenho técnico: ${pedido.titulo}`">
    <svg :viewBox="d.vb" aria-hidden="true">
      <defs>
        <pattern :id="hachura" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="16" height="16" class="dt__fundo-hach" />
          <line x1="0" y1="0" x2="0" y2="16" class="dt__linha-hach" />
        </pattern>
      </defs>
      <rect v-for="(r, i) in d.rects" :key="`r${i}`" :x="r.x" :y="r.y" :width="r.w" :height="r.h" :rx="r.rx || 0" :class="`dt__${r.tipo}`" :fill="r.tipo === 'hachura' ? `url(#${hachura})` : undefined" />
      <line v-for="(l, i) in d.linhas" :key="`l${i}`" :x1="l.x1" :y1="l.y1" :x2="l.x2" :y2="l.y2" :class="`dt__${l.tipo}`" />
    </svg>
    <span v-for="(t, i) in d.rotulos" :key="`t${i}`" class="dt__rotulo" :class="t.tipo.split(' ').map((c) => `dt__rotulo--${c}`)" :style="t.estilo">{{ t.texto }}</span>
  </figure>
</template>

<style scoped>
.dt {
  position: relative;
  margin: 0 auto;
  width: 100%;
  max-width: 860px;
  background: var(--color-bg);
  border: 1px solid var(--montador-linha);
  border-radius: var(--radius);
}
.dt svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.dt__pedra {
  fill: var(--color-surface);
  stroke: var(--color-text);
  stroke-width: 4;
}
.dt__hachura {
  stroke: var(--color-text);
  stroke-width: 2;
}
.dt__fundo-hach {
  fill: var(--color-surface);
}
.dt__linha-hach {
  stroke: var(--color-muted);
  stroke-width: 3;
}
.dt__recorte {
  fill: var(--color-bg);
  stroke: var(--color-text);
  stroke-width: 3;
}
.dt__cota {
  stroke: var(--montador-destaque);
  stroke-width: 2;
}
.dt__aux {
  stroke: var(--color-muted);
  stroke-width: 2;
  stroke-dasharray: 8 6;
}
.dt__parede {
  stroke: var(--color-muted);
  stroke-width: 8;
}
.dt__rotulo {
  position: absolute;
  transform: translate(-50%, -100%);
  padding: 0 3px;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  color: var(--montador-destaque);
  background: var(--color-bg);
}
.dt__rotulo--vertical {
  transform: translate(0, -50%);
}
.dt__rotulo--nota,
.dt__rotulo--recorte {
  color: var(--color-muted);
}
</style>
