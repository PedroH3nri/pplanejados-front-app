<script setup>
// Pedido do cliente no menu Ambiente. Onde o cômodo aceita pedido livre (quarto de casal), o texto
// do jeito que o cliente falou vira itens (sem IA), cada um "Precisa ter" ou "Se couber"; os itens
// que o motor já monta (cama, TV...) também saem da lista (pedido.sem) e o motor gera sem eles.
// As perguntas do cômodo seguem abaixo. Sem resposta, vale o padrão das rodadas.
import { computed, ref, watch } from 'vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import BotaoMontador from './BotaoMontador.vue'
import { useProjetoStore } from '../stores/projeto.js'
import { PADRAO_DO_MOTOR, PERGUNTAS_DO_MOTOR } from '../nucleo/motor/pedido.js'
import { DEPENDE, ITENS_LIVRES, ITENS_PADRAO, lerPedidoLivre, pedidoDoTexto, semDependentes } from '../nucleo/motor/pedidoLivre.js'

defineProps({ emModal: { type: Boolean, default: false } })
const store = useProjetoStore()
const tipo = computed(() => store.ambiente.tipo)
const pedido = computed(() => store.ambiente.pedido || {})
// quarto de casal: texto livre e itens a mais; nos outros cômodos, só a lista do que o motor já monta
const catalogo = computed(() => ITENS_LIVRES[tipo.value] || ITENS_PADRAO[tipo.value] || [])
const livre = computed(() => !!ITENS_LIVRES[tipo.value])
const comLista = computed(() => catalogo.value.length > 0)
const sem = computed(() => new Set(pedido.value.sem || []))
// no pedido livre a mesa é um item da lista, não uma pergunta; item tirado não tem pergunta; com beliche, a bicama não se pergunta
const perguntas = computed(() => (PERGUNTAS_DO_MOTOR[tipo.value] || []).filter((q) => !(livre.value && q.id === 'mesa') && !sem.value.has(q.id) && !((q.id === 'bicama' || q.id === 'beliche') && sem.value.has('cama')) && !(q.id === 'bicama' && pedido.value.beliche) && !(q.id === 'mesaFormato' && sem.value.has('mesa')) && !(q.id === 'guardaFormato' && sem.value.has('guarda_roupa')) && !(q.id === 'portaCanto' && (pedido.value.guardaFormato !== 'L' || sem.value.has('guarda_roupa'))) && !(q.id === 'tvFormato' && sem.value.has('tv'))))
const padrao = computed(() => PADRAO_DO_MOTOR[tipo.value] || '')

const texto = ref(pedido.value.texto || '')
watch(() => store.ambiente.pedido?.texto, (t) => { texto.value = t || '' })

const lido = computed(() => lerPedidoLivre(pedido.value.texto || ''))
const itens = computed(() => catalogo.value
  .filter((i) => (i.sempre && !sem.value.has(i.id)) || pedido.value.itens?.[i.id])
  .map((i) => ({ ...i, detalhe: lido.value.detalhes[i.id] || i.detalhe, peso: pedido.value.itens?.[i.id] || 'obrigatoria' })))
const faltam = computed(() => catalogo.value.filter((i) => (i.sempre ? sem.value.has(i.id) : !pedido.value.itens?.[i.id])).map((i) => ({ valor: i.id, rotulo: i.rotulo })))
const adicionar = ref(null)

/** Grava o pedido no ambiente (vazio sai do ambiente). */
const gravar = (novo) => store.atualizarAmbiente({ pedido: Object.keys(novo).length ? novo : undefined })

/** Lê o texto e troca os itens pelo que foi entendido (mantém a prioridade dos que já estavam). */
function entender() {
  gravar(pedidoDoTexto(tipo.value, texto.value, pedido.value))
}

/** Muda um item entre "Precisa ter" e "Se couber". */
function pesar(id, peso) {
  gravar({ ...pedido.value, itens: { ...pedido.value.itens, [id]: peso } })
}

const ehPadrao = (id) => catalogo.value.some((i) => i.id === id && i.sempre)

