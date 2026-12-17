<script setup>
// Modal do estilo do ambiente: busca, a lista com a descrição de cada estilo e o atalho para criar um novo.
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import IconeMenu from '@/components/global/sidebar/IconeMenu.vue'
import { useProjetoStore } from '../stores/projeto.js'
import { useAmbientesStore } from '../stores/ambientes.js'

const emit = defineEmits(['fechar'])
const store = useProjetoStore()
const ambientes = useAmbientesStore()
const router = useRouter()
const estiloId = computed(() => store.ambiente.estilo || ambientes.estilos[0]?.id)
const busca = ref('')
const filtrados = computed(() => {
  const t = busca.value.trim().toLowerCase()
  return t ? ambientes.estilos.filter((e) => `${e.nome} ${e.descricao || ''}`.toLowerCase().includes(t)) : ambientes.estilos
})
const novoEstilo = computed(() => router.resolve({ name: 'estilos-montador', query: { novo: 1 } }).href)
</script>

<template>
  <JanelaModal titulo="Estilo do ambiente" subtitulo="O motor usa o estilo para os acabamentos, os puxadores e o desenho dos móveis." larga @fechar="emit('fechar')">
    <div class="je montador">
      <input v-model="busca" class="m-entrada" type="search" maxlength="60" :placeholder="`Buscar entre ${ambientes.estilos.length} estilos…`" aria-label="Buscar estilo" />
      <div class="je__lista" role="radiogroup" aria-label="Estilo">
        <button v-for="e in filtrados" :key="e.id" type="button" role="radio" class="je__estilo" :aria-checked="estiloId === e.id" @click="store.atualizarAmbiente({ estilo: e.id })">
          <b>{{ e.nome }}</b><span>{{ e.descricao }}</span>
        </button>
        <p v-if="!filtrados.length" class="m-nota">Nenhum estilo com “{{ busca.trim() }}”.</p>
      </div>
      <a class="je__novo" :href="novoEstilo" target="_blank" rel="noopener"><IconeMenu nome="adicionar" />Novo estilo</a>
    </div>
    <template #rodape>
      <button class="btn bp" type="button" @click="emit('fechar')">Pronto</button>
    </template>
  </JanelaModal>
</template>

<style scoped>
.je {
  display: grid;
  gap: 10px;
}
.je__lista {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 6px;
  max-height: 56vh;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 2px 4px 2px 0;
}
.je__estilo {
  display: grid;
  align-content: start;
  gap: 2px;
  padding: 8px 12px;
  font: inherit;
  font-size: 13px;
  text-align: left;
  color: var(--texto);
  background: transparent;
  border: 1px solid var(--linha);
  border-radius: var(--raio);
  cursor: pointer;
  transition: border-color var(--tempo) ease, background-color var(--tempo) ease;
}
.je__estilo span {
  font-size: 12px;
  color: var(--texto-suave);
}
.je__estilo:hover {
  background: var(--montador-hover);
}
.je__estilo:focus-visible {
  outline: 2px solid var(--destaque);
  outline-offset: -2px;
}
.je__estilo[aria-checked='true'] {
  border-color: var(--destaque);
  background: var(--destaque-suave);
}
.je__novo {
  justify-self: start;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  color: var(--destaque);
  text-decoration: none;
}
.je__novo svg {
  width: 14px;
  height: 14px;
}
.je__novo:hover {
  text-decoration: underline;
}
@media (prefers-reduced-motion: reduce) {
  .je__estilo {
    transition: none;
  }
}
</style>
