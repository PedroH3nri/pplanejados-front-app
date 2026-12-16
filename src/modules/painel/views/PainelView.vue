<script setup>
// Painel (protótipo aprovado): indicadores do mês, vendas por mês, funil de conversão,
// financeiro, produção, origens, vendedores, o que pede atenção e a agenda da semana.
// Cada bloco só aparece para quem tem a ação dele (o back já manda só o que pode).
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import LinhaVazia from '@/components/global/tabelas/LinhaVazia.vue'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { moeda } from '@/services/formatos'
import {
  TAG_ALERTA, TIPO_AGENDA, barrasDeOrigem, barrasDosMeses, carregarPainel, conversaoTotal, diaDaAgenda,
  etapasDoFunil, indicadores, nomeDoMes, plural, porcento, saudacao, semanas, subtitulo,
} from '../services/painel'

const router = useRouter()
const sessao = useSessaoStore()
const painel = ref(null)
const estado = ref('carregando')

const primeiroNome = computed(() => sessao.usuario?.nome?.split(' ')[0] ?? '')
const ola = `${saudacao(new Date().getHours())}`
const c = computed(() => painel.value?.comercial)
const f = computed(() => painel.value?.financeiro)
const p = computed(() => painel.value?.producao)
const cards = computed(() => (painel.value ? indicadores(painel.value) : []))
const grafico = computed(() => (c.value ? barrasDosMeses(c.value.meses, painel.value.hoje) : null))
const funil = computed(() => (c.value ? etapasDoFunil(c.value.funil) : []))
const origens = computed(() => (c.value ? barrasDeOrigem(c.value.origens) : []))
const proximas = computed(() => (f.value ? semanas(f.value.semanas) : []))
const mes = computed(() => (painel.value ? nomeDoMes(painel.value.hoje) : ''))
const temRelatorios = router.hasRoute('relatorios') && sessao.pode('ver_relatorios')

async function carregar() {
  estado.value = 'carregando'
  try {
    painel.value = await carregarPainel()
    estado.value = 'pronto'
  } catch {
    estado.value = 'erro'
  }
}

const ir = (destino) => router.push(destino)
const dias = (n) => (n == null ? '–' : plural(Math.round(n), 'dia', 'dias'))

onMounted(carregar)
</script>