/** Pedido com a lista "sem" trocada (vazia sai do pedido). */
function comSem(novo, lista) {
  if (lista.length) novo.sem = lista
  else delete novo.sem
  return novo
}

/**
 * Tira um item do pedido. Item que o motor já monta (cama, TV...) vai para a lista "sem" e o motor
 * gera sem ele; sem cama, saem também os criados e o banco. Sem mesa na lista, o quarto fica sem mesa.
 */
function tirar(id) {
  const novo = { ...pedido.value, itens: { ...pedido.value.itens } }
  const dependentes = Object.keys(DEPENDE).filter((d) => DEPENDE[d] === id)
  for (const d of [id, ...dependentes]) delete novo.itens[d]
  if (id === 'mesa') { novo.mesa = false; delete novo.mesa_largura }
  if (ehPadrao(id)) { delete novo[id]; comSem(novo, semDependentes([...sem.value, id])) }
  gravar(novo)
}

/** Volta um item ao pedido; item padrão sai da lista "sem" (criados e banco trazem a cama de volta). */
watch(adicionar, (id) => {
  if (!id) return
  const novo = { ...pedido.value, itens: { ...pedido.value.itens } }
  if (ehPadrao(id)) comSem(novo, [...sem.value].filter((x) => x !== id && x !== DEPENDE[id]))
  else {
    novo.itens[id] = 'obrigatoria'
    if (DEPENDE[id]) comSem(novo, [...sem.value].filter((x) => x !== DEPENDE[id]))
  }
  if (id === 'mesa') delete novo.mesa
  gravar(novo)
  adicionar.value = null
})

/** Valor escolhido (ou o padrão, quando não respondida). */
const valor = (q) => (q.id in pedido.value ? pedido.value[q.id] : q.padrao)

/** Responde uma pergunta; voltar ao padrão tira a resposta do pedido. */
function responder(q, v) {
  const novo = { ...pedido.value }
  if (v === q.padrao) delete novo[q.id]
  else novo[q.id] = v
  gravar(novo)
}
</script>

<template>
  <section v-if="comLista || perguntas.length || padrao" class="ped" :aria-labelledby="emModal ? undefined : 'ped-titulo'" aria-label="Pedido do cliente">
    <span v-if="!emModal" id="ped-titulo" class="m-rotulo">Pedido do cliente</span>

    <template v-if="livre">
      <label class="m-nota" for="ped-texto">Escreva do jeito que o cliente falou. O que ficar de fora, o motor decide pelo padrão do estilo.</label>
      <textarea
        id="ped-texto"
        v-model="texto"
        class="m-entrada ped__texto"
        rows="4"
        maxlength="600"
        placeholder="Ex.: cama king, TV de 65 na frente da cama, penteadeira com espelho e uma poltrona de leitura perto da janela."
      />
      <BotaoMontador :disabled="!texto.trim()" @click="entender">Entender o pedido</BotaoMontador>
    </template>

    <template v-if="comLista">
      <span class="ped__rotulo">{{ livre ? 'O que entendi' : 'O que o motor monta' }}</span>
      <ul class="ped__itens">
        <li v-for="it in itens" :key="it.id" class="ped__item">
          <div class="ped__item-topo">
            <strong>{{ it.rotulo }}</strong>
            <span class="ped__selo" :class="{ 'ped__selo--novo': it.novo }">{{ it.novo ? 'Novo no motor' : 'Já monta' }}</span>
            <button type="button" class="ped__tirar" :aria-label="`Tirar ${it.rotulo} do pedido`" @click="tirar(it.id)">✕</button>
          </div>
          <span class="m-nota">{{ it.detalhe }}</span>
          <div v-if="!it.sempre && !it.acabamento" class="ped__ops" role="radiogroup" :aria-label="`Prioridade de ${it.rotulo}`">
            <button type="button" role="radio" class="ped__op" :aria-checked="it.peso === 'obrigatoria'" @click="pesar(it.id, 'obrigatoria')">Precisa ter</button>
            <button type="button" role="radio" class="ped__op" :aria-checked="it.peso === 'se_couber'" @click="pesar(it.id, 'se_couber')">Se couber</button>
          </div>
        </li>
      </ul>

      <div v-if="livre && lido.duvida.length" class="ped__duvida" role="note">
        <span class="ped__rotulo">Não entendi</span>
        <p v-for="d in lido.duvida" :key="d" class="m-nota">“{{ d }}”. Escolha em “Adicionar item” ou reescreva com outras palavras.</p>
      </div>

      <div v-if="faltam.length" class="ped__perg">
        <label class="ped__rotulo" for="ped-adicionar">Adicionar item</label>
        <SelectBusca id="ped-adicionar" v-model="adicionar" :opcoes="faltam" vazio="Escolha um item" />
      </div>
      <p class="m-nota">Tire na ✕ o que o cliente não quer, até o que o motor já monta: ele gera sem o item.{{ livre ? ' Se não couber tudo, cede primeiro o “Se couber” e avisa no resultado o que ficou de fora.' : '' }}</p>
    </template>

    <div v-for="q in perguntas" :key="q.id" class="ped__perg">
      <span :id="`ped-${q.id}`" class="ped__rotulo">{{ q.rotulo }}</span>
      <div class="ped__ops" role="radiogroup" :aria-labelledby="`ped-${q.id}`">
        <button
          v-for="[v, r] in q.opcoes"
          :key="String(v)"
          type="button"
          role="radio"
          class="ped__op"
          :aria-checked="valor(q) === v"
          @click="responder(q, v)"
        >
          {{ r }}
        </button>
      </div>
      <span v-if="q.dica" class="m-nota">{{ q.dica }}</span>
    </div>
    <p v-if="padrao" class="m-nota">{{ perguntas.length || comLista ? 'E sempre: ' : 'O gerador já faz: ' }}{{ padrao }}</p>
  </section>
