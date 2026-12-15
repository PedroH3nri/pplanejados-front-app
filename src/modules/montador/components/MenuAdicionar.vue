<script setup>
// Menu "Adicionar elemento" em grupos: peça por peça (chapa, barra de metalon e pés), "Montar móvel"
// (tecla A, monta o móvel inteiro em chapas a partir do pedido) e os itens da casa separados por categoria,
// cada uma com um select de busca. A posição da chapa ou da barra muda depois, no grupo "Posição e movimento" do painel.
// Abrir este menu fecha qualquer outro menu da faixa (regra da store: um menu aberto por vez).
import { computed } from 'vue'
import { TIPOS } from '../nucleo/edicao.js'
import { CATEGORIAS_APARELHOS, MEDIDAS_PADRAO, NOMES_APARELHOS } from '../nucleo/aparelhos.js'
import { useProjetoStore } from '../stores/projeto.js'
import BotaoMontador from './BotaoMontador.vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'

const emit = defineEmits(['adicionar', 'montar', 'modelo'])
const store = useProjetoStore()
const aberto = computed(() => store.menuAberto === 'adicionar')
const PECAS = ['painel', 'barra', 'pes']
const CATEGORIAS = CATEGORIAS_APARELHOS.map((c) => ({ ...c, opcoes: c.itens.map((ap) => ({ valor: ap, rotulo: NOMES_APARELHOS[ap] })) }))

/** Fecha o menu. */
const fechar = () => store.alternarMenu('adicionar', false)

/** Escolhe o tipo e fecha o menu. */
function escolher(tipo, extra) {
  emit('adicionar', tipo, extra)
  fechar()
}

/** Adiciona o item da casa já com as medidas típicas dele. */
function aparelho(ap) {
  if (ap) escolher('aparelho', { ap, ...MEDIDAS_PADRAO[ap] })
}
</script>

<template>
  <div class="adicionar">
    <BotaoMontador primario :aria-expanded="aberto" @click="store.alternarMenu('adicionar')">
      <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M7.75 2a.75.75 0 0 1 .75.75V7h4.25a.75.75 0 0 1 0 1.5H8.5v4.25a.75.75 0 0 1-1.5 0V8.5H2.75a.75.75 0 0 1 0-1.5H7V2.75A.75.75 0 0 1 7.75 2Z" /></svg>
      Adicionar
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
      <div v-for="c in CATEGORIAS" :key="c.id" class="adicionar__categoria">
        <label :for="`adicionar-${c.id}`" class="m-menu__titulo">{{ c.nome }}</label>
        <SelectBusca :id="`adicionar-${c.id}`" :model-value="null" :opcoes="c.opcoes" :vazio="`Buscar ${c.opcoes.length} itens…`" @update:model-value="aparelho" />
      </div>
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
.adicionar__categoria {
  display: flex;
  flex-direction: column;
  padding: 0 8px 8px;
}
.adicionar__categoria .m-menu__titulo {
  padding-left: 8px;
  padding-right: 8px;
}
</style>
