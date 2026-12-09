<script setup>
// Detalhes do produto (protótipo aprovado): abas Geral, Fiscal, Fornecedores e Estoque.
import { computed, onMounted, ref } from 'vue'
import LinhaVazia from '@/components/global/tabelas/LinhaVazia.vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import { dadosFiscais, regime } from '@/modules/empresa/services/empresa'
import { cnpjFormatado } from '@/modules/fornecedores/services/fornecedores'
import { TIPOS_MOVIMENTO, fornecedoresDoProduto, listarMovimentos } from '@/modules/estoque/services/estoque'
import { reais } from '@/modules/orcamentos/services/proposta'
import { diaMes, quando } from '@/services/formatos'
import { obterProduto } from '../services/catalogo'
import { compraPor, linhasFiscais, quantidade, rotuloUnidade } from '../services/unidades'
import FotoProduto from './FotoProduto.vue'

const props = defineProps({
  produtoId: { type: String, required: true },
  podeEditar: { type: Boolean, default: false },
})
const emit = defineEmits(['fechar', 'editar'])

const ABAS = [
  { valor: 'geral', rotulo: 'Geral' },
  { valor: 'fiscal', rotulo: 'Fiscal' },
  { valor: 'fornecedores', rotulo: 'Fornecedores' },
  { valor: 'estoque', rotulo: 'Estoque' },
]
const aba = ref('geral')
const produto = ref(null)
const empresa = ref(null)
const fornecedores = ref(null)
const movimentos = ref(null)
const erro = ref('')

const fiscal = computed(() => (produto.value ? linhasFiscais(produto.value) : []))
const pct = (v) => `${String(Number(v)).replace('.', ',')}%`

async function trocarAba(valor) {
  aba.value = valor
  try {
    if (valor === 'fiscal' && !empresa.value) empresa.value = await dadosFiscais()
    if (valor === 'fornecedores' && !fornecedores.value) fornecedores.value = await fornecedoresDoProduto(props.produtoId)
    if (valor === 'estoque' && !movimentos.value) movimentos.value = (await listarMovimentos({ produto_id: props.produtoId, limite: 10 })).itens
  } catch (e) {
    erro.value = e.message
  }
}

onMounted(async () => {
  try {
    produto.value = await obterProduto(props.produtoId)
  } catch (e) {
    erro.value = e.message
  }
})
</script>

