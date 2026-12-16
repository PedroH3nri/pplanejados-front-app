<script setup>
// Produção (protótipo aprovado): ordens da marcenaria própria e pedidos de tampo da marmoraria parceira.
// Gerente e marceneiro enviam vendas liberadas e avançam as etapas; vendas acompanha as suas.
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import Paginacao from '@/components/global/tabelas/Paginacao.vue'
import EstadoVazio from '@/components/global/tabelas/EstadoVazio.vue'
import { confirmar } from '@/components/global/feedback/confirmar'
import { reais } from '@/modules/orcamentos/services/proposta'
import { useAvisosStore } from '@/stores/avisos'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { diaMes } from '@/services/formatos'
import PlanoOrdemModal from '../components/PlanoOrdemModal.vue'
import TampoModal from '../components/TampoModal.vue'
import {
  ACAO_MARMORARIA,
  ETAPA_CURTA,
  ETAPAS_MARMORARIA,
  ULTIMA_ETAPA,
  avancarMarmoraria,
  avancarOrdem,
  enviarParaMarcenaria,
  listarMarmoraria,
  listarOrdens,
  resumoProducao,
  textoChapas,
  textoMoveis,
  vendasLiberadas,
} from '../services/producao'

const sessao = useSessaoStore()
const avisos = useAvisosStore()
const rota = useRoute()
const podeEditar = sessao.pode('editar_producao')
const aba = ref(rota.query.aba === 'marmoraria' ? 'marmoraria' : 'marcenaria')
const concluidas = ref(false)
const pagina = ref(0)
const resultado = ref({ itens: [], total: 0 })
const resumo = ref(null)
const tampoAbertos = ref(0)
const liberadas = ref([])
const estado = ref('carregando')
const ocupado = ref(null)
const plano = ref(null)
const tampo = ref(null)

const abas = computed(() => [
  { id: 'marcenaria', rotulo: 'Marcenaria', n: resumo.value?.ordens_abertas ?? '…' },
  { id: 'marmoraria', rotulo: 'Marmoraria parceira', n: tampoAbertos.value },
])
const filtros = computed(() =>
  aba.value === 'marcenaria'
    ? [{ id: false, rotulo: 'Em produção' }, { id: true, rotulo: 'Prontas para entrega' }]
    : [{ id: false, rotulo: 'Em andamento' }, { id: true, rotulo: 'Instalados' }],
)
const indicadores = computed(() => {
  const r = resumo.value
  if (!r) return []
  const reservadas = [r.chapas_a_comprar && `${r.chapas_a_comprar} a comprar`, r.retalhos_reservados && `${r.retalhos_reservados} ${r.retalhos_reservados === 1 ? 'retalho' : 'retalhos'}`].filter(Boolean)
  return [
    { rotulo: 'Horas na fila', valor: `${r.horas_na_fila.toLocaleString('pt-BR')} h`, detalhe: `${r.ordens_abertas} ${r.ordens_abertas === 1 ? 'ordem aberta' : 'ordens abertas'}, pelas etapas que faltam` },
    { rotulo: 'Chapas reservadas', valor: String(r.chapas_reservadas), detalhe: reservadas.join(' · ') || 'do estoque, separadas para as ordens' },
    { rotulo: 'Peças nas ordens abertas', valor: r.pecas.toLocaleString('pt-BR'), detalhe: 'cada uma com etiqueta e código P01…' },
  ]
})
const ordens = computed(() =>
  resultado.value.itens.map((o) => ({
    ...o,
    textoMoveis: textoMoveis(o.moveis),
    textoChapas: textoChapas(o),
    passo: o.etapa < ULTIMA_ETAPA ? `etapa ${o.etapa + 1} de ${ULTIMA_ETAPA}` : 'concluída',
    largura: `${((o.etapa + 1) / (ULTIMA_ETAPA + 1)) * 100}%`,
  })),
)

async function carregar() {
  estado.value = 'carregando'
  const filtro = { limite: 10, deslocamento: pagina.value * 10 }
  try {
    resultado.value = aba.value === 'marcenaria'
      ? await listarOrdens({ ...filtro, prontas: concluidas.value || undefined })
      : await listarMarmoraria({ ...filtro, instalados: concluidas.value || undefined })
    estado.value = 'pronto'
  } catch {
    estado.value = 'erro'
  }
}

async function atualizarContadores() {
  const [r, t, l] = await Promise.all([
    resumoProducao().catch(() => resumo.value),
    listarMarmoraria({ limite: 1 }).catch(() => ({ total: tampoAbertos.value })),
    podeEditar ? vendasLiberadas().catch(() => liberadas.value) : [],
  ])
  resumo.value = r
  tampoAbertos.value = t.total
  liberadas.value = l
}

function recarregarDoInicio() {
  if (pagina.value === 0) carregar()
  else pagina.value = 0
}

