<script setup>
// Janela "Montar móvel" (tecla A): escreve o que quer ("balcão 120x82x56 com 2 portas e 3 gavetas"),
// confere o que o montador entendeu e a construção, vê a frente desenhada ao vivo e monta peça por peça.
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useProjetoStore, nomeElemento } from '../stores/projeto.js'
import { caixaDe } from '../nucleo/edicao.js'
import { pecasDoElemento } from '../nucleo/geometria.js'
import { nomeDoItem } from '../nucleo/interno.js'
import { BASES, interpretar, MODELOS, montarMovel, pedidoInicial } from '../nucleo/montarMovel.js'
import BotaoMontador from './BotaoMontador.vue'
import CampoMedida from './CampoMedida.vue'
import OpcoesBotoes from './OpcoesBotoes.vue'

const store = useProjetoStore()
const chapa = computed(() => store.projeto.elementos.find((o) => o.id === store.montarMovel.chapa) || null)
const texto = ref('')
const pedido = ref(pedidoInicial(chapa.value, 'balcao'))
const caixaTexto = ref(null)
const lido = computed(() => interpretar(texto.value))
const MEDIDAS = [['L', 'Largura'], ['A', 'Altura'], ['P', 'Profundidade']]
const CONTAS = [['portas', 'Portas', [[0, 'Sem'], [1, '1'], [2, '2'], ['vao', 'Uma por vão']]], ['gavetas', 'Gavetas', [0, 1, 2, 3, 4, 5].map((n) => [n, n ? String(n) : 'Sem'])], ['prateleiras', 'Prateleiras', [0, 1, 2, 3, 4, 5].map((n) => [n, n ? String(n) : 'Sem'])], ['divisorias', 'Divisórias', [0, 1, 2, 3].map((n) => [n, n ? String(n) : 'Sem'])]]

/** O que foi escrito manda: troca o tipo (com a construção típica dele) e por cima os campos citados. */
watch(() => lido.value.pedido, (p, antes) => {
  if (p.tipo && p.tipo !== antes?.tipo) pedido.value = pedidoInicial(chapa.value, p.tipo)
  if (!p.interno) delete pedido.value.interno
  Object.assign(pedido.value, p)
})

/** Escolher o tipo pelos botões aplica a construção típica, mantendo as medidas já digitadas no texto. */
function escolherTipo(tipo) {
  const p = lido.value.pedido
  pedido.value = { ...pedidoInicial(chapa.value, tipo), ...Object.fromEntries(['L', 'A', 'P', 'interno'].filter((k) => p[k]).map((k) => [k, p[k]])) }
}

const resultado = computed(() => montarMovel(store.projeto, chapa.value?.id, pedido.value))

/** Peças da caixa com interno vistas de frente, sem portas, para mostrar cabideiros e gavetas internas. */
const DESENHO_INTERNO = { lateral: 'chapa', basetampo: 'chapa', divisoria: 'chapa', prateleira: 'chapa', calco: 'chapa', batente: 'chapa', rodape: 'rodape', 'gav-frente': 'frente', 'tubo-cabide': 'tubo' }

/** Desenho de frente da caixa com interno (portas abertas). */
function frenteComInterno(cx, ids) {
  const topo = cx.A
  const ret = pecasDoElemento({ ...cx, n: 0 }).filter((p) => DESENHO_INTERNO[p.g]).map((p) => ({ x: p.x0, y: topo - p.y1, w: Math.max(4, p.x1 - p.x0), h: Math.max(4, p.y1 - p.y0), tipo: DESENHO_INTERNO[p.g] }))
  return { vb: `${-60} ${-60} ${cx.L + 120} ${cx.A + 120}`, ret, L: cx.L, A: cx.A, pecas: ids.length, interno: true }
}

