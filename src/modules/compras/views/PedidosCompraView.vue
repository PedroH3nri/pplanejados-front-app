<script setup>
// Pedidos de compra (protótipo aprovado): o que está vindo, prazo e situação. Receber lança a nota do pedido.
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Paginacao from '@/components/global/tabelas/Paginacao.vue'
import LinhaVazia from '@/components/global/tabelas/LinhaVazia.vue'
import { quantidade as qtd } from '@/modules/catalogo/services/unidades'
import NotaEntradaModal from '@/modules/estoque/components/NotaEntradaModal.vue'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { useAvisosStore } from '@/stores/avisos'
import { diaMes, hojeIso } from '@/services/formatos'
import NovoPedidoModal from '../components/NovoPedidoModal.vue'
import PedidoModal from '../components/PedidoModal.vue'
import { SITUACOES, diasDeAtraso, listarPedidos, pedidoAberto, resumoCompras, resumoItens, sugestoesDeCompra } from '../services/compras'

const sessao = useSessaoStore()
const avisos = useAvisosStore()
const rota = useRoute()
const router = useRouter()
const podeEditar = sessao.pode('editar_inventario')
const hoje = hojeIso()
const ABAS = [{ id: '', rotulo: 'Todos' }, ...['aguardando', 'atrasado', 'parcial', 'recebido', 'cancelado'].map((id) => ({ id, rotulo: SITUACOES[id].rotulo }))]
const situacao = ref('')
const busca = ref('')
const pagina = ref(0)
const resultado = ref({ itens: [], total: 0 })
const resumo = ref(null)
const produtosParaComprar = ref(0)
const estado = ref('carregando')
const novo = ref(rota.query.novo ? { fornecedor_id: rota.query.novo } : null)
const aberto = ref(null)
const recebendo = ref(null)
let espera = null

const indicadores = computed(() => {
  const r = resumo.value
  if (!r) return []
  return [
    { rotulo: 'A caminho', valor: String(r.a_caminho), detalhe: r.fornecedores_a_caminho.join(', ') || 'nada pedido' },
    { rotulo: 'Próxima entrega', valor: r.proxima_entrega ? diaMes(r.proxima_entrega) : '–', detalhe: r.proxima_entrega_pedido ?? 'nenhuma prevista' },
    { rotulo: 'Atrasados', valor: String(r.atrasados), detalhe: r.atrasados ? 'cobre o fornecedor ou remarque' : 'nenhum atraso', alerta: r.atrasados > 0 },
    { rotulo: 'Recebidos no mês', valor: String(r.recebidos_no_mes), detalhe: 'pedidos completos' },
  ]
})

async function carregar() {
  estado.value = 'carregando'
  try {
    resultado.value = await listarPedidos({ situacao: situacao.value || undefined, busca: busca.value.trim() || undefined, limite: 10, deslocamento: pagina.value * 10 })
    estado.value = 'pronto'
  } catch {
    estado.value = 'erro'
  }
}

function recarregarDoInicio() {
  if (pagina.value === 0) carregar()
  else pagina.value = 0
}

function escolherSituacao(id) {
  situacao.value = id
  recarregarDoInicio()
}

async function atualizarResumo() {
  const [r, sugestoes] = await Promise.all([resumoCompras().catch(() => resumo.value), sugestoesDeCompra().catch(() => [])])
  resumo.value = r
  produtosParaComprar.value = sugestoes.reduce((s, g) => s + g.itens.length, 0)
}

function limparBusca() {
  situacao.value = ''
  if (busca.value) busca.value = ''
  else recarregarDoInicio()
}

function fecharNovo() {
  novo.value = null
  if (rota.query.novo) router.replace({ query: {} })
}

function depoisDeMudar(texto) {
  fecharNovo()
  recebendo.value = null
  if (texto) avisos.mostrar(texto)
  atualizarResumo()
  carregar()
}

function receber(pedido) {
  aberto.value = null
  recebendo.value = pedido
}

watch(busca, () => {
  clearTimeout(espera)
  espera = setTimeout(recarregarDoInicio, 250)
})
watch(pagina, carregar)

onMounted(() => {
  carregar()
  atualizarResumo()
})
</script>

