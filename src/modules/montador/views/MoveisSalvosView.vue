<script setup>
// Móveis salvos (protótipo aprovado): biblioteca do montador por ambiente. Abrir leva o móvel ao montador;
// "Usar no orçamento" copia para um cômodo de orçamento em rascunho. O original nunca muda.
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import Paginacao from '@/components/global/tabelas/Paginacao.vue'
import EstadoVazio from '@/components/global/tabelas/EstadoVazio.vue'
import CartaoMovelSalvo from '../components/CartaoMovelSalvo.vue'
import UsarNoOrcamentoModal from '../components/UsarNoOrcamentoModal.vue'
import { AMBIENTES_MOVEL, listarMoveisSalvos } from '../services/moveisSalvos.js'

const router = useRouter()
const ambiente = ref('')
const busca = ref('')
const pagina = ref(0)
const resultado = ref({ itens: [], total: 0 })
const estado = ref('carregando')
const usando = ref(null)
let espera = null

const abas = computed(() => [{ id: '', rotulo: 'Todos' }, ...AMBIENTES_MOVEL.map((a) => ({ id: a, rotulo: a }))])

/** Busca a página atual com o ambiente e a busca escolhidos. */
async function carregar() {
  estado.value = 'carregando'
  try {
    resultado.value = await listarMoveisSalvos({
      ambiente: ambiente.value || undefined,
      busca: busca.value.trim() || undefined,
      limite: 10,
      deslocamento: pagina.value * 10,
    })
    estado.value = 'pronto'
  } catch {
    estado.value = 'erro'
  }
}

function doInicio() {
  if (pagina.value === 0) carregar()
  else pagina.value = 0
}

function trocarAmbiente(id) {
  ambiente.value = id
  doInicio()
}

function limparBusca() {
  ambiente.value = ''
  if (busca.value) busca.value = ''
  else doInicio()
}

watch(pagina, carregar)
watch(busca, () => {
  clearTimeout(espera)
  espera = setTimeout(doInicio, 250)
})
onMounted(carregar)
</script>

<template>
  <section class="tela">
    <div class="cab">
      <div>
        <h1>Móveis salvos</h1>
        <p>Todo móvel salvo no montador fica aqui. Usar um deles copia medidas, construção e texturas para um móvel novo; o original não muda.</p>
      </div>
      <div class="cab-acoes">
        <button class="btn bp" type="button" @click="router.push({ name: 'montador' })">Novo móvel no montador</button>
      </div>
    </div>
    <div class="filtros">
      <label class="busca campo-filtro">
        <span class="sr-only">Buscar móvel salvo</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
        <input v-model="busca" class="in" type="search" maxlength="80" placeholder="Nome do móvel ou orçamento" />
      </label>
      <div class="seg rolagem-x" role="group" aria-label="Ambiente">
        <button v-for="a in abas" :key="a.id" type="button" :aria-pressed="ambiente === a.id" @click="trocarAmbiente(a.id)">{{ a.rotulo }}</button>
      </div>
    </div>
    <p v-if="estado === 'erro'" class="aviso-erro" role="alert">Não foi possível carregar os móveis salvos. Recarregue a página.</p>
    <div class="ms-grade" :aria-busy="estado === 'carregando'">
      <CartaoMovelSalvo
        v-for="m in resultado.itens"
        :key="m.id"
        :movel="m"
        @abrir="router.push({ name: 'montador', query: { movel: m.id } })"
        @usar="usando = m"
      />
    </div>
    <div v-if="estado === 'pronto' && !resultado.itens.length" class="card">
      <EstadoVazio
        icone="moveis"
        :titulo="busca || ambiente ? 'Nenhum móvel salvo encontrado' : 'Ainda não há móveis salvos'"
        :texto="busca || ambiente ? 'Nada com essa busca ou ambiente. Tente outros termos.' : 'No montador, use “Móvel salvo” e depois Guardar para reaproveitar o móvel em outros orçamentos.'"
      >
        <template v-if="busca || ambiente" #acoes><button class="btn bg" type="button" @click="limparBusca">Limpar busca</button></template>
      </EstadoVazio>
    </div>
    <Paginacao v-if="resultado.total > 10" v-model:pagina="pagina" :total="resultado.total" />
    <UsarNoOrcamentoModal v-if="usando" :movel="usando" @fechar="usando = null" />
  </section>
</template>
