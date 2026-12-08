<script setup>
// "Móvel salvo" (protótipo v5): busca na biblioteca e entra como elementos ao lado do que existe.
// O original não muda. Também guarda o móvel atual na biblioteca.
import { computed, ref } from 'vue'
import { useProjetoStore } from '../stores/projeto.js'
import { listarMoveis } from '../services/orcamento.js'
import BotaoMontador from './BotaoMontador.vue'

const POR_PAGINA = 10
const store = useProjetoStore()
const busca = ref('')
const pagina = ref(0)
const nome = ref('')
const versao = ref(0)

const todos = computed(() => (versao.value, store.bibliotecaAberta ? listarMoveis(busca.value) : []))
const paginas = computed(() => Math.max(1, Math.ceil(todos.value.length / POR_PAGINA)))
const lista = computed(() => todos.value.slice(pagina.value * POR_PAGINA, (pagina.value + 1) * POR_PAGINA))
const data = (iso) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
const nomeOk = computed(() => nome.value.trim() && nome.value.length <= 80 && !/[<>]/.test(nome.value))

/** Guarda o móvel atual e atualiza a lista. */
function guardar() {
  if (!nomeOk.value) return
  if (store.salvarNaBiblioteca(nome.value.trim())) {
    nome.value = ''
    versao.value++
  }
}
</script>

<template>
  <div class="ms">
    <BotaoMontador :aria-expanded="store.bibliotecaAberta" @click="store.alternarBiblioteca()">Móvel salvo</BotaoMontador>
    <div v-if="store.bibliotecaAberta" class="ms__caixa" role="dialog" aria-label="Usar móvel salvo">
      <span class="ms__nota">Entra como elementos, ao lado do que já existe. O original não muda.</span>
      <label for="ms-busca" class="ms__oculto">Buscar móvel salvo</label>
      <input id="ms-busca" v-model="busca" class="ms__entrada" type="search" placeholder="Nome do móvel ou orçamento" @input="pagina = 0" />
      <div class="ms__lista">
        <button v-for="m in lista" :key="m.id" type="button" class="ms__item" @click="store.usarMovel(m.id)">
          <b>{{ m.nome }}</b>
          <span>{{ m.orcamento ? `${m.orcamento} · ` : '' }}{{ m.elementos }} {{ m.elementos === 1 ? 'elemento' : 'elementos' }} · {{ data(m.criado_em) }}</span>
        </button>
        <span v-if="!todos.length" class="ms__nota ms__vazio">{{ busca ? 'Nenhum móvel salvo com esse nome.' : 'Nenhum móvel salvo ainda. Guarde o móvel atual abaixo.' }}</span>
      </div>
      <nav v-if="paginas > 1" class="ms__paginas" aria-label="Páginas dos móveis salvos">
        <BotaoMontador :disabled="pagina === 0" @click="pagina--">‹</BotaoMontador>
        <span class="ms__nota">{{ pagina + 1 }} de {{ paginas }}</span>
        <BotaoMontador :disabled="pagina === paginas - 1" @click="pagina++">›</BotaoMontador>
      </nav>
      <form class="ms__guardar" @submit.prevent="guardar">
        <label for="ms-nome" class="ms__nota">Guardar o móvel atual na biblioteca</label>
        <div class="ms__linha">
          <input id="ms-nome" v-model="nome" class="ms__entrada" type="text" maxlength="80" placeholder="Nome, ex.: Armário aéreo pia" />
          <BotaoMontador type="submit" :disabled="!nomeOk || !store.projeto.elementos.length">Guardar</BotaoMontador>
        </div>
      </form>
    </div>
  </div>
</template>

<style scoped>
.ms {
  position: relative;
}
.ms__caixa {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 5;
  width: 340px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  background: var(--color-surface);
  border-radius: var(--radius);
  box-shadow: var(--montador-sombra);
}
.ms__nota {
  font-size: 12px;
  color: var(--color-muted);
}
.ms__oculto {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
.ms__entrada {
  flex: 1;
  font: inherit;
  font-size: 13px;
  padding: 7px 10px;
  color: var(--color-text);
  background: var(--color-bg);
  border: 1px solid var(--montador-linha);
  border-radius: var(--radius);
  transition: border-color var(--transition), box-shadow var(--transition);
}
.ms__entrada:hover {
  border-color: var(--color-muted);
}
.ms__entrada:focus-visible {
  outline: none;
  border-color: var(--montador-destaque);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--montador-destaque) 25%, transparent);
}
.ms__lista {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 320px;
  overflow: auto;
}
.ms__item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  font: inherit;
  font-size: 13px;
  text-align: left;
  color: var(--color-text);
  background: var(--color-bg);
  border: 1px solid var(--montador-linha);
  border-radius: var(--radius);
  cursor: pointer;
  transition: border-color var(--transition), transform var(--transition);
}
.ms__item span {
  font-size: 12px;
  color: var(--color-muted);
}
.ms__item:hover {
  border-color: var(--montador-destaque);
  transform: translateY(-1px);
}
.ms__item:active {
  transform: scale(0.98);
}
.ms__item:focus-visible {
  outline: 2px solid var(--montador-destaque);
  outline-offset: 2px;
}
.ms__vazio {
  padding: 8px 4px;
}
.ms__paginas,
.ms__linha {
  display: flex;
  align-items: center;
  gap: 8px;
}
.ms__paginas {
  justify-content: center;
}
.ms__guardar {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-top: 8px;
  border-top: 1px solid var(--montador-linha);
}
@media (prefers-reduced-motion: reduce) {
  .ms__item,
  .ms__entrada {
    transition: none;
  }
}
</style>
