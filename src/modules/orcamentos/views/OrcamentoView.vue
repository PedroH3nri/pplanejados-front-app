<script setup>
// Orçamento (protótipo aprovado): cômodos com fotos, medidas, materiais e pedido (passo 1), móveis do montador
// por cômodo (passo 2) e a proposta com desconto, indicação, pagamento, aprovação, envio e versões (passo 3).
import IconeMenu from '@/components/global/sidebar/IconeMenu.vue'
import { unidade } from '@/services/medidas'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { confirmar } from '@/components/global/feedback/confirmar'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { useAvisosStore } from '@/stores/avisos'
import { obterCliente } from '@/modules/clientes/services/clientes'
import { listarFormas } from '@/modules/vendas/services/formasPagamento'
import { vendaDoOrcamento } from '@/modules/vendas/services/vendas'
import { SITUACAO_VENDA } from '@/modules/vendas/services/parcelas'
import FecharVendaModal from '@/modules/vendas/components/FecharVendaModal.vue'
import ComodoCartao from '../components/ComodoCartao.vue'
import PropostaImpressa from '../components/PropostaImpressa.vue'
import PropostaResumo from '../components/PropostaResumo.vue'
import VersaoEnviadaModal from '../components/VersaoEnviadaModal.vue'
import {
  adicionarComodo,
  aprovarProposta,
  atualizarComodo,
  atualizarProposta,
  enviarFoto,
  enviarProposta,
  listarMoveis,
  novaVersao,
  obterOrcamento,
  obterProposta,
  opcoesOrcamento,
  pedirAprovacao,
  removerComodo,
  removerFoto,
  removerMovel,
  projetoDaVersao,
  rendersDoOrcamento,
  versaoEnviada,
} from '../services/orcamentos'
import { diaMes, linkWhatsApp, moeda } from '@/services/formatos'
import { desligarOrcamento } from '@/modules/agenda/services/agenda'
import { condicao, mensagemWhatsApp } from '../services/proposta'
import { PARTES, SITUACAO, falta, guardarMedida, mostrarMedida } from '../services/rotulos'

const props = defineProps({ id: { type: String, required: true } })
const sessao = useSessaoStore()
const avisos = useAvisosStore()

const orcamento = ref(null)
const opcoes = ref(null)
const comodos = ref([])
const originais = ref({})
const erro = ref('')
const salvando = ref(false)
const salvoEm = ref(null)
const enviandoEm = ref(null)
const moveis = ref([])
const proposta = ref(null)
const formas = ref([])
const ocupado = ref(false)
const imprimindo = ref(false)
const renders = ref([])
const vistas = ref([])
const versaoAberta = ref(null)
const venda = ref(null)
const fechandoVenda = ref(false)
let salvandoProposta = Promise.resolve()
const podeAprovar = sessao.pode('aprovar_orcamento')
const moveisDo = (comodoId) => moveis.value.filter((m) => m.comodo_id === comodoId)
const passo = computed(() => (!moveis.value.length ? 1 : proposta.value?.pagamentos.length ? 3 : 2))

const podeFechar = computed(() => proposta.value?.situacao === 'enviado' && !venda.value && sessao.pode('fechar_venda'))
const editavel = computed(() => orcamento.value?.situacao === 'rascunho' && sessao.pode('salvar_orcamento'))
const mudados = computed(() => comodos.value.filter((c) => JSON.stringify(paraEnvio(c)) !== originais.value[c.id]))
const aviso = computed(() => falta(comodos.value))
const contagem = computed(() => ({
  fotos: comodos.value.reduce((t, c) => t + c.fotos.length, 0),
  medidas: comodos.value.reduce((t, c) => t + c.medidas.length, 0),
  materiais: comodos.value.reduce((t, c) => t + PARTES.filter((p) => c.materiais[p.chave]).length, 0),
}))

