<script setup>
// Novo pedido de compra: fornecedor, itens com quantidade e custo previsto, entrega prevista pelo prazo do fornecedor.
// Pode chegar preenchido pelas Sugestões de compra ou pela página do fornecedor.
import IconeMenu from '@/components/global/sidebar/IconeMenu.vue'
import { computed, onMounted, ref, watch } from 'vue'
import CampoDinheiro from '@/components/global/forms/CampoDinheiro.vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { todosOsProdutos } from '@/modules/catalogo/services/catalogo'
import { rotuloUnidade } from '@/modules/catalogo/services/unidades'
import { todosOsFornecedores } from '@/modules/fornecedores/services/fornecedores'
import { reais } from '@/modules/orcamentos/services/proposta'
import { hojeIso } from '@/services/formatos'
import { criarPedido, somarDias } from '../services/compras'

const props = defineProps({ inicial: { type: Object, default: () => ({}) } })
const emit = defineEmits(['fechar', 'criado'])
const hoje = hojeIso()

const fornecedores = ref([])
const produtos = ref([])
const fornecedorId = ref(props.inicial.fornecedor_id ?? null)
const entrega = ref('')
const frete = ref(0)
const observacoes = ref('')
const linhaVazia = () => ({ produto_id: null, quantidade: '', custo_previsto: '' })
const itens = ref(props.inicial.itens?.length ? props.inicial.itens.map((i) => ({ ...i })) : [linhaVazia()])
const erro = ref('')
const enviando = ref(false)

const fornecedor = computed(() => fornecedores.value.find((f) => f.id === fornecedorId.value) ?? null)
const opcoesFornecedores = computed(() => fornecedores.value.filter((f) => !f.servico).map((f) => ({ valor: f.id, rotulo: f.nome_fantasia })))
const opcoesProdutos = computed(() => produtos.value.map((p) => ({ valor: p.id, rotulo: `${p.codigo} · ${p.nome}` })))
const produto = (id) => produtos.value.find((p) => p.id === id)
const total = computed(() => itens.value.reduce((s, i) => s + Number(i.quantidade || 0) * Number(i.custo_previsto || 0), 0))

// Entrega prevista = hoje + prazo do fornecedor (só preenche se ainda está vazia ou veio do prazo).
let entregaPeloPrazo = true
watch(fornecedor, (f) => {
  if (f && entregaPeloPrazo) entrega.value = somarDias(hoje, f.prazo_entrega_dias ?? 7)
})
const mudarEntrega = (e) => {
  entregaPeloPrazo = false
  entrega.value = e.target.value
}

function escolherProduto(item, id) {
  const p = produto(id)
  if (p && item.custo_previsto === '' && Number(p.custo_medio)) item.custo_previsto = Number(p.custo_medio).toFixed(2)
}

const remover = (n) => (itens.value = itens.value.filter((_, i) => i !== n))

async function criar() {
  erro.value = ''
  const validos = itens.value.filter((i) => i.produto_id)
  if (!fornecedorId.value || !entrega.value || !validos.length) {
    erro.value = 'Escolha o fornecedor, a entrega prevista e pelo menos um produto.'
    return
  }
  if (validos.some((i) => !(Number(i.quantidade) > 0))) {
    erro.value = 'Cada produto precisa de quantidade.'
    return
  }
  if (new Set(validos.map((i) => i.produto_id)).size !== validos.length) {
    erro.value = 'O mesmo produto aparece duas vezes. Some as quantidades numa linha só.'
    return
  }
  enviando.value = true
  try {
    const pedido = await criarPedido({
      fornecedor_id: fornecedorId.value,
      entrega_prevista: entrega.value,
      frete: Number(frete.value || 0).toFixed(2),
      observacoes: observacoes.value.trim() || null,
      itens: validos.map((i) => ({
        produto_id: i.produto_id,
        quantidade: Number(i.quantidade).toFixed(2),
        custo_previsto: i.custo_previsto === '' ? null : Number(i.custo_previsto).toFixed(4),
      })),
    })
    emit('criado', pedido)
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
  <JanelaModal titulo="Novo pedido de compra" subtitulo="O que foi pedido ao fornecedor. O custo de verdade vem da nota quando chegar." extra-larga @fechar="emit('fechar')">
    <div class="grade-campos">
      <div class="campo">
        <label for="pc-forn">Fornecedor</label>
        <SelectBusca id="pc-forn" v-model="fornecedorId" :opcoes="opcoesFornecedores" vazio="Escolha o fornecedor" />
      </div>
      <label class="campo">Entrega prevista<input :value="entrega" class="in" type="date" :min="hoje" @input="mudarEntrega" /></label>
      <div class="campo">
        <label for="pc-frete">Frete previsto</label>
        <CampoDinheiro id="pc-frete" v-model="frete" />
      </div>
      <p v-if="fornecedor" class="nota campo-largo">{{ fornecedor.pagamento || 'Sem condição de pagamento cadastrada' }}<template v-if="fornecedor.pedido_minimo"> · pedido mínimo {{ reais(fornecedor.pedido_minimo) }}</template></p>
    </div>

    <div class="nota-itens">
      <div v-for="(item, n) in itens" :key="n" class="nota-linha">
        <div class="campo">
          <label :for="`pc-prod-${n}`" :class="{ 'sr-only': n > 0 }">Produto</label>
          <SelectBusca :id="`pc-prod-${n}`" v-model="item.produto_id" :opcoes="opcoesProdutos" vazio="Escolha o produto" @update:model-value="(id) => escolherProduto(item, id)" />
        </div>
        <label class="campo"><span :class="{ 'sr-only': n > 0 }">Quantidade<template v-if="produto(item.produto_id)"> ({{ rotuloUnidade(produto(item.produto_id).unidade) }})</template></span><input v-model="item.quantidade" class="in num" type="number" min="0.01" step="0.01" /></label>
        <label class="campo"><span :class="{ 'sr-only': n > 0 }">Custo previsto (R$)</span><input v-model="item.custo_previsto" class="in num" type="number" min="0" step="0.01" /></label>
        <div class="campo"><span :class="{ 'sr-only': n > 0 }">Estimado</span><span class="valor-campo num">{{ reais(Number(item.quantidade || 0) * Number(item.custo_previsto || 0)) }}</span></div>
        <button class="btn bg bs bi" type="button" :aria-label="`Tirar a linha ${n + 1}`" :disabled="itens.length === 1" @click="remover(n)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
      </div>
      <button class="btn bg bs" type="button" @click="itens.push(linhaVazia())"><IconeMenu nome="adicionar" />Produto</button>
    </div>

    <label class="campo">Observações<input v-model="observacoes" class="in" maxlength="500" placeholder="cor, lote, quem vai receber…" /></label>
    <div class="linha-total">
      <span>Frete {{ reais(frete) }}</span>
      <strong class="num">Estimado {{ reais(total + Number(frete || 0)) }}</strong>
    </div>
    <p v-if="fornecedor?.pedido_minimo && total < Number(fornecedor.pedido_minimo)" class="nota texto-alerta">Faltam {{ reais(Number(fornecedor.pedido_minimo) - total) }} para o pedido mínimo do fornecedor.</p>
    <p v-if="erro" class="aviso-erro" role="alert">{{ erro }}</p>
    <template #rodape>
      <button class="btn bg" type="button" @click="emit('fechar')">Cancelar</button>
      <button class="btn bp" type="button" :disabled="enviando" @click="criar">{{ enviando ? 'Criando…' : 'Criar pedido' }}</button>
    </template>
  </JanelaModal>
</template>
