<script setup>
// Vista de frente do móvel com as cotas em cadeia (SVG), para a proposta impressa.
import { computed } from 'vue'
import { medida } from '@/services/medidas'

const props = defineProps({ vista: { type: Object, required: true } })

const quadro = computed(() => {
  const { limites: c, passo } = props.vista, m = passo * 2.7
  const w = c.x1 - c.x0 + m * 2, h = c.y1 - c.y0 + m * 2
  // o texto sai com o mesmo tamanho no papel em qualquer móvel
  return { vb: `${c.x0 - m} ${-c.y1 - m} ${w} ${h}`, fonte: Math.max(w / 62, h / 44) }
})
/** Número de cada trecho; o que não cabe sobe um andar, e o vizinho dele sobe mais um para não se cobrirem. */
function numeros(cortes, f) {
  const postos = []
  for (let i = 1; i < cortes.length; i++) {
    const texto = medida(cortes[i] - cortes[i - 1]), meia = texto.length * f * 0.31, meio = (cortes[i] + cortes[i - 1]) / 2
    let andar = cortes[i] - cortes[i - 1] > meia * 2 ? 0 : 1
    while (andar && postos.some((p) => p.andar === andar && Math.abs(p.meio - meio) < p.meia + meia)) andar++
    postos.push({ texto, meia, meio, andar })
  }
  return postos
}
/** Cadeias prontas: linha, riscos nas divisas e um número por trecho. */
const cotas = computed(() => props.vista.cotas.map(({ eixo, cortes, em }) => {
  const ponto = (v) => (eixo === 'x' ? { x: v, y: -em } : { x: em, y: -v }), f = quadro.value.fonte
  return {
    a: ponto(cortes[0]), b: ponto(cortes.at(-1)), marcas: cortes.map(ponto),
    trechos: numeros(cortes, f).map((t) => ({ ...ponto(t.meio), texto: t.texto, giro: eixo === 'x' ? 0 : -90, sobe: -f * (0.35 + t.andar) })),
  }
}))
</script>

<template>
  <svg class="vc" :viewBox="quadro.vb" role="img" :aria-label="`${vista.nome} com medidas`">
    <rect
      v-for="(r, i) in vista.rects"
      :key="i"
      :x="r.x0" :y="-r.y1" :width="r.x1 - r.x0" :height="r.y1 - r.y0"
      :class="`vc__${r.tipo}`"
      :style="r.cor ? { fill: r.cor } : null"
    />
    <g v-for="(c, i) in cotas" :key="`c${i}`">
      <line class="vc__cota" :x1="c.a.x" :y1="c.a.y" :x2="c.b.x" :y2="c.b.y" />
      <line v-for="(m, k) in c.marcas" :key="k" class="vc__risco" :x1="m.x - quadro.fonte * 0.4" :y1="m.y + quadro.fonte * 0.4" :x2="m.x + quadro.fonte * 0.4" :y2="m.y - quadro.fonte * 0.4" />
      <text
        v-for="(t, k) in c.trechos"
        :key="`t${k}`"
        :transform="`translate(${t.x} ${t.y}) rotate(${t.giro})`"
        :dy="t.sobe"
        :font-size="quadro.fonte"
      >{{ t.texto }}</text>
    </g>
  </svg>
</template>

<style scoped>
.vc { display: block; width: 100%; height: 100%; print-color-adjust: exact; }
.vc rect { fill: var(--cartao); stroke: var(--montador-medida); stroke-width: 0.8px; vector-effect: non-scaling-stroke; }
.vc__cota { stroke: var(--montador-medida); stroke-width: 0.8px; vector-effect: non-scaling-stroke; }
.vc__risco { stroke: var(--montador-medida); stroke-width: 1.4px; vector-effect: non-scaling-stroke; }
.vc text { fill: var(--montador-medida); font-family: var(--fonte-mono); font-weight: 600; text-anchor: middle; }
</style>