// Cômodo da API → cópia editável (medidas na unidade da tela).
function paraTela(c) {
  return {
    ...c,
    identificacao: c.identificacao ?? '',
    pedido: c.pedido ?? '',
    combinacao: c.combinacao ?? '',
    materiais: { ...c.materiais },
    medidas: c.medidas.map((m) => ({
      onde: m.onde,
      largura: mostrarMedida(m.largura, unidade.value),
      altura: mostrarMedida(m.altura, unidade.value),
      profundidade: mostrarMedida(m.profundidade, unidade.value),
    })),
  }
}

// Cópia editável → corpo do PATCH (medidas de volta em mm).
function paraEnvio(c) {
  return {
    tipo: c.tipo || null,
    identificacao: c.identificacao,
    pedido: c.pedido,
    combinacao: c.combinacao,
    materiais: { ...c.materiais },
    medidas: c.medidas.map((m) => ({
      onde: m.onde.trim(),
      largura: guardarMedida(m.largura, unidade.value),
      altura: guardarMedida(m.altura, unidade.value),
      profundidade: guardarMedida(m.profundidade, unidade.value),
    })),
  }
}

function aceitar(c) {
  const copia = paraTela(c)
  originais.value = { ...originais.value, [c.id]: JSON.stringify(paraEnvio(copia)) }
  return copia
}

async function tirarDaVisita() {
  const visita = orcamento.value.visita
  const ok = await confirmar({ titulo: 'Este orçamento não é desta visita?', texto: `${visita.descricao}. O orçamento continua, só deixa de aparecer na visita.`, botao: 'Tirar da visita' })
  if (!ok) return
  try {
    await desligarOrcamento(visita.id, orcamento.value.id)
    orcamento.value = { ...orcamento.value, visita: null }
  } catch (e) {
    avisos.mostrar(e.message || 'Não foi possível tirar o orçamento da visita.')
  }
}

async function carregar() {
  erro.value = ''
  try {
    const [o, op, mv, pr, fp] = await Promise.all([
      obterOrcamento(props.id),
      opcoes.value ?? opcoesOrcamento(),
      listarMoveis(props.id),
      obterProposta(props.id),
      listarFormas(),
    ])
    orcamento.value = o
    opcoes.value = op
    moveis.value = mv
    proposta.value = pr
    formas.value = fp
    comodos.value = o.comodos.map(aceitar)
    venda.value = ['enviado', 'aprovado'].includes(o.situacao) ? await vendaDoOrcamento(props.id) : null
  } catch (e) {
    erro.value = e.status === 404 ? 'Orçamento não encontrado ou fora da sua carteira.' : e.message
  }
}

async function novoComodo() {
  try {
    comodos.value = [...comodos.value, aceitar(await adicionarComodo(props.id))]
  } catch (e) {
    avisos.erro(e.message)
  }
}

async function tirarComodo(c) {
  const ok = await confirmar({
    titulo: `Remover ${c.tipo ? c.nome : 'este cômodo'}?`,
    texto: 'Fotos, medidas e materiais deste cômodo saem do orçamento.',
    botao: 'Sim, remover',
    perigo: true,
  })
  if (!ok) return
  try {
    await removerComodo(props.id, c.id)
    comodos.value = comodos.value.filter((x) => x.id !== c.id)
    moveis.value = moveis.value.filter((m) => m.comodo_id !== c.id)
    proposta.value = await obterProposta(props.id)
  } catch (e) {
    avisos.erro(e.message)
  }
}

async function tirarMovel(m) {
  const ok = await confirmar({ titulo: `Tirar ${m.nome} do orçamento?`, texto: 'As versões ficam guardadas no histórico, mas o móvel sai da proposta.', botao: 'Sim, tirar', perigo: true })
  if (!ok) return
  try {
    await removerMovel(props.id, m.item)
    moveis.value = moveis.value.filter((x) => x.item !== m.item)
    proposta.value = await obterProposta(props.id)
  } catch (e) {
    avisos.erro(e.message)
  }
}

