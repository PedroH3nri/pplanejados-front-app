<script setup>
// Fechar venda (protótipo aprovado): o cliente aprovou a versão enviada; aqui se define como ele vai pagar.
// Cada forma tem valor (com Restante), parcelas e 1º vencimento; a prévia mostra os pagamentos que serão gerados.
import IconeMenu from '@/components/global/sidebar/IconeMenu.vue'
import { computed, ref } from 'vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import CampoDinheiro from '@/components/global/forms/CampoDinheiro.vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { ajustarUltima, diferenca, opcoesDeParcelas, reais, restante, textoDaSoma, textoDaTaxa, trocarForma } from '@/modules/orcamentos/services/proposta'
import { diaMes, hojeIso } from '@/services/formatos'
import { gerarParcelas, resumirParcelas, somarMeses } from '../services/parcelas'
import { fecharVenda } from '../services/vendas'

const props = defineProps({
  orcamento: { type: Object, required: true },
  proposta: { type: Object, required: true },
  formas: { type: Array, required: true },
})
const emit = defineEmits(['fechar', 'fechada'])
const hoje = hojeIso()
const total = computed(() => props.proposta.total)

// Começa com a condição da proposta enviada; forma desligada depois do envio vira a primeira ativa.
function inicial() {
  const ativa = (id) => props.formas.find((f) => f.id === id) ?? props.formas[0]
  const base = props.proposta.pagamentos.length ? props.proposta.pagamentos : [{ forma_id: props.formas[0]?.id, valor: total.value, parcelas: 1 }]
  return base.map((l, i) => {
    const forma = ativa(l.forma_id)
    return { forma_id: forma?.id, valor: l.valor, parcelas: Math.min(l.parcelas, forma?.parcelas_max ?? 1), vencimento: i === 0 ? hoje : somarMeses(hoje, 1) }
  })
}

const linhas = ref(inicial())
const indicador = ref('')
const enviando = ref(false)
const erro = ref('')

const formaDe = (id) => props.formas.find((f) => f.id === id)
const opcoesForma = computed(() => props.formas.map((f) => ({ valor: f.id, rotulo: f.nome })))
const soma = computed(() => textoDaSoma(linhas.value, total.value))
const somaCerta = computed(() => diferenca(linhas.value, total.value) === 0)
const parcelas = computed(() => gerarParcelas(linhas.value, props.formas))
const taxas = computed(() => linhas.value.reduce((s, l) => s + (Number(l.valor) * Number(formaDe(l.forma_id)?.taxa ?? 0)) / 100, 0))
const temIndicacao = computed(() => Number(props.proposta.indicacao_pct) > 0)
const dataCurta = (iso) => (iso ? diaMes(iso) + (iso.slice(0, 4) !== hoje.slice(0, 4) ? `/${iso.slice(2, 4)}` : '') : '')

const mudar = (i, campos) => (linhas.value = linhas.value.map((l, j) => (j === i ? { ...l, ...campos } : l)))
function outraForma() {
  const usadas = new Set(linhas.value.map((l) => l.forma_id))
  const forma = props.formas.find((f) => !usadas.has(f.id)) ?? props.formas[0]
  linhas.value = [...linhas.value, { forma_id: forma.id, valor: Math.max(0, diferenca(linhas.value, total.value)), parcelas: 1, vencimento: somarMeses(hoje, 1) }]
}

async function confirmarVenda() {
  erro.value = ''
  if (!somaCerta.value) {
    erro.value = `${soma.value}. A soma das formas precisa ser igual ao valor da venda.`
    return
  }
  if (linhas.value.some((l) => !l.vencimento || !(l.valor > 0))) {
    erro.value = 'Cada forma precisa de valor e de vencimento.'
    return
  }
  enviando.value = true
  try {
    const venda = await fecharVenda(props.orcamento.id, {
      linhas: linhas.value.map((l) => ({ forma_id: l.forma_id, valor: l.valor, parcelas: l.parcelas, vencimento: l.vencimento })),
      indicador: temIndicacao.value && indicador.value.trim() ? indicador.value.trim() : null,
    })
    emit('fechada', { venda, pagamentos: parcelas.value.length })
  } catch (e) {
    erro.value = e.message
  } finally {
    enviando.value = false
  }
}
</script>

