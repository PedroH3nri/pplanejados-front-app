<script setup>
// Lateral direita (presa na borda, como a lateral de uma issue do GitHub): seleção e textura das peças.
import { computed, nextTick, ref, watch } from 'vue'
import { useProjetoStore } from '../stores/projeto.js'
import { emLinha, SEM_TEXTURA, TEXTURAS_PADRAO } from '../nucleo/catalogo.js'
import BotaoMontador from './BotaoMontador.vue'

const store = useProjetoStore()
const busca = ref('')
const aberto = ref(true)

/** Texturas que batem com a busca, agrupadas. */
const grupos = computed(() => {
  void store.catalogo
  const termo = busca.value.trim().toLowerCase()
  const lista = emLinha(TEXTURAS_PADRAO).filter((t) => !termo || `${t.nome} ${t.grupo}`.toLowerCase().includes(termo))
  return [...new Set(lista.map((t) => t.grupo))].map((g) => ({ nome: g, itens: lista.filter((t) => t.grupo === g) }))
})

/** Texturas usadas nas peças selecionadas que levam textura (ferragens e aparelhos não contam). */
const usadas = computed(() => {
  const conta = new Map()
  for (const p of store.pecas) if (store.selecao.includes(p.el) && !SEM_TEXTURA.has(p.g)) conta.set(p.tex || 'padrao', (conta.get(p.tex || 'padrao') || 0) + 1)
  return conta
})
/** Textura comum às peças selecionadas (null quando estão misturadas). */
const atual = computed(() => (usadas.value.size === 1 ? [...usadas.value.keys()][0] : null))
const textura = (id) => emLinha(TEXTURAS_PADRAO).find((t) => t.id === id) || TEXTURAS_PADRAO.find((t) => t.id === id)
const lista = ref(null)

