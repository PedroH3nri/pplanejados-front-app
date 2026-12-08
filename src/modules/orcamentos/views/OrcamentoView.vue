<script setup>
// Novo orçamento (rascunho, protótipo aprovado): cômodos com fotos, medidas, materiais e pedido, e o resumo ao lado.
// Os móveis do montador por cômodo (passo 2) e a proposta (passo 3) entram nas próximas entregas da fase 3.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { confirmar } from '@/components/global/feedback/confirmar'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { useAvisosStore } from '@/stores/avisos'
import ComodoCartao from '../components/ComodoCartao.vue'
import {
  adicionarComodo,
  atualizarComodo,
  enviarFoto,
  obterOrcamento,
  opcoesOrcamento,
  removerComodo,
  removerFoto,
} from '../services/orcamentos'
import { PARTES, SITUACAO, falta, guardarMedida, mostrarMedida } from '../services/rotulos'

const props = defineProps({ id: { type: String, required: true } })
const sessao = useSessaoStore()
const avisos = useAvisosStore()
const UNIDADE = 'mm'

const orcamento = ref(null)
const opcoes = ref(null)
const comodos = ref([])
const originais = ref({})
const erro = ref('')
const salvando = ref(false)
const enviandoEm = ref(null)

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
      largura: mostrarMedida(m.largura, UNIDADE),
      altura: mostrarMedida(m.altura, UNIDADE),
      profundidade: mostrarMedida(m.profundidade, UNIDADE),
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
      largura: guardarMedida(m.largura, UNIDADE),
      altura: guardarMedida(m.altura, UNIDADE),
      profundidade: guardarMedida(m.profundidade, UNIDADE),
    })),
  }
}

function aceitar(c) {
  const copia = paraTela(c)
  originais.value = { ...originais.value, [c.id]: JSON.stringify(paraEnvio(copia)) }
  return copia
}

async function carregar() {
  erro.value = ''
  try {
    const [o, op] = await Promise.all([obterOrcamento(props.id), opcoes.value ?? opcoesOrcamento()])
    orcamento.value = o
    opcoes.value = op
    comodos.value = o.comodos.map(aceitar)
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
    avisos.mostrar('Rascunho salvo.')
  } catch (e) {
    avisos.erro(e.status === 422 ? 'Confira as medidas: só números maiores que zero.' : e.message)
  } finally {
    salvando.value = false
  }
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
            <h1>{{ orcamento.situacao === 'rascunho' ? 'Novo orçamento' : orcamento.codigo }}</h1>
            <span :class="SITUACAO[orcamento.situacao].classe">{{ SITUACAO[orcamento.situacao].rotulo }}</span>
          </div>
          <p>{{ orcamento.codigo }} · {{ orcamento.cliente.nome }} · <strong>{{ orcamento.endereco.apelido || 'Endereço' }}</strong> · {{ orcamento.endereco.linha }}</p>
        </div>
      </div>

      <ol class="passos" aria-label="Passos do orçamento">
        <li class="tag ac" aria-current="step">1 · Cômodos, fotos e medidas</li>
        <li class="tag">2 · Móveis no montador</li>
        <li class="tag">3 · Proposta</li>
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
            :unidade="UNIDADE"
            :enviando="enviandoEm === c.id"
            :class="{ 'so-leitura': !editavel }"
            @remover="tirarComodo(c)"
            @fotos="adicionarFotos(c, $event)"
            @remover-foto="tirarFoto(c, $event)"
          />
          <p v-if="!comodos.length" class="nota">Nenhum cômodo ainda. Comece pelo cômodo que o cliente mais quer resolver.</p>
          <button v-if="editavel" class="btn bg tracejado" type="button" @click="novoComodo">+ Adicionar cômodo</button>
        </div>

        <aside class="card resumo-orc">
          <h2>Resumo</h2>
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
          </dl>
          <span v-if="aviso" class="tag wn quebra">{{ aviso }}</span>
          <p class="nota">Depois dos cômodos, cada um recebe os móveis feitos no montador, com preço e lista de materiais.</p>
          <button v-if="editavel" class="btn bp" type="button" :disabled="salvando" @click="salvar">
            {{ salvando ? 'Salvando…' : mudados.length ? 'Salvar rascunho' : 'Rascunho salvo' }}
          </button>
        </aside>
      </div>
    </template>
  </section>
</template>
