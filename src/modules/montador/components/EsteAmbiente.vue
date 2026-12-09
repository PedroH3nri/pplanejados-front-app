<script setup>
// Topo do menu Ambiente: nome, tipo de cômodo e estilo; gerar pelo tipo e estilo, salvar, copiar e colar.
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { confirmar } from '@/components/global/feedback/confirmar.js'
import { useProjetoStore } from '../stores/projeto.js'
import { useAmbientesStore } from '../stores/ambientes.js'
import { TIPOS_COMODO } from '../nucleo/gerador/index.js'
import BotaoMontador from './BotaoMontador.vue'

const store = useProjetoStore()
const ambientes = useAmbientesStore()
const router = useRouter()
const amb = computed(() => store.ambiente)
const opcoesTipo = TIPOS_COMODO.map(([valor, rotulo]) => ({ valor, rotulo }))
const tipo = computed({ get: () => amb.value.tipo || null, set: (v) => store.atualizarAmbiente({ tipo: v || undefined }) })
const estiloId = computed(() => amb.value.estilo || ambientes.estilos[0]?.id)
const podeColar = computed(() => ambientes.copiado && ambientes.copiado.id !== ambientes.salvo?.id)
const novoEstilo = computed(() => router.resolve({ name: 'estilos-montador', query: { novo: 1 } }).href)

/** Troca o nome do ambiente (sem espaços sobrando, até 80 letras). */
function renomear(e) {
  const nome = e.target.value.trim().slice(0, 80)
  if (nome !== (amb.value.nome || '')) store.atualizarAmbiente({ nome: nome || undefined })
}

/** Gera o ambiente; se já há móveis, pergunta antes (dá para desfazer). */
async function gerar() {
  const tem = store.projeto.elementos.length > 0
  if (tem && !(await confirmar({ titulo: 'Gerar o ambiente de novo?', texto: 'Os móveis atuais saem do desenho. Dá para voltar com “Desfazer”.', botao: 'Gerar' }))) return
  ambientes.gerar(0)
}

/** Cola o ambiente copiado; se o cômodo já tem planta ou móveis, confirma antes de substituir. */
async function colar() {
  const tem = store.projeto.elementos.length > 0 || !!store.plantaDoAmbiente()
  if (tem && !(await confirmar({ titulo: `Colar “${ambientes.copiado.nome}”?`, texto: 'A planta e os móveis deste cômodo serão substituídos pelos do ambiente copiado.', botao: 'Substituir', perigo: true }))) return
  await ambientes.colar(ambientes.copiado.id)
}
</script>

<template>
  <section class="este" aria-label="Este ambiente">
    <label class="este__campo">
      <span>Nome do ambiente</span>
      <input :value="amb.nome || ''" maxlength="80" placeholder="Ex.: Quarto do casal" @change="renomear">
    </label>
    <div class="este__campo">
      <label for="amb-tipo">Tipo de cômodo</label>
      <SelectBusca id="amb-tipo" v-model="tipo" :opcoes="opcoesTipo" vazio="Escolha o tipo" />
    </div>
    <div class="este__campo" role="radiogroup" aria-label="Estilo">
      <span>Estilo</span>
      <button
        v-for="e in ambientes.estilos"
        :key="e.id"
        type="button"
        role="radio"
        class="este__estilo"
        :aria-checked="estiloId === e.id"
        @click="store.atualizarAmbiente({ estilo: e.id })"
      >
        <b>{{ e.nome }}</b><span>{{ e.descricao }}</span>
      </button>
      <a class="este__novo" :href="novoEstilo" target="_blank" rel="noopener">+ Novo estilo</a>
    </div>
    <div class="este__acoes">
      <BotaoMontador primario :disabled="!amb.tipo" @click="gerar">Gerar ambiente</BotaoMontador>
      <BotaoMontador :disabled="ambientes.salvando" @click="ambientes.salvar()">{{ ambientes.salvo ? `Salvar (versão ${ambientes.salvo.versao + 1})` : 'Salvar ambiente' }}</BotaoMontador>
      <BotaoMontador :disabled="!ambientes.salvo" title="Salve antes de copiar" @click="ambientes.copiar()">Copiar</BotaoMontador>
      <BotaoMontador v-if="podeColar" @click="colar">Colar “{{ ambientes.copiado.nome }}”</BotaoMontador>
    </div>
    <p v-if="ambientes.salvo" class="este__salvo">Salvo como “{{ ambientes.salvo.nome }}”, versão {{ ambientes.salvo.versao }}.</p>
  </section>
</template>

<style scoped>
.este {
  display: grid;
  gap: 8px;
}
.este__campo {
  display: grid;
  gap: 4px;
  font-size: 12px;
}
.este__campo > span,
.este__campo > label {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--texto-suave);
}
.este__campo input {
  font: inherit;
  color: var(--texto);
  background: var(--cartao);
  border: 1px solid var(--texto-suave);
  border-radius: var(--raio-cartao);
  padding: 5px 8px;
  transition: border-color var(--tempo) ease, box-shadow var(--tempo) ease;
}
.este__campo input:hover {
  border-color: var(--montador-destaque);
}
.este__campo input:focus-visible {
  outline: none;
  border-color: var(--montador-destaque);
  box-shadow: 0 0 0 3px var(--anel-foco);
}
.este__estilo {
  display: grid;
  gap: 2px;
  font: inherit;
  font-size: 12px;
  text-align: left;
  color: var(--texto);
  background: var(--cartao);
  border: 1px solid var(--texto-suave);
  border-radius: var(--raio-cartao);
  padding: 6px 8px;
  cursor: pointer;
  transition: border-color var(--tempo) ease, background-color var(--tempo) ease, transform var(--tempo) ease;
}
.este__estilo span {
  color: var(--texto-suave);
  font-size: 11px;
}
.este__estilo:hover {
  border-color: var(--montador-destaque);
  transform: translateY(-1px);
}
.este__estilo:active {
  transform: scale(0.98);
}
.este__estilo:focus-visible {
  outline: none;
  box-shadow: 0 0 0 3px var(--anel-foco);
}
.este__estilo[aria-checked='true'] {
  border-color: var(--montador-destaque);
  background: var(--montador-selecao);
}
.este__novo {
  font-size: 12px;
  color: var(--montador-destaque);
  text-decoration: none;
  transition: opacity var(--tempo) ease;
}
.este__novo:hover {
  text-decoration: underline;
}
.este__acoes {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.este__salvo {
  margin: 0;
  font-size: 11px;
  color: var(--texto-suave);
}
@media (prefers-reduced-motion: reduce) {
  .este__campo input,
  .este__estilo,
  .este__novo {
    transition: none;
  }
}
</style>