<template>
  <section class="tela">
    <div class="cab">
      <div>
        <h1>Pedidos de compra</h1>
        <p>O que foi pedido aos fornecedores: o que está vindo, o prazo e a situação. O custo vem da nota fiscal quando a mercadoria chega.</p>
      </div>
      <div v-if="podeEditar" class="cab-acoes">
        <button class="btn bp" type="button" @click="novo = {}">Novo pedido</button>
      </div>
    </div>

    <div class="kpis" aria-live="polite">
      <div v-for="k in indicadores" :key="k.rotulo" class="kpi">
        <span class="kpi-r">{{ k.rotulo }}</span>
        <strong class="kpi-v num">{{ k.valor }}</strong>
        <span class="kpi-d" :class="{ 'texto-alerta': k.alerta }">{{ k.detalhe }}</span>
      </div>
    </div>

    <div v-if="produtosParaComprar" class="card faixa-aviso">
      <span class="tag wn">{{ produtosParaComprar }} {{ produtosParaComprar === 1 ? 'produto' : 'produtos' }}</span>
      <span class="cresce">{{ produtosParaComprar === 1 ? 'precisa' : 'precisam' }} de compra, separados por fornecedor.</span>
      <RouterLink class="btn bg bs" :to="{ name: 'sugestoes' }">Ver sugestões de compra</RouterLink>
    </div>

    <div class="filtros">
      <label class="busca campo-filtro">
        <span class="sr-only">Buscar pedidos de compra</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
        <input v-model="busca" class="in" type="search" placeholder="Pedido, fornecedor ou produto" />
      </label>
      <div class="seg" role="group" aria-label="Situação">
        <button v-for="a in ABAS" :key="a.id" type="button" :aria-pressed="situacao === a.id" @click="escolherSituacao(a.id)">{{ a.rotulo }}</button>
      </div>
    </div>

    <p v-if="estado === 'erro'" class="aviso-erro" role="alert">Não foi possível carregar os pedidos. Recarregue a página.</p>

    <div class="card rolagem-x">
      <table class="tbl" :aria-busy="estado === 'carregando'">
        <thead>
          <tr><th>Pedido</th><th>Fornecedor</th><th>Pedido em</th><th>Entrega prevista</th><th>Itens</th><th>Situação</th><th><span class="sr-only">Ações</span></th></tr>
        </thead>
        <tbody>
          <tr v-for="p in resultado.itens" :key="p.id">
            <td><button class="lk" type="button" @click="aberto = p.id"><strong>{{ p.codigo }}</strong></button></td>
            <td>{{ p.fornecedor.nome_fantasia }}</td>
            <td class="sub-linha">{{ diaMes(p.pedido_em) }}</td>
            <td :class="{ 'texto-erro': p.situacao === 'atrasado' }">{{ diaMes(p.entrega_prevista) }}</td>
            <td class="pequeno">{{ resumoItens(p.itens, qtd) }}</td>
            <td>
              <span :class="SITUACOES[p.situacao].classe">{{ SITUACOES[p.situacao].rotulo }}</span>
              <span v-if="p.situacao === 'atrasado'" class="sub-linha bloco">{{ diasDeAtraso(p.entrega_prevista, hoje) }} dias</span>
            </td>
            <td class="direita sem-quebra">
              <button v-if="podeEditar && pedidoAberto(p)" class="btn bg bs" type="button" @click="receber(p)">Receber</button>
              <button v-else class="btn bg bs" type="button" @click="aberto = p.id">Detalhes</button>
            </td>
          </tr>
          <LinhaVazia
            v-if="estado === 'pronto' && !resultado.itens.length"
            :colunas="7"
            icone="compras"
            :titulo="busca || situacao ? 'Nenhum pedido encontrado' : 'Ainda não há pedidos de compra'"
            :texto="busca || situacao ? 'Nada com essa busca ou situação. Tente outros termos.' : 'Monte o pedido pelas sugestões de compra ou crie um direto para o fornecedor.'"
          >
            <template #acoes>
              <button v-if="busca || situacao" class="btn bg" type="button" @click="limparBusca">Limpar busca</button>
              <button v-else-if="podeEditar" class="btn bp" type="button" @click="novo = {}">Novo pedido</button>
            </template>
          </LinhaVazia>
        </tbody>
      </table>
      <Paginacao v-model:pagina="pagina" :total="resultado.total" />
    </div>
    <p class="nota">Receber lança a nota fiscal do pedido: soma ao saldo, atualiza o custo médio e marca o pedido como parcial ou recebido.</p>

    <NovoPedidoModal v-if="novo" :inicial="novo" @fechar="fecharNovo" @criado="(p) => depoisDeMudar(`${p.codigo} criado.`)" />
    <PedidoModal v-if="aberto" :pedido-id="aberto" :pode-editar="podeEditar" @fechar="aberto = null" @mudou="depoisDeMudar('')" @receber="receber" />
    <NotaEntradaModal v-if="recebendo" :pedido="recebendo" @fechar="recebendo = null" @lancada="(n) => depoisDeMudar(`NF ${n.numero} lançada no estoque.`)" />
  </section>
</template>
