<script setup>
// Barra de status do montador, como a do SketchUp: ferramenta e dica à esquerda, avisos de vista no meio
// e a caixa de Medidas à direita (digite o número em qualquer lugar e Enter).
import { computed } from 'vue'
import { useProjetoStore } from '../stores/projeto.js'
import { useFerramentasStore } from '../stores/ferramentas.js'

const projeto = useProjetoStore()
const f = useFerramentasStore()
const copias = computed(() => {
  const el = projeto.ativo
  return el?.comp ? projeto.copiasDe(el.id).length : 0
})
const escondidos = computed(() => (f.isolados ? projeto.projeto.elementos.length - f.isolados.length : f.ocultos.length))
const esperando = computed(() => !!f.op && ['mover', 'empurrar', 'trena'].includes(f.op.tipo))
</script>

<template>
  <footer class="status">
    <span class="status__ferramenta">{{ f.info.nome }}</span>
    <span class="status__dica">{{ f.info.dica }}</span>
    <span class="status__espaco" />
    <span v-if="copias > 1" class="status__chip">
      Componente · {{ copias }} cópias ligadas
      <button type="button" class="status__link" title="Desligar das outras cópias" @click="projeto.tornarUnico()">Tornar único</button>
    </span>
    <span v-if="f.raioX" class="status__chip">Raio-X <button type="button" class="status__link" @click="f.raioX = false">Desligar</button></span>
    <span v-if="escondidos > 0" class="status__chip">
      {{ f.isolados ? 'Isolado' : `${escondidos} oculto${escondidos > 1 ? 's' : ''}` }}
      <button type="button" class="status__link" title="Mostrar tudo (Alt+Shift+H)" @click="f.mostrarTudo()">Mostrar tudo</button>
    </span>
    <label class="status__medidas" :class="{ 'status__medidas--ativa': esperando || f.digitado }">
      <span>{{ f.info.medida || 'Medidas' }}</span>
      <output class="status__caixa" :class="{ 'status__caixa--digitando': f.digitado, 'status__caixa--parada': !esperando && !f.digitado }">{{ f.medida || (esperando || f.digitado ? '' : 'ex.: 600') }}</output>
    </label>
  </footer>
</template>

<style scoped>
.status {
  height: 32px;
  flex: none;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 0 0 12px;
  font-size: 12px;
  color: var(--texto-suave);
  background: var(--trilho);
  border-top: 1px solid var(--linha);
  overflow: hidden;
  white-space: nowrap;
}
.status__ferramenta {
  font-weight: 600;
  color: var(--texto);
}
.status__dica {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.status__espaco {
  flex: 1;
}
.status__chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 22px;
  padding: 0 8px;
  color: var(--texto);
  border: 1px solid var(--linha);
  border-radius: 999px;
  background: var(--cartao);
  animation: status-surgir var(--tempo) var(--curva) both;
}
.status__link {
  font: inherit;
  color: var(--destaque);
  background: none;
  border: 0;
  padding: 0;
  cursor: pointer;
  border-radius: var(--raio);
  transition: color var(--tempo) ease;
}
.status__link:hover {
  text-decoration: underline;
}
.status__link:focus-visible {
  outline: 2px solid var(--destaque);
  outline-offset: 1px;
}
.status__medidas {
  height: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 12px;
  border-left: 1px solid var(--linha);
  transition: background-color var(--tempo) ease;
}
.status__medidas--ativa {
  background: var(--cartao);
  color: var(--texto);
}
.status__caixa {
  min-width: 110px;
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  padding: 0 8px;
  font: 12px var(--fonte-mono);
  color: var(--texto);
  background: var(--cartao);
  border: 1px solid var(--linha);
  border-radius: var(--raio);
  transition: border-color var(--tempo) ease, box-shadow var(--tempo) ease;
}
.status__caixa--parada {
  color: var(--texto-suave);
  background: var(--superficie);
}
.status__medidas--ativa .status__caixa {
  border-color: var(--destaque);
  box-shadow: 0 0 0 1px var(--destaque);
}
.status__caixa--digitando::after {
  content: '';
  width: 1px;
  height: 13px;
  margin-left: 2px;
  background: var(--texto);
  animation: status-cursor 1s steps(1) infinite;
}
@keyframes status-surgir {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
}
@keyframes status-cursor {
  50% {
    opacity: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .status__chip,
  .status__caixa--digitando::after {
    animation: none;
  }
  .status__medidas,
  .status__caixa,
  .status__link {
    transition: none;
  }
}
</style>
