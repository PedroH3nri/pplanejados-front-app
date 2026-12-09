<script setup>
// Fornecedores (protótipo aprovado): contato, o que fornece, comprado no ano e última compra.
// A marmoraria parceira entra como fornecedora de serviço.
import { computed, onMounted, ref, watch } from 'vue'
import Paginacao from '@/components/global/tabelas/Paginacao.vue'
import LinhaVazia from '@/components/global/tabelas/LinhaVazia.vue'
import { listarCategorias } from '@/modules/catalogo/services/catalogo'
import { comprasPorFornecedor } from '@/modules/compras/services/compras'
import { reais } from '@/modules/orcamentos/services/proposta'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { diaMes } from '@/services/formatos'
import { useRouter } from 'vue-router'
import FornecedorFormModal from '../components/FornecedorFormModal.vue'
import { listarFornecedores, telefoneFormatado } from '../services/fornecedores'

const sessao = useSessaoStore()
const router = useRouter()
const podeEditar = sessao.pode('editar_inventario')
const ano = new Date().getFullYear()
const busca = ref('')
const inativos = ref(false)
const pagina = ref(0)
const resultado = ref({ itens: [], total: 0 })
const compras = ref({})
const categorias = ref([])
const estado = ref('carregando')
const novo = ref(false)
let espera = null

const nomes = computed(() => Object.fromEntries(categorias.value.map((c) => [c.chave, c.nome])))
const fornece = (f) => (f.servico ? 'Serviço sob medida' : f.categorias.map((c) => nomes.value[c] ?? c).join(', ') || 'Cadastro incompleto')

async function carregar() {
  estado.value = 'carregando'
  try {
    resultado.value = await listarFornecedores({ busca: busca.value.trim() || undefined, inativos: inativos.value || undefined, limite: 10, deslocamento: pagina.value * 10 })
    estado.value = 'pronto'
  } catch {
    estado.value = 'erro'
  }
}

function recarregarDoInicio() {
  if (pagina.value === 0) carregar()
  else pagina.value = 0
}

watch(busca, () => {
  clearTimeout(espera)
  espera = setTimeout(recarregarDoInicio, 250)
})
watch(inativos, recarregarDoInicio)
watch(pagina, carregar)

function salvo(f) {
  novo.value = false
  router.push({ name: 'fornecedor', params: { id: f.id } })
}

onMounted(async () => {
  carregar()
  const [cats, porFornecedor] = await Promise.all([listarCategorias().catch(() => []), comprasPorFornecedor().catch(() => [])])
  categorias.value = cats
  compras.value = Object.fromEntries(porFornecedor.map((c) => [c.fornecedor_id, c]))
})
</script>

<template>
  <section class="tela">
    <div class="cab">
      <div>
        <h1>Fornecedores</h1>
        <p>De quem a empresa compra. Toda entrada de estoque aponta para um fornecedor e uma nota fiscal. A marmoraria parceira entra aqui como fornecedora de serviço.</p>
      </div>
      <div v-if="podeEditar" class="cab-acoes">
        <button class="btn bp" type="button" @click="novo = true">Novo fornecedor</button>
      </div>
    </div>

    <div class="filtros">
      <label class="busca campo-filtro">
        <span class="sr-only">Buscar fornecedores</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
        <input v-model="busca" class="in" type="search" placeholder="Nome ou CNPJ" />
      </label>
      <label class="caixa-marcar"><input v-model="inativos" type="checkbox" /> Mostrar inativos</label>
    </div>

    <p v-if="estado === 'erro'" class="aviso-erro" role="alert">Não foi possível carregar os fornecedores. Recarregue a página.</p>

    <div class="card rolagem-x">
      <table class="tbl" :aria-busy="estado === 'carregando'">
        <thead>
          <tr><th>Fornecedor</th><th>Contato</th><th>Fornece</th><th class="direita">Comprado em {{ ano }}</th><th>Última compra</th><th>Situação</th><th><span class="sr-only">Ações</span></th></tr>
        </thead>
        <tbody>
          <tr v-for="f in resultado.itens" :key="f.id">
            <td><RouterLink class="lk" :to="{ name: 'fornecedor', params: { id: f.id } }"><strong>{{ f.nome_fantasia }}</strong></RouterLink><span class="sub-linha bloco">{{ f.razao_social }}</span></td>
            <td>{{ f.contato || '–' }}<span class="sub-linha bloco">{{ telefoneFormatado(f.telefone) }}</span></td>
            <td class="pequeno">{{ fornece(f) }}</td>
            <td class="direita num sem-quebra">{{ reais(compras[f.id]?.comprado_no_ano ?? 0) }}</td>
            <td class="sem-quebra">{{ compras[f.id]?.ultima_compra ? diaMes(compras[f.id].ultima_compra) : '–' }}<span v-if="compras[f.id]?.ultima_nota" class="sub-linha bloco">NF {{ compras[f.id].ultima_nota }}</span></td>
            <td><span :class="!f.ativo ? 'tag er' : f.servico ? 'tag ac' : 'tag ok'">{{ !f.ativo ? 'Inativo' : f.servico ? 'Serviço' : 'Ativo' }}</span></td>
            <td class="direita"><RouterLink class="btn bg bs" :to="{ name: 'fornecedor', params: { id: f.id } }">Detalhes</RouterLink></td>
          </tr>
          <LinhaVazia
            v-if="estado === 'pronto' && !resultado.itens.length"
            :colunas="7"
            icone="fornecedores"
            :titulo="busca ? 'Nenhum fornecedor encontrado' : 'Ainda não há fornecedores'"
            :texto="busca ? `Nada com “${busca}”. Confira o nome ou o CNPJ.` : 'Cadastre quem vende as chapas, fitas e ferragens. Os produtos se ligam a eles nas notas de compra.'"
          >
            <template #acoes>
              <button v-if="busca" class="btn bg" type="button" @click="busca = ''">Limpar busca</button>
              <button v-if="podeEditar" class="btn bp" type="button" @click="novo = true">Novo fornecedor</button>
            </template>
          </LinhaVazia>
        </tbody>
      </table>
      <Paginacao v-model:pagina="pagina" :total="resultado.total" />
    </div>
    <p class="nota">Só gerente e marceneiro cadastram fornecedores. O CNPJ é validado e não pode repetir.</p>
    <FornecedorFormModal v-if="novo" :categorias="categorias" @fechar="novo = false" @salvo="salvo" />
  </section>
</template>
