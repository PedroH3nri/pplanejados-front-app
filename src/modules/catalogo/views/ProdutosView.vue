<script setup>
// Produtos (protótipo aprovado): cards com foto, categoria, saldo e custo médio; filtro por categoria e busca.
// Clicar abre os detalhes (Geral, Fiscal, Fornecedores, Estoque). Gerente e marceneiro cadastram e editam.
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import Paginacao from '@/components/global/tabelas/Paginacao.vue'
import EstadoVazio from '@/components/global/tabelas/EstadoVazio.vue'
import { reais } from '@/modules/orcamentos/services/proposta'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import FotoProduto from '../components/FotoProduto.vue'
import ProdutoFormModal from '../components/ProdutoFormModal.vue'
import ProdutoModal from '../components/ProdutoModal.vue'
import { listarCategorias, listarProdutos } from '../services/catalogo'
import { compraPor, quantidade } from '../services/unidades'

const sessao = useSessaoStore()
const rota = useRoute()
const podeEditar = sessao.pode('editar_inventario')
const categorias = ref([])
const categoria = ref(rota.query.categoria ?? '')
const busca = ref('')
const pagina = ref(0)
const resultado = ref({ itens: [], total: 0 })
const estado = ref('carregando')
const aberto = ref(null)
const editando = ref(null)
let espera = null

const abas = computed(() => [{ id: '', nome: 'Todos' }, ...categorias.value])

async function carregar() {
  estado.value = 'carregando'
  try {
    resultado.value = await listarProdutos({
      busca: busca.value.trim() || undefined,
      categoria_id: categoria.value || undefined,
      limite: 10,
      deslocamento: pagina.value * 10,
    })
    estado.value = 'pronto'
  } catch {
    estado.value = 'erro'
  }
}

function recarregarDoInicio() {
  if (pagina.value === 0) carregar()
  else pagina.value = 0
}

function escolherCategoria(id) {
  categoria.value = id
  recarregarDoInicio()
}

function limparBusca() {
  categoria.value = ''
  if (busca.value) busca.value = ''
  else recarregarDoInicio()
}

watch(busca, () => {
  clearTimeout(espera)
  espera = setTimeout(recarregarDoInicio, 250)
})
watch(pagina, carregar)

function salvo(produto) {
  editando.value = null
  aberto.value = produto
  carregar()
}

onMounted(async () => {
  carregar()
  categorias.value = await listarCategorias().catch(() => [])
})
</script>

<template>
  <section class="tela">
    <div class="cab">
      <div>
        <h1>Produtos</h1>
        <p>Chapas, fitas, ferragens e iluminação que a marcenaria usa. MDF se compra por chapa: o tamanho vem do fornecedor e o plano de corte usa essa medida. O custo médio vem das notas de compra.</p>
      </div>
      <div v-if="podeEditar" class="cab-acoes">
        <button class="btn bp" type="button" @click="editando = {}">Novo produto</button>
      </div>
    </div>

    <div class="filtros">
      <label class="busca campo-filtro">
        <span class="sr-only">Buscar produtos</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
        <input v-model="busca" class="in" type="search" placeholder="Nome ou código" />
      </label>
      <div class="seg" role="group" aria-label="Categoria">
        <button v-for="c in abas" :key="c.id" type="button" :aria-pressed="categoria === c.id" @click="escolherCategoria(c.id)">{{ c.nome }}</button>
      </div>
    </div>

    <p v-if="estado === 'erro'" class="aviso-erro" role="alert">Não foi possível carregar os produtos. Recarregue a página.</p>

    <div class="pc-grid" :aria-busy="estado === 'carregando'">
      <button v-for="p in resultado.itens" :key="p.id" class="card pc" type="button" :aria-label="`Abrir ${p.nome}`" @click="aberto = p">
        <span class="pc-foto">
          <FotoProduto :produto="p" grande />
          <span v-if="p.abaixo_minimo" class="tag wn pc-alerta">Abaixo do mínimo</span>
          <span v-else-if="p.cadastro_incompleto" class="tag pc-alerta">Cadastro incompleto</span>
        </span>
        <span class="pc-corpo">
          <span class="pc-cat">{{ p.categoria.nome }}</span>
          <strong class="pc-nome">{{ p.nome }}</strong>
          <span class="pc-sub">{{ p.codigo }}</span>
          <span class="pc-num">
            <span><small>Saldo</small><b :class="{ 'texto-alerta': p.abaixo_minimo }">{{ quantidade(p.saldo, p.unidade) }}</b></span>
            <span><small>Custo médio</small><b>{{ reais(p.custo_medio) }}</b></span>
          </span>
        </span>
        <span class="pc-pe">
          <span :title="p.unidade === 'ch' ? 'Tamanho da chapa' : 'Compra por'">{{ compraPor(p) }}</span>
          <span v-if="p.uso_montador" :title="`No montador: ${p.uso_montador}`">{{ p.uso_montador }}</span>
        </span>
      </button>
    </div>
    <div class="card">
      <EstadoVazio
        v-if="estado === 'pronto' && !resultado.itens.length"
        icone="catalogo"
        :titulo="busca || categoria ? 'Nenhum produto encontrado' : 'Ainda não há produtos'"
        :texto="busca ? `Nada com “${busca}”. Confira o nome ou o código.` : categoria ? 'Nenhum produto nesta categoria ainda.' : 'Cadastre as chapas, fitas e ferragens. O saldo entra pelas notas de compra em Estoque.'"
      >
        <template #acoes>
          <button v-if="busca || categoria" class="btn bg" type="button" @click="limparBusca">Limpar busca</button>
          <button v-if="podeEditar" class="btn bp" type="button" @click="editando = {}">Novo produto</button>
        </template>
      </EstadoVazio>
      <Paginacao v-model:pagina="pagina" :total="resultado.total" />
    </div>

    <ProdutoModal v-if="aberto" :produto-id="aberto.id" :pode-editar="podeEditar" @fechar="aberto = null" @editar="(p) => { editando = p; aberto = null }" />
    <ProdutoFormModal v-if="editando" :produto="editando.id ? editando : null" :categorias="categorias" @fechar="editando = null" @salvo="salvo" />
  </section>
</template>
