<script setup>
// Menu "Adicionar elemento" em grupos: peça por peça (chapa e barra de metalon), atalhos prontos
// e a lista de eletrodomésticos (com a cuba da pia). A posição da chapa ou da barra muda depois,
// no grupo "Posição e movimento" do painel.
import { ref } from 'vue'
import { TIPOS } from '../nucleo/edicao.js'
import { MEDIDAS_PADRAO, NOMES_APARELHOS } from '../nucleo/aparelhos.js'
import BotaoMontador from './BotaoMontador.vue'

const emit = defineEmits(['adicionar'])
const aberto = ref(false)
const aparelhos = ref(false)
const PECAS = ['painel', 'barra']
const PRONTOS = ['caixa', 'gaveteiro', 'nicho', 'pes']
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
    <BotaoMontador primario :aria-expanded="aberto" @click="aberto = !aberto">+ Adicionar elemento</BotaoMontador>
    <div v-if="aberto" class="adicionar__lista" role="menu">
      <p class="adicionar__grupo">Peça por peça</p>
      <button v-for="t in PECAS" :key="t" type="button" role="menuitem" :title="TIPOS[t].desc" @click="escolher(t)">{{ TIPOS[t].nome }}</button>
      <p class="adicionar__grupo">Atalhos prontos</p>
      <button v-for="t in PRONTOS" :key="t" type="button" role="menuitem" :title="TIPOS[t].desc" @click="escolher(t)">{{ TIPOS[t].nome }}</button>
      <p class="adicionar__grupo">Eletrodomésticos</p>
      <button v-for="ap in PIA" :key="ap" type="button" role="menuitem" @click="aparelho(ap)">{{ NOMES_APARELHOS[ap] }}</button>
      <button type="button" role="menuitem" :aria-expanded="aparelhos" class="adicionar__mais" @click="aparelhos = !aparelhos">Outros aparelhos e objetos <span aria-hidden="true">{{ aparelhos ? '▴' : '▾' }}</span></button>
      <div v-if="aparelhos" class="adicionar__sub">
        <button v-for="ap in CASA" :key="ap" type="button" role="menuitem" @click="aparelho(ap)">{{ NOMES_APARELHOS[ap] }}</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.adicionar {
  position: relative;
}
.adicionar__lista {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  width: 224px;
  list-style: none;
  margin: 0;
  padding: 4px;
  background: var(--superficie);
  border-radius: var(--raio-cartao);
  box-shadow: var(--montador-sombra);
  z-index: 2;
}
.adicionar__lista {
  max-height: 70vh;
  overflow-y: auto;
}
.adicionar__grupo {
  margin: 6px 8px 2px;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--texto-suave);
}
.adicionar__grupo:not(:first-child) {
  border-top: 1px solid var(--montador-linha);
  padding-top: 8px;
}
.adicionar__mais {
  display: flex;
  justify-content: space-between;
}
.adicionar__sub {
  padding-left: 10px;
}
.adicionar__lista button {
  width: 100%;
  text-align: left;
  font: inherit;
  font-size: 13px;
  color: var(--texto);
  background: transparent;
  border: 0;
  border-radius: var(--raio-cartao);
  padding: 7px 8px;
  cursor: pointer;
  transition: background var(--tempo) ease, color var(--tempo) ease;
}
.adicionar__lista button:hover,
.adicionar__lista button:focus-visible {
  background: var(--montador-destaque);
  color: var(--cartao);
  outline: none;
}
@media (prefers-reduced-motion: reduce) {
  .adicionar__lista {
  max-height: 70vh;
  overflow-y: auto;
}
.adicionar__grupo {
  margin: 6px 8px 2px;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--texto-suave);
}
.adicionar__grupo:not(:first-child) {
  border-top: 1px solid var(--montador-linha);
  padding-top: 8px;
}
.adicionar__mais {
  display: flex;
  justify-content: space-between;
}
.adicionar__sub {
  padding-left: 10px;
}
.adicionar__lista button {
    transition: none;
  }
}
</style>
