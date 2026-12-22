<script setup>
// Biblioteca lateral dos itens da casa (tecla B; / vai para a busca): busca sem acento, categorias em chips,
// miniaturas geradas no navegador, "Usados agora" e clique ou arraste até o lugar no 3D. Cada item entra pelo
// apoio dele (piso, bancada, parede, teto); o cooktop vira o recorte do tampo. Em "Trocar por outro item",
// o escolhido entra no lugar do item selecionado.
import { computed, nextTick, ref, watch } from 'vue'
import { buscarItens, CATEGORIAS, itemDoElemento, ITENS, varianteDe } from '../nucleo/biblioteca/catalogo.js'
import { miniatura } from '../nucleo/biblioteca/miniaturas.js'
import { useProjetoStore } from '../stores/projeto.js'
import BotaoMontador from './BotaoMontador.vue'

const store = useProjetoStore()
const busca = ref('')
const cat = ref('todos')
const campo = ref(null)
const fotos = ref({})

const trocando = computed(() => store.projeto.elementos.find((e) => e.id === store.itens.trocar) || null)
const itens = computed(() => buscarItens(busca.value, cat.value))
const grupos = computed(() => CATEGORIAS.map((c) => ({ ...c, itens: itens.value.filter((i) => i.cat === c.id) })).filter((g) => g.itens.length))
const recentes = computed(() => (busca.value || cat.value !== 'todos' ? [] : store.itens.recentes.map(([id, v]) => ({ it: ITENS.find((i) => i.id === id), v })).filter((r) => r.it)))
const chips = computed(() => [{ id: 'todos', nome: 'Todos', n: ITENS.length }, ...CATEGORIAS.map((c) => ({ ...c, n: ITENS.filter((i) => i.cat === c.id).length }))])

/** Medida da variante em cm. */
const cm = (el) => `${Math.round(el.L / 10)} × ${Math.round(el.A / 10)} × ${Math.round(el.P / 10)} cm`

/** Chave da miniatura do item na variante. */
const chave = (it, varId) => `${it.id}|${varianteDe(it, varId).id}`

/** Gera as miniaturas que faltam aos poucos, sem travar a tela (uma por quadro). */
function gerarFotos(lista) {
  const faltam = lista.filter(([it, v]) => !(chave(it, v) in fotos.value))
  const passo = () => {
    const prox = faltam.shift()
    if (!prox) return
    const [it, v] = prox
    fotos.value = { ...fotos.value, [chave(it, v)]: miniatura({ ...varianteDe(it, v).el, ...(varianteDe(it, v).embutida ? { embutida: true } : {}) }, it.apoio !== 'teto') }
    requestAnimationFrame(passo)
  }
  requestAnimationFrame(passo)
}

watch(() => [store.itens.aberta, itens.value, recentes.value], () => {
  if (store.itens.aberta) gerarFotos([...recentes.value.map((r) => [r.it, r.v]), ...itens.value.map((it) => [it])])
}, { immediate: true })

const nomeTrocando = computed(() => trocando.value && (trocando.value.nome || itemDoElemento(trocando.value)?.item.nome || 'item selecionado'))

watch(() => store.itens.trocar, () => {
  const c = trocando.value && itemDoElemento(trocando.value)?.item
  busca.value = ''
  if (c) cat.value = c.cat
}, { immediate: true })

/** Põe o item no ambiente (ou no lugar do que está sendo trocado). */
function usar(it, varId) {
  store.colocarItem(it.id, varianteDe(it, varId).id)
}

/** Começa a arrastar o item até o 3D. */
function arrastar(ev, it, varId) {
  ev.dataTransfer.setData('application/x-item-da-casa', `${it.id}|${varianteDe(it, varId).id}`)
  ev.dataTransfer.effectAllowed = 'copy'
}

/** Leva o foco para a busca (tecla /). */
async function focarBusca() {
  await nextTick()
  campo.value?.focus()
}

/** Limpa a busca e volta para todas as categorias. */
function limpar() {
  busca.value = ''
  cat.value = 'todos'
  focarBusca()
}