/** Ao trocar a seleção ou a textura, rola a lista até a textura marcada. */
watch(() => [store.selecao.join(','), atual.value], () => nextTick(() => lista.value?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' })))

/** Quantas peças estão nos elementos selecionados. */
const nPecas = computed(() => store.pecas.filter((p) => store.selecao.includes(p.el)).length)

</script>

<template>
  <aside v-if="store.selecao.length && !aberto" class="m-lateral tex tex--fechado" aria-label="Texturas">
    <BotaoMontador icone invisivel aria-label="Abrir texturas" title="Abrir texturas" @click="aberto = true">
      <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M9.78 12.78a.75.75 0 0 1-1.06 0L4.47 8.53a.75.75 0 0 1 0-1.06l4.25-4.25a.751.751 0 0 1 1.06 1.06L6.06 8l3.72 3.72a.75.75 0 0 1 0 1.06Z" /></svg>
    </BotaoMontador>
  </aside>
  <aside v-else-if="store.selecao.length" class="m-lateral tex" aria-label="Texturas">
    <section class="tex__secao">
      <div class="tex__cab">
        <h2>Seleção</h2>
        <BotaoMontador icone invisivel pequeno aria-label="Recolher texturas" title="Recolher" @click="aberto = false">
          <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M6.22 3.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.751.751 0 0 1-1.06-1.06L9.94 8 6.22 4.28a.75.75 0 0 1 0-1.06Z" /></svg>
        </BotaoMontador>
      </div>
      <p class="tex__resumo">{{ store.selecao.length }} {{ store.selecao.length > 1 ? 'elementos' : 'elemento' }} · {{ nPecas }} {{ nPecas === 1 ? 'peça' : 'peças' }}</p>
      <p v-if="usadas.size" class="tex__atual">
        <template v-if="atual">
          <span class="tex__amostra" :style="{ '--base': textura(atual)?.base, '--veio': textura(atual)?.veio || textura(atual)?.base }" />
          <span>Textura: <b>{{ textura(atual)?.nome || 'Cinza padrão' }}</b></span>
        </template>
        <span v-else>Texturas misturadas: <b>{{ usadas.size }}</b> (marcadas na lista)</span>
      </p>
    </section>
    <section class="tex__secao tex__secao--lista">
      <div class="tex__cab"><h2>Textura</h2></div>
      <label class="tex__busca">
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M10.68 11.74a6 6 0 0 1-7.922-8.982 6 6 0 0 1 8.982 7.922l3.04 3.04a.749.749 0 0 1-.326 1.275.749.749 0 0 1-.734-.215ZM11.5 7a4.499 4.499 0 1 0-8.997 0A4.499 4.499 0 0 0 11.5 7Z" /></svg>
        <input v-model="busca" class="m-entrada" type="search" placeholder="Buscar textura" aria-label="Buscar textura" />
      </label>
      <div ref="lista" class="tex__lista">
        <section v-for="g in grupos" :key="g.nome">
          <h3 class="m-menu__titulo">{{ g.nome }}</h3>
          <button v-for="t in g.itens" :key="t.id" type="button" class="m-acao tex__item" :class="{ 'tex__item--parte': !atual && usadas.has(t.id) }" :aria-pressed="atual === t.id" @click="store.aplicarTextura(t.id)">
            <span class="tex__amostra" :style="{ '--base': t.base, '--veio': t.veio || t.base }" />
            <span class="m-acao__tx">{{ t.nome }}</span>
            <span v-if="!atual && usadas.has(t.id)" class="tex__conta">{{ usadas.get(t.id) }} {{ usadas.get(t.id) === 1 ? 'peça' : 'peças' }}</span>
            <svg v-if="atual === t.id" class="tex__marca" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M13.78 4.22a.75.75 0 0 1 0 1.06l-7.25 7.25a.75.75 0 0 1-1.06 0L2.22 9.28a.751.751 0 0 1 1.06-1.06L6 10.94l6.72-6.72a.75.75 0 0 1 1.06 0Z" /></svg>
          </button>
        </section>
        <p v-if="!grupos.length" class="m-nota tex__vazio">Nenhuma textura com esse nome.</p>
      </div>
      <p class="m-nota tex__info">A textura muda a aparência. O material entra no preço.</p>
    </section>
  </aside>
</template>

<style scoped>
.tex {
  width: var(--montador-lateral-dir);
  flex: none;
  border-left: 1px solid var(--linha);
}
.tex--fechado {
  width: 48px;
  align-items: center;
  padding-top: 8px;
}
.tex__secao {
  padding: 12px 16px;
  border-bottom: 1px solid var(--linha);
}
.tex__secao--lista {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  border-bottom: 0;
  padding-bottom: 0;
}
.tex__cab {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 28px;
}
.tex__cab h2 {
  margin: 0;
  font-size: 12px;
  font-weight: 600;
  color: var(--texto-suave);
}
.tex__resumo {
  margin: 0;
  font-size: 14px;
}
.tex__busca {
  position: relative;
  display: flex;
  align-items: center;
}
.tex__busca svg {
  position: absolute;
  left: 8px;
  width: 16px;
  height: 16px;
  color: var(--texto-suave);
  pointer-events: none;
}
.tex__busca .m-entrada {
  padding-left: 30px;
}
.tex__lista {
  flex: 1;
  min-height: 0;
  margin: 0 -16px;
  overflow-y: auto;
}
.tex__lista h3 {
  padding-top: 8px;
}
.tex__amostra {
  flex: none;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: repeating-linear-gradient(170deg, var(--base) 0 5px, var(--veio) 5px 7px);
  box-shadow: inset 0 0 0 1px rgb(31 35 40 / 15%);
}
.tex__marca {
  color: var(--destaque) !important;
}
.tex__item {
  position: relative;
}
.tex__item[aria-pressed='true'],
.tex__item--parte {
  color: var(--destaque);
  background: var(--destaque-suave) !important;
  box-shadow: inset 0 0 0 1px var(--destaque-suave-forte);
}
.tex__item[aria-pressed='true']::before,
.tex__item--parte::before {
  content: '';
  position: absolute;
  left: -8px;
  top: 6px;
  bottom: 6px;
  width: 4px;
  border-radius: var(--raio);
  background: var(--destaque);
  animation: tex-marcar var(--tempo) var(--curva) both;
}
.tex__item--parte::before {
  opacity: 0.5;
}
.tex__item[aria-pressed='true'] .tex__amostra,
.tex__item--parte .tex__amostra {
  box-shadow: 0 0 0 2px var(--cartao), 0 0 0 3px var(--destaque);
}
.tex__conta {
  font-size: 12px;
  color: var(--texto-suave);
}
.tex__atual {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 6px 0 0;
  font-size: 13px;
  color: var(--texto-suave);
}
.tex__atual b {
  color: var(--texto);
}
@keyframes tex-marcar {
  from {
    transform: scaleY(0);
  }
}
@media (prefers-reduced-motion: reduce) {
  .tex__item[aria-pressed='true']::before,
  .tex__item--parte::before {
    animation: none;
  }
}
.tex__vazio {
  padding: 8px 16px;
}
.tex__info {
  padding: 8px 0 12px;
  border-top: 1px solid var(--linha);
}
</style>
