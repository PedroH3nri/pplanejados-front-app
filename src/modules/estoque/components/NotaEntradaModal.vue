<script setup>
// Registrar entrada por nota fiscal de compra: soma ao saldo, rateia o frete pelo valor dos itens
// e atualiza o custo médio. Pode apontar o pedido de compra (já vem com o que falta chegar).
import IconeMenu from '@/components/global/sidebar/IconeMenu.vue'
import { computed, onMounted, ref, watch } from 'vue'
import CampoDinheiro from '@/components/global/forms/CampoDinheiro.vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { todosOsProdutos } from '@/modules/catalogo/services/catalogo'
import { rotuloUnidade } from '@/modules/catalogo/services/unidades'
import { listarPedidos, pedidoAberto } from '@/modules/compras/services/compras'
import { todosOsFornecedores } from '@/modules/fornecedores/services/fornecedores'
import { reais } from '@/modules/orcamentos/services/proposta'
import { hojeIso } from '@/services/formatos'
import { lancarNota, ratearFrete } from '../services/estoque'

const props = defineProps({ pedido: { type: Object, default: null } })
const emit = defineEmits(['fechar', 'lancada'])
const hoje = hojeIso()

const fornecedores = ref([])
const produtos = ref([])
const pedidos = ref([])
const fornecedorId = ref(props.pedido?.fornecedor.id ?? null)
const pedidoId = ref(props.pedido?.id ?? null)
const numero = ref('')
const serie = ref('1')
const chave = ref('')
const emissao = ref(hoje)
const frete = ref(0)
const itens = ref([])
const erro = ref('')
const enviando = ref(false)

const linhaVazia = () => ({ produto_id: null, quantidade: '', custo_unitario: '' })
const doPedido = (p) =>
  p.itens
    .map((i) => ({ produto_id: i.produto.id, quantidade: String(Number(i.quantidade) - Number(i.recebido)), custo_unitario: i.custo_previsto ?? '' }))
    .filter((i) => Number(i.quantidade) > 0)
itens.value = props.pedido ? doPedido(props.pedido) : [linhaVazia()]

const opcoesFornecedores = computed(() => fornecedores.value.map((f) => ({ valor: f.id, rotulo: f.nome_fantasia })))
const opcoesProdutos = computed(() => produtos.value.map((p) => ({ valor: p.id, rotulo: `${p.codigo} · ${p.nome}` })))
const opcoesPedidos = computed(() => pedidos.value.map((p) => ({ valor: p.id, rotulo: `${p.codigo} · entrega ${p.entrega_prevista.split('-').reverse().slice(0, 2).join('/')}` })))
const unidade = (id) => rotuloUnidade(produtos.value.find((p) => p.id === id)?.unidade ?? '')
const valorItem = (i) => Number(i.quantidade || 0) * Number(i.custo_unitario || 0)
const totalProdutos = computed(() => itens.value.reduce((s, i) => s + valorItem(i), 0))
const fretes = computed(() => ratearFrete(frete.value, itens.value))

watch(fornecedorId, async (id, antes) => {
  if (antes !== undefined && id !== antes && pedidoId.value && pedidos.value.find((p) => p.id === pedidoId.value)?.fornecedor.id !== id) pedidoId.value = null
  pedidos.value = id ? (await listarPedidos({ fornecedor_id: id, limite: 100 }).catch(() => ({ itens: [] }))).itens.filter(pedidoAberto) : []
}, { immediate: true })

watch(pedidoId, (id, antes) => {
  if (!id || id === antes || antes === undefined) return
  const p = pedidos.value.find((x) => x.id === id)
  if (p) itens.value = doPedido(p)
})

const remover = (n) => (itens.value = itens.value.filter((_, i) => i !== n))

async function lancar() {
  erro.value = ''
  const validos = itens.value.filter((i) => i.produto_id)
  if (!fornecedorId.value || !Number(numero.value) || !validos.length) {
    erro.value = 'Escolha o fornecedor, o número da nota e pelo menos um produto.'
    return
  }
  if (validos.some((i) => !(Number(i.quantidade) > 0) || Number(i.custo_unitario) < 0 || i.custo_unitario === '')) {
    erro.value = 'Cada produto precisa de quantidade e custo unitário.'
    return
  }
  if (new Set(validos.map((i) => i.produto_id)).size !== validos.length) {
    erro.value = 'O mesmo produto aparece duas vezes. Some as quantidades numa linha só.'
    return
  }
  enviando.value = true
  try {
    const nota = await lancarNota({
      fornecedor_id: fornecedorId.value,
      numero: Number(numero.value),
      serie: serie.value || '1',
      chave: chave.value.replace(/\D/g, '') || null,
      emissao: emissao.value,
      frete: Number(frete.value || 0).toFixed(2),
      pedido_compra_id: pedidoId.value || null,
      itens: validos.map((i) => ({ produto_id: i.produto_id, quantidade: Number(i.quantidade).toFixed(2), custo_unitario: Number(i.custo_unitario).toFixed(4) })),
    })
    emit('lancada', nota)
  } catch (e) {
    erro.value = e.message
  } finally {
    enviando.value = false
  }
}