async function adicionarFotos(c, arquivos) {
  enviandoEm.value = c.id
  try {
    for (const arquivo of arquivos) {
      const foto = await enviarFoto(props.id, c.id, arquivo)
      c.fotos = [...c.fotos, foto]
    }
  } catch (e) {
    avisos.erro(e.message)
  } finally {
    enviandoEm.value = null
  }
}

async function tirarFoto(c, foto) {
  try {
    await removerFoto(props.id, foto.id)
    c.fotos = c.fotos.filter((f) => f.id !== foto.id)
  } catch (e) {
    avisos.erro(e.message)
  }
}

async function salvar() {
  if (!mudados.value.length) {
    avisos.mostrar('Rascunho salvo.')
    return
  }
  salvando.value = true
  try {
    for (const c of mudados.value) {
      const salvo = await atualizarComodo(props.id, c.id, paraEnvio(c))
      const i = comodos.value.findIndex((x) => x.id === c.id)
      comodos.value[i] = { ...aceitar(salvo), fotos: c.fotos }
    }
    salvoEm.value = new Date()
    avisos.mostrar('Rascunho salvo.')
  } catch (e) {
    avisos.erro(e.status === 422 ? 'Confira as medidas: só números maiores que zero.' : e.message)
  } finally {
    salvando.value = false
  }
}

// ---- Proposta (passo 3) ----
function salvarProposta(dados) {
  salvandoProposta = atualizarProposta(props.id, dados)
    .then((p) => (proposta.value = p))
    .catch(async (e) => {
      avisos.erro(e.message)
      proposta.value = await obterProposta(props.id)
    })
  return salvandoProposta
}

async function comOcupado(acao) {
  ocupado.value = true
  try {
    return await acao()
  } catch (e) {
    avisos.erro(e.message)
    return null
  } finally {
    ocupado.value = false
  }
}

async function pedirAoGerente() {
  await salvandoProposta
  const p = await comOcupado(() => pedirAprovacao(props.id))
  if (p) {
    proposta.value = p
    avisos.mostrar('Pedido de aprovação enviado ao gerente.')
  }
}

async function aprovar() {
  await salvandoProposta
  const pr = proposta.value
  const margem = pr.margem === null ? '' : ` e margem de ${String(pr.margem).replace('.', ',')}%`
  const ok = await confirmar({ titulo: 'Aprovar desconto e margem?', texto: `Desconto de ${String(pr.desconto_pct).replace('.', ',')}%${margem}. Se algum valor mudar, a aprovação deixa de valer.`, botao: 'Sim, aprovar' })
  if (!ok) return
  const p = await comOcupado(() => aprovarProposta(props.id))
  if (p) proposta.value = p
}

// Rascunho vira enviado (congela a versão) antes do PDF ou do WhatsApp; enviado só repete o envio.
async function garantirEnvio() {
  await salvandoProposta
  if (proposta.value.situacao !== 'rascunho') return true
  if (proposta.value.pendencias.length) {
    avisos.erro(proposta.value.pendencias.join(' '))
    return false
  }
  const ok = await confirmar({
    titulo: `Enviar a v${proposta.value.versao} ao cliente?`,
    texto: 'A proposta fica congelada como está. Para mudar depois, crie uma nova versão.',
    botao: 'Sim, enviar',
  })
  if (!ok) return false
  const p = await comOcupado(() => enviarProposta(props.id))
  if (!p) return false
  proposta.value = p
  orcamento.value = { ...orcamento.value, situacao: p.situacao }
  return true
}

/** Vistas de frente com medidas de cada móvel; o que não abrir fica de fora e a proposta sai do mesmo jeito. */
async function desenhosDosMoveis() {
  const { vistasDoProjeto } = await import('@/modules/montador/nucleo/elevacao.js')
  const porMovel = await Promise.all(moveis.value.map(async (m) => {
    try {
      const vistasDele = vistasDoProjeto((await projetoDaVersao(props.id, m.id)).projeto)
      return vistasDele.map((vista) => ({ chave: `${m.id}-${vista.rot}-${vista.fileira}`, titulo: m.nome, vista }))
    } catch {
      return []
    }
  }))
  return porMovel.flat()
}

