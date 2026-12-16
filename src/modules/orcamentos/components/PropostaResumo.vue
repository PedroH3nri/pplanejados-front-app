<script setup>
// Resumo da proposta (protótipo aprovado): desconto, indicação, custo e margem (só quem vê custos),
// formas de pagamento com Restante e Ajustar na última, total com a condição, prazo, validade e aprovação.
// As contas oficiais vêm do back; a tela só ajuda a digitar e manda as mudanças com um pequeno atraso.
import IconeMenu from '@/components/global/sidebar/IconeMenu.vue'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import CampoDinheiro from '@/components/global/forms/CampoDinheiro.vue'
import CampoPercentual from '@/components/global/forms/CampoPercentual.vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { diaMes } from '@/services/formatos'
import { ajustarUltima, condicao, linhaPadrao, novaLinha, opcoesDeParcelas, reais, restante, textoDaSoma, textoDaTaxa, trocarForma } from '../services/proposta'

const props = defineProps({
  proposta: { type: Object, required: true },
  formas: { type: Array, required: true },
  editavel: { type: Boolean, default: false },
  podeAprovar: { type: Boolean, default: false },
  ocupado: { type: Boolean, default: false },
  podeFechar: { type: Boolean, default: false },
})
const emit = defineEmits(['salvar', 'pedir-aprovacao', 'aprovar', 'whatsapp', 'pdf', 'fechar-venda'])
const ESPERA_MS = 600

const desconto = ref(0)
const indicacao = ref(0)
const prazo = ref(35)
const validade = ref(15)
const linhas = ref([])
let relogio = null
let pendente = {}

function copiar(p) {
  desconto.value = p.desconto_pct
  indicacao.value = p.indicacao_pct
  prazo.value = p.prazo_dias
  validade.value = p.validade_dias
  linhas.value = p.pagamentos.map((l) => ({
    forma_id: l.forma_id,
    valor: l.valor,
    parcelas: l.parcelas,
  }))
}

watch(
  () => props.proposta,
  (p) => {
    if (!relogio) copiar(p)
  },
  { immediate: true },
)

// Rascunho sem pagamento ganha a primeira forma ativa com o total.
watch(
  () => [props.proposta.total, props.formas.length],
  () => {
    const p = props.proposta
    if (props.editavel && p.itens && !p.pagamentos.length && !linhas.value.length && props.formas.length) {
      linhas.value = linhaPadrao(props.formas, p.total)
      agendar({ pagamentos: linhas.value })
    }
  },
  { immediate: true },
)

function agendar(mudanca) {
  pendente = { ...pendente, ...mudanca }
  clearTimeout(relogio)
  relogio = setTimeout(() => {
    relogio = null
    const dados = pendente
    pendente = {}
    emit('salvar', dados)
  }, ESPERA_MS)
}
// Manda já o que está esperando (antes de enviar, aprovar ou sair da tela).
function descarregar() {
  if (!relogio) return
  clearTimeout(relogio)
  relogio = null
  const dados = pendente
  pendente = {}
  emit('salvar', dados)
}
function acao(nome) {
  descarregar()
  emit(nome)
}
onBeforeUnmount(descarregar)

// Total estimado na tela enquanto o back não responde (o oficial chega em seguida).
const total = computed(() => Math.round(props.proposta.subtotal * (100 - desconto.value)) / 100)
const valorDesconto = computed(() => props.proposta.subtotal - total.value)
const valorIndicacao = computed(() => Math.round(total.value * indicacao.value) / 100)
const formaDe = (id) => props.formas.find((f) => f.id === id)
const opcoesForma = (linha) => {
  const ativas = props.formas.map((f) => ({ valor: f.id, rotulo: f.nome }))
  const atual = props.proposta.pagamentos.find((p) => p.forma_id === linha.forma_id)
  return formaDe(linha.forma_id) || !atual ? ativas : [{ valor: atual.forma_id, rotulo: `${atual.forma} (desligada)` }, ...ativas]
}
const soma = computed(() => textoDaSoma(linhas.value, total.value))
const condicaoTexto = computed(() => condicao(linhas.value, props.formas))
const margemCls = computed(() => (props.proposta.margem_baixa ? 'tag er' : 'tag ok'))
const pendencias = computed(() => props.proposta.pendencias)
const enviado = computed(() => props.proposta.situacao !== 'rascunho')

