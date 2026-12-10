<script setup>
// Menu "Adicionar elemento" em grupos: peça por peça (chapa, barra de metalon e pés), "Montar móvel"
// (tecla A, monta o móvel inteiro em chapas a partir do pedido) e a lista de eletrodomésticos (com a cuba da pia). A posição da chapa ou da barra muda depois,
// no grupo "Posição e movimento" do painel.
import { ref } from 'vue'
import { TIPOS } from '../nucleo/edicao.js'
import { MEDIDAS_PADRAO, NOMES_APARELHOS } from '../nucleo/aparelhos.js'
import BotaoMontador from './BotaoMontador.vue'

const emit = defineEmits(['adicionar', 'montar', 'modelo'])
const aberto = ref(false)
const aparelhos = ref(false)
const PECAS = ['painel', 'barra', 'pes']
const PIA = ['cuba', 'cubadupla']
const CASA = Object.keys(NOMES_APARELHOS).filter((k) => !PIA.includes(k))

/** Escolhe o tipo e fecha o menu. */
function escolher(tipo, extra) {
  emit('adicionar', tipo, extra)
  aberto.value = false
  aparelhos.value = false
}

/** Adiciona o eletrodoméstico já com as medidas típicas dele. */
const aparelho = (ap) => escolher('aparelho', { ap, ...MEDIDAS_PADRAO[ap] })
</script>

<template>
  <div class="adicionar">
    <BotaoMontador primario :aria-expanded="aberto" @click="aberto = !aberto">
      <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M7.75 2a.75.75 0 0 1 .75.75V7h4.25a.75.75 0 0 1 0 1.5H8.5v4.25a.75.75 0 0 1-1.5 0V8.5H2.75a.75.75 0 0 1 0-1.5H7V2.75A.75.75 0 0 1 7.75 2Z" /></svg>
      Adicionar
      <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="m4.427 7.427 3.396 3.396a.25.25 0 0 0 .354 0l3.396-3.396A.25.25 0 0 0 11.396 7H4.604a.25.25 0 0 0-.177.427Z" /></svg>
    </BotaoMontador>
    <div v-if="aberto" class="m-menu adicionar__lista" role="menu">
      <p class="m-menu__titulo">Peça por peça</p>
      <button v-for="t in PECAS" :key="t" type="button" role="menuitem" class="m-acao" :title="TIPOS[t].desc" @click="escolher(t)">{{ TIPOS[t].nome }}</button>
      <hr class="m-menu__sep" />
      <button type="button" role="menuitem" class="m-acao" title="Escreva o que quer (balcão, aéreo, guarda-roupa...) e as medidas: o móvel sai montado em chapas" @click="aberto = false; emit('montar')">
        <span class="m-acao__tx">Montar móvel…</span>
        <kbd class="m-tecla">A</kbd>
      </button>
      <button type="button" role="menuitem" class="m-acao" title="Modelo salvo que se reescala para a largura e a altura que você digitar" @click="aberto = false; emit('modelo')">Inserir modelo…</button>
      <hr class="m-menu__sep" />
      <p class="m-menu__titulo">Eletrodomésticos</p>
      <button v-for="ap in PIA" :key="ap" type="button" role="menuitem" class="m-acao" @click="aparelho(ap)">{{ NOMES_APARELHOS[ap] }}</button>
      <button type="button" role="menuitem" class="m-acao" :aria-expanded="aparelhos" @click="aparelhos = !aparelhos">
        <span class="m-acao__tx">Outros aparelhos e objetos</span>
        <svg class="adicionar__seta" :class="{ 'adicionar__seta--aberta': aparelhos }" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M12.78 5.22a.749.749 0 0 1 0 1.06l-4.25 4.25a.749.749 0 0 1-1.06 0L3.22 6.28a.749.749 0 1 1 1.06-1.06L8 8.939l3.72-3.719a.749.749 0 0 1 1.06 0Z" /></svg>
      </button>
      <div v-if="aparelhos" class="adicionar__sub">
        <button v-for="ap in CASA" :key="ap" type="button" role="menuitem" class="m-acao" @click="aparelho(ap)">{{ NOMES_APARELHOS[ap] }}</button>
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
  width: 260px;
  max-height: 70vh;
  overflow-y: auto;
}
.adicionar__sub {
  padding-left: 12px;
}
.adicionar__seta {
  transition: transform var(--tempo) var(--curva);
}
.adicionar__seta--aberta {
  transform: rotate(180deg);
}
@media (prefers-reduced-motion: reduce) {
  .adicionar__seta {
    transition: none;
  }
}
</style>
