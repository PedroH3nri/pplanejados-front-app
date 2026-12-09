<script setup>
// Cartão "Inteligência artificial" dos Ajustes (protótipo aprovado em 09/12): o gerente cadastra, troca e remove a chave
// da Anthropic e escolhe modelo e limite. A chave digitada vai para a API e some da tela; só o final volta.
import { computed, onMounted, ref } from 'vue'
import { confirmar } from '@/components/global/feedback/confirmar'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { quando } from '@/services/formatos'
import { useAvisosStore } from '@/stores/avisos'
import { CHAVE_API, modelosIa, removerChaveIa, salvarParametrosIa, situacaoIa, trocarChaveIa } from '../services/empresa'

const avisos = useAvisosStore()
const ia = ref(null)
const modelos = ref([])
const editando = ref(false)
const chave = ref('')
const recusada = ref('')
const salvando = ref(false)
const modelo = ref('')
const limite = ref('')

const SELO = {
  app: ['ok', 'Ligada, chave do app'],
  servidor: ['wn', 'Ligada, chave do servidor'],
  nenhuma: ['er', 'Desligada, sem chave'],
}
const selo = computed(() => SELO[ia.value?.origem ?? 'nenhuma'])
const chaveValida = computed(() => CHAVE_API.test(chave.value.trim()))
const opcoesModelo = computed(() => [
  { valor: '', rotulo: `Padrão do servidor (${ia.value?.modelo_padrao ?? ''})` },
  ...modelos.value.map((m) => ({ valor: m.id, rotulo: m.nome === m.id ? m.id : `${m.nome} · ${m.id}` })),
])
const parametrosMudaram = computed(() => (modelo.value || null) !== (ia.value?.modelo ?? null) || (Number(limite.value) || null) !== (ia.value?.limite_dia ?? null))

function aplicar(dados) {
  ia.value = dados
  modelo.value = dados.modelo ?? ''
  limite.value = dados.limite_dia ?? ''
}

async function carregar() {
  try {
    aplicar(await situacaoIa())
    modelos.value = await modelosIa()
  } catch (e) {
    avisos.erro(e.message)
  }
}

function abrir() {
  editando.value = true
  chave.value = ''
  recusada.value = ''
}

function cancelar() {
  editando.value = false
  chave.value = ''
}

async function salvarChave() {
  if (!chaveValida.value) return
  salvando.value = true
  recusada.value = ''
  try {
    aplicar(await trocarChaveIa(chave.value.trim()))
    editando.value = false
    avisos.mostrar(`Chave …${ia.value.final} testada e salva.`)
    modelos.value = await modelosIa()
  } catch (e) {
    recusada.value = e.message
  } finally {
    chave.value = ''
    salvando.value = false
  }
}

async function remover() {
  const ok = await confirmar({
    titulo: `Remover a chave …${ia.value.final}?`,
    texto: 'A geração com IA passa a usar a chave do servidor, se houver, ou fica desligada. Revogue também no console da Anthropic.',
    botao: 'Sim, remover',
    perigo: true,
  })
  if (!ok) return
  try {
    aplicar(await removerChaveIa())
    avisos.mostrar('Chave removida do app.')
  } catch (e) {
    avisos.erro(e.message)
  }
}

async function salvarParametros() {
  salvando.value = true
  try {
    aplicar(await salvarParametrosIa({ modelo: modelo.value || null, limite_dia: Number(limite.value) || null }))
    avisos.mostrar('Modelo e limite salvos.')
  } catch (e) {
    avisos.erro(e.message)
  } finally {
    salvando.value = false
  }
}

onMounted(carregar)
</script>

