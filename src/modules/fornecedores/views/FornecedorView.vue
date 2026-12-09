<script setup>
// Página do fornecedor (protótipo aprovado): indicadores, dados, histórico, produtos que fornece e notas.
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import LinhaVazia from '@/components/global/tabelas/LinhaVazia.vue'
import CartaoFaixa from '@/components/global/cards/CartaoFaixa.vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { confirmar } from '@/components/global/feedback/confirmar'
import { listarCategorias, todosOsProdutos } from '@/modules/catalogo/services/catalogo'
import { quantidade } from '@/modules/catalogo/services/unidades'
import { comprasPorFornecedor } from '@/modules/compras/services/compras'
import { listarNotas } from '@/modules/estoque/services/estoque'
import { reais } from '@/modules/orcamentos/services/proposta'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { diaMes, linkWhatsApp, quando } from '@/services/formatos'
import { useAvisosStore } from '@/stores/avisos'
import FornecedorFormModal from '../components/FornecedorFormModal.vue'
import {
  atualizarFornecedor,
  cnpjFormatado,
  desvincularProduto,
  historicoFornecedor,
  obterFornecedor,
  prazoTexto,
  telefoneFormatado,
  vincularProduto,
} from '../services/fornecedores'
import { textoDoEvento } from '../services/historico'

const props = defineProps({ id: { type: String, required: true } })
const sessao = useSessaoStore()
const avisos = useAvisosStore()
const router = useRouter()
const podeEditar = sessao.pode('editar_inventario')
const ano = new Date().getFullYear()

const fornecedor = ref(null)
const eventos = ref([])
const notas = ref({ itens: [], total: 0 })
const compras = ref(null)
const categorias = ref([])
const produtos = ref([])
const erro = ref('')
const editando = ref(false)
const vinculo = ref({ produto_id: null, codigo: '' })

const nomes = computed(() => Object.fromEntries(categorias.value.map((c) => [c.chave, c.nome])))
const opcoesProdutos = computed(() => {
  const ja = new Set((fornecedor.value?.produtos ?? []).map((v) => v.produto.id))
  return produtos.value.filter((p) => !ja.has(p.id)).map((p) => ({ valor: p.id, rotulo: `${p.codigo} · ${p.nome}` }))
})

async function carregar() {
  try {
    ;[fornecedor.value, eventos.value, notas.value] = await Promise.all([
      obterFornecedor(props.id),
      historicoFornecedor(props.id),
      listarNotas({ fornecedor_id: props.id, limite: 10 }),
    ])
    const porFornecedor = await comprasPorFornecedor().catch(() => [])
    compras.value = porFornecedor.find((c) => c.fornecedor_id === props.id) ?? null
  } catch (e) {
    erro.value = e.status === 404 ? 'Fornecedor não encontrado.' : e.message
  }
}

async function vincular() {
  if (!vinculo.value.produto_id) return
  try {
    fornecedor.value = await vincularProduto(props.id, { produto_id: vinculo.value.produto_id, codigo: vinculo.value.codigo.trim() || null })
    vinculo.value = { produto_id: null, codigo: '' }
    avisos.mostrar('Produto vinculado.')
  } catch (e) {
    avisos.erro(e.message)
  }
}

async function desvincular(v) {
  const ok = await confirmar({ titulo: `Tirar ${v.produto.nome} da lista?`, texto: 'As notas antigas continuam como estão.', botao: 'Tirar da lista', perigo: true })
  if (!ok) return
  try {
    fornecedor.value = await desvincularProduto(props.id, v.produto.id)
  } catch (e) {
    avisos.erro(e.message)
  }
}

async function alternarAtivo() {
  const ativo = fornecedor.value.ativo
  const ok = await confirmar({
    titulo: ativo ? 'Inativar o fornecedor?' : 'Reativar o fornecedor?',
    texto: ativo ? 'Ele some das listas e não recebe pedido nem nota nova. O histórico fica.' : 'Ele volta a aparecer nas listas.',
    botao: ativo ? 'Inativar' : 'Reativar',
    perigo: ativo,
  })
  if (!ok) return
  try {
    fornecedor.value = await atualizarFornecedor(props.id, { ativo: !ativo })
    eventos.value = await historicoFornecedor(props.id)
  } catch (e) {
    avisos.erro(e.message)
  }
}

