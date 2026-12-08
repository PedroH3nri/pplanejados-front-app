<script setup>
// Janela "Salvar no orçamento" (protótipo v18): foto da vista, preço, custo e margem, item do
// item (nome e quantidade) no cômodo de onde o montador foi aberto e a lista de materiais que fica
// congelada. Depois de salvar, mostra o item como aparece no orçamento, as versões e "Recalcular com
// preços atuais". Custo e margem só para quem vê custos; o preço que vale é o calculado no back.
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { recalcularVersao, versoesDoMovel } from '@/modules/orcamentos/services/orcamentos'
import { useProjetoStore } from '../stores/projeto.js'
import { materiais, medidasTotais } from '../nucleo/orcamento.js'
import BotaoMontador from './BotaoMontador.vue'

const store = useProjetoStore()
const sessao = useSessaoStore()
const router = useRouter()
const veCustos = sessao.pode('ver_custos')
const fechar = ref(null)
const destino = computed(() => store.destino)
const nome = ref(store.destino?.nome || store.projeto.nome || '')
const quantidade = ref(store.destino?.quantidade || 1)
const novaVersao = ref(true)
const diferenca = ref(null)
const historico = ref([])
const salvando = ref(false)

const brl = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const num = (v, c = 0) => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: c })
const calc = computed(() => store.calculo)
const r = computed(() => store.salvar.retrato)
const totais = computed(() => {
  const p = calc.value.preco, q = quantidade.value
  const preco = [['Preço de venda', brl(p.preco * q), true]]
  return veCustos ? [...preco, ['Custo', brl(p.custo * q)], ['Margem', `${num(p.margem_final, 1)}%`]] : preco
})
const lista = computed(() => materiais(calc.value, quantidade.value))
const nomeOk = computed(() => nome.value.trim().length > 0 && nome.value.length <= 80 && !/[<>]/.test(nome.value))
const vinculado = computed(() => Boolean(destino.value?.item))
const data = (iso) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

/** Salva no cômodo do orçamento quando o nome está certo. */
async function salvar() {
  if (!destino.value || !nomeOk.value || salvando.value) return
  salvando.value = true
  await store.confirmarSalvar({ nome: nome.value.trim(), quantidade: quantidade.value, novaVersao: novaVersao.value })
  salvando.value = false
  diferenca.value = null
}
/** Mostra quanto a versão custaria hoje (o orçamento não muda). */
async function verDiferenca(id) {
  try {
    diferenca.value = await recalcularVersao(destino.value.orcamentoId, id)
  } catch (e) {
    store.salvar = { ...store.salvar, erro: e.message }
  }
}
/** Volta para o rascunho do orçamento (o móvel já está salvo nele). */
function voltarAoOrcamento() {
  store.fecharSalvar()
  router.push({ name: 'orcamento', params: { id: destino.value.orcamentoId } })
}

watch(r, async (novo) => {
  historico.value = novo ? await versoesDoMovel(destino.value.orcamentoId, novo.item).catch(() => []) : []
})

onMounted(() => nextTick(() => fechar.value?.$el?.focus()))
</script>

