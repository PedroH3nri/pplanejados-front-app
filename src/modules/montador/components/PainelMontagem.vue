<script setup>
// Plano de montagem (protótipo v18): um passo por vez, com dica, peças (código, medidas e miniatura),
// ferragens e ferramentas. O 3D mostra só até o passo atual, com as peças do passo destacadas.
import { computed } from 'vue'
import { useProjetoStore } from '../stores/projeto.js'
import BotaoMontador from './BotaoMontador.vue'
import MiniPeca from './MiniPeca.vue'

const store = useProjetoStore()
const passos = computed(() => store.saida?.montagem || [])
const i = computed(() => store.passoAtual)
const passo = computed(() => passos.value[i.value])
</script>

<template>
  <aside class="mg" aria-label="Plano de montagem">
    <header class="mg__topo">
      <div class="mg__titulo">
        <span class="mg__rotulo">Plano de montagem{{ passo ? ` · ${passo.el_nome}` : '' }}</span>
        <h2>{{ passo ? `Passo ${i + 1} de ${passos.length}: ${passo.titulo}` : 'Nada para montar' }}</h2>
      </div>
      <BotaoMontador @click="store.sairMontagem()">Sair</BotaoMontador>
    </header>
    <template v-if="passo">
      <div class="mg__barra" role="progressbar" :aria-valuenow="i + 1" aria-valuemin="1" :aria-valuemax="passos.length" :aria-label="`Passo ${i + 1} de ${passos.length}`">
        <span :style="{ width: `${100 * (i + 1) / passos.length}%` }" />
      </div>
      <p class="mg__dica">{{ passo.dica }}</p>
      <section v-if="passo.pecas.length" class="mg__grupo">
        <span class="mg__rotulo">Peças deste passo · clique para isolar no 3D</span>
        <button
          v-for="p in passo.pecas"
          :key="p.id"
          type="button"
          class="mg__peca"
          :aria-pressed="store.montagem.foco === p.id"
          @click="store.focarPeca(p.id)"
        >
          <MiniPeca :pecas="store.pecas" :el="passo.el" :id="p.id" :tamanho="44" />
          <span class="mg__cod">{{ p.cod }}</span>
          <span class="mg__nome"><b>{{ p.nome }}</b><span>{{ p.medidas }}</span></span>
        </button>
      </section>
      <section v-if="passo.ferragens.length" class="mg__grupo">
        <span class="mg__rotulo">Ferragens</span>
        <ul class="mg__lista">
          <li v-for="f in passo.ferragens" :key="f">{{ f }}</li>
        </ul>
      </section>
      <section class="mg__grupo">
        <span class="mg__rotulo">Ferramentas</span>
        <span class="mg__texto">{{ passo.ferramentas }}</span>
      </section>
      <footer class="mg__nav">
        <BotaoMontador :disabled="i === 0" @click="store.irPasso(i - 1)">‹ Anterior</BotaoMontador>
        <span class="mg__texto">← → trocam o passo</span>
        <BotaoMontador primario :disabled="i === passos.length - 1" @click="store.irPasso(i + 1)">Próximo ›</BotaoMontador>
      </footer>
    </template>
    <p v-else class="mg__dica">Adicione elementos ao móvel para gerar o plano de montagem.</p>
  </aside>
</template>

<style scoped>
.mg {
  position: absolute;
  top: calc(var(--montador-espaco) * 5);
  left: var(--montador-espaco);
  bottom: calc(var(--montador-espaco) * 4);
  width: 340px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px;
  overflow: auto;
  background: var(--color-surface);
  border-radius: var(--radius);
  box-shadow: var(--montador-sombra);
}
.mg__topo {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}
.mg__titulo {
  flex: 1;
  min-width: 0;
}
.mg__titulo h2 {
  margin: 4px 0 0;
  font-size: 16px;
}
.mg__rotulo {
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--color-muted);
}
.mg__barra {
  height: 4px;
  background: var(--montador-linha);
  border-radius: 2px;
  overflow: hidden;
}
.mg__barra span {
  display: block;
  height: 100%;
  background: var(--montador-destaque);
  transition: width var(--transition);
}
.mg__dica {
  margin: 0;
  font-size: 14px;
  line-height: 1.45;
}
.mg__grupo {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.mg__peca {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 8px;
  font: inherit;
  font-size: 13px;
  text-align: left;
  color: var(--color-text);
  background: var(--color-bg);
  border: 1px solid var(--montador-linha);
  border-radius: var(--radius);
  cursor: pointer;
  transition: border-color var(--transition), background var(--transition), transform var(--transition);
}
.mg__peca:hover {
  border-color: var(--montador-destaque);
  transform: translateY(-1px);
}
.mg__peca:active {
  transform: scale(0.98);
}
.mg__peca:focus-visible {
  outline: 2px solid var(--montador-destaque);
  outline-offset: 2px;
}
.mg__peca[aria-pressed='true'] {
  border-color: var(--montador-destaque);
  background: color-mix(in srgb, var(--montador-destaque) 10%, var(--color-bg));
}
.mg__cod {
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--montador-destaque);
}
.mg__nome {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.mg__nome span,
.mg__texto {
  font-size: 12px;
  color: var(--color-muted);
}
.mg__lista {
  margin: 0;
  padding-left: 18px;
  font-size: 13px;
}
.mg__nav {
  margin-top: auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
@media (prefers-reduced-motion: reduce) {
  .mg__peca,
  .mg__barra span {
    transition: none;
  }
}
</style>