<template>
  <section class="card cartao-ajuste" aria-labelledby="ia-titulo">
    <div class="ia-cab">
      <div>
        <h2 id="ia-titulo">Inteligência artificial</h2>
        <p class="nota">Chave e modelo usados no Gerar com IA do montador. Só o gerente vê e muda. A chave fica cifrada no servidor e nunca volta para a tela: aparece só o final.</p>
      </div>
      <span v-if="ia" class="tag" :class="selo[0]">{{ selo[1] }}</span>
    </div>

    <div v-if="ia" class="ia-blocos">
      <div class="ia-bloco">
        <h3>Chave da API</h3>
        <template v-if="ia.origem === 'app'">
          <span class="ia-chave">sk-ant-•••••••••••{{ ia.final }}</span>
          <p class="dica">Cadastrada por {{ ia.cadastrada_por ?? '–' }} em {{ quando(ia.cadastrada_em) }}.<template v-if="ia.ultima_geracao"> Última geração com IA: {{ quando(ia.ultima_geracao) }}.</template></p>
        </template>
        <p v-else-if="ia.origem === 'servidor'" class="dica">Usando a chave do arquivo secreto do servidor (final {{ ia.final }}). Cadastre uma aqui para poder trocar sem abrir o servidor; a do app passa na frente.</p>
        <p v-else class="dica">Nenhuma chave cadastrada. O Gerar com IA usa as regras do sistema até você cadastrar uma.</p>
        <p v-if="ia.chave_ilegivel" class="tag er quebra">A chave salva no app não abre com a chave mestra atual do servidor. Cadastre de novo.</p>
        <p v-if="!ia.cifra_pronta" class="tag wn quebra">O servidor ainda não tem a chave mestra de cifra (secret cifra_chave). Sem ela não dá para cadastrar pela tela.</p>

        <form v-if="editando" class="ia-form" @submit.prevent="salvarChave">
          <div class="campo">
            <label for="ia-chave">Nova chave</label>
            <input id="ia-chave" v-model="chave" class="in ia-mono" type="password" autocomplete="off" spellcheck="false" placeholder="sk-ant-api03-…" :aria-invalid="!!recusada" />
            <span class="dica">Crie em console.anthropic.com › API keys. Antes de salvar, o sistema testa a chave na Anthropic.</span>
          </div>
          <p v-if="recusada" class="tag er quebra" role="alert">{{ recusada }}</p>
          <div class="ia-acoes">
            <button class="btn bp" type="submit" :disabled="!chaveValida || salvando">{{ salvando ? 'Testando…' : 'Testar e salvar' }}</button>
            <button class="btn bg" type="button" :disabled="salvando" @click="cancelar">Cancelar</button>
          </div>
        </form>
        <div v-else class="ia-acoes">
          <button class="btn bp" type="button" :disabled="!ia.cifra_pronta" @click="abrir">{{ ia.origem === 'app' ? 'Trocar chave' : 'Cadastrar chave' }}</button>
          <button v-if="ia.origem === 'app'" class="btn bd" type="button" @click="remover">Remover chave</button>
        </div>
      </div>

      <div class="ia-bloco">
        <h3>Modelo</h3>
        <div class="campo">
          <SelectBusca id="ia-modelo" v-model="modelo" :opcoes="opcoesModelo" rotulo="Modelo" />
          <span class="dica">A lista vem da própria conta na Anthropic (só modelos que a chave pode usar). Sonnet é o equilíbrio entre qualidade e custo para montar o ambiente.</span>
        </div>
        <div class="campo">
          <label for="ia-limite">Gerações por pessoa por dia</label>
          <input id="ia-limite" v-model="limite" class="in ia-limite" type="number" min="1" max="500" :placeholder="String(ia.limite_padrao)" />
          <span class="dica">Hoje a equipe usou {{ ia.usadas_hoje }}. O limite vira à meia-noite de Brasília. Vazio usa o padrão do servidor ({{ ia.limite_padrao }}).</span>
        </div>
        <div class="ia-acoes">
          <button class="btn bp" type="button" :disabled="!parametrosMudaram || salvando" @click="salvarParametros">Salvar modelo e limite</button>
        </div>
      </div>
    </div>

    <p class="ia-aviso">Remover a chave daqui para o uso no sistema na hora. Para que ela deixe de valer de vez, revogue também em <a class="lk" href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener noreferrer">console.anthropic.com › API keys</a>. Toda troca fica registrada na auditoria (quem, quando, final da chave).</p>
  </section>
</template>

<style scoped>
.ia-cab { display: flex; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
.ia-cab > div { flex: 1 1 420px; }
.ia-blocos { display: flex; flex-wrap: wrap; gap: 16px; }
.ia-bloco { flex: 1 1 340px; min-width: 0; border: 1px solid var(--linha); border-radius: var(--raio-cartao); padding: 14px; display: flex; flex-direction: column; gap: 10px; }
.ia-bloco h3 { margin: 0; font-size: 14px; font-weight: 600; }
.ia-bloco .dica { margin: 0; font-size: 13px; color: var(--texto-suave); }
.ia-bloco .tag { margin: 0; align-self: flex-start; }
.ia-chave { font: 500 15px var(--fonte-mono); letter-spacing: 1px; overflow-wrap: anywhere; }
.ia-mono { font-family: var(--fonte-mono); }
.ia-limite { max-width: 140px; }
.ia-form { display: flex; flex-direction: column; gap: 10px; padding-top: 10px; border-top: 1px dashed var(--linha); }
.ia-acoes { display: flex; gap: 8px; flex-wrap: wrap; }
.ia-aviso { margin: 0; padding: 10px 12px; border-radius: var(--raio); background: var(--superficie); font-size: 13px; color: var(--texto-suave); }
</style>
