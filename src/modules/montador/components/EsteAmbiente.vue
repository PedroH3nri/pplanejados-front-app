<script setup>
// Topo do menu Ambiente: nome, tipo de cômodo e estilo; gerar pelo tipo e estilo, salvar, copiar e colar.
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { confirmar } from '@/components/global/feedback/confirmar.js'
import { useProjetoStore } from '../stores/projeto.js'
import { useAmbientesStore } from '../stores/ambientes.js'
import { TIPOS_COMODO } from '../nucleo/gerador/index.js'
import BotaoMontador from './BotaoMontador.vue'
import IconeMenu from '@/components/global/sidebar/IconeMenu.vue'
import PedidoMotor from './PedidoMotor.vue'

const store = useProjetoStore()
const ambientes = useAmbientesStore()
const router = useRouter()
const amb = computed(() => store.ambiente)
const opcoesTipo = TIPOS_COMODO.map(([valor, rotulo]) => ({ valor, rotulo }))
const tipo = computed({ get: () => amb.value.tipo || null, set: (v) => store.atualizarAmbiente({ tipo: v || undefined }) })
const estiloId = computed(() => amb.value.estilo || ambientes.estilos[0]?.id)
const podeColar = computed(() => ambientes.copiado && ambientes.copiado.id !== ambientes.salvo?.id)
const buscaEstilo = ref('')
const estilosFiltrados = computed(() => {
  const t = buscaEstilo.value.trim().toLowerCase()
  return t ? ambientes.estilos.filter((e) => `${e.nome} ${e.descricao || ''}`.toLowerCase().includes(t)) : ambientes.estilos
})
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
      <span class="m-rotulo">Nome do ambiente</span>
      <input class="m-entrada" :value="amb.nome || ''" maxlength="80" placeholder="Ex.: Quarto do casal" @change="renomear">
    </label>
    <div class="este__campo">
      <label class="m-rotulo" for="amb-tipo">Tipo de cômodo</label>
      <SelectBusca id="amb-tipo" v-model="tipo" :opcoes="opcoesTipo" vazio="Escolha o tipo" />
    </div>
    <div class="este__campo">
      <label class="m-rotulo" for="amb-busca-estilo">Estilo</label>
      <input id="amb-busca-estilo" v-model="buscaEstilo" class="m-entrada" type="search" maxlength="60" :placeholder="`Buscar entre ${ambientes.estilos.length} estilos…`" />
      <div class="este__estilos" role="radiogroup" aria-label="Estilo">
        <button
          v-for="e in estilosFiltrados"
          :key="e.id"
          type="button"
          role="radio"
          class="este__estilo"
          :aria-checked="estiloId === e.id"
          @click="store.atualizarAmbiente({ estilo: e.id })"
        >
          <b>{{ e.nome }}</b><span>{{ e.descricao }}</span>
        </button>
        <p v-if="!estilosFiltrados.length" class="m-nota este__vazio">Nenhum estilo com “{{ buscaEstilo.trim() }}”.</p>
      </div>
      <a class="este__novo" :href="novoEstilo" target="_blank" rel="noopener"><IconeMenu nome="adicionar" />Novo estilo</a>
    </div>
    <PedidoMotor />
    <div class="este__acoes">
      <BotaoMontador :disabled="!amb.tipo || ambientes.motor.gerando" @click="gerar">Gerar ambiente</BotaoMontador>
      <BotaoMontador :disabled="ambientes.salvando" @click="ambientes.salvar()">{{ ambientes.salvo ? `Salvar (versão ${ambientes.salvo.versao + 1})` : 'Salvar ambiente' }}</BotaoMontador>
      <BotaoMontador :disabled="!ambientes.salvo" title="Salve antes de copiar" @click="ambientes.copiar()">Copiar</BotaoMontador>
      <BotaoMontador v-if="podeColar" @click="colar">Colar “{{ ambientes.copiado.nome }}”</BotaoMontador>
    </div>
    <p v-if="ambientes.salvo" class="m-nota">Salvo como “{{ ambientes.salvo.nome }}”, versão {{ ambientes.salvo.versao }}.</p>
  </section>
</template>

<style scoped>
.este {
  display: grid;
  gap: 12px;
  padding: 16px;
  border-bottom: 1px solid var(--linha);
}
.este__campo {
  display: grid;
  gap: 4px;
}
.este__campo small {
  font-weight: 400;
  color: var(--texto-suave);
}
.este__estilos {
  display: grid;
  gap: 4px;
  max-height: 296px;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 4px 4px 4px 0;
  margin-top: 4px;
  scrollbar-width: thin;
  scrollbar-color: var(--linha) transparent;
}
.este__vazio {
  padding: 8px 0;
}
.este__estilo {
  display: grid;
  gap: 2px;
  font: inherit;
  font-size: 13px;
  text-align: left;
  color: var(--texto);
  background: transparent;
  border: 1px solid var(--linha);
  border-radius: var(--raio);
  padding: 8px 12px;
  cursor: pointer;
  transition: border-color var(--tempo) ease, background-color var(--tempo) ease;
}
.este__estilo span {
  color: var(--texto-suave);
  font-size: 12px;
}
.este__estilo:hover {
  background: var(--montador-hover);
}
.este__estilo:focus-visible {
  outline: 2px solid var(--destaque);
  outline-offset: -2px;
}
.este__estilo[aria-checked='true'] {
  border-color: var(--destaque);
  background: var(--destaque-suave);
}
.este__novo {
  justify-self: start;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 4px;
  font-size: 13px;
  color: var(--destaque);
  text-decoration: none;
}
.este__novo svg {
  width: 14px;
  height: 14px;
}
.este__novo:hover {
  text-decoration: underline;
}
.este__acoes {
  display: grid;
  gap: 8px;
}
@media (prefers-reduced-motion: reduce) {
  .este__estilo {
    transition: none;
  }
}
</style>
