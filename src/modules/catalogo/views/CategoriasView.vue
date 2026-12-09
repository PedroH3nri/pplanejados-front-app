<script setup>
// Categorias (protótipo aprovado): unidade, perda, NCM padrão, quantos produtos têm fiscal próprio e o valor em estoque.
import { onMounted, ref } from 'vue'
import LinhaVazia from '@/components/global/tabelas/LinhaVazia.vue'
import { reais } from '@/modules/orcamentos/services/proposta'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { useAvisosStore } from '@/stores/avisos'
import CategoriaModal from '../components/CategoriaModal.vue'
import { listarCategorias } from '../services/catalogo'
import { ncmFormatado, rotuloUnidade } from '../services/unidades'

const sessao = useSessaoStore()
const avisos = useAvisosStore()
const podeEditar = sessao.pode('editar_inventario')
const categorias = ref([])
const estado = ref('carregando')
const aberta = ref(null)

async function carregar() {
  try {
    categorias.value = await listarCategorias()
    estado.value = 'pronto'
  } catch {
    estado.value = 'erro'
  }
}

function salva(categoria) {
  aberta.value = null
  const extra = categoria.atualizados || categoria.mantidos
    ? ` ${categoria.atualizados} ${categoria.atualizados === 1 ? 'produto atualizado' : 'produtos atualizados'}; ${categoria.mantidos} com campo próprio ficaram como estavam.`
    : ''
  avisos.mostrar(`Categoria ${categoria.nome} salva.${extra}`)
  carregar()
}

const fiscalTexto = (c) => (!c.produtos ? 'sem produtos' : c.com_fiscal_proprio ? `${c.com_fiscal_proprio} com fiscal próprio` : 'todos herdam')

onMounted(carregar)
</script>

<template>
  <section class="tela">
    <div class="cab">
      <div>
        <h1>Categorias</h1>
        <p>Todo produto tem uma categoria. Ela traz a unidade, a perda, a margem e o fiscal padrão, e organiza o estoque.</p>
      </div>
      <div v-if="podeEditar" class="cab-acoes">
        <button class="btn bp" type="button" @click="aberta = {}">Nova categoria</button>
      </div>
    </div>
    <p v-if="estado === 'erro'" class="aviso-erro" role="alert">Não foi possível carregar as categorias. Recarregue a página.</p>
    <div class="card rolagem-x">
      <table class="tbl" :aria-busy="estado === 'carregando'">
        <thead>
          <tr><th>Categoria</th><th class="direita">Produtos</th><th>Unidade</th><th class="direita">Perda</th><th>NCM padrão</th><th>Fiscal</th><th class="direita">Valor em estoque</th><th><span class="sr-only">Ações</span></th></tr>
        </thead>
        <tbody>
          <tr v-for="c in categorias" :key="c.id">
            <td><strong>{{ c.nome }}</strong><span class="sub-linha bloco">{{ c.descricao }}</span></td>
            <td class="direita num">{{ c.produtos }}<span v-if="c.abaixo_minimo" class="sub-linha bloco texto-alerta">{{ c.abaixo_minimo }} abaixo do mínimo</span></td>
            <td>{{ rotuloUnidade(c.unidade) }}</td>
            <td class="direita num">{{ String(Number(c.perda_percentual)).replace('.', ',') }}%</td>
            <td class="num sem-quebra">{{ ncmFormatado(c.ncm) }}</td>
            <td class="sub-linha">{{ fiscalTexto(c) }}</td>
            <td class="direita num sem-quebra">{{ reais(c.valor_estoque) }}</td>
            <td class="direita sem-quebra">
              <RouterLink class="btn bg bs" :to="{ name: 'estoque', query: { categoria: c.id } }">Estoque</RouterLink>
              <button class="btn bg bs" type="button" @click="aberta = c">Detalhes</button>
            </td>
          </tr>
          <LinhaVazia v-if="estado === 'pronto' && !categorias.length" :colunas="8" icone="categorias" titulo="Ainda não há categorias" texto="As categorias agrupam os produtos: chapas, fitas, ferragens, iluminação.">
            <template v-if="podeEditar" #acoes><button class="btn bp" type="button" @click="aberta = {}">Nova categoria</button></template>
          </LinhaVazia>
        </tbody>
      </table>
    </div>
    <p class="nota">Só gerente e marceneiro criam e editam categorias. Ao mudar o fiscal da categoria, os produtos que herdam acompanham; os que têm campo próprio ficam como estão.</p>
    <CategoriaModal v-if="aberta" :categoria="aberta.id ? aberta : null" :pode-editar="podeEditar" @fechar="aberta = null" @salva="salva" />
  </section>
</template>