<template>
  <section class="tela">
    <div class="cab">
      <div>
        <h1>{{ ola }}, {{ primeiroNome }}</h1>
        <p v-if="painel">{{ subtitulo(painel.hoje) }}</p>
      </div>
      <div v-if="temRelatorios" class="cab-acoes">
        <button type="button" class="btn bg" @click="ir('/relatorios')">Ver relatórios</button>
      </div>
    </div>

    <p v-if="estado === 'carregando'" class="nota" aria-live="polite">Carregando o painel…</p>
    <p v-else-if="estado === 'erro'" class="nota texto-erro" role="alert">
      Não foi possível carregar o painel. <button type="button" class="lk" @click="carregar">Tentar de novo</button>
    </p>

    <template v-else>
      <div v-if="cards.length" class="pn-kpis">
        <button v-for="k in cards" :key="k.chave" type="button" class="card pn-kpi" @click="ir(k.destino)">
          <svg class="pn-seta" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" /></svg>
          <span class="pn-kpi-r">{{ k.rotulo }}</span>
          <strong class="pn-kpi-v">{{ k.valor }}</strong>
          <span class="pn-kpi-s" :class="{ 'texto-alerta': k.alerta }">
            <span v-if="k.delta" :class="k.delta.classe">{{ k.delta.texto }}</span>
            {{ k.sub }}
          </span>
        </button>
      </div>

      <div v-if="c" class="pn-2">
        <section class="card pn-bloco">
          <header class="pn-cab">
            <h2>Vendas fechadas por mês</h2>
            <span>{{ grafico.total }} em {{ grafico.ano }} · média {{ grafico.media }} por mês</span>
          </header>
          <div class="pn-grafico" role="img" :aria-label="`Vendas fechadas por mês em ${grafico.ano}`">
            <div class="pn-eixo" aria-hidden="true"><span v-for="m in grafico.marcas" :key="m">{{ m }}</span></div>
            <div class="pn-barras">
              <div v-for="b in grafico.barras" :key="b.mes" class="pn-col" :title="b.dica">
                <span class="pn-valor">{{ b.rotulo }}</span>
                <span class="pn-barra" :class="{ parcial: b.parcial }" :style="{ height: b.altura }" />
                <span class="pn-mes">{{ b.mes }}</span>
              </div>
            </div>
          </div>
          <p class="pn-nota">{{ mes[0].toUpperCase() + mes.slice(1) }} em tom mais claro porque o mês ainda não terminou. Passe o mouse numa barra para ver o valor e a quantidade de vendas.</p>
        </section>

        <section class="card pn-bloco">
          <header class="pn-cab">
            <h2>Funil de conversão</h2>
            <span>últimos 90 dias</span>
            <button type="button" class="lk" @click="ir('/negociacoes')">Abrir funil</button>
          </header>
          <div v-for="e in funil" :key="e.nome" class="pn-etapa">
            <div v-if="e.avancou" class="pn-avancou">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6" /></svg>
              {{ e.avancou }}
            </div>
            <div class="pn-topo"><span>{{ e.nome }}</span><strong>{{ e.quantidade }}</strong></div>
            <div class="pn-trilho grosso"><span :style="{ width: e.largura }" /></div>
          </div>
          <div class="pn-rodape"><span>De possível cliente a venda</span><strong>{{ conversaoTotal(c.funil) }}</strong></div>
        </section>
      </div>

      <div v-if="f || p || c" class="pn-3">
        <section v-if="f" class="card pn-bloco">
          <header class="pn-cab">
            <h2>Financeiro</h2>
            <button type="button" class="lk" @click="ir('/pagamentos')">Pagamentos</button>
          </header>
          <div class="pn-mini">
            <div><span>Recebido em {{ mes }}</span><strong>{{ moeda(f.recebido_mes.valor) }}</strong></div>
            <div><span>A receber em 30 dias</span><strong>{{ moeda(f.a_receber_30.valor) }}</strong></div>
            <div><span>Em atraso</span><strong :class="{ 'texto-erro': f.atrasado.quantidade }">{{ moeda(f.atrasado.valor) }}</strong></div>
          </div>
          <div v-for="s in proximas" :key="s.nome" class="pn-linha">
            <span>{{ s.nome }}</span><span class="pn-trilho"><span :style="{ width: s.largura }" /></span><strong>{{ s.valor }}</strong>
          </div>
          <span class="pn-nota">Parcelas previstas por semana.</span>
        </section>

        <section v-if="p" class="card pn-bloco">
          <header class="pn-cab">
            <h2>Produção e montagem</h2>
            <button type="button" class="lk" @click="ir('/producao')">Produção</button>
          </header>
          <div class="pn-mini">
            <div><span>Ordens abertas</span><strong>{{ p.ordens_abertas }}</strong></div>
            <div><span>Horas na fila</span><strong>{{ Math.round(p.horas_na_fila) }} h</strong></div>
            <div v-if="p.montagens_abertas != null"><span>Montagens em aberto</span><strong>{{ p.montagens_abertas }}</strong></div>
          </div>
          <div v-if="p.montagens_abertas != null" class="pn-mini">
            <div><span>Prazo médio, venda à entrega</span><strong>{{ dias(p.prazo_medio_dias) }}</strong></div>
            <div><span>Entregas no prazo (90 dias)</span><strong>{{ p.entregues ? `${p.no_prazo} de ${p.entregues}` : '–' }}</strong></div>
            <div><span>Nota dos clientes</span><strong>{{ p.nota_media == null ? '–' : `${p.nota_media.toLocaleString('pt-BR')} de 5` }}</strong></div>
          </div>
        </section>

        <section v-if="c" class="card pn-bloco">
          <header class="pn-cab">
            <h2>De onde vêm as vendas</h2>
            <span>90 dias</span>
          </header>
          <div v-for="o in origens" :key="o.nome" class="pn-linha">
            <span>{{ o.nome }}</span><span class="pn-trilho"><span :style="{ width: o.largura }" /></span><strong>{{ o.percentual }}</strong>
          </div>
          <p v-if="!origens.length" class="pn-nota pn-vazio">Nenhuma venda nos últimos 90 dias.</p>
          <span v-else class="pn-nota">Percentual do valor vendido, pela origem do cliente.</span>
        </section>
      </div>

      <div class="pn-2">
        <section v-if="c?.vendedores" class="card pn-tabela">
          <header class="pn-cab">
            <h2>Vendedores</h2>
            <span>vendido em {{ mes }} · conversão e margem em 90 dias</span>
          </header>
          <div class="rolagem-x">
            <table class="tbl">
              <thead>
                <tr><th>Vendedor</th><th>Vendido</th><th>Em negociação</th><th>Conversão</th><th v-if="c.margem">Margem média</th></tr>
              </thead>
              <tbody>
                <tr v-for="v in c.vendedores" :key="v.nome">
                  <td class="pn-forte">{{ v.nome }}</td>
                  <td>{{ moeda(v.vendido_mes) }}</td>
                  <td>{{ moeda(v.em_negociacao) }}</td>
                  <td>{{ v.conversao == null ? '–' : porcento(v.conversao) }}</td>
                  <td v-if="c.margem">
                    <span v-if="v.margem == null">–</span>
                    <span v-else :class="v.margem < c.margem.minima ? 'tag wn' : 'tag ok'">{{ Math.round(v.margem) }}%</span>
                  </td>
                </tr>
                <LinhaVazia v-if="!c.vendedores.length" :colunas="c.margem ? 5 : 4" compacto icone="vendas" titulo="Ainda não há vendas nem negociações" />
              </tbody>
            </table>
          </div>
        </section>

        <section class="card pn-bloco">
          <h2 class="pn-titulo">Pede atenção</h2>
          <button v-for="a in painel.atencao" :key="a.tipo" type="button" class="pn-alerta" @click="ir(a.destino)">
            <span :class="TAG_ALERTA[a.tipo]?.classe ?? 'tag'">{{ TAG_ALERTA[a.tipo]?.rotulo ?? a.tipo }}</span>
            <span>{{ a.texto }}</span>
          </button>
          <p v-if="!painel.atencao.length" class="pn-nota">Nada pedindo atenção agora.</p>
        </section>
      </div>

      <section v-if="painel.agenda.length || sessao.pode('ver_montagens') || sessao.pode('negociar')" class="card pn-bloco">
        <header class="pn-cab">
          <h2>Agenda da semana</h2>
          <span>montagens e retornos combinados</span>
        </header>
        <button v-for="(a, i) in painel.agenda" :key="i" type="button" class="pn-compromisso" @click="ir(a.destino)">
          <span class="pn-quando">{{ diaDaAgenda(a.dia, painel.hoje) }}<br /><span class="tag">{{ TIPO_AGENDA[a.tipo] }}</span></span>
          <span class="pn-oque">
            <strong>{{ a.titulo }}</strong>
            <span>{{ [a.detalhe, a.onde, a.quem].filter(Boolean).join(' · ') }}</span>
          </span>
        </button>
        <p v-if="!painel.agenda.length" class="pn-nota">Nenhum compromisso marcado para os próximos 7 dias.</p>
      </section>
    </template>
  </section>
</template>