async function baixarPdf() {
  if (!(await garantirEnvio())) return
  const [imagens, desenhos] = await Promise.all([rendersDoOrcamento(props.id).catch(() => []), desenhosDosMoveis()])
  renders.value = imagens
  vistas.value = desenhos
  imprimindo.value = true
}

async function enviarWhatsApp() {
  const janela = window.open('', '_blank')
  if (!(await garantirEnvio())) {
    janela?.close()
    return
  }
  try {
    const cliente = await obterCliente(orcamento.value.cliente.id)
    const pr = proposta.value
    const texto = mensagemWhatsApp({
      cliente: cliente.nome,
      codigo: orcamento.value.codigo,
      versao: pr.versao,
      total: pr.total,
      condicaoTexto: condicao(pr.pagamentos, [...formas.value, ...pr.pagamentos.map((l) => ({ id: l.forma_id, frase: l.frase }))]),
      validade: diaMes(pr.validade_ate),
      prazo: pr.prazo_dias,
    })
    const url = linkWhatsApp(cliente.telefone, texto)
    if (janela) {
      janela.opener = null
      janela.location.href = url
    } else {
      window.location.href = url
    }
  } catch (e) {
    janela?.close()
    avisos.erro(e.message)
  }
}

async function criarNovaVersao() {
  const n = proposta.value.versao
  const ok = await confirmar({
    titulo: `Criar a v${n + 1}?`,
    texto: `A v${n} continua guardada como foi enviada. A nova versão volta a ser rascunho para mudar móveis, desconto e pagamento.`,
    botao: `Criar v${n + 1}`,
  })
  if (!ok) return
  const p = await comOcupado(() => novaVersao(props.id))
  if (p) await carregar()
}

async function abrirVersao(numero) {
  const v = await comOcupado(() => versaoEnviada(props.id, numero))
  if (v) versaoAberta.value = v
}

// O cliente aprovou a versão enviada: confirma e abre o fechamento com a condição de pagamento.
async function pedirFechamento() {
  await salvandoProposta
  const ok = await confirmar({
    titulo: 'O cliente aprovou o orçamento?',
    texto: `${orcamento.value.codigo} · v${proposta.value.versao}. Ao confirmar, abre o fechamento da venda com a condição de pagamento.`,
    botao: 'Sim, fechar venda',
  })
  if (ok) fechandoVenda.value = true
}

async function vendaFechada({ venda: nova, pagamentos }) {
  fechandoVenda.value = false
  avisos.mostrar(`Venda ${nova.codigo} fechada: ${pagamentos} ${pagamentos === 1 ? 'pagamento gerado' : 'pagamentos gerados'} em Pagamentos.`)
  await carregar()
}

function avisarSaida(evento) {
  if (mudados.value.length) evento.preventDefault()
}

onBeforeRouteLeave(async () => {
  if (!mudados.value.length) return true
  return confirmar({ titulo: 'Sair sem salvar?', texto: 'As mudanças nos cômodos ainda não foram salvas.', botao: 'Sair sem salvar', perigo: true })
})
watch(() => props.id, carregar)
onMounted(() => {
  carregar()
  window.addEventListener('beforeunload', avisarSaida)
})
onBeforeUnmount(() => window.removeEventListener('beforeunload', avisarSaida))
</script>