/** Frente do móvel desenhada (vista de frente), só com as peças novas. */
const frente = computed(() => {
  const r = resultado.value
  if (r.erro) return null
  const cx = r.projeto.elementos.find((o) => r.ids.includes(o.id) && o.interno?.length)
  if (cx) return frenteComInterno(cx, r.ids)
  const els = r.projeto.elementos.filter((o) => r.ids.includes(o.id))
  const cs = els.map((o) => ({ o, c: caixaDe(o) }))
  const x0 = Math.min(...cs.map((k) => k.c.x0)), x1 = Math.max(...cs.map((k) => k.c.x1)), y0 = Math.min(...cs.map((k) => k.c.y0)), y1 = Math.max(...cs.map((k) => k.c.y1))
  const ordem = (k) => ({ fundo: 0, rodape: 2 }[k.o.papel] ?? (k.o.tipo === 'gavetas' || k.o.tipo === 'porta' ? 3 : 1))
  const ret = cs.filter(({ o }) => o.papel !== 'fundo').sort((a, b) => ordem(a) - ordem(b)).flatMap(({ o, c }) => {
    if (o.tipo === 'gavetas') {
      const h = (c.y1 - c.y0) / o.G
      return Array.from({ length: o.G }, (_, i) => ({ x: c.x0 + 2, y: y1 - (c.y0 + h * (i + 1)) + 1.5, w: c.x1 - c.x0 - 4, h: h - 3, tipo: 'frente', puxador: true }))
    }
    if (o.tipo === 'pes') return [[c.x0 + 30, c.x0 + 60], [c.x1 - 60, c.x1 - 30]].map(([a, b]) => ({ x: a, y: y1 - c.y1, w: b - a, h: c.y1 - c.y0, tipo: 'pe' }))
    return [{ x: c.x0, y: y1 - c.y1, w: Math.max(4, c.x1 - c.x0), h: Math.max(4, c.y1 - c.y0), tipo: o.tipo === 'porta' ? 'frente' : o.papel === 'rodape' ? 'rodape' : 'chapa', lado: o.cfgPortas?.[0]?.lado }]
  })
  return { vb: `${-60} ${-60} ${x1 - x0 + 120} ${y1 - y0 + 120}`, ret: ret.map((q) => ({ ...q, x: q.x - x0 })), L: x1 - x0, A: y1 - y0, pecas: els.length }
})

/** Monta e fecha. */
function montar() {
  if (resultado.value.erro) return
  store.aplicarMontagemDoMovel(resultado.value)
}

/** Enter monta (Shift+Enter quebra linha no texto); Esc fecha. */
function tecla(ev) {
  if (ev.key === 'Escape') store.fecharMontarMovel()
  else if (ev.key === 'Enter' && !ev.shiftKey && !ev.target.closest('button')) {
    ev.preventDefault()
    montar()
  }
}

onMounted(() => nextTick(() => caixaTexto.value?.focus()))
</script>