function trocarAba(id) {
  aba.value = id
  concluidas.value = false
  resultado.value = { itens: [], total: 0 }
  recarregarDoInicio()
}

function trocarFiltro(id) {
  concluidas.value = id
  recarregarDoInicio()
}

async function depoisDe(acao, texto) {
  try {
    await acao()
    avisos.mostrar(texto)
    await Promise.all([carregar(), atualizarContadores()])
  } catch (e) {
    avisos.erro(e.message || 'Não foi possível concluir.')
  } finally {
    ocupado.value = null
  }
}

async function enviar(venda) {
  const ok = await confirmar({
    titulo: `Enviar ${venda.codigo} para a marcenaria?`,
    texto: 'Cria a ordem de produção e reserva no estoque as chapas e os retalhos que o plano de corte usa. O que faltar entra em "a comprar".',
    botao: 'Enviar para a marcenaria',
  })
  if (!ok) return
  ocupado.value = venda.id
  await depoisDe(() => enviarParaMarcenaria(venda.id), `${venda.codigo} enviada para a marcenaria.`)
}

async function avancar(o) {
  if (o.etapa === 1) {
    const ok = await confirmar({
      titulo: `Concluir o corte da ${o.codigo}?`,
      texto: 'Dá baixa no estoque das chapas reservadas e guarda as sobras de 300 × 200 mm ou mais como retalho. Não dá para desfazer.',
      botao: 'Concluir corte',
    })
    if (!ok) return
  }
  ocupado.value = o.id
  const texto = o.etapa === 1 ? `${o.codigo}: corte concluído. Sobras viraram retalho no estoque.` : `${o.codigo}: ${ETAPA_CURTA[o.etapa]} concluída.`
  await depoisDe(() => avancarOrdem(o.id), texto)
}

async function avancarTampo(m) {
  ocupado.value = m.id
  await depoisDe(() => avancarMarmoraria(m.id), `${m.codigo}: ${ACAO_MARMORARIA[m.etapa].toLowerCase()}.`)
}

watch(pagina, carregar)
onMounted(() => {
  carregar()
  atualizarContadores()
})
</script>