<template>
  <div class="sv">
    <div class="sv__janela" role="dialog" aria-modal="true" aria-labelledby="sv-titulo">
      <header class="sv__topo">
        <div class="sv__titulo">
          <b id="sv-titulo">Salvar no orçamento{{ r ? ` ${r.orcamento}` : '' }}</b>
          <span class="sv__nota">O que vai para o orçamento fica congelado: medidas, materiais, preços e lista. Mudança de preço no cadastro não mexe nele.</span>
        </div>
        <BotaoMontador ref="fechar" @click="store.fecharSalvar()">Fechar</BotaoMontador>
      </header>

      <div v-if="!r" class="sv__corpo">
        <section class="sv__coluna">
          <img v-if="store.salvar.foto" :src="store.salvar.foto" class="sv__foto" alt="Foto do móvel na vista atual" />
          <span class="sv__nota">Foto gerada da vista atual. Para outro ângulo, feche, gire o móvel e salve de novo.</span>
          <div class="sv__cartoes">
            <div v-for="[l, v, on] in totais" :key="l" class="sv__cartao" :class="{ 'sv__cartao--on': on }"><b>{{ v }}</b><span>{{ l }}</span></div>
          </div>
          <p v-if="calc.preco.abaixo_minima" class="sv__alerta" role="note">{{ veCustos ? `Margem de ${num(calc.preco.margem_final, 1)}% abaixo da mínima (25%).` : 'Margem abaixo da mínima.' }} O orçamento só sai com aprovação do gerente.</p>
          <span class="sv__nota">O preço que vale é o calculado pelo sistema ao salvar, com os valores da empresa.</span>
        </section>
        <section class="sv__coluna">
          <span class="sv__rotulo">Item do orçamento</span>
          <div v-if="destino" class="sv__linha"><span>Orçamento</span><span>{{ destino.codigo }} · {{ destino.comodoNome }}</span></div>
          <p v-else class="sv__alerta" role="note">Este móvel não está ligado a um orçamento. Abra o montador pelo cômodo, em Orçamentos, para salvar nele.</p>
          <div class="sv__campo">
            <label for="sv-nome">Nome</label>
            <input id="sv-nome" v-model="nome" type="text" maxlength="80" :aria-invalid="!nomeOk" />
          </div>
          <div class="sv__linha"><span>Medidas totais</span><span>{{ medidasTotais(store.projeto) }}</span></div>
          <div class="sv__linha">
            <span>Quantidade</span>
            <div class="sv__passo">
              <button type="button" aria-label="Diminuir quantidade" :disabled="quantidade <= 1" @click="quantidade--">−</button>
              <output aria-live="polite">{{ quantidade }}</output>
              <button type="button" aria-label="Aumentar quantidade" :disabled="quantidade >= 50" @click="quantidade++">+</button>
            </div>
          </div>
          <label v-if="vinculado" class="sv__chave">
            <input v-model="novaVersao" type="checkbox" />
            <span>Salvar como versão seguinte do item {{ destino.item }} (desmarque para criar outro item)</span>
          </label>
          <span class="sv__rotulo">Lista de materiais que fica congelada</span>
          <div class="sv__lista">
            <div v-for="g in lista" :key="g.nome" class="sv__grupo">
              <b>{{ g.nome }}</b>
              <div v-for="i in g.itens" :key="i.nome" class="sv__item"><span>{{ i.nome }}</span><span class="sv__nota">{{ num(i.qtd, 2) }} {{ i.un }}</span></div>
            </div>
          </div>
          <p v-if="store.salvar.erro" class="sv__alerta" role="alert">{{ store.salvar.erro }}</p>
          <div class="sv__acoes">
            <BotaoMontador @click="store.fecharSalvar()">Cancelar</BotaoMontador>
            <BotaoMontador primario :disabled="!destino || !nomeOk || salvando" @click="salvar">{{ salvando ? 'Salvando…' : destino ? `Salvar no ${destino.codigo}` : 'Salvar' }}</BotaoMontador>
          </div>
        </section>
      </div>

      <div v-else class="sv__corpo sv__corpo--feito">
        <span class="sv__rotulo">Assim ele aparece no orçamento</span>
        <article class="sv__orc">
          <img v-if="r.foto" :src="r.foto" class="sv__mini" alt="" />
          <div class="sv__orc-texto">
            <b>{{ r.nome }}</b>
            <span>{{ r.ambiente }} · {{ r.medidas }} · {{ r.quantidade }} un</span>
            <span class="sv__selo">Versão {{ r.versao }} · congelada em {{ data(r.criado_em) }}</span>
            <div class="sv__acoes sv__acoes--esq">
              <BotaoMontador primario @click="voltarAoOrcamento">Voltar ao orçamento</BotaoMontador>
              <BotaoMontador @click="store.fecharSalvar()">Continuar no montador</BotaoMontador>
              <BotaoMontador @click="store.fecharSalvar(); store.mostrarProducao()">Ver lista e plano de corte</BotaoMontador>
            </div>
          </div>
          <b class="sv__preco">{{ brl(r.preco_total) }}</b>
        </article>
        <span class="sv__rotulo">Versões deste item</span>
        <div class="sv__lista">
          <div v-for="v in historico" :key="v.id" class="sv__versao">
            <span><b>Versão {{ v.versao }}</b> · {{ data(v.criado_em) }} · {{ v.medidas }}</span>
            <b>{{ brl(v.preco_total) }}</b>
            <BotaoMontador @click="verDiferenca(v.id)">Recalcular com preços atuais</BotaoMontador>
          </div>
        </div>
        <div v-if="diferenca" class="sv__dif" role="status">
          <b>Versão {{ diferenca.versao }}: {{ diferenca.diferenca === 0 ? 'sem diferença com os preços de hoje' : `${diferenca.diferenca > 0 ? 'subiu' : 'baixou'} ${brl(Math.abs(diferenca.diferenca))} (hoje ${brl(diferenca.preco_atual)})` }}</b>
          <div v-for="l in diferenca.linhas ?? []" :key="l.grupo + l.nome" class="sv__item"><span>{{ l.nome }}</span><span class="sv__nota">{{ brl(l.antes) }} → {{ brl(l.agora) }}</span></div>
          <span class="sv__nota">O orçamento continua com o preço congelado. Para usar o preço de hoje, salve de novo: vira a versão seguinte.</span>
        </div>
        <span class="sv__nota">Editar o móvel depois e salvar de novo cria a versão seguinte. As anteriores ficam no histórico com o preço e a lista do dia em que foram salvas.</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.sv {
  position: fixed;
  inset: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: calc(var(--montador-espaco) * 2);
  background: color-mix(in srgb, var(--texto) 30%, transparent);
}
.sv__janela {
  width: min(1040px, 100%);
  max-height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: var(--texto);
  background: var(--cartao);
  border: 1px solid var(--montador-linha);
  border-radius: calc(var(--raio-cartao) * 1.6);
  box-shadow: var(--montador-sombra);
}
.sv__topo {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 14px 20px;
  border-bottom: 1px solid var(--montador-linha);
}
.sv__titulo {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.sv__titulo b {
  font-size: 17px;
}
.sv__nota {
  font-size: 12px;
  color: var(--texto-suave);
}
.sv__erro {
  color: var(--montador-guia);
}
.sv__corpo {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  padding: 16px 20px;
  overflow: auto;
}
.sv__corpo--feito {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.sv__coluna {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
.sv__foto {
  width: 100%;
  aspect-ratio: 16 / 10;
  object-fit: cover;
  background: var(--superficie);
  border-radius: var(--raio-cartao);
}
.sv__cartoes {
  display: flex;
  gap: 8px;
}
.sv__cartao {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 12px;
  background: var(--superficie);
  border-radius: var(--raio-cartao);
}
.sv__cartao b {
  font-size: 19px;
}
.sv__cartao span {
  font-size: 12px;
  color: var(--texto-suave);
}
.sv__cartao--on {
  background: color-mix(in srgb, var(--montador-destaque) 14%, var(--cartao));
}
.sv__alerta {
  margin: 0;
  padding: 8px 12px;
  font-size: 13px;
  border-left: 3px solid var(--montador-guia);
  background: color-mix(in srgb, var(--montador-guia) 10%, var(--cartao));
  border-radius: var(--raio-cartao);
}
.sv__rotulo {
  margin-top: 6px;
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--texto-suave);
}
.sv__rotulo--fino {
  margin-top: 0;
}
.sv__campo {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 13px;
}
.sv__campo input {
  font: inherit;
  font-size: 14px;
  padding: 7px 10px;
  color: var(--texto);
  background: var(--cartao);
  border: 1px solid var(--montador-linha);
  border-radius: var(--raio-cartao);
  transition: border-color var(--tempo) ease, box-shadow var(--tempo) ease;
}
.sv__campo input:hover {
  border-color: var(--texto-suave);
}
.sv__campo input:focus-visible {
  outline: none;
  border-color: var(--montador-destaque);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--montador-destaque) 25%, transparent);
}
.sv__campo input[aria-invalid='true'] {
  border-color: var(--montador-guia);
}
.sv__linha {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 14px;
}
.sv__passo {
  display: flex;
  align-items: center;
  gap: 8px;
}
.sv__passo output {
  min-width: 24px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}