<template>
  <section class="tela">
    <RouterLink v-if="orcamento" class="lk voltar" :to="{ name: 'cliente', params: { id: orcamento.cliente.id } }">← {{ orcamento.cliente.nome }}</RouterLink>
    <p v-if="erro" class="aviso-erro" role="alert">{{ erro }}</p>

    <template v-if="orcamento && opcoes">
      <div class="cab">
        <div>
          <div class="chips">
            <h1>{{ orcamento.situacao === 'rascunho' && !proposta?.versoes.length ? 'Novo orçamento' : orcamento.codigo }}</h1>
            <span :class="SITUACAO[orcamento.situacao].classe">{{ SITUACAO[orcamento.situacao].rotulo }}</span>
          </div>
          <p>
            {{ orcamento.codigo }} · {{ orcamento.cliente.nome }} · <strong>{{ orcamento.endereco.apelido || 'Endereço' }}</strong> · {{ orcamento.endereco.linha }}
            <template v-if="proposta?.enviado_em"> · enviado em {{ diaMes(proposta.enviado_em.slice(0, 10)) }}</template>
          </p>
          <p v-if="orcamento.visita" class="orc-visita">
            <span>Aberto na visita: <strong>{{ orcamento.visita.descricao }}</strong></span>
            <button v-if="sessao.pode('agendar')" class="btn bg bs" type="button" @click="tirarDaVisita">Não é desta visita</button>
          </p>
        </div>
        <div v-if="proposta && (proposta.versoes.length || proposta.versao > 1)" class="cab-acoes versoes" aria-label="Versões do orçamento">
          <button v-for="v in proposta.versoes.filter((x) => x.numero !== proposta.versao)" :key="v.numero" class="btn bg bs" type="button" :disabled="ocupado" @click="abrirVersao(v.numero)">v{{ v.numero }}</button>
          <button class="btn bg bs" type="button" :disabled="ocupado || proposta.situacao === 'rascunho'" @click="abrirVersao(proposta.versao)">v{{ proposta.versao }} atual</button>
          <button v-if="proposta.situacao === 'enviado' && sessao.pode('salvar_orcamento')" class="btn bg bs" type="button" :disabled="ocupado" @click="criarNovaVersao"><IconeMenu nome="adicionar" />Nova versão</button>
        </div>
      </div>

      <ol class="passos" aria-label="Passos do orçamento">
        <li class="tag" :class="{ ac: passo === 1 }" :aria-current="passo === 1 ? 'step' : null">1 · Cômodos, fotos e medidas</li>
        <li class="tag" :class="{ ac: passo === 2 }" :aria-current="passo === 2 ? 'step' : null">2 · Móveis no montador</li>
        <li class="tag" :class="{ ac: passo === 3 }" :aria-current="passo === 3 ? 'step' : null">3 · Proposta</li>
      </ol>

      <div class="duas-colunas">
        <div class="pilha-larga">
          <ComodoCartao
            v-for="(c, i) in comodos"
            :key="c.id"
            v-model="comodos[i]"
            :numero="i + 1"
            :orcamento-id="orcamento.id"
            :opcoes="opcoes"
            :unidade="unidade"
            :enviando="enviandoEm === c.id"
            :moveis="moveisDo(c.id)"
            :editavel="editavel"
            :class="{ 'so-leitura': !editavel }"
            @remover="tirarComodo(c)"
            @fotos="adicionarFotos(c, $event)"
            @remover-foto="tirarFoto(c, $event)"
            @remover-movel="tirarMovel"
          />
          <p v-if="!comodos.length" class="nota">Nenhum cômodo ainda. Comece pelo cômodo que o cliente mais quer resolver.</p>
          <button v-if="editavel" class="btn bg tracejado" type="button" @click="novoComodo"><IconeMenu nome="adicionar" />Adicionar cômodo</button>
        </div>

        <div class="pilha-lateral">
        <PropostaResumo
          v-if="proposta && moveis.length"
          :proposta="proposta"
          :formas="formas"
          :editavel="editavel"
          :pode-aprovar="podeAprovar"
          :ocupado="ocupado"
          :pode-fechar="podeFechar"
          @fechar-venda="pedirFechamento"
          @salvar="salvarProposta"
          @pedir-aprovacao="pedirAoGerente"
          @aprovar="aprovar"
          @pdf="baixarPdf"
          @whatsapp="enviarWhatsApp"
        />
        <aside v-if="venda" class="card venda-orc" aria-label="Venda">
          <div class="vcard-cab">
            <h2>Venda {{ venda.codigo }}</h2>
            <span :class="SITUACAO_VENDA[venda.situacao].classe">{{ SITUACAO_VENDA[venda.situacao].rotulo }}</span>
          </div>
          <div class="vcard-valor">
            <span class="nota">Pago {{ moeda(venda.pago) }} de {{ moeda(venda.valor) }}</span>
          </div>
          <div class="progresso" aria-hidden="true"><span :style="{ width: `${Math.min(100, (venda.pago / venda.valor) * 100)}%` }" /></div>
          <dl class="dl-venda">
            <dt>Condição</dt><dd>{{ venda.condicao }}</dd>
            <dt>Próximo</dt><dd>{{ venda.proxima ? `${venda.proxima.descricao} · ${diaMes(venda.proxima.vencimento)} · ${moeda(venda.proxima.valor)}` : 'Nada, venda quitada' }}</dd>
          </dl>
          <RouterLink v-if="sessao.pode('ver_pagamentos')" class="btn bg bs alinha-inicio" :to="{ name: 'pagamentos' }">Ver pagamentos</RouterLink>
        </aside>
        <aside class="card resumo-orc">
          <h2>{{ moveis.length ? 'Cômodos' : 'Resumo' }}</h2>
          <dl class="linhas-resumo">
            <div><dt>Cliente</dt><dd>{{ orcamento.cliente.nome }}</dd></div>
            <div><dt>Endereço</dt><dd>{{ orcamento.endereco.apelido || orcamento.endereco.bairro }}</dd></div>
            <div><dt>Vendedor</dt><dd>{{ orcamento.vendedor.nome }}</dd></div>
          </dl>
          <dl class="linhas-resumo caixa-resumo">
            <div><dt>Cômodos</dt><dd>{{ comodos.length }}</dd></div>
            <div><dt>Fotos</dt><dd>{{ contagem.fotos }}</dd></div>
            <div><dt>Medidas</dt><dd>{{ contagem.medidas }}</dd></div>
            <div><dt>Materiais escolhidos</dt><dd>{{ contagem.materiais }} de {{ comodos.length * PARTES.length }}</dd></div>
            <div><dt>Móveis</dt><dd>{{ moveis.length }}</dd></div>
          </dl>
          <span v-if="aviso" class="tag wn quebra">{{ aviso }}</span>
          <p v-if="!moveis.length" class="nota">Cada cômodo recebe os móveis feitos no montador, com preço e lista de materiais congelados. Com o primeiro móvel, a proposta aparece aqui.</p>
          <template v-if="editavel">
            <button v-if="salvando || mudados.length" class="btn bp" type="button" :disabled="salvando" @click="salvar">
              {{ salvando ? 'Salvando…' : 'Salvar rascunho' }}
            </button>
            <p v-else class="status-salvo" role="status">
              <IconeMenu nome="confere" />Rascunho salvo<template v-if="salvoEm"> às {{ salvoEm.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) }}</template>
            </p>
          </template>
        </aside>
        </div>
      </div>
      <FecharVendaModal v-if="fechandoVenda && proposta" :orcamento="orcamento" :proposta="proposta" :formas="formas" @fechar="fechandoVenda = false" @fechada="vendaFechada" />
      <VersaoEnviadaModal v-if="versaoAberta" :codigo="orcamento.codigo" :versao="versaoAberta" @fechar="versaoAberta = null" />
      <PropostaImpressa
        v-if="imprimindo && proposta"
        :orcamento="orcamento"
        :proposta="proposta"
        :comodos="comodos"
        :moveis="moveis"
        :formas="formas"
        :renders="renders"
        :vistas="vistas"
        @fim="imprimindo = false"
      />
    </template>
  </section>
</template>