<template>
  <JanelaModal :titulo="produto?.nome ?? 'Produto'" :subtitulo="produto ? `${produto.codigo} · compra por ${compraPor(produto)}` : ''" larga @fechar="emit('fechar')">
    <p v-if="erro" class="aviso-erro" role="alert">{{ erro }}</p>
    <template v-if="produto">
      <div class="prod-topo">
        <FotoProduto :produto="produto" />
        <div class="chips">
          <span class="tag">{{ produto.categoria.nome }}</span>
          <span v-if="produto.abaixo_minimo" class="tag wn">Abaixo do mínimo</span>
          <span v-if="produto.cadastro_incompleto" class="tag">Cadastro incompleto</span>
          <span v-if="!produto.ativo" class="tag er">Inativo</span>
        </div>
        <button v-if="podeEditar" class="btn bg bs empurra" type="button" @click="emit('editar', produto)">Editar</button>
      </div>

      <div class="seg" role="tablist" aria-label="Seções do produto">
        <button v-for="a in ABAS" :key="a.valor" type="button" role="tab" :aria-selected="aba === a.valor" :aria-pressed="aba === a.valor" @click="trocarAba(a.valor)">{{ a.rotulo }}</button>
      </div>

      <dl v-if="aba === 'geral'" class="dl dl-larga">
        <dt>Categoria</dt><dd>{{ produto.categoria.nome }}</dd>
        <dt>Unidade</dt><dd>{{ rotuloUnidade(produto.unidade) }}</dd>
        <dt>{{ produto.unidade === 'ch' ? 'Tamanho da chapa' : 'Compra por' }}</dt><dd>{{ compraPor(produto) }}</dd>
        <template v-if="produto.espessura"><dt>Espessura</dt><dd>{{ String(Number(produto.espessura)).replace('.', ',') }} mm</dd></template>
        <dt>Perda no uso</dt><dd>{{ pct(produto.perda_percentual) }}</dd>
        <dt>Estoque mínimo</dt><dd>{{ quantidade(produto.estoque_minimo, produto.unidade) }}</dd>
        <dt>Custo médio</dt><dd>{{ reais(produto.custo_medio) }} <small class="sub-linha">das notas de compra</small></dd>
        <dt>No montador</dt><dd>{{ produto.uso_montador || '–' }}<template v-if="produto.material_chapa"> · plano de corte: {{ produto.material_chapa.toUpperCase() }}{{ produto.textura_id ? `, textura ${produto.textura_id}` : '' }}</template></dd>
      </dl>

      <template v-else-if="aba === 'fiscal'">
        <div class="chips">
          <span :class="produto.fiscal_completo ? 'tag ok' : 'tag wn'">{{ produto.fiscal_completo ? 'Fiscal completo' : 'Fiscal incompleto' }}</span>
          <span v-if="empresa" class="nota">Regime da empresa: {{ regime(empresa.regime_tributario).rotulo }}. {{ regime(empresa.regime_tributario).nota }}</span>
        </div>
        <div class="card sem-sombra rolagem-x">
          <table class="tbl tbl-compacta">
            <thead><tr><th>Campo</th><th>Valor</th><th>Vem de</th></tr></thead>
            <tbody>
              <tr v-for="f in fiscal" :key="f.campo">
                <td class="sub-linha">{{ f.rotulo }}</td>
                <td><strong>{{ f.valor }}</strong></td>
                <td><span :class="f.regime ? 'tag ac' : f.proprio ? 'tag wn' : 'tag'">{{ f.regime ? 'Regime da empresa' : f.proprio ? 'Próprio do produto' : 'Categoria' }}</span></td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="nota">O que vem da categoria acompanha as mudanças dela. Campo próprio fica como está. Confirme o NCM com o contador.</p>
      </template>

      <template v-else-if="aba === 'fornecedores'">
        <div class="card sem-sombra rolagem-x">
          <table class="tbl tbl-compacta">
            <thead><tr><th>Fornecedor</th><th>Código no fornecedor</th><th class="direita">Último custo</th><th>Última compra</th><th><span class="sr-only">Abrir</span></th></tr></thead>
            <tbody>
              <tr v-for="(f, i) in fornecedores ?? []" :key="f.fornecedor_id">
                <td><strong>{{ f.nome_fantasia }}</strong> <span v-if="i === 0" class="tag ac">principal</span><span class="sub-linha bloco">{{ cnpjFormatado(f.cnpj) }}</span></td>
                <td class="sub-linha">{{ f.codigo || '–' }}</td>
                <td class="direita num">{{ f.ultimo_custo ? reais(f.ultimo_custo) : '–' }} <span v-if="f.menor_custo" class="tag ok">menor</span></td>
                <td>{{ f.ultima_compra ? diaMes(f.ultima_compra) : '–' }}</td>
                <td class="direita"><RouterLink class="btn bg bs" :to="{ name: 'fornecedor', params: { id: f.fornecedor_id } }">Detalhes</RouterLink></td>
              </tr>
              <LinhaVazia v-if="fornecedores && !fornecedores.length" :colunas="5" compacto icone="fornecedores" titulo="Ainda não há fornecedores" texto="O fornecedor se liga ao produto na primeira nota de compra." />
            </tbody>
          </table>
        </div>
        <p class="nota">O vínculo com o fornecedor nasce sozinho na primeira nota de compra do produto.</p>
      </template>

      <template v-else>
        <div class="mv-kp">
          <div><span>Em estoque</span><b class="num">{{ quantidade(produto.saldo, produto.unidade) }}</b></div>
          <div><span>Reservado</span><b class="num">{{ Number(produto.reservado) ? quantidade(produto.reservado, produto.unidade) : '–' }}</b><small>ordens de produção</small></div>
          <div><span>Livre</span><b class="num" :class="{ 'texto-alerta': produto.abaixo_minimo }">{{ quantidade(produto.livre, produto.unidade) }}</b></div>
          <div><span>Mínimo</span><b class="num">{{ quantidade(produto.estoque_minimo, produto.unidade) }}</b></div>
        </div>
        <div class="card sem-sombra rolagem-x">
          <table class="tbl tbl-compacta">
            <thead><tr><th>Data</th><th>Movimento</th><th class="direita">Quantidade</th><th>Referência</th></tr></thead>
            <tbody>
              <tr v-for="m in movimentos ?? []" :key="m.id">
                <td class="sub-linha">{{ quando(m.criado_em) }}</td>
                <td><span :class="TIPOS_MOVIMENTO[m.tipo].classe">{{ TIPOS_MOVIMENTO[m.tipo].rotulo }}</span></td>
                <td class="direita num">{{ Number(m.quantidade) > 0 ? '+' : '' }}{{ quantidade(m.quantidade, produto.unidade) }}</td>
                <td class="sub-linha">{{ m.referencia || '–' }}</td>
              </tr>
              <LinhaVazia v-if="movimentos && !movimentos.length" :colunas="4" compacto icone="estoque" titulo="Ainda não há movimentos" texto="O saldo entra pelas notas de compra." />
            </tbody>
          </table>
        </div>
      </template>
    </template>
  </JanelaModal>
</template>
