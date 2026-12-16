<script setup>
// Pagamentos (protótipo aprovado): o que cada cliente já pagou e o que falta receber.
// Abas A receber, Recebidos, Por venda e Indicações; 10 por página; CSV para o Excel.
import { computed, onMounted, ref, watch } from 'vue'
import { confirmar } from '@/components/global/feedback/confirmar'
import Paginacao from '@/components/global/tabelas/Paginacao.vue'
import EstadoVazio from '@/components/global/tabelas/EstadoVazio.vue'
import LinhaVazia from '@/components/global/tabelas/LinhaVazia.vue'
import { reais } from '@/modules/orcamentos/services/proposta'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { diaMes, hojeIso } from '@/services/formatos'
import { useAvisosStore } from '@/stores/avisos'
import RegistrarRecebimentoModal from '../components/RegistrarRecebimentoModal.vue'
import { SITUACAO_INDICACAO, SITUACAO_VENDA, rotuloParcela, textoIndicacao } from '../services/parcelas'
import { baixarCsv, comprovante, listarParcelas, listarVendas, pagarIndicacao, resumoPagamentos } from '../services/vendas'

const sessao = useSessaoStore()
const avisos = useAvisosStore()
const hoje = hojeIso()
const MES = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' }).format(new Date(`${hoje}T12:00:00Z`))

const ABAS = [
  { valor: 'receber', rotulo: 'A receber' },
  { valor: 'recebidos', rotulo: 'Recebidos' },
  { valor: 'vendas', rotulo: 'Por venda' },
  { valor: 'indicacoes', rotulo: 'Indicações' },
]
const NOTAS = {
  receber: 'Registrar a entrada libera os móveis da venda para a marcenaria. Boleto e Pix podem ser baixados sozinhos quando a integração com o banco entrar; por enquanto, o registro é manual com comprovante.',
  recebidos: 'Cada recebimento guarda quem registrou, quando e o comprovante.',
  vendas: 'Uma venda nasce quando o cliente aprova o orçamento e a venda é fechada. Produção e montagem seguem nas telas próprias; aqui fica só o dinheiro.',
  indicacoes: 'Indicação sai do lucro da empresa e só é paga depois que a entrada da venda cai.',
}

const aba = ref('receber')
const pagina = ref(0)
const resultado = ref({ itens: [], total: 0 })
const resumo = ref(null)
const estado = ref('carregando')
const recebendo = ref(null)
const podeReceber = sessao.pode('receber_pagamento')
const podePagarIndicacao = sessao.pode('pagar_indicacao')
const ehParcelas = computed(() => aba.value === 'receber' || aba.value === 'recebidos')

const indicadores = computed(() => {
  const r = resumo.value
  if (!r) return []
  return [
    { rotulo: `A receber em ${MES}`, valor: reais(r.a_receber_mes), detalhe: `${r.a_receber_mes_qtd} ${r.a_receber_mes_qtd === 1 ? 'pagamento' : 'pagamentos'}` },
    { rotulo: `Recebido em ${MES}`, valor: reais(r.recebido_mes), detalhe: `até hoje, ${diaMes(hoje)}` },
    { rotulo: 'Atrasado', valor: reais(r.atrasado), detalhe: r.atrasado_qtd ? `${r.atrasado_qtd} ${r.atrasado_qtd === 1 ? 'parcela' : 'parcelas'}` : 'nada atrasado', alerta: r.atrasado_qtd > 0 },
    { rotulo: 'Entradas aguardando', valor: String(r.entradas_aguardando), detalhe: r.entradas_aguardando ? 'a marcenaria começa quando cair' : 'todas recebidas', alerta: r.entradas_aguardando > 0 },
  ]
})

async function carregar() {
  estado.value = 'carregando'
  const pag = { limite: 10, deslocamento: pagina.value * 10 }
  try {
    resultado.value = ehParcelas.value
      ? await listarParcelas({ aba: aba.value, ...pag })
      : await listarVendas({ indicacoes: aba.value === 'indicacoes' ? true : undefined, ...pag })
    estado.value = 'pronto'
  } catch {
    estado.value = 'erro'
  }
}

const atualizarResumo = () => resumoPagamentos().then((r) => (resumo.value = r)).catch(() => {})

function trocarAba(valor) {
  if (aba.value === valor) return
  aba.value = valor
  resultado.value = { itens: [], total: 0 }
  if (pagina.value === 0) carregar()
  else pagina.value = 0
}

function recebida(parcela) {
  recebendo.value = null
  avisos.mostrar(`${parcela.descricao} de ${parcela.cliente.nome} recebida.`)
  carregar()
  atualizarResumo()
}