function salvo(f) {
  editando.value = false
  fornecedor.value = f
  historicoFornecedor(props.id).then((h) => (eventos.value = h))
  avisos.mostrar('Fornecedor salvo.')
}

const itensDaNota = (n) => n.itens.map((i) => `${quantidade(i.quantidade, i.produto.unidade)} ${i.produto.nome}`).join(' · ')

onMounted(async () => {
  carregar()
  categorias.value = await listarCategorias().catch(() => [])
  if (podeEditar) produtos.value = await todosOsProdutos().catch(() => [])
})
</script>

<template>
  <section class="tela">
    <RouterLink class="voltar lk" :to="{ name: 'fornecedores' }">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
      Fornecedores
    </RouterLink>
    <p v-if="erro" class="aviso-erro" role="alert">{{ erro }}</p>
    <template v-if="fornecedor">
      <div class="cab">
        <div>
          <div class="chips">
            <h1>{{ fornecedor.nome_fantasia }}</h1>
            <span :class="!fornecedor.ativo ? 'tag er' : fornecedor.servico ? 'tag ac' : 'tag ok'">{{ !fornecedor.ativo ? 'Inativo' : fornecedor.servico ? 'Serviço' : 'Ativo' }}</span>
            <span v-if="fornecedor.cadastro_incompleto" class="tag wn">Cadastro incompleto</span>
          </div>
          <p>{{ fornecedor.razao_social }} · CNPJ {{ cnpjFormatado(fornecedor.cnpj) }}</p>
        </div>
        <div class="cab-acoes">
          <button v-if="podeEditar" class="btn bg" type="button" @click="editando = true">Editar</button>
          <a v-if="fornecedor.telefone" class="btn bg" :href="linkWhatsApp(fornecedor.telefone)" target="_blank" rel="noopener noreferrer">Abrir no WhatsApp</a>
          <button v-if="podeEditar && fornecedor.ativo && !fornecedor.servico" class="btn bp" type="button" @click="router.push({ name: 'compras', query: { novo: fornecedor.id } })">Novo pedido de compra</button>
        </div>
      </div>

      <div class="kpis">
        <div class="kpi"><span class="kpi-r">Comprado em {{ ano }}</span><strong class="kpi-v num">{{ reais(compras?.comprado_no_ano ?? 0) }}</strong><span class="kpi-d">notas lançadas no ano</span></div>
        <div class="kpi"><span class="kpi-r">Última compra</span><strong class="kpi-v num">{{ compras?.ultima_compra ? diaMes(compras.ultima_compra) : '–' }}</strong><span class="kpi-d">{{ compras?.ultima_nota ? `NF ${compras.ultima_nota}` : 'nenhuma nota ainda' }}</span></div>
        <div class="kpi"><span class="kpi-r">Prazo de entrega</span><strong class="kpi-v">{{ prazoTexto(fornecedor.prazo_entrega_dias) }}</strong><span class="kpi-d">usado para prever a entrega</span></div>
        <div class="kpi"><span class="kpi-r">Pedidos em aberto</span><strong class="kpi-v num">{{ compras?.pedidos_abertos ?? 0 }}</strong><span class="kpi-d">em Pedidos de compra</span></div>
      </div>

      <div class="grade-cards" style="--min-card: 360px">
        <CartaoFaixa titulo="Dados">
          <dl class="dl dl-larga">
            <dt>Razão social</dt><dd>{{ fornecedor.razao_social }}</dd>
            <dt>CNPJ</dt><dd class="num">{{ cnpjFormatado(fornecedor.cnpj) }}</dd>
            <dt>Inscrição estadual</dt><dd>{{ fornecedor.inscricao_estadual || '–' }}</dd>
            <dt>Contato</dt><dd>{{ fornecedor.contato || '–' }}<template v-if="fornecedor.telefone"> · {{ telefoneFormatado(fornecedor.telefone) }}</template></dd>
            <dt>E-mail</dt><dd>{{ fornecedor.email || '–' }}</dd>
            <dt>Endereço</dt><dd>{{ fornecedor.endereco || '–' }}</dd>
            <dt>Pagamento</dt><dd>{{ fornecedor.pagamento || '–' }}</dd>
            <dt>Pedido mínimo</dt><dd>{{ fornecedor.pedido_minimo ? reais(fornecedor.pedido_minimo) : '–' }}</dd>
            <template v-if="fornecedor.observacoes"><dt>Observações</dt><dd>{{ fornecedor.observacoes }}</dd></template>
          </dl>
          <div class="chips">
            <span class="sub-linha">Fornece</span>
            <span v-for="c in fornecedor.categorias" :key="c" class="tag">{{ nomes[c] ?? c }}</span>
            <span v-if="fornecedor.servico" class="tag ac">Serviço sob medida</span>
          </div>
        </CartaoFaixa>
        <CartaoFaixa titulo="Histórico">
          <template v-if="podeEditar" #acoes>
            <button class="btn bg bs" type="button" @click="alternarAtivo">{{ fornecedor.ativo ? 'Inativar' : 'Reativar' }}</button>
          </template>
          <p v-if="!eventos.length" class="nota">Nada registrado ainda.</p>
          <ul class="tl">
            <li v-for="(h, i) in eventos" :key="i">{{ textoDoEvento(h) }}<span>{{ quando(h.criado_em) }}<template v-if="h.usuario_nome"> · {{ h.usuario_nome }}</template></span></li>
          </ul>
          <p v-if="fornecedor.servico" class="nota">Serviço sob medida: os pedidos saem do projeto no montador e são acompanhados em Produção.</p>
        </CartaoFaixa>
      </div>

      <CartaoFaixa v-if="!fornecedor.servico" titulo="Produtos que fornece" sem-padding>
        <div class="rolagem-x">
          <table class="tbl">
            <thead><tr><th>Produto</th><th>Código no fornecedor</th><th class="direita">Custo médio</th><th><span class="sr-only">Ações</span></th></tr></thead>
            <tbody>
              <tr v-for="v in fornecedor.produtos" :key="v.id">
                <td><strong>{{ v.produto.nome }}</strong><span class="sub-linha bloco">{{ v.produto.codigo }} · {{ v.produto.categoria.nome }}</span></td>
                <td class="sub-linha">{{ v.codigo || '–' }}</td>
                <td class="direita num">{{ reais(v.produto.custo_medio) }}</td>
                <td class="direita"><button v-if="podeEditar" class="btn bg bs" type="button" @click="desvincular(v)">Tirar</button></td>
              </tr>
              <LinhaVazia v-if="!fornecedor.produtos.length" :colunas="4" compacto icone="catalogo" titulo="Ainda não há produtos" texto="O vínculo nasce sozinho na primeira nota de compra." />
            </tbody>
          </table>
        </div>
        <div v-if="podeEditar" class="linha-acoes corpo-nota">
          <div class="cresce"><SelectBusca id="vinc-produto" v-model="vinculo.produto_id" :opcoes="opcoesProdutos" vazio="Vincular produto…" rotulo="Produto a vincular" /></div>
          <label class="sr-only" for="vinc-codigo">Código no fornecedor</label>
          <input id="vinc-codigo" v-model="vinculo.codigo" class="in auto" maxlength="40" placeholder="Código no fornecedor" />
          <button class="btn bg" type="button" :disabled="!vinculo.produto_id" @click="vincular">Vincular</button>
        </div>
      </CartaoFaixa>

      <CartaoFaixa titulo="Notas de compra" sem-padding>
        <div class="rolagem-x">
          <table class="tbl">
            <thead><tr><th>Nota</th><th>Emissão</th><th>Itens</th><th class="direita">Total</th></tr></thead>
            <tbody>
              <tr v-for="n in notas.itens" :key="n.id">
                <td><strong>NF {{ n.numero }}</strong><span v-if="n.estornada_em" class="tag er">Estornada</span></td>
                <td class="sub-linha">{{ diaMes(n.emissao) }}</td>
                <td class="pequeno">{{ itensDaNota(n) }}</td>
                <td class="direita num">{{ reais(n.total) }}</td>
              </tr>
              <LinhaVazia v-if="!notas.itens.length" :colunas="4" compacto icone="compras" titulo="Ainda não há notas de compra" texto="As notas lançadas em Estoque para este fornecedor aparecem aqui." />
            </tbody>
          </table>
        </div>
      </CartaoFaixa>
    </template>
    <FornecedorFormModal v-if="editando" :fornecedor="fornecedor" :categorias="categorias" @fechar="editando = false" @salvo="salvo" />
  </section>
</template>
