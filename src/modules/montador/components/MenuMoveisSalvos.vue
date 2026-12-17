<script setup>
// "Móvel salvo" (protótipo v5): busca na biblioteca e entra como elementos ao lado do que existe.
// O original não muda. Também guarda o móvel atual na biblioteca, com o ambiente.
import { computed, ref, watch } from 'vue'
import { useProjetoStore } from '../stores/projeto.js'
import { AMBIENTES_MOVEL, listarMoveisSalvos } from '../services/moveisSalvos.js'
import BotaoMontador from './BotaoMontador.vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'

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
const OPCOES_AMB = AMBIENTES_MOVEL.map((a) => ({ valor: a, rotulo: a }))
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
    <BotaoMontador :aria-expanded="store.bibliotecaAberta" aria-label="Móvel salvo" title="Móvel salvo: usar um móvel da biblioteca da empresa" @click="store.alternarBiblioteca()">
      <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M0 1.75C0 .784.784 0 1.75 0h12.5C15.216 0 16 .784 16 1.75v12.5A1.75 1.75 0 0 1 14.25 16H1.75A1.75 1.75 0 0 1 0 14.25Zm1.75-.25a.25.25 0 0 0-.25.25V5h13V1.75a.25.25 0 0 0-.25-.25Zm12.75 5h-13v7.75c0 .138.112.25.25.25h12.5a.25.25 0 0 0 .25-.25ZM5.75 3h4.5a.75.75 0 0 1 0 1.5h-4.5a.75.75 0 0 1 0-1.5Zm0 6h4.5a.75.75 0 0 1 0 1.5h-4.5a.75.75 0 0 1 0-1.5Z" /></svg>
      <span class="faixa__rotulo">Móvel salvo</span>
      <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="m4.427 7.427 3.396 3.396a.25.25 0 0 0 .354 0l3.396-3.396A.25.25 0 0 0 11.396 7H4.604a.25.25 0 0 0-.177.427Z" /></svg>
    </BotaoMontador>
    <div v-if="store.bibliotecaAberta" class="m-menu ms__caixa" role="dialog" aria-label="Usar móvel salvo">
      <div class="ms__busca">
        <label for="ms-busca" class="m-oculto">Buscar móvel salvo</label>
        <input id="ms-busca" v-model="busca" class="m-entrada" type="search" placeholder="Filtrar por nome ou orçamento" />
      </div>
      <p class="m-menu__titulo">Entra ao lado do que já existe. O original não muda.</p>
      <div class="ms__lista">
        <button v-for="m in resultado.itens" :key="m.id" type="button" class="m-acao" @click="store.usarMovel(m.id, m.nome)">
          <span class="m-acao__tx">{{ m.nome }}<span class="m-acao__desc">{{ m.ambiente }} · {{ m.medidas }} mm</span></span>
          <span class="m-acao__desc">{{ data(m.criado_em) }}</span>
        </button>
        <p v-if="erro" class="m-nota ms__vazio" role="alert">{{ erro }}</p>
        <p v-else-if="!resultado.itens.length" class="m-nota ms__vazio">{{ busca ? 'Nenhum móvel salvo com esse nome.' : 'Nenhum móvel salvo ainda. Guarde o móvel atual abaixo.' }}</p>
      </div>
      <nav v-if="paginas > 1" class="ms__paginas" aria-label="Páginas dos móveis salvos">
        <BotaoMontador icone pequeno aria-label="Página anterior" :disabled="pagina === 0" @click="pagina--"><svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M9.78 12.78a.75.75 0 0 1-1.06 0L4.47 8.53a.75.75 0 0 1 0-1.06l4.25-4.25a.751.751 0 0 1 1.06 1.06L6.06 8l3.72 3.72a.75.75 0 0 1 0 1.06Z" /></svg></BotaoMontador>
        <span class="m-nota">{{ pagina + 1 }} de {{ paginas }}</span>
        <BotaoMontador icone pequeno aria-label="Próxima página" :disabled="pagina === paginas - 1" @click="pagina++"><svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M6.22 3.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.751.751 0 0 1-1.06-1.06L9.94 8 6.22 4.28a.75.75 0 0 1 0-1.06Z" /></svg></BotaoMontador>
      </nav>
      <hr class="m-menu__sep" />
      <form class="ms__guardar" @submit.prevent="guardar">
        <label for="ms-nome" class="m-rotulo">Guardar o móvel atual</label>
        <input id="ms-nome" v-model="nome" class="m-entrada" type="text" maxlength="80" placeholder="Nome, ex.: Armário aéreo pia" />
        <div class="ms__linha">
          <SelectBusca id="ms-amb" v-model="ambiente" class="ms__amb" rotulo="Ambiente" :opcoes="OPCOES_AMB" />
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
  top: calc(100% + 4px);
  left: 0;
  width: 340px;
}
.ms__busca {
  padding: 0 8px 8px;
  border-bottom: 1px solid var(--linha);
  margin-bottom: 4px;
}
.ms__lista {
  max-height: 300px;
  overflow: auto;
}
.ms__vazio {
  padding: 8px 16px;
}
.ms__paginas {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding-top: 8px;
}
.ms__guardar {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 0 16px 8px;
}
.ms__linha {
  display: flex;
  gap: 8px;
}
.ms__amb {
  flex: 1;
  min-width: 0;
}
</style>