// Arquivo protegido: vem com o token, abre numa aba nova e o endereço temporário é liberado depois.
async function abrirComprovante(parcela) {
  const janela = window.open('', '_blank')
  try {
    const url = URL.createObjectURL(await comprovante(parcela.id))
    if (janela) {
      janela.opener = null
      janela.location.href = url
    } else {
      window.location.href = url
    }
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  } catch (e) {
    janela?.close()
    avisos.erro(e.message)
  }
}

async function exportar() {
  const qual = ehParcelas.value ? aba.value : 'receber'
  try {
    const url = URL.createObjectURL(await baixarCsv(qual))
    const link = Object.assign(document.createElement('a'), { href: url, download: `pagamentos-${qual}.csv` })
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    avisos.mostrar('CSV de pagamentos baixado (abre direto no Excel).')
  } catch (e) {
    avisos.erro(e.message)
  }
}

async function marcarIndicacaoPaga(venda) {
  const ok = await confirmar({
    titulo: 'Marcar a indicação como paga?',
    texto: `${venda.indicador || 'Indicação'} · ${reais(venda.indicacao)} da venda ${venda.codigo}.`,
    botao: 'Sim, foi paga',
  })
  if (!ok) return
  try {
    await pagarIndicacao(venda.id)
    avisos.mostrar('Indicação marcada como paga.')
    carregar()
  } catch (e) {
    avisos.erro(e.message)
  }
}