defineExpose({ focarBusca })
</script>

<template>
  <aside class="m-lateral bib" aria-label="Biblioteca de itens da casa">
    <div class="bib__cab">
      <div>
        <h2>Biblioteca</h2>
        <p class="m-nota">{{ trocando ? 'Escolha o item que entra no lugar do selecionado' : 'Clique para pôr no ambiente ou arraste até o lugar' }}</p>
      </div>
      <BotaoMontador icone invisivel aria-label="Fechar a biblioteca" title="Fechar (B)" @click="store.alternarItens(false)">
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M3.72 3.72a.75.75 0 0 1 1.06 0L8 6.94l3.22-3.22a.749.749 0 0 1 1.275.326.749.749 0 0 1-.215.734L9.06 8l3.22 3.22a.749.749 0 0 1-.326 1.275.749.749 0 0 1-.734-.215L8 9.06l-3.22 3.22a.751.751 0 0 1-1.042-.018.751.751 0 0 1-.018-1.042L6.94 8 3.72 4.78a.75.75 0 0 1 0-1.06Z" /></svg>
      </BotaoMontador>
    </div>
    <div v-if="trocando" class="bib__troca">
      <span>Trocando: <b>{{ nomeTrocando }}</b></span>
      <button type="button" class="bib__link" @click="store.alternarItens(true)">Cancelar troca</button>
    </div>
    <label class="bib__busca">
      <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M10.68 11.74a6 6 0 0 1-7.922-8.982 6 6 0 0 1 8.982 7.922l3.04 3.04a.749.749 0 0 1-.326 1.275.749.749 0 0 1-.734-.215ZM11.5 7a4.499 4.499 0 1 0-8.997 0A4.499 4.499 0 0 0 11.5 7Z" /></svg>
      <input ref="campo" v-model="busca" class="m-entrada" type="search" placeholder="Buscar: geladeira, cooktop, pendente…" aria-label="Buscar item" @keydown.esc.stop="busca ? (busca = '') : store.alternarItens(false)" />
      <kbd class="m-tecla">/</kbd>
    </label>
    <div class="bib__chips" role="tablist" aria-label="Categorias">
      <button v-for="c in chips" :key="c.id" type="button" role="tab" class="bib__chip" :aria-selected="cat === c.id" @click="cat = c.id">{{ c.nome }} <span>{{ c.n }}</span></button>
    </div>
    <div class="bib__lista">
      <template v-if="recentes.length">
        <h3 class="bib__grupo">Usados agora</h3>
        <div class="bib__recentes">
          <button v-for="r in recentes" :key="chave(r.it, r.v)" type="button" class="bib__card bib__card--mini" draggable="true" :title="`${r.it.nome}: ${varianteDe(r.it, r.v).nome}`" :aria-label="`${r.it.nome}: ${varianteDe(r.it, r.v).nome}`" @click="usar(r.it, r.v)" @dragstart="arrastar($event, r.it, r.v)">
            <img v-if="fotos[chave(r.it, r.v)]" :src="fotos[chave(r.it, r.v)]" alt="" />
            <span v-else class="bib__foto" />
          </button>
        </div>
      </template>
      <section v-for="g in grupos" :key="g.id">
        <h3 class="bib__grupo"><span>{{ g.nome }}</span><span>{{ g.itens.length }}</span></h3>
        <div class="bib__grade">
          <button v-for="it in g.itens" :key="it.id" type="button" class="bib__card" draggable="true" :title="it.apoio === 'tampo' ? `${it.nome}: entra como recorte no tampo` : it.nome" @click="usar(it)" @dragstart="arrastar($event, it)">
            <img v-if="fotos[chave(it)]" :src="fotos[chave(it)]" alt="" />
            <span v-else class="bib__foto" />
            <span class="bib__tx">
              <span class="bib__nome">{{ it.nome }}</span>
              <span class="bib__medida">{{ it.variantes.length > 1 ? `${it.variantes.length} modelos` : cm(it.variantes[0].el) }}</span>
            </span>
          </button>
        </div>
      </section>
      <div v-if="!grupos.length" class="bib__vazio">
        <p class="m-nota">Nenhum item com esse nome.</p>
        <BotaoMontador secundario pequeno @click="limpar">Limpar busca</BotaoMontador>
      </div>
    </div>
  </aside>