.sv__passo button {
  width: 28px;
  height: 28px;
  font: inherit;
  color: var(--texto);
  background: transparent;
  border: 1px solid var(--texto-suave);
  border-radius: var(--raio-cartao);
  cursor: pointer;
  transition: border-color var(--tempo) ease, background var(--tempo) ease, transform var(--tempo) ease;
}
.sv__passo button:hover:not(:disabled) {
  border-color: var(--montador-destaque);
  transform: translateY(-1px);
}
.sv__passo button:active:not(:disabled) {
  transform: scale(0.95);
}
.sv__passo button:focus-visible {
  outline: 2px solid var(--montador-destaque);
  outline-offset: 2px;
}
.sv__passo button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.sv__chave {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 13px;
  cursor: pointer;
}
.sv__chave input {
  accent-color: var(--montador-destaque);
}
.sv__lista {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--montador-linha);
  border-radius: var(--raio-cartao);
  max-height: 260px;
  overflow: auto;
}
.sv__grupo {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 12px;
  font-size: 13px;
  border-bottom: 1px solid var(--montador-linha);
}
.sv__grupo:last-child,
.sv__versao:last-child {
  border-bottom: 0;
}
.sv__item {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 13px;
}
.sv__acoes {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: auto;
  padding-top: 8px;
}
.sv__acoes--esq {
  justify-content: flex-start;
  margin-top: 4px;
  padding-top: 0;
}
.sv__orc {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 12px;
  border: 1px solid var(--montador-destaque);
  border-radius: var(--raio-cartao);
  background: color-mix(in srgb, var(--montador-destaque) 6%, var(--cartao));
}
.sv__mini {
  width: 160px;
  aspect-ratio: 16 / 10;
  object-fit: cover;
  border-radius: var(--raio-cartao);
}
.sv__orc-texto {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 13px;
}
.sv__orc-texto > span {
  color: var(--texto-suave);
}
.sv__selo {
  align-self: flex-start;
  padding: 2px 8px;
  font-size: 12px;
  border-radius: 999px;
  background: var(--superficie);
}
.sv__preco {
  font-size: 20px;
}
.sv__versao {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  font-size: 13px;
  border-bottom: 1px solid var(--montador-linha);
}
.sv__versao > span {
  flex: 1;
}
.sv__dif {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  background: var(--superficie);
  border-radius: var(--raio-cartao);
}
@media (prefers-reduced-motion: reduce) {
  .sv__passo button,
  .sv__campo input {
    transition: none;
  }
}
</style>