const pago = (v) => `Pago ${reais(v.pago)} (${Math.round((v.pago / v.valor) * 100)}%)`
const proxima = (v) => (v.proxima ? `${v.proxima.descricao} · ${diaMes(v.proxima.vencimento)} · ${reais(v.proxima.valor)}` : 'Nada, venda quitada')
const marcenaria = (v) => (v.situacao === 'aguardando_entrada' ? 'Espera a entrada' : 'Liberada')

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
        <h1>Pagamentos</h1>
        <p>O que cada cliente já pagou e o que falta receber. Cada venda fechada gera a entrada e as parcelas.</p>
      </div>
      <div class="cab-acoes">
        <button class="btn bg" type="button" @click="exportar">Exportar CSV</button>
      </div>
    </div>

    <div class="kpis" aria-live="polite">
      <div v-for="k in indicadores" :key="k.rotulo" class="kpi">
        <span class="kpi-r">{{ k.rotulo }}</span>
        <strong class="kpi-v num">{{ k.valor }}</strong>
        <span class="kpi-d" :class="{ 'texto-alerta': k.alerta }">{{ k.detalhe }}</span>
      </div>
    </div>

    <div class="seg abas-pg" role="group" aria-label="O que mostrar">
      <button v-for="a in ABAS" :key="a.valor" type="button" :aria-pressed="aba === a.valor" @click="trocarAba(a.valor)">
        {{ a.rotulo }} <span v-if="a.valor === 'receber' && aba === 'receber' && estado === 'pronto'" class="seg-n">{{ resultado.total }}</span>
      </button>
    </div>

    <p v-if="estado === 'erro'" class="aviso-erro" role="alert">Não foi possível carregar os pagamentos. Recarregue a página.</p>

    <div v-if="ehParcelas" class="card rolagem-x">
      <table class="tbl" :aria-busy="estado === 'carregando'">
        <thead>
          <tr>
            <th>{{ aba === 'receber' ? 'Vencimento' : 'Recebido em' }}</th>
            <th>Cliente</th>
            <th>Parcela</th>
            <th>Forma</th>
            <th class="direita">Valor</th>
            <th>Situação</th>
            <th><span class="sr-only">Ações</span></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="p in resultado.itens" :key="p.id">
            <td class="num"><strong>{{ diaMes(aba === 'receber' ? p.vencimento : p.recebida_em) }}</strong></td>
            <td>
              <RouterLink class="lk" :to="{ name: 'cliente', params: { id: p.cliente.id } }">{{ p.cliente.nome }}</RouterLink>
              <span class="sub-linha bloco">{{ p.venda }}</span>
            </td>
            <td>{{ p.descricao.split(' · ')[1] }}</td>
            <td>{{ p.forma }}</td>
            <td class="num direita"><strong>{{ reais(p.valor) }}</strong></td>
            <td><span :class="rotuloParcela(p, hoje).classe">{{ rotuloParcela(p, hoje).rotulo }}</span></td>
            <td class="direita">
              <button v-if="!p.recebida_em && podeReceber" class="btn bg bs" type="button" @click="recebendo = p">Registrar recebimento</button>
              <button v-if="p.tem_comprovante" class="lk pequeno" type="button" @click="abrirComprovante(p)">Comprovante</button>
            </td>
          </tr>
          <LinhaVazia
            v-if="estado === 'pronto' && !resultado.itens.length"
            :colunas="7"
            icone="vendas"
            :titulo="aba === 'receber' ? 'Nada a receber' : 'Ainda não há recebimentos'"
            :texto="aba === 'receber' ? 'Cada venda fechada gera os pagamentos aqui, com o vencimento de cada parcela.' : 'Quando um pagamento for registrado, ele aparece aqui com o comprovante.'"
          />
        </tbody>
      </table>
      <Paginacao v-model:pagina="pagina" :total="resultado.total" />
    </div>

    <div v-else-if="aba === 'indicacoes'" class="card rolagem-x">
      <table class="tbl" :aria-busy="estado === 'carregando'">
        <thead>
          <tr><th>Venda em</th><th>Cliente</th><th>Quem indicou</th><th>Percentual</th><th class="direita">Valor</th><th>Situação</th><th><span class="sr-only">Ações</span></th></tr>
        </thead>
        <tbody>
          <tr v-for="v in resultado.itens" :key="v.id">
            <td class="num"><strong>{{ diaMes(v.fechada_em.slice(0, 10)) }}</strong></td>
            <td>
              <RouterLink class="lk" :to="{ name: 'cliente', params: { id: v.cliente.id } }">{{ v.cliente.nome }}</RouterLink>
              <span class="sub-linha bloco">{{ v.codigo }}</span>
            </td>
            <td>{{ v.indicador || 'Não informado' }}</td>
            <td class="num">{{ String(v.indicacao_pct).replace('.', ',') }}% do valor</td>
            <td class="num direita"><strong>{{ reais(v.indicacao) }}</strong></td>
            <td><span :class="SITUACAO_INDICACAO[v.indicacao_situacao].classe">{{ SITUACAO_INDICACAO[v.indicacao_situacao].rotulo }}</span></td>
            <td class="direita">
              <button v-if="v.indicacao_situacao === 'liberada' && podePagarIndicacao" class="btn bg bs" type="button" @click="marcarIndicacaoPaga(v)">Marcar como paga</button>
            </td>
          </tr>
          <LinhaVazia v-if="estado === 'pronto' && !resultado.itens.length" :colunas="7" icone="clientes" titulo="Ainda não há indicações" texto="Vendas fechadas com indicação aparecem aqui, com o valor a pagar para quem indicou." />
        </tbody>
      </table>
      <Paginacao v-model:pagina="pagina" :total="resultado.total" />
    </div>

    <template v-else>
      <div class="vcards" :aria-busy="estado === 'carregando'">
        <article v-for="v in resultado.itens" :key="v.id" class="card vcard">
          <div class="vcard-cab">
            <div>
              <RouterLink class="lk" :to="{ name: 'orcamento', params: { id: v.orcamento_id } }"><strong>{{ v.cliente.nome }}</strong></RouterLink>
              <span class="sub-linha bloco">{{ v.codigo }} · v{{ v.versao }} · fechada em {{ diaMes(v.fechada_em.slice(0, 10)) }}</span>
            </div>
            <span :class="SITUACAO_VENDA[v.situacao].classe">{{ SITUACAO_VENDA[v.situacao].rotulo }}</span>
          </div>
          <div class="vcard-valor">
            <span class="nota">{{ pago(v) }}</span>
            <strong class="num">{{ reais(v.valor) }}</strong>
          </div>
          <div class="progresso" role="progressbar" :aria-valuenow="Math.round((v.pago / v.valor) * 100)" aria-valuemin="0" aria-valuemax="100" :aria-label="`Pago da venda ${v.codigo}`">
            <span :style="{ width: `${Math.min(100, (v.pago / v.valor) * 100)}%` }" />
          </div>
          <dl class="dl-venda">
            <dt>Condição</dt><dd>{{ v.condicao }}</dd>
            <dt>Próximo</dt><dd>{{ proxima(v) }}</dd>
            <dt>Marcenaria</dt><dd>{{ marcenaria(v) }}</dd>
            <dt>Indicação</dt><dd>{{ textoIndicacao(v) }}</dd>
          </dl>
        </article>
      </div>
      <div class="card">
        <EstadoVazio v-if="estado === 'pronto' && !resultado.itens.length" icone="vendas" titulo="Ainda não há vendas fechadas" texto="A venda nasce ao fechar um orçamento aprovado, no funil de negociações." />
        <Paginacao v-model:pagina="pagina" :total="resultado.total" />
      </div>
    </template>

    <p class="nota">{{ NOTAS[aba] }}</p>

    <RegistrarRecebimentoModal v-if="recebendo" :parcela="recebendo" @fechar="recebendo = null" @recebida="recebida" />
  </section>
</template>
