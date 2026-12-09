<script setup>
// "Móvel salvo" (protótipo v5): busca na biblioteca e entra como elementos ao lado do que existe.
// O original não muda. Também guarda o móvel atual na biblioteca, com o ambiente.
import { computed, ref, watch } from 'vue'
import { useProjetoStore } from '../stores/projeto.js'
import { AMBIENTES_MOVEL, listarMoveisSalvos } from '../services/moveisSalvos.js'
import BotaoMontador from './BotaoMontador.vue'

const POR_PAGINA = 10
const store = useProjetoStore()
const busca = ref('')
const pagina = ref(0)
const nome = ref('')
const ambiente = ref('Outros')
const resultado = ref({ itens: [], total: 0 })
const erro = ref('')
let espera = null

const paginas = computed(() => Math.max(1, Math.ceil(resultado.value.total / POR_PAGINA)))
const data = (iso) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
const nomeOk = computed(() => nome.value.trim() && nome.value.length <= 80 && !/[<>]/.test(nome.value))

/** Busca a página atual dos móveis salvos. */
async function carregar() {
  erro.value = ''
  try {
    resultado.value = await listarMoveisSalvos({ busca: busca.value.trim() || undefined, limite: POR_PAGINA, deslocamento: pagina.value * POR_PAGINA })
  } catch (e) {
    erro.value = e.message || 'Não foi possível carregar os móveis salvos.'
  }
}

/** Guarda o móvel atual e atualiza a lista. */
async function guardar() {
  if (!nomeOk.value) return
  if (await store.salvarNaBiblioteca(nome.value.trim(), ambiente.value)) {
    nome.value = ''
    pagina.value = 0
    carregar()
  }
}

watch(() => store.bibliotecaAberta, (aberta) => aberta && carregar())
watch(pagina, carregar)
watch(busca, () => {
  clearTimeout(espera)
  espera = setTimeout(() => (pagina.value === 0 ? carregar() : (pagina.value = 0)), 250)
})
</script>

<template>
  <div class="ms">
    <BotaoMontador :aria-expanded="store.bibliotecaAberta" @click="store.alternarBiblioteca()">Móvel salvo</BotaoMontador>
    <div v-if="store.bibliotecaAberta" class="ms__caixa" role="dialog" aria-label="Usar móvel salvo">
      <span class="ms__nota">Entra como elementos, ao lado do que já existe. O original não muda.</span>
      <label for="ms-busca" class="ms__oculto">Buscar móvel salvo</label>
      <input id="ms-busca" v-model="busca" class="ms__entrada" type="search" placeholder="Nome do móvel ou orçamento" />
      <div class="ms__lista">
        <button v-for="m in resultado.itens" :key="m.id" type="button" class="ms__item" @click="store.usarMovel(m.id, m.nome)">
          <b>{{ m.nome }}</b>
          <span>{{ m.ambiente }} · {{ m.medidas }} mm · {{ data(m.criado_em) }}</span>
        </button>
        <span v-if="erro" class="ms__nota ms__vazio" role="alert">{{ erro }}</span>
        <span v-else-if="!resultado.itens.length" class="ms__nota ms__vazio">{{ busca ? 'Nenhum móvel salvo com esse nome.' : 'Nenhum móvel salvo ainda. Guarde o móvel atual abaixo.' }}</span>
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
          <label for="ms-amb" class="ms__oculto">Ambiente</label>
          <select id="ms-amb" v-model="ambiente" class="ms__entrada ms__amb">
            <option v-for="a in AMBIENTES_MOVEL" :key="a" :value="a">{{ a }}</option>
          </select>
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
  background: var(--superficie);
  border-radius: var(--raio-cartao);
  box-shadow: var(--montador-sombra);
}
.ms__nota {
  font-size: 12px;
  color: var(--texto-suave);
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
  color: var(--texto);
  background: var(--cartao);
  border: 1px solid var(--montador-linha);
  border-radius: var(--raio-cartao);
  transition: border-color var(--tempo) ease, box-shadow var(--tempo) ease;
}
.ms__entrada:hover {
  border-color: var(--texto-suave);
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
  color: var(--texto);
  background: var(--cartao);
  border: 1px solid var(--montador-linha);
  border-radius: var(--raio-cartao);
  cursor: pointer;
  transition: border-color var(--tempo) ease, transform var(--tempo) ease;
}
.ms__item span {
  font-size: 12px;
  color: var(--texto-suave);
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
