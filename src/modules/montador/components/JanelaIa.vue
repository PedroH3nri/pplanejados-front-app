<script setup>
// Janela "Gerar com IA": o pedido do cliente num campo grande, sugestões prontas e o resumo do que vai para a IA.
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import BotaoMontador from './BotaoMontador.vue'

const pedido = defineModel({ type: String, default: '' })
const props = defineProps({
  tipo: { type: String, default: '' },
  estilo: { type: String, default: '' },
  dica: { type: String, default: '' },
  bloqueada: { type: Boolean, default: false },
})
const emit = defineEmits(['fechar', 'gerar'])

const LIMITE = 500
const SUGESTOES = ['cantinho do café', 'mais gavetas', 'sem porta de vidro', 'espaço para TV', 'nicho com LED', 'tudo até o teto']
const campo = ref(null)
const resta = computed(() => LIMITE - pedido.value.length)

/** Junta a sugestão ao pedido, separada por vírgula. */
function sugerir(txt) {
  const atual = pedido.value.replace(/[.,\s]+$/, '')
  pedido.value = (atual ? `${atual}, ${txt}` : txt).slice(0, LIMITE)
  campo.value?.focus()
}

/** Fecha com Esc e gera com Ctrl+Enter. */
function teclas(e) {
  if (e.key === 'Escape') emit('fechar')
  else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !props.bloqueada) emit('gerar')
}

onMounted(() => {
  window.addEventListener('keydown', teclas)
  nextTick(() => campo.value?.focus())
})
onBeforeUnmount(() => window.removeEventListener('keydown', teclas))
</script>

<template>
  <div class="m-veu" @click.self="emit('fechar')">
    <div class="m-janela ia" role="dialog" aria-modal="true" aria-labelledby="ia-titulo">
      <header class="m-janela__cab">
        <div class="ia__titulos">
          <h2 id="ia-titulo">Gerar com IA</h2>
          <p class="m-nota">{{ tipo || 'Cômodo sem tipo' }} · estilo {{ estilo || 'padrão' }}</p>
        </div>
        <BotaoMontador icone invisivel aria-label="Fechar" title="Fechar (Esc)" @click="emit('fechar')">
          <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M3.72 3.72a.75.75 0 0 1 1.06 0L8 6.94l3.22-3.22a.749.749 0 0 1 1.275.326.749.749 0 0 1-.215.734L9.06 8l3.22 3.22a.749.749 0 0 1-.326 1.275.749.749 0 0 1-.734-.215L8 9.06l-3.22 3.22a.751.751 0 0 1-1.042-.018.751.751 0 0 1-.018-1.042L6.94 8 3.72 4.78a.75.75 0 0 1 0-1.06Z" /></svg>
        </BotaoMontador>
      </header>
      <div class="ia__corpo">
        <label class="m-rotulo" for="ia-pedido">O que o cliente pediu <small>(opcional)</small></label>
        <textarea id="ia-pedido" ref="campo" v-model="pedido" class="m-entrada ia__texto" rows="9" :maxlength="LIMITE" placeholder="Ex.: cantinho do café perto da janela, mais gavetas no lugar de portas, nada de porta de vidro, espaço para uma TV de 55 polegadas" aria-describedby="ia-contador ia-dica" />
        <div class="ia__linha">
          <span class="m-nota">Sugestões</span>
          <span id="ia-contador" class="m-nota ia__contador" aria-live="polite">{{ resta }} caracteres restantes</span>
        </div>
        <div class="ia__chips">
          <button v-for="s in SUGESTOES" :key="s" type="button" class="ia__chip" @click="sugerir(s)">+ {{ s }}</button>
        </div>
        <p id="ia-dica" class="ia__aviso">{{ dica }}</p>
      </div>
      <footer class="m-janela__pe">
        <span class="m-nota ia__atalho"><kbd class="m-tecla">Ctrl</kbd> <kbd class="m-tecla">Enter</kbd> gera</span>
        <BotaoMontador @click="emit('fechar')">Cancelar</BotaoMontador>
        <BotaoMontador primario :disabled="bloqueada" @click="emit('gerar')">
          <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 1.5l1.4 3.6 3.6 1.4-3.6 1.4L8 11.5 6.6 7.9 3 6.5l3.6-1.4z M12.5 10.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z" /></svg>
          Gerar com IA
        </BotaoMontador>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.m-janela.ia {
  width: min(640px, 100%);
}
.ia__titulos {
  flex: 1;
  min-width: 0;
}
.ia__corpo {
  display: grid;
  gap: 8px;
  padding: 0 16px 16px;
  overflow-y: auto;
}
.ia__corpo small {
  font-weight: 400;
  color: var(--texto-suave);
}
.ia__texto {
  min-height: 180px;
  font-size: 14px;
}
.ia__linha {
  display: flex;
  justify-content: space-between;
  margin-top: 4px;
}
.ia__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.ia__chip {
  height: 28px;
  padding: 0 12px;
  font: inherit;
  font-size: 13px;
  color: var(--texto);
  background: var(--montador-botao);
  border: 1px solid var(--linha);
  border-radius: 999px;
  cursor: pointer;
  transition: background-color var(--tempo) ease, transform var(--tempo) ease;
}
.ia__chip:hover {
  background: var(--montador-sutil);
}
.ia__chip:active {
  transform: scale(0.96);
}
.ia__chip:focus-visible {
  outline: 2px solid var(--destaque);
  outline-offset: 2px;
}
.ia__aviso {
  margin: 8px 0 0;
  padding: 8px 12px;
  font-size: 13px;
  line-height: 1.5;
  color: var(--texto);
  background: var(--montador-ia-fundo);
  border: 1px solid var(--linha);
  border-radius: var(--raio);
}
.ia__atalho {
  margin-right: auto;
}
@media (prefers-reduced-motion: reduce) {
  .ia__chip {
    transition: none;
  }
}
</style>
