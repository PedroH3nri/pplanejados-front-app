<script setup>
// Ferramentas do SketchUp numa coluna presa à esquerda do 3D: um botão por ferramenta (com a letra),
// e os botões de exibir (cotas e raio-X). Vistas padrão ficam só no teclado (1 a 6).
import { FERRAMENTAS, useFerramentasStore } from '../stores/ferramentas.js'
import BotaoMontador from './BotaoMontador.vue'

const f = useFerramentasStore()
const ICONES = {
  selecionar: 'M3 1.5 12.5 9 8.4 9.6l2.5 5-1.8.9-2.5-5L3 13.4Z',
  mover: 'M8 .5l2.6 2.6-1 1L8.75 3.3v3.95h3.95l-.85-.85 1-1L15.5 8l-2.65 2.6-1-1 .85-.85H8.75v3.95l.85-.85 1 1L8 15.5l-2.6-2.65 1-1 .85.85V8.75H3.3l.85.85-1 1L.5 8l2.65-2.6 1 1-.85.85h3.95V3.3l-.85.85-1-1Z',
  girar: 'M8 2.5a5.5 5.5 0 1 0 5.38 6.65.75.75 0 1 1 1.47.3A7 7 0 1 1 12.95 3.1V1.75a.75.75 0 0 1 1.5 0v3.5a.75.75 0 0 1-.75.75h-3.5a.75.75 0 0 1 0-1.5h1.75A5.48 5.48 0 0 0 8 2.5Z',
  empurrar: 'M2 9.5h12V15H2Zm1.5 1.5v2.5h9V11ZM8 .75l3.3 3.3-1.06 1.06-1.49-1.49V8h-1.5V3.62L5.76 5.11 4.7 4.05Z',
  trena: 'M1 5h14v6H1Zm1.5 1.5v3h11v-3h-1.25v1.75h-1.5V6.5H9.5v1.25H8V6.5H6.75v1.75h-1.5V6.5H4v1.25H2.5Z',
  apagar: 'M9.2 1.6a1.5 1.5 0 0 1 2.12 0l3.08 3.08a1.5 1.5 0 0 1 0 2.12L8.6 12.6h5.65v1.5H4.6L1.6 11.1a1.5 1.5 0 0 1 0-2.12Zm-3.5 3.5L2.66 8.14 5.22 10.7l1.6 1.6 1.06-1.07L4.83 8.18Z',
}
const ORDEM = ['selecionar', 'mover', 'girar', 'empurrar', 'trena', 'apagar']
</script>

<template>
  <div class="ferramentas" role="toolbar" aria-label="Ferramentas" aria-orientation="vertical">
    <div class="ferramentas__grupo" role="group" aria-label="Ferramentas de edição">
      <BotaoMontador
        v-for="nome in ORDEM"
        :key="nome"
        icone
        :aria-pressed="f.ferramenta === nome"
        :aria-label="`${FERRAMENTAS[nome].nome} (${FERRAMENTAS[nome].tecla})`"
        :title="`${FERRAMENTAS[nome].nome} (${FERRAMENTAS[nome].tecla})`"
        @click="f.escolher(nome)"
      >
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path :d="ICONES[nome]" fill-rule="evenodd" /></svg>
        <span class="ferramentas__tecla" aria-hidden="true">{{ FERRAMENTAS[nome].tecla === 'Espaço' ? '␣' : FERRAMENTAS[nome].tecla }}</span>
      </BotaoMontador>
    </div>
    <div class="ferramentas__grupo" role="group" aria-label="Exibir">
      <BotaoMontador icone :aria-pressed="f.cotas" aria-label="Cotas no 3D (K)" title="Cotas no 3D (K)" @click="f.cotas = !f.cotas">
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M1 3h1.5v10H1Zm12.5 0H15v10h-1.5ZM4.3 5.9 2.5 8l1.8 2.1V8.75h7.4v1.35L13.5 8l-1.8-2.1v1.35H4.3Z" /></svg>
      </BotaoMontador>
      <BotaoMontador icone :aria-pressed="f.raioX" aria-label="Raio-X (X)" title="Raio-X (X)" @click="f.raioX = !f.raioX">
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M2 2h8v1.5H3.5v6.5H2Zm4 4h8v8H6Zm1.5 1.5v5h5v-5Z" opacity=".55" /><path d="M2 2h8v8H2Zm1.5 1.5v5h5v-5Z" /></svg>
      </BotaoMontador>
    </div>
  </div>
</template>

<style scoped>
.ferramentas {
  width: 44px;
  flex: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px 0;
  background: var(--cartao);
  border-right: 1px solid var(--linha);
}
.ferramentas__grupo {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.ferramentas__grupo + .ferramentas__grupo {
  margin-top: 4px;
  padding-top: 6px;
  border-top: 1px solid var(--linha);
}
.ferramentas__grupo > :deep(.botao) {
  position: relative;
  width: 32px;
  border-color: transparent;
  background: transparent;
  box-shadow: none;
}
.ferramentas__grupo > :deep(.botao:hover:not(:disabled)) {
  background: var(--montador-hover);
  transform: none;
  box-shadow: none;
}
.ferramentas__grupo > :deep(.botao[aria-pressed='true']) {
  color: var(--destaque);
  background: var(--montador-sutil);
  border-color: var(--linha);
}
.ferramentas__tecla {
  position: absolute;
  right: 2px;
  bottom: 1px;
  font: 600 9px/10px var(--fonte-mono);
  color: var(--texto-suave);
  pointer-events: none;
}
</style>