</template>

<style scoped>
.ped {
  display: grid;
  gap: 16px;
}
.ped__perg {
  display: grid;
  gap: 4px;
}
.ped__rotulo {
  font-size: 12px;
  color: var(--texto-suave);
}
.ped__texto {
  min-height: 96px;
}
.ped__itens {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.ped__item {
  display: grid;
  gap: 4px;
  padding: 8px 10px;
  border: 1px solid var(--linha);
  border-radius: var(--raio);
  background: var(--cartao);
}
.ped__item-topo {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}
.ped__selo {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: var(--raio-pequeno);
  color: var(--ok);
  background: var(--ok-suave);
}
.ped__selo--novo {
  color: var(--destaque);
  background: var(--destaque-suave);
}
.ped__tirar {
  margin-left: auto;
  font: inherit;
  font-size: 12px;
  line-height: 1;
  color: var(--texto-suave);
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--raio);
  padding: 4px 6px;
  cursor: pointer;
  transition: color var(--tempo) ease, background-color var(--tempo) ease;
}
.ped__tirar:hover {
  color: var(--erro);
  background: var(--erro-suave);
}
.ped__tirar:focus-visible {
  outline: 2px solid var(--destaque);
  outline-offset: -2px;
}
.ped__duvida {
  display: grid;
  gap: 4px;
  padding: 8px 10px;
  border-radius: var(--raio);
  background: var(--alerta-suave);
}
.ped__ops {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.ped__op {
  font: inherit;
  font-size: 13px;
  color: var(--texto);
  background: transparent;
  border: 1px solid var(--linha);
  border-radius: var(--raio);
  padding: 4px 10px;
  cursor: pointer;
  transition: border-color var(--tempo) ease, background-color var(--tempo) ease;
}
.ped__op:hover {
  background: var(--montador-hover);
}
.ped__op:focus-visible {
  outline: 2px solid var(--destaque);
  outline-offset: -2px;
}
.ped__op[aria-checked='true'] {
  border-color: var(--destaque);
  background: var(--destaque-suave);
}
@media (prefers-reduced-motion: reduce) {
  .ped__op,
  .ped__tirar {
    transition: none;
  }
}
</style>