</template>

<style scoped>
.bib {
  width: var(--montador-lateral);
  flex: none;
  border-right: 1px solid var(--linha);
}
.bib__cab {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  padding: 12px 8px 8px 16px;
}
.bib__cab h2 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
}
.bib__troca {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  margin: 0 16px 8px;
  padding: 8px;
  border-radius: var(--raio);
  background: var(--destaque-suave);
  font-size: 12px;
}
.bib__link {
  border: 0;
  padding: 0;
  background: none;
  color: var(--destaque);
  font: inherit;
  cursor: pointer;
}
.bib__link:hover {
  text-decoration: underline;
}
.bib__busca {
  position: relative;
  display: flex;
  align-items: center;
  margin: 0 16px 8px;
}
.bib__busca svg {
  position: absolute;
  left: 8px;
  width: 16px;
  height: 16px;
  color: var(--texto-suave);
  pointer-events: none;
}
.bib__busca .m-entrada {
  width: 100%;
  padding-left: 32px;
  padding-right: 32px;
}
.bib__busca kbd {
  position: absolute;
  right: 8px;
}
.bib__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding: 0 16px 12px;
  border-bottom: 1px solid var(--linha);
}
.bib__chip {
  border: 1px solid var(--linha);
  border-radius: 999px;
  padding: 2px 10px;
  background: var(--cartao);
  color: var(--texto);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  transition: background var(--tempo) var(--curva), border-color var(--tempo) var(--curva), color var(--tempo) var(--curva);
}
.bib__chip:hover {
  background: var(--superficie);
}
.bib__chip:focus-visible {
  outline: none;
  box-shadow: 0 0 0 3px var(--anel-foco);
}
.bib__chip[aria-selected='true'] {
  border-color: var(--destaque);
  background: var(--destaque-suave);
  color: var(--destaque);
  font-weight: 600;
}
.bib__chip span {
  color: var(--texto-suave);
  font-weight: 400;
}
.bib__lista {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0 16px 16px;
}
.bib__grupo {
  display: flex;
  justify-content: space-between;
  margin: 12px 0 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--texto-suave);
}
.bib__grade {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.bib__recentes {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 4px;
}
.bib__card {
  display: flex;
  flex-direction: column;
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--linha);
  border-radius: var(--raio-cartao);
  background: var(--cartao);
  color: var(--texto);
  font: inherit;
  text-align: left;
  cursor: grab;
  transition: border-color var(--tempo) var(--curva), box-shadow var(--tempo) var(--curva), transform var(--tempo) var(--curva);
}
.bib__card:hover {
  border-color: var(--destaque);
  box-shadow: var(--sombra-cartao-hover);
  transform: translateY(-1px);
}
.bib__card:active {
  transform: translateY(0);
  cursor: grabbing;
}
.bib__card:focus-visible {
  outline: none;
  border-color: var(--destaque);
  box-shadow: 0 0 0 3px var(--anel-foco);
}
.bib__card--mini {
  width: 64px;
  flex: none;
}
.bib__card img,
.bib__foto {
  display: block;
  width: 100%;
  aspect-ratio: 1;
  object-fit: contain;
  background: var(--superficie);
  pointer-events: none;
}
.bib__tx {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 6px 8px 8px;
}
.bib__nome {
  font-size: 13px;
  font-weight: 600;
  line-height: 1.3;
}
.bib__medida {
  font-size: 12px;
  color: var(--texto-suave);
}
.bib__vazio {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 40px 8px;
  text-align: center;
}
@media (prefers-reduced-motion: reduce) {
  .bib__chip,
  .bib__card {
    transition: none;
  }
  .bib__card:hover {
    transform: none;
  }
}
</style>