<template>
  <JanelaModal titulo="Fechar venda" :subtitulo="`${orcamento.cliente.nome} · ${orcamento.codigo} · v${proposta.versao}`" extra-larga @fechar="emit('fechar')">
    <div class="valor-venda">
      <span>Valor do orçamento aprovado</span>
      <strong class="num">{{ reais(total) }}</strong>
    </div>

    <fieldset class="pagamentos">
      <legend class="legenda-linha">Como o cliente vai pagar <span>Dá para juntar várias formas</span></legend>
      <div v-for="(l, i) in linhas" :key="i" class="fv-linha">
        <span class="fv-num" aria-hidden="true">{{ i + 1 }}</span>
        <div class="pg-forma">
          <span class="rotulo-campo">Forma</span>
          <SelectBusca :id="`fv-forma-${i}`" :model-value="l.forma_id" :opcoes="opcoesForma" rotulo="Forma de pagamento" @update:model-value="mudar(i, trocarForma(l, formaDe($event)))" />
        </div>
        <div class="pg-valor">
          <span class="rotulo-campo">
            <label :for="`fv-valor-${i}`">Valor</label>
            <button type="button" class="lk pequeno" title="Total menos as outras formas" @click="mudar(i, { valor: restante(linhas, i, total) })">Restante</button>
          </span>
          <CampoDinheiro :id="`fv-valor-${i}`" :model-value="l.valor" @update:model-value="mudar(i, { valor: $event })" />
        </div>
        <div class="pg-parcelas">
          <span class="rotulo-campo">Parcelas</span>
          <SelectBusca :id="`fv-parcelas-${i}`" :model-value="l.parcelas" :opcoes="opcoesDeParcelas(formaDe(l.forma_id), l.valor)" rotulo="Parcelas" @update:model-value="mudar(i, { parcelas: $event })" />
        </div>
        <label class="pg-venc">
          <span class="rotulo-campo">{{ l.parcelas > 1 ? '1º vencimento' : 'Vencimento' }}</span>
          <input class="in" type="date" :value="l.vencimento" @change="mudar(i, { vencimento: $event.target.value || l.vencimento })" />
        </label>
        <button v-if="linhas.length > 1" type="button" class="btn bg bs bi pg-x" aria-label="Tirar esta forma de pagamento" @click="linhas = linhas.filter((_, j) => j !== i)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
        <small v-if="textoDaTaxa(formaDe(l.forma_id), l.valor)" class="nota pg-taxa">{{ textoDaTaxa(formaDe(l.forma_id), l.valor) }}</small>
      </div>
      <div class="chips">
        <button v-if="linhas.length < 6" type="button" class="btn bg bs" @click="outraForma"><IconeMenu nome="adicionar" />Outra forma de pagamento</button>
        <span v-if="somaCerta" class="tag ok empurra">Soma certa: {{ reais(total) }}</span>
        <span v-else class="chips empurra">
          <span class="tag wn">{{ soma }}</span>
          <button type="button" class="lk pequeno" @click="linhas = ajustarUltima(linhas, total)">Ajustar na última</button>
        </span>
      </div>
      <small v-if="taxas > 0" class="nota">Taxas de cartão: {{ reais(taxas) }}. Saem do lucro e entram no cálculo da margem.</small>
    </fieldset>

    <div class="pilha-curta">
      <span class="nota">Pagamentos que serão gerados · {{ parcelas.length }} {{ parcelas.length === 1 ? 'pagamento' : 'pagamentos' }}</span>
      <div class="card sem-sombra">
        <table class="tbl tbl-compacta">
          <tbody>
            <tr v-for="p in resumirParcelas(parcelas)" :key="p.ordem">
              <td>{{ p.descricao }}</td>
              <td class="sub-linha num">{{ dataCurta(p.vencimento) }}</td>
              <td class="num direita"><strong v-if="p.valor !== null">{{ reais(p.valor) }}</strong></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div v-if="temIndicacao" class="pilha-curta">
      <p class="sem-margem">Indicação: <strong>{{ String(proposta.indicacao_pct).replace('.', ',') }}% · {{ reais(proposta.indicacao) }}</strong>, paga depois que a entrada cair. Sai do lucro.</p>
      <label class="pilha-curta">
        <span class="rotulo-campo">Quem indicou (opcional)</span>
        <input v-model="indicador" class="in" type="text" maxlength="80" placeholder="Nome de quem indicou" />
      </label>
    </div>

    <p class="nota">Os móveis do orçamento vão para a marcenaria quando a entrada for registrada em Pagamentos. A montagem nasce na saída para entrega.</p>
    <p v-if="erro" class="aviso-erro" role="alert">{{ erro }}</p>

    <template #rodape>
      <button class="btn bg" type="button" @click="emit('fechar')">Cancelar</button>
      <button class="btn bp" type="button" :disabled="enviando" @click="confirmarVenda">{{ enviando ? 'Fechando…' : 'Fechar venda' }}</button>
    </template>
  </JanelaModal>
</template>