<template>
  <section class="tela">
    <div class="cab">
      <div>
        <h1>Produção</h1>
        <p>A marcenaria é nossa: cada ordem nasce da venda com a entrada paga, já com plano de corte, etiquetas e plano de montagem. O tampo de pedra vai para a marmoraria parceira.</p>
      </div>
      <span v-if="!podeEditar" class="tag">Somente leitura: a produção é do gerente e do marceneiro</span>
    </div>

    <div class="seg" role="group" aria-label="Ver">
      <button v-for="a in abas" :key="a.id" type="button" :aria-pressed="aba === a.id" @click="trocarAba(a.id)">{{ a.rotulo }} <span v-if="a.n != null" class="seg-n">{{ a.n }}</span></button>
    </div>

    <template v-if="aba === 'marcenaria'">
      <div class="kpis" aria-live="polite">
        <div v-for="k in indicadores" :key="k.rotulo" class="kpi">
          <span class="kpi-r">{{ k.rotulo }}</span>
          <strong class="kpi-v num">{{ k.valor }}</strong>
          <span class="kpi-d">{{ k.detalhe }}</span>
        </div>
      </div>

      <div v-if="podeEditar && liberadas.length" class="card pr-liberadas">
        <h2>Liberadas para a marcenaria</h2>
        <p class="nota">Vendas com a entrada paga que ainda não viraram ordem de produção.</p>
        <ul class="pr-lista">
          <li v-for="v in liberadas" :key="v.id">
            <span><strong>{{ v.codigo }}</strong> · {{ v.cliente }}<span class="sub-linha"> · {{ reais(v.valor) }} · fechada em {{ diaMes(v.criado_em) }}</span></span>
            <button class="btn bp bs" type="button" :disabled="ocupado === v.id" @click="enviar(v)">Enviar para a marcenaria</button>
          </li>
        </ul>
      </div>
    </template>

    <div class="seg" role="group" aria-label="Situação">
      <button v-for="f in filtros" :key="String(f.id)" type="button" :aria-pressed="concluidas === f.id" @click="trocarFiltro(f.id)">{{ f.rotulo }}</button>
    </div>

    <p v-if="estado === 'erro'" class="aviso-erro" role="alert">Não foi possível carregar a produção. Recarregue a página.</p>

    <div class="pr-cards" :aria-busy="estado === 'carregando'">
      <template v-if="aba === 'marcenaria'">
        <article v-for="o in ordens" :key="o.id" class="card pr-card">
          <div class="pr-info">
            <div class="pr-linha"><strong>{{ o.codigo }}</strong><span class="sub-linha">{{ o.venda }} · {{ o.cliente }}</span></div>
            <span>{{ o.textoMoveis }}</span>
            <span class="nota">{{ o.pecas }} peças · {{ o.textoChapas }} · {{ Number(o.horas).toLocaleString('pt-BR') }} h · entrega {{ diaMes(o.entrega_prevista) }}<span v-if="o.atrasada" class="tag wn">Atrasada</span></span>
          </div>
          <div class="pr-etapa">
            <div class="pr-linha pr-entre"><span>{{ o.etapa_nome }}</span><span class="sub-linha">{{ o.passo }}</span></div>
            <div class="progresso" role="progressbar" :aria-valuenow="o.etapa + 1" aria-valuemin="1" :aria-valuemax="ULTIMA_ETAPA + 1" :aria-label="`${o.codigo}: ${o.etapa_nome}`"><span :style="{ width: o.largura }" /></div>
          </div>
          <div class="pr-acoes">
            <button class="btn bg bs" type="button" @click="plano = { ordem: o, aba: 'etiquetas' }">Etiquetas</button>
            <button class="btn bg bs" type="button" @click="plano = { ordem: o, aba: 'corte' }">Plano de corte</button>
            <button class="btn bg bs" type="button" @click="plano = { ordem: o, aba: 'montagem' }">Plano de montagem</button>
            <button v-if="podeEditar && o.proxima_etapa" class="btn bp bs" type="button" :disabled="ocupado === o.id" @click="avancar(o)">Concluir {{ ETAPA_CURTA[o.etapa] }}</button>
            <span v-if="!o.proxima_etapa" class="tag ok">Pronta para entrega</span>
          </div>
        </article>
        <div v-if="estado === 'pronto' && !ordens.length" class="card">
          <EstadoVazio
            icone="producao"
            :titulo="concluidas ? 'Ainda não há ordens prontas' : 'Nenhuma ordem em produção'"
            :texto="concluidas ? 'Ordens com todas as etapas concluídas aparecem aqui.' : 'A ordem nasce da venda com a entrada paga.'"
          />
        </div>
      </template>
      <template v-else>
        <article v-for="m in resultado.itens" :key="m.id" class="card pr-card">
          <div class="pr-info">
            <div class="pr-linha"><strong>{{ m.codigo }}</strong><span class="sub-linha">{{ m.ordem }} · {{ m.cliente }}</span></div>
            <span>{{ m.titulo }}<template v-if="m.quantidade > 1"> · {{ m.quantidade }} iguais</template></span>
            <span class="nota">{{ Math.round(m.pedido.largura) }} × {{ Math.round(m.pedido.profundidade) }} mm · {{ m.pedido.recortes.length ? `${m.pedido.recortes.length} ${m.pedido.recortes.length === 1 ? 'recorte' : 'recortes'}` : 'sem recortes' }}</span>
          </div>
          <div class="pr-etapa">
            <ol class="pr-passos" :aria-label="`${m.codigo}: ${m.etapa_nome}`">
              <li v-for="(nome, n) in ETAPAS_MARMORARIA" :key="nome" :class="{ feito: n <= m.etapa }"><span />{{ nome }}</li>
            </ol>
          </div>
          <div class="pr-acoes">
            <button class="btn bg bs" type="button" @click="tampo = m">Projeto do tampo</button>
            <button v-if="podeEditar && m.proxima_etapa" class="btn bp bs" type="button" :disabled="ocupado === m.id" @click="avancarTampo(m)">{{ ACAO_MARMORARIA[m.etapa] }}</button>
            <span v-if="!m.proxima_etapa" class="tag ok">Instalado</span>
          </div>
        </article>
        <div v-if="estado === 'pronto' && !resultado.itens.length" class="card">
          <EstadoVazio
            icone="servicos"
            :titulo="concluidas ? 'Ainda não há tampos instalados' : 'Nenhum tampo na marmoraria'"
            :texto="concluidas ? 'Tampos instalados pela marmoraria parceira aparecem aqui.' : 'Móveis com pedra viram pedido para a marmoraria quando a ordem entra em produção.'"
          />
        </div>
      </template>
    </div>
    <Paginacao v-model:pagina="pagina" :total="resultado.total" />

    <p v-if="aba === 'marcenaria'" class="nota">Etapas: separar material, corte, fita de borda, usinagem, pré-montagem e embalagem. Enviar para a marcenaria reserva chapas e retalhos no estoque; ao concluir o corte, as sobras de 300 × 200 mm ou mais voltam como retalho.</p>
    <p v-else class="nota">O projeto do tampo sai do montador (vista de cima com cotas, recortes, borda e rodabanca). A marmoraria parceira tira o gabarito depois que os balcões estão instalados na obra.</p>

    <PlanoOrdemModal v-if="plano" :ordem="plano.ordem" :aba="plano.aba" @fechar="plano = null" />
    <TampoModal v-if="tampo" :pedido="tampo" @fechar="tampo = null" />
  </section>
</template>