onMounted(async () => {
  ;[fornecedores.value, produtos.value] = await Promise.all([todosOsFornecedores().catch(() => []), todosOsProdutos().catch(() => [])])
})
</script>

<template>
  <JanelaModal titulo="Registrar entrada" subtitulo="Nota fiscal de compra: soma ao saldo e atualiza o custo médio." extra-larga @fechar="emit('fechar')">
    <div class="grade-campos">
      <div class="campo">
        <label for="nota-forn">Fornecedor</label>
        <SelectBusca id="nota-forn" v-model="fornecedorId" :opcoes="opcoesFornecedores" vazio="Escolha o fornecedor" />
      </div>
      <label class="campo">Número da nota<input v-model="numero" class="in num" inputmode="numeric" maxlength="9" /></label>
      <label class="campo">Série<input v-model="serie" class="in num" inputmode="numeric" maxlength="3" /></label>
      <label class="campo">Emissão<input v-model="emissao" class="in" type="date" :max="hoje" /></label>
      <div class="campo">
        <label for="nota-frete">Frete</label>
        <CampoDinheiro id="nota-frete" v-model="frete" />
      </div>
      <div class="campo">
        <label for="nota-pedido">Pedido de compra</label>
        <SelectBusca id="nota-pedido" v-model="pedidoId" :opcoes="opcoesPedidos" vazio="Sem pedido" />
      </div>
      <label class="campo campo-largo">Chave de acesso (opcional)<input v-model="chave" class="in num" maxlength="54" placeholder="44 dígitos" /></label>
    </div>

    <div class="nota-itens">
      <div v-for="(item, n) in itens" :key="n" class="nota-linha">
        <div class="campo">
          <label :for="`nota-prod-${n}`" :class="{ 'sr-only': n > 0 }">Produto</label>
          <SelectBusca :id="`nota-prod-${n}`" v-model="item.produto_id" :opcoes="opcoesProdutos" vazio="Escolha o produto" />
        </div>
        <label class="campo"><span :class="{ 'sr-only': n > 0 }">Quantidade<template v-if="item.produto_id"> ({{ unidade(item.produto_id) }})</template></span><input v-model="item.quantidade" class="in num" type="number" min="0.01" step="0.01" /></label>
        <label class="campo"><span :class="{ 'sr-only': n > 0 }">Custo unitário (R$)</span><input v-model="item.custo_unitario" class="in num" type="number" min="0" step="0.01" /></label>
        <div class="campo"><span :class="{ 'sr-only': n > 0 }">Valor · frete</span><span class="valor-campo num">{{ reais(valorItem(item)) }}<span v-if="fretes[n]" class="sub-linha"> + {{ reais(fretes[n]) }}</span></span></div>
        <button class="btn bg bs bi" type="button" :aria-label="`Tirar a linha ${n + 1}`" :disabled="itens.length === 1" @click="remover(n)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
      </div>
      <button class="btn bg bs" type="button" @click="itens.push(linhaVazia())"><IconeMenu nome="adicionar" />Produto</button>
    </div>

    <div class="linha-total">
      <span>Produtos {{ reais(totalProdutos) }} · frete {{ reais(frete) }}</span>
      <strong class="num">Total da nota {{ reais(totalProdutos + Number(frete || 0)) }}</strong>
    </div>
    <p class="nota">O frete é rateado pelo valor de cada item e entra no custo médio. Nota lançada não se edita: se errar, estorne e lance de novo.</p>
    <p v-if="erro" class="aviso-erro" role="alert">{{ erro }}</p>
    <template #rodape>
      <button class="btn bg" type="button" @click="emit('fechar')">Cancelar</button>
      <button class="btn bp" type="button" :disabled="enviando" @click="lancar">{{ enviando ? 'Lançando…' : 'Lançar nota' }}</button>
    </template>
  </JanelaModal>
</template>
