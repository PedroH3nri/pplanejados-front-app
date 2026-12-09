<script setup>
// Sugestões de compra (protótipo aprovado): o que falta, separado por fornecedor de costume.
// Sugerido = 2 × mínimo − livre − a caminho. A quantidade pode ser ajustada antes de gerar o pedido.
import { computed, onMounted, ref } from 'vue'
import EstadoVazio from '@/components/global/tabelas/EstadoVazio.vue'
import FotoProduto from '@/modules/catalogo/components/FotoProduto.vue'
import { quantidade as qtd, rotuloUnidade } from '@/modules/catalogo/services/unidades'
import { prazoTexto } from '@/modules/fornecedores/services/fornecedores'
import { reais } from '@/modules/orcamentos/services/proposta'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { useAvisosStore } from '@/stores/avisos'
import NovoPedidoModal from '../components/NovoPedidoModal.vue'
import { sugestoesDeCompra } from '../services/compras'

const sessao = useSessaoStore()
const avisos = useAvisosStore()
const podeEditar = sessao.pode('editar_inventario')
const grupos = ref([])
const quantidades = ref({})
const estado = ref('carregando')
const novo = ref(null)

const chave = (g, i) => `${g.fornecedor?.id ?? 'sem'}:${i.produto.id}`
const estimado = (g, i) => Number(quantidades.value[chave(g, i)] || 0) * Number(i.custo_medio)
const totalGrupo = (g) => g.itens.reduce((s, i) => s + estimado(g, i), 0)
const motivo = (i) =>
  Number(i.livre) < Number(i.estoque_minimo)
    ? Number(i.reservado) ? 'Abaixo do mínimo, com reserva' : 'Abaixo do mínimo'
    : 'Reservado em ordens'

const indicadores = computed(() => {
  const itens = grupos.value.flatMap((g) => g.itens.map((i) => ({ g, i })))
  return [
    { rotulo: 'Produtos para comprar', valor: String(itens.length), detalhe: 'abaixo do mínimo ou reservados', alerta: itens.length > 0 },
    { rotulo: 'Fornecedores', valor: String(grupos.value.filter((g) => g.fornecedor).length), detalhe: 'um pedido por fornecedor' },
    { rotulo: 'Valor estimado', valor: reais(itens.reduce((s, { g, i }) => s + estimado(g, i), 0)), detalhe: 'pelo custo médio' },
    { rotulo: 'Já a caminho', valor: String(itens.filter(({ i }) => Number(i.a_caminho) > 0).length), detalhe: 'descontado da sugestão' },
  ]
})

function gerar(g) {
  const itens = g.itens
    .filter((i) => Number(quantidades.value[chave(g, i)]) > 0)
    .map((i) => ({ produto_id: i.produto.id, quantidade: String(quantidades.value[chave(g, i)]), custo_previsto: Number(i.custo_medio) ? Number(i.custo_medio).toFixed(2) : '' }))
  if (!itens.length) {
    avisos.erro('Coloque a quantidade de pelo menos um produto.')
    return
  }
  novo.value = { fornecedor_id: g.fornecedor?.id ?? null, itens }
}

async function carregar() {
  estado.value = 'carregando'
  try {
    grupos.value = await sugestoesDeCompra()
    quantidades.value = Object.fromEntries(grupos.value.flatMap((g) => g.itens.map((i) => [chave(g, i), Number(i.sugerido)])))
    estado.value = 'pronto'
  } catch {
    estado.value = 'erro'
  }
}

function criado(p) {
  novo.value = null
  avisos.mostrar(`${p.codigo} criado. Veja em Pedidos de compra.`)
  carregar()
}

onMounted(carregar)
</script>

