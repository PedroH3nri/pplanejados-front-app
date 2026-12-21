<script setup>
// Folhas para imprimir ou salvar em PDF pelo navegador (sem biblioteca nova): plano de corte em A4
// deitado, uma página por chapa e a lista no fim; etiquetas 100 × 50 mm; projeto do tampo de pedra.
// Imprime sempre no tema claro e volta ao tema da pessoa no fim.
import { medida, medidas } from '@/services/medidas'
import { computed, nextTick, onBeforeUnmount, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { linkDaPeca } from '@/modules/producao/services/producao'
import { useProjetoStore } from '../stores/projeto.js'
import { nomeGrupo } from '../nucleo/custo.js'
import { cod, fmt } from '../nucleo/producao.js'
import EtiquetaPeca from './EtiquetaPeca.vue'
import DesenhoTampo from './DesenhoTampo.vue'

const store = useProjetoStore()
const route = useRoute()
/** QR da etiqueta só quando o móvel veio de uma ordem de produção (a peça precisa de endereço no sistema). */
const linkDe = (n) => (route.query.ordem ? linkDaPeca(String(route.query.ordem), route.query.item, n) : '')
const tipo = computed(() => store.impressao.split(':')[0])
const calc = computed(() => store.calculo)
const saida = computed(() => store.saida)
const porNumero = computed(() => new Map(calc.value.pecas.map((p) => [p.n, p])))
const ORIGEM = { comprar: 'nova, comprar', retalho: 'retalho do estoque', chapa: 'inteira do estoque' }

const folhas = computed(() => calc.value.plano.flatMap((g) => {
  const chapas = [...g.chapas].sort((a, b) => b.L * b.A - a.L * a.A)
  return chapas.map((c, i) => ({ grupo: nomeGrupo(g), i, n: chapas.length, c, pecas: c.pos.map((q) => ({ ...q, p: porNumero.value.get(q.n) })) }))
}))
const pedido = computed(() => saida.value.marmoraria.find((pd) => pd.el === store.impressao.split(':')[1]))
const estilo = (c, q) => ({ left: `${100 * q.x / c.L}%`, top: `${100 * q.y / c.A}%`, width: `${100 * q.w / c.L}%`, height: `${100 * q.h / c.A}%` })

const html = document.documentElement
const temaAntes = html.dataset.theme
/** Volta ao tema da pessoa e fecha a impressão. */
function terminar() {
  if (temaAntes) html.dataset.theme = temaAntes
  store.impressao = null
}
onMounted(async () => {
  html.dataset.theme = 'light'
  window.addEventListener('afterprint', terminar, { once: true })
  await nextTick()
  window.print()
})
onBeforeUnmount(() => {
  window.removeEventListener('afterprint', terminar)
  if (temaAntes) html.dataset.theme = temaAntes
})
</script>

<template>
  <Teleport to="body">
    <div class="impressao">
      <template v-if="tipo === 'corte'">
        <section v-for="f in folhas" :key="`${f.grupo}-${f.i}`" class="impressao__folha">
          <header class="impressao__cabeca">
            <b>Plano de corte · {{ f.grupo }}</b>
            <span>Chapa {{ f.i + 1 }} de {{ f.n }}: {{ ORIGEM[f.c.origem] }} · {{ medidas(f.c.L, f.c.A) }}{{ f.c.local ? ` · ${f.c.local}` : '' }} · {{ Math.round(f.c.aprov * 100) }}% aproveitado · serra 4 mm, refilo 10 mm</span>
          </header>
          <div class="impressao__chapa" :style="{ aspectRatio: `${f.c.L} / ${f.c.A}` }">
            <div v-for="q in f.pecas" :key="q.n" class="impressao__peca" :style="estilo(f.c, q)">
              <b>{{ cod(q.n) }}</b><span>{{ medida(q.w) }} × {{ medida(q.h) }}</span>
            </div>
          </div>
          <table class="impressao__tabela">
            <tr v-for="q in f.pecas" :key="q.n"><td>{{ cod(q.n) }}</td><td>{{ q.p.nome }} · {{ q.p.el_nome }}</td><td>{{ medidas(q.p.c, q.p.l) }}</td><td>{{ q.p.fita_txt }}{{ q.p.girar ? '' : ' · veio no comprimento' }}</td></tr>
          </table>
        </section>
        <section class="impressao__folha">
          <header class="impressao__cabeca"><b>Lista de peças</b><span>{{ calc.pecas.length }} peças · {{ folhas.length }} chapas</span></header>
          <table class="impressao__tabela">
            <tr v-for="p in calc.pecas" :key="p.n"><td>{{ cod(p.n) }}</td><td>{{ p.nome }} · {{ p.el_nome }}</td><td>{{ medidas(p.c, p.l, p.esp) }}</td><td>{{ p.fita_txt }}</td></tr>
          </table>
        </section>
      </template>
      <template v-else-if="tipo === 'etiquetas'">
        <div v-for="e in saida.etiquetas" :key="e.n" class="impressao__etiqueta">
          <EtiquetaPeca :etiqueta="e" :pecas="store.pecas" :link="linkDe(e.n)" />
        </div>
      </template>
      <section v-else-if="pedido" class="impressao__folha">
        <header class="impressao__cabeca"><b>Projeto do tampo · {{ pedido.titulo }}</b><span>Para a marmoraria parceira</span></header>
        <DesenhoTampo :pedido="pedido" />
        <table class="impressao__tabela">
          <tr v-for="[k, v] in pedido.linhas" :key="k + v"><td>{{ k }}</td><td>{{ v }}</td></tr>
        </table>
        <ul><li v-for="n in pedido.notas" :key="n">{{ n }}</li></ul>
      </section>
    </div>
  </Teleport>
</template>

<style>
@page folha {
  size: A4 landscape;
  margin: 12mm;
}
@page etiqueta {
  size: 100mm 50mm;
  margin: 0;
}
@media screen {
  .impressao {
    display: none;
  }
}
@media print {
  body > *:not(.impressao) {
    display: none !important;
  }
  .impressao {
    color: var(--texto);
    background: var(--cartao);
    font-size: 11px;
  }
  .impressao__folha {
    page: folha;
    break-after: page;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .impressao__cabeca {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .impressao__cabeca b {
    font-size: 15px;
  }
  .impressao__chapa {
    position: relative;
    max-height: 120mm;
    border: 1px solid var(--texto);
    background: var(--superficie);
  }
  .impressao__peca {
    position: absolute;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    font-size: 9px;
    background: var(--cartao);
    border: 1px solid var(--texto);
  }
  .impressao__tabela {
    width: 100%;
    border-collapse: collapse;
  }
  .impressao__tabela td {
    padding: 3px 6px;
    border-bottom: 1px solid var(--texto-suave);
  }
  .impressao__etiqueta {
    page: etiqueta;
    break-after: page;
    width: 100mm;
    height: 50mm;
  }
  .impressao__folha:last-child,
  .impressao__etiqueta:last-child {
    break-after: auto;
  }
  .impressao__etiqueta > * {
    box-sizing: border-box;
    height: 100%;
    border: 0;
  }
}
</style>