function mudarLinhas(novas) {
  linhas.value = novas
  agendar({ pagamentos: novas })
}
const mudarLinha = (i, campos) => mudarLinhas(linhas.value.map((l, j) => (j === i ? { ...l, ...campos } : l)))

function porcento(valor) {
  return `${Number(valor).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`
}
</script>

<template>
  <aside class="card resumo-orc proposta" aria-label="Resumo da proposta">
    <h2>Resumo da proposta</h2>
    <dl class="linhas-resumo">
      <div>
        <dt>Subtotal</dt>
        <dd class="num">{{ reais(proposta.subtotal) }}</dd>
      </div>
    </dl>

    <fieldset class="campos-proposta" :disabled="!editavel">
      <div class="linha-campo">
        <label for="proposta-desconto">Desconto</label>
        <span class="valor-campo">
          <span class="num sub-linha">−{{ reais(valorDesconto) }}</span>
          <CampoPercentual
            id="proposta-desconto"
            v-model="desconto"
            class="pct"
            :maximo="50"
            aviso-teto="Desconto vai até 50%."
            @update:model-value="agendar({ desconto_pct: $event })"
          />
        </span>
      </div>
      <span v-if="proposta.desconto_alto" class="tag wn quebra">Acima de {{ proposta.desconto_maximo }}% precisa de aprovação de um sócio</span>

      <div class="linha-campo">
        <label for="proposta-indicacao">Indicação</label>
        <span class="valor-campo">
          <span class="num sub-linha">{{ reais(valorIndicacao) }}</span>
          <CampoPercentual
            id="proposta-indicacao"
            v-model="indicacao"
            class="pct"
            :maximo="10"
            aviso-teto="Indicação vai até 10%."
            @update:model-value="agendar({ indicacao_pct: $event })"
          />
        </span>
      </div>

      <div v-if="proposta.custo !== null" class="caixa-resumo pilha-curta">
        <dl class="linhas-resumo">
          <div>
            <dt>Custo dos móveis</dt>
            <dd class="num">{{ reais(proposta.custo) }}</dd>
          </div>
          <div>
            <dt>Indicação</dt>
            <dd class="num">−{{ reais(proposta.indicacao) }}</dd>
          </div>
          <div v-if="proposta.taxas">
            <dt>Taxas de cartão</dt>
            <dd class="num">−{{ reais(proposta.taxas) }}</dd>
          </div>
          <div>
            <dt>Margem do orçamento</dt>
            <dd>
              <span :class="margemCls">{{ porcento(proposta.margem) }}</span>
            </dd>
          </div>
        </dl>
        <small class="nota">Mínima {{ proposta.margem_minima }}% no orçamento inteiro.</small>
      </div>
      <span v-if="proposta.margem_baixa" class="tag wn quebra">Margem abaixo da mínima: precisa de aprovação do gerente</span>

      <fieldset class="pagamentos">
        <legend>Formas de pagamento</legend>
        <div v-for="(l, i) in linhas" :key="i" class="pg-linha">
          <div class="pg-forma">
            <span class="rotulo-campo" :id="`pg-forma-r-${i}`">Forma</span>
            <SelectBusca
              :id="`pg-forma-${i}`"
              :model-value="l.forma_id"
              :opcoes="opcoesForma(l)"
              rotulo="Forma de pagamento"
              @update:model-value="mudarLinha(i, trocarForma(l, formaDe($event)))"
            />
          </div>
          <div class="pg-valor">
            <span class="rotulo-campo">
              <label :for="`pg-valor-${i}`">Valor</label>
              <button v-if="editavel" type="button" class="lk pequeno" title="Total menos as outras formas" @click="mudarLinha(i, { valor: restante(linhas, i, total) })">
                Restante
              </button>
            </span>
            <CampoDinheiro :id="`pg-valor-${i}`" :model-value="l.valor" @update:model-value="mudarLinha(i, { valor: $event })" />
          </div>
          <button
            v-if="editavel && linhas.length > 1"
            type="button"
            class="btn bg bs pg-x"
            aria-label="Tirar esta forma de pagamento"
            @click="mudarLinhas(linhas.filter((_, j) => j !== i))"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
          <div class="pg-parcelas">
            <span class="rotulo-campo">Parcelas</span>
            <SelectBusca
              :id="`pg-parcelas-${i}`"
              :model-value="l.parcelas"
              :opcoes="opcoesDeParcelas(formaDe(l.forma_id), l.valor)"
              rotulo="Parcelas"
              @update:model-value="mudarLinha(i, { parcelas: $event })"
            />
          </div>
          <small v-if="textoDaTaxa(formaDe(l.forma_id), l.valor)" class="nota pg-taxa">{{ textoDaTaxa(formaDe(l.forma_id), l.valor) }}</small>
        </div>
        <button v-if="editavel && formas.length" type="button" class="btn bg bs alinha-inicio" @click="mudarLinhas(novaLinha(linhas, formas, total))"><IconeMenu nome="adicionar" />Outra forma</button>
        <div v-if="soma && linhas.length" class="chips">
          <span class="tag wn">{{ soma }}</span>
          <button v-if="editavel" type="button" class="lk pequeno" @click="mudarLinhas(ajustarUltima(linhas, total))">Ajustar na última</button>
        </div>
      </fieldset>

      <div class="total-proposta">
        <div class="linha-total">
          <strong>Total</strong><strong class="num">{{ reais(total) }}</strong>
        </div>
        <small v-if="condicaoTexto" class="nota">{{ condicaoTexto }}</small>
      </div>

      <div class="prazos">
        <label class="linha-campo">
          <span>Prazo (dias úteis após aprovar o projeto executivo)</span>
          <input v-model.number="prazo" class="in num curto" type="number" min="1" max="365" @change="prazo >= 1 && prazo <= 365 && agendar({ prazo_dias: prazo })" />
        </label>
        <label class="linha-campo">
          <span>Validade da proposta (dias)</span>
          <input v-model.number="validade" class="in num curto" type="number" min="1" max="90" @change="validade >= 1 && validade <= 90 && agendar({ validade_dias: validade })" />
        </label>
        <small class="nota">Válida até {{ diaMes(proposta.validade_ate) }}{{ enviado ? '' : ' se enviada hoje' }}.</small>
      </div>
    </fieldset>

    <div v-if="proposta.precisa_aprovacao && !enviado" class="aprovacao">
      <span v-if="proposta.aprovado" class="tag ok quebra">Aprovado por {{ proposta.aprovado_por }}</span>
      <template v-else>
        <button v-if="podeAprovar" class="btn bg" type="button" :disabled="ocupado" @click="acao('aprovar')">Aprovar desconto e margem</button>
        <span v-else-if="proposta.aprovacao_pedida_em" class="tag ac quebra">Aprovação pedida ao gerente</span>
        <button v-else-if="editavel" class="btn bg" type="button" :disabled="ocupado" @click="acao('pedir-aprovacao')">Pedir aprovação ao gerente</button>
      </template>
    </div>

    <ul v-if="!enviado && pendencias.length && proposta.itens" class="pendencias">
      <li v-for="p in pendencias" :key="p">{{ p }}</li>
    </ul>

    <button v-if="podeFechar" class="btn bp" type="button" :disabled="ocupado" @click="acao('fechar-venda')">Cliente aprovou: fechar venda</button>
    <div class="acoes-proposta">
      <button class="btn bg" type="button" :disabled="ocupado" @click="acao('pdf')">Baixar PDF</button>
      <button class="btn bg" type="button" :disabled="ocupado" @click="acao('whatsapp')">Enviar no WhatsApp</button>
    </div>
  </aside>
</template>
