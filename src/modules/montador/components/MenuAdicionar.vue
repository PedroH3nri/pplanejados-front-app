<script setup>
// Menu "Adicionar elemento" em grupos: peça por peça (chapa, barra de metalon e pés), "Montar móvel"
// (tecla A, monta o móvel inteiro em chapas a partir do pedido) e a biblioteca de itens da casa (tecla B),
// com miniaturas, busca e categorias. A posição da chapa ou da barra muda depois, no grupo "Posição e movimento" do painel.
// Abrir este menu fecha qualquer outro menu da faixa (regra da store: um menu aberto por vez).
import { computed } from 'vue'
import { TIPOS } from '../nucleo/edicao.js'
import { useProjetoStore } from '../stores/projeto.js'
import BotaoMontador from './BotaoMontador.vue'

const emit = defineEmits(['adicionar', 'montar', 'modelo'])
const store = useProjetoStore()
const aberto = computed(() => store.menuAberto === 'adicionar')
const PECAS = ['painel', 'barra', 'pes']

/** Fecha o menu. */
const fechar = () => store.alternarMenu('adicionar', false)

/** Escolhe o tipo e fecha o menu. */
function escolher(tipo, extra) {
  emit('adicionar', tipo, extra)
  fechar()
}

/** Abre a biblioteca lateral dos itens da casa. */
function biblioteca() {
  fechar()
  store.alternarItens(true)
}
</script>

<template>
  <div class="adicionar">
    <BotaoMontador primario aria-label="Adicionar" title="Adicionar" :aria-expanded="aberto" @click="store.alternarMenu('adicionar')">
      <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M7.75 2a.75.75 0 0 1 .75.75V7h4.25a.75.75 0 0 1 0 1.5H8.5v4.25a.75.75 0 0 1-1.5 0V8.5H2.75a.75.75 0 0 1 0-1.5H7V2.75A.75.75 0 0 1 7.75 2Z" /></svg>
      <span class="faixa__rotulo-estreita">Adicionar</span>
      <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="m4.427 7.427 3.396 3.396a.25.25 0 0 0 .354 0l3.396-3.396A.25.25 0 0 0 11.396 7H4.604a.25.25 0 0 0-.177.427Z" /></svg>
    </BotaoMontador>
    <div v-if="aberto" class="m-menu adicionar__lista" role="menu">
      <p class="m-menu__titulo">Peça por peça</p>
      <button v-for="t in PECAS" :key="t" type="button" role="menuitem" class="m-acao" :title="TIPOS[t].desc" @click="escolher(t)">{{ TIPOS[t].nome }}</button>
      <hr class="m-menu__sep" />
      <button type="button" role="menuitem" class="m-acao" title="Escreva o que quer (balcão, aéreo, guarda-roupa...) e as medidas: o móvel sai montado em chapas" @click="fechar(); emit('montar')">
        <span class="m-acao__tx">Montar móvel…</span>
        <kbd class="m-tecla">A</kbd>
      </button>
      <button type="button" role="menuitem" class="m-acao" title="Modelo salvo que se reescala para a largura e a altura que você digitar" @click="fechar(); emit('modelo')">Inserir modelo…</button>
      <hr class="m-menu__sep" />
      <p class="m-menu__titulo">Itens da casa</p>
      <button type="button" role="menuitem" class="m-acao" title="Eletrodomésticos, cubas, luminárias, móveis soltos e decoração, com miniatura e busca" @click="biblioteca">
        <span class="m-acao__tx">Biblioteca de itens…</span>
        <kbd class="m-tecla">B</kbd>
      </button>
    </div>
  </div>
</template>

<style scoped>
.adicionar {
  position: relative;
}
.adicionar__lista {
  top: calc(100% + 4px);
  left: 0;
  width: 280px;
  max-height: 70vh;
  overflow-y: auto;
}
</style>