<template>
  <div class="m-veu" @pointerdown.self="store.fecharMontarMovel()" @keydown.stop="tecla">
    <div class="m-janela mm" role="dialog" aria-modal="true" aria-labelledby="mm-titulo">
      <header class="m-janela__cab">
        <div class="mm__titulo">
          <h2 id="mm-titulo">Montar móvel</h2>
          <span class="mm__nota">{{ chapa ? `A partir de ${nomeElemento(store.projeto, chapa)}: ela vira a lateral esquerda e o móvel nasce no lugar dela.` : 'O móvel nasce à direita do que já existe. Com uma chapa selecionada, ele nasce a partir dela.' }}</span>
        </div>
        <span class="mm__espaco" />
        <BotaoMontador icone invisivel aria-label="Fechar" title="Fechar (Esc)" @click="store.fecharMontarMovel()">
          <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M3.72 3.72a.75.75 0 0 1 1.06 0L8 6.94l3.22-3.22a.749.749 0 0 1 1.275.326.749.749 0 0 1-.215.734L9.06 8l3.22 3.22a.749.749 0 0 1-.326 1.275.749.749 0 0 1-.734-.215L8 9.06l-3.22 3.22a.751.751 0 0 1-1.042-.018.751.751 0 0 1-.018-1.042L6.94 8 3.72 4.78a.75.75 0 0 1 0-1.06Z" /></svg>
        </BotaoMontador>
      </header>

      <div class="mm__corpo">
        <section class="mm__coluna">
          <label class="mm__rotulo" for="mm-texto">O que você quer?</label>
          <textarea id="mm-texto" ref="caixaTexto" v-model="texto" class="m-entrada" rows="2" placeholder="Ex.: balcão de pia 120 x 82 x 56 com 2 portas e 3 gavetas" />
          <div class="mm__entendi" aria-live="polite">
            <span class="mm__nota">{{ lido.entendi.length ? 'Entendi:' : 'Escreva do seu jeito: tipo, medidas (cm ou mm), portas, gavetas, prateleiras, pés ou rodapé, e no guarda-roupa cabideiro, gaveteiro interno ou sapateira.' }}</span>
            <span v-for="t in lido.entendi" :key="t" class="mm__chip">{{ t }}</span>
          </div>

          <span class="mm__rotulo">Tipo</span>
          <OpcoesBotoes rotulo="Tipo" :opcoes="Object.entries(MODELOS).map(([k, m]) => [k, m.nome])" :model-value="pedido.tipo" @update:model-value="escolherTipo" />

          <div class="mm__medidas">
            <CampoMedida v-for="[k, t] in MEDIDAS" :key="k" :rotulo="t" :model-value="pedido[k]" :minimo="1" @update:model-value="pedido[k] = $event" @passo="(d, p) => (pedido[k] += d * p)" />
          </div>
          <span class="mm__nota">Medidas totais do móvel, com portas, estrutura e fundo: é o espaço que ele ocupa.</span>

          <div class="mm__grade">
            <template v-for="[k, t, ops] in CONTAS" :key="k">
              <span class="mm__rotulo">{{ t }}</span>
              <OpcoesBotoes :rotulo="t" :opcoes="ops" :model-value="pedido[k]" @update:model-value="pedido[k] = $event" />
            </template>
            <span class="mm__rotulo">Base</span>
            <OpcoesBotoes rotulo="Base" :opcoes="BASES" :model-value="pedido.base" @update:model-value="pedido.base = $event" />
            <span class="mm__rotulo">Fundo</span>
            <OpcoesBotoes rotulo="Fundo" :opcoes="[[true, 'HDF 3 mm'], [false, 'Sem fundo']]" :model-value="pedido.fundo" @update:model-value="pedido.fundo = $event" />
          </div>
        </section>

        <section class="mm__coluna mm__previa">
          <span class="mm__rotulo">{{ frente?.interno ? 'Como vai ficar (de frente, sem as portas)' : 'Como vai ficar (de frente)' }}</span>
          <svg v-if="frente" class="mm__desenho" :viewBox="frente.vb" role="img" :aria-label="`Frente do móvel, ${frente.L} por ${frente.A} mm`">
            <rect v-for="(r, i) in frente.ret" :key="i" :x="r.x" :y="r.y" :width="r.w" :height="r.h" :class="`mm__${r.tipo}`" />
            <template v-for="(r, i) in frente.ret" :key="`p${i}`">
              <line v-if="r.puxador" :x1="r.x + r.w * 0.35" :x2="r.x + r.w * 0.65" :y1="r.y + 40" :y2="r.y + 40" class="mm__puxador" />
              <line v-if="r.tipo === 'frente' && r.lado === 'esquerda'" :x1="r.x + r.w - 40" :x2="r.x + r.w - 40" :y1="r.y + r.h * 0.4" :y2="r.y + r.h * 0.6" class="mm__puxador" />
              <line v-if="r.tipo === 'frente' && r.lado === 'direita'" :x1="r.x + 40" :x2="r.x + 40" :y1="r.y + r.h * 0.4" :y2="r.y + r.h * 0.6" class="mm__puxador" />
            </template>
          </svg>
          <p v-else class="mm__erro" role="alert">{{ resultado.erro }}</p>
          <div v-if="frente" class="mm__resumo">
            <span><b>{{ pedido.L }} × {{ pedido.A }} × {{ pedido.P }}</b> mm</span>
            <span v-if="frente.interno">{{ pedido.interno.map(nomeDoItem).join(' · ') }}</span>
            <span v-else>{{ frente.pecas }} peças, chapas de 18 mm</span>
          </div>
          <span v-if="frente?.interno" class="mm__nota">Com interno o móvel nasce como uma caixa inteira, uma coluna por item; depois troque cada coluna no grupo Interno.</span>
          <span v-else class="mm__nota">Monta peça por peça: depois dá para empurrar/puxar (P), trocar portas e gavetas no "Montar no vão" e desfazer com Ctrl+Z.</span>
        </section>
      </div>

      <footer class="m-janela__pe">
        <span class="mm__nota mm__dica"><kbd class="m-tecla">Enter</kbd> monta · <kbd class="m-tecla">Esc</kbd> fecha</span>
        <BotaoMontador @click="store.fecharMontarMovel()">Cancelar</BotaoMontador>
        <BotaoMontador primario :disabled="!!resultado.erro" @click="montar">Montar móvel</BotaoMontador>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.mm {
  width: min(920px, 100%);
}
.mm__titulo {
  display: grid;
  gap: 2px;
}
.mm__espaco {
  flex: 1;
}
.mm__corpo {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  gap: 24px;
  padding: 0 16px 16px;
  overflow-y: auto;
}
.mm__coluna {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
.mm__rotulo {
  font-size: 13px;
  font-weight: 600;
}
.mm__nota {
  font-size: 12px;
  color: var(--texto-suave);
}
.mm__entendi {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-height: 24px;
  margin-bottom: 4px;
}
.mm__chip {
  font-size: 12px;
  line-height: 20px;
  padding: 0 8px;
  color: var(--destaque);
  background: var(--destaque-suave);
  border-radius: 999px;
  animation: mm-surgir var(--tempo) var(--curva) both;
}
.mm__medidas {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin: 4px 0;
}
.mm__grade {
  display: grid;
  grid-template-columns: 90px minmax(0, 1fr);
  gap: 8px 12px;
  align-items: center;
}
.mm__previa {
  padding: 12px;
  background: var(--montador-sutil);
  border: 1px solid var(--linha);
  border-radius: var(--raio);
}
.mm__desenho {
  width: 100%;
  height: 320px;
}
.mm__desenho rect {
  stroke: var(--montador-aresta);
  stroke-width: 4;
  vector-effect: non-scaling-stroke;
  transition: x var(--tempo) var(--curva), y var(--tempo) var(--curva), width var(--tempo) var(--curva), height var(--tempo) var(--curva);
}
.mm__chapa {
  fill: var(--montador-peca);
}
.mm__frente {
  fill: var(--montador-peca);
  fill-opacity: 0.75;
}
.mm__rodape {
  fill: var(--montador-aresta);
  fill-opacity: 0.4;
}
.mm__pe {
  fill: var(--texto);
}
.mm__tubo {
  fill: var(--texto-suave);
}
.mm__puxador {
  stroke: var(--texto);
  stroke-width: 2;
  vector-effect: non-scaling-stroke;
  stroke-linecap: round;
}
.mm__desenho rect,
.mm__puxador {
  stroke-width: 1;
}
.mm__resumo {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
.mm__erro {
  margin: 0;
  padding: 24px 0;
  color: var(--erro);
  font-size: 13px;
}
.mm__dica {
  margin-right: auto;
}
@keyframes mm-surgir {
  from {
    opacity: 0;
    transform: translateY(3px);
  }
}
@media (max-width: 760px) {
  .mm__corpo {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (prefers-reduced-motion: reduce) {
  .mm__chip {
    animation: none;
  }
  .mm__desenho rect {
    transition: none;
  }
}
</style>