<template>
  <section class="tela">
    <div class="cab">
      <div>
        <h1>Sugestões de compra</h1>
        <p>O que falta para a marcenaria, separado por fornecedor para virar um pedido de compra de cada vez.</p>
      </div>
    </div>

    <div class="kpis" aria-live="polite">
      <div v-for="k in indicadores" :key="k.rotulo" class="kpi">
        <span class="kpi-r">{{ k.rotulo }}</span>
        <strong class="kpi-v num">{{ k.valor }}</strong>
        <span class="kpi-d" :class="{ 'texto-alerta': k.alerta }">{{ k.detalhe }}</span>
      </div>
    </div>

    <p v-if="estado === 'erro'" class="aviso-erro" role="alert">Não foi possível carregar as sugestões. Recarregue a página.</p>
    <div v-if="estado === 'pronto' && !grupos.length" class="card">
      <EstadoVazio icone="compras" titulo="Nada para comprar agora" texto="Tudo está acima do mínimo, descontando o que já está a caminho." />
    </div>

    <div v-for="g in grupos" :key="g.fornecedor?.id ?? 'sem'" class="card sem-padding">
      <div class="sug-cab">
        <div class="cresce">
          <h2>{{ g.fornecedor?.nome_fantasia ?? 'Sem fornecedor de costume' }}</h2>
          <span class="sub-linha">
            {{ g.itens.length }} {{ g.itens.length === 1 ? 'produto' : 'produtos' }}
            <template v-if="g.fornecedor"> · entrega em {{ prazoTexto(g.prazo_entrega_dias) }} · {{ g.pagamento || 'pagamento a combinar' }}<template v-if="g.pedido_minimo"> · pedido mínimo {{ reais(g.pedido_minimo) }}</template></template>
            <template v-else> · vincule um fornecedor ao produto na página do fornecedor</template>
          </span>
        </div>
        <div class="direita">
          <strong class="num">{{ reais(totalGrupo(g)) }}</strong>
          <span v-if="g.pedido_minimo && totalGrupo(g) < Number(g.pedido_minimo)" class="bloco pequeno texto-alerta">faltam {{ reais(Number(g.pedido_minimo) - totalGrupo(g)) }} para o mínimo</span>
        </div>
        <button v-if="podeEditar" class="btn bp" type="button" @click="gerar(g)">Gerar pedido de compra</button>
      </div>
      <div class="rolagem-x">
        <table class="tbl">
          <thead>
            <tr><th class="col-foto"><span class="sr-only">Foto</span></th><th>Produto</th><th>Por quê</th><th class="direita">Livre</th><th class="direita">Mínimo</th><th>A caminho</th><th class="direita">Comprar</th><th class="direita">Estimado</th></tr>
          </thead>
          <tbody>
            <tr v-for="i in g.itens" :key="i.produto.id">
              <td><FotoProduto :produto="{ ...i.produto, tem_foto: i.tem_foto, categoria: { nome: i.categoria } }" /></td>
              <td><strong>{{ i.produto.nome }}</strong><span class="sub-linha bloco">{{ i.categoria }} · {{ reais(i.custo_medio) }}</span></td>
              <td class="sub-linha pequeno">{{ motivo(i) }}</td>
              <td class="direita num sem-quebra texto-alerta">{{ qtd(i.livre, i.produto.unidade) }}</td>
              <td class="direita num sem-quebra sub-linha">{{ qtd(i.estoque_minimo, i.produto.unidade) }}</td>
              <td class="sub-linha pequeno">{{ Number(i.a_caminho) ? `${qtd(i.a_caminho, i.produto.unidade)} · ${i.pedidos_a_caminho.join(', ')}` : '–' }}</td>
              <td class="direita">
                <label class="qtd-compra">
                  <span class="sr-only">Quantidade a comprar de {{ i.produto.nome }}</span>
                  <input v-model.number="quantidades[chave(g, i)]" class="in num" type="number" min="0" step="1" :disabled="!podeEditar" />
                  <small>{{ rotuloUnidade(i.produto.unidade) }}</small>
                </label>
              </td>
              <td class="direita num sem-quebra">{{ reais(estimado(g, i)) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
    <p class="nota">Sugerido = 2 × mínimo − livre − o que já está a caminho. Livre é o saldo menos o reservado nas ordens de produção. Ajuste a quantidade antes de gerar o pedido.</p>

    <NovoPedidoModal v-if="novo" :inicial="novo" @fechar="novo = null" @criado="criado" />
  </section>
</template>
