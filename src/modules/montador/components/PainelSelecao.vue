<script setup>
// Nível da seleção na lateral: caminho Móvel › Grupo › Elemento, o grupo (nome, cadeado, copiar,
// desfazer) e as ações de vários elementos (agrupar, criar móvel, salvar como modelo).
import { computed, ref, watch } from 'vue'
import { nomeElemento, useProjetoStore } from '../stores/projeto.js'
import { grupoDe } from '../nucleo/grupos.js'
import BotaoBicama from './BotaoBicama.vue'
import BotaoMontador from './BotaoMontador.vue'

const store = useProjetoStore()
const grupo = computed(() => store.grupoSel)
const dentro = computed(() => (store.dentroGrupo ? (store.projeto.grupos || []).find((g) => g.id === store.dentroGrupo) : null))
const movel = computed(() => {
  const ms = new Set(store.selecionados.map((el) => el.movel || 'm1'))
  return ms.size === 1 ? store.moveis.find((m) => m.id === [...ms][0]) : null
})
const nomeGrupo = ref('')
const nomeModelo = ref('')
const nomeMovel = ref('')
const pedindo = ref(null)
watch(grupo, (g) => (nomeGrupo.value = g?.nome || ''), { immediate: true })
watch(() => store.selecao.join(), () => (pedindo.value = null))

/** Caminho do nível atual: móvel, grupo e elemento. */
const caminho = computed(() => {
  const partes = []
  const g = grupo.value || dentro.value || (store.ativo ? grupoDe(store.projeto, store.ativo.id) : null)
  if (movel.value && store.moveis.length > 1 && movel.value.nome !== g?.nome) partes.push(movel.value.nome)
  if (g) partes.push(`${g.nome}${g.travado ? ' (travado)' : ''}`)
  if (store.ativo && !grupo.value) partes.push(nomeElemento(store.projeto, store.ativo))
  return partes
})

/** Abre o campo de nome para criar móvel ou salvar modelo. */
function pedir(oque) {
  pedindo.value = oque
  if (oque === 'modelo') nomeModelo.value = grupo.value?.nome || movel.value?.nome || 'Modelo'
  else nomeMovel.value = grupo.value?.nome || ''
}

/** Confirma o nome pedido. */
function confirmar() {
  if (pedindo.value === 'modelo') store.salvarModelo(nomeModelo.value)
  else store.criarMovelComSelecao(nomeMovel.value)
  pedindo.value = null
}
</script>

<template>
  <section v-if="store.selecao.length" class="sel" aria-label="Seleção">
    <p v-if="caminho.length > 1 || dentro" class="sel__caminho">
      <span v-for="(p, i) in caminho" :key="i">{{ i ? ' › ' : '' }}{{ p }}</span>
      <button v-if="dentro" type="button" class="sel__subir" title="Voltar ao grupo inteiro (Esc)" @click="store.subirNivel()">Voltar ao grupo <kbd class="m-tecla">Esc</kbd></button>
    </p>

    <div v-if="grupo" class="sel__grupo">
      <div class="sel__linha">
        <label class="sel__rotulo" for="sel-nome-grupo">Grupo</label>
        <input id="sel-nome-grupo" v-model="nomeGrupo" class="m-entrada sel__nome" maxlength="60" @change="store.renomearGrupo(grupo.id, nomeGrupo)" />
      </div>
      <p class="m-nota">{{ store.selecao.length }} elementos. {{ grupo.travado ? 'Travado: move inteiro, mas nada dentro muda.' : 'Duplo clique numa peça entra no grupo para editar cada elemento; Esc volta.' }}</p>
      <button type="button" class="sel__cadeado" :aria-pressed="grupo.travado" @click="store.travarGrupo(grupo.id, !grupo.travado)">
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path v-if="grupo.travado" d="M4 4a4 4 0 0 1 8 0v2h.25c.966 0 1.75.784 1.75 1.75v5.5A1.75 1.75 0 0 1 12.25 15h-8.5A1.75 1.75 0 0 1 2 13.25v-5.5C2 6.784 2.784 6 3.75 6H4Zm8.25 3.5h-8.5a.25.25 0 0 0-.25.25v5.5c0 .138.112.25.25.25h8.5a.25.25 0 0 0 .25-.25v-5.5a.25.25 0 0 0-.25-.25ZM10.5 6V4a2.5 2.5 0 1 0-5 0v2Z" /><path v-else d="M5.5 4v2h6.75c.966 0 1.75.784 1.75 1.75v5.5A1.75 1.75 0 0 1 12.25 15h-8.5A1.75 1.75 0 0 1 2 13.25v-5.5C2 6.784 2.784 6 3.75 6H4V4a4 4 0 0 1 7.773-1.333.75.75 0 0 1-1.414.5A2.5 2.5 0 0 0 5.5 4Zm-1.75 3.5a.25.25 0 0 0-.25.25v5.5c0 .138.112.25.25.25h8.5a.25.25 0 0 0 .25-.25v-5.5a.25.25 0 0 0-.25-.25Z" /></svg>
        {{ grupo.travado ? 'Travado' : 'Travar edição' }}
      </button>
      <div class="sel__acoes">
        <BotaoMontador title="Cópia independente, ao lado (Ctrl+D)" @click="store.duplicarSelecao()">Copiar grupo</BotaoMontador>
        <BotaoMontador :disabled="grupo.travado" @click="store.desagruparSelecao()">Desagrupar</BotaoMontador>
      </div>
    </div>

    <div class="sel__acoes sel__acoes--bicama"><BotaoBicama /></div>
    <div v-if="store.selecao.length > 1" class="sel__acoes">
      <BotaoMontador v-if="!grupo" title="Juntar para selecionar, copiar e travar juntos" @click="store.agruparSelecao()">Agrupar</BotaoMontador>
      <BotaoMontador @click="pedir('movel')">Criar móvel</BotaoMontador>
      <BotaoMontador @click="pedir('modelo')">Salvar como modelo</BotaoMontador>
    </div>
    <form v-if="pedindo" class="sel__pedido" @submit.prevent="confirmar">
      <label class="sel__rotulo" for="sel-pedido">{{ pedindo === 'modelo' ? 'Nome do modelo' : 'Nome do móvel novo' }}</label>
      <input v-if="pedindo === 'modelo'" id="sel-pedido" v-model="nomeModelo" class="m-entrada" maxlength="80" required />
      <input v-else id="sel-pedido" v-model="nomeMovel" class="m-entrada" maxlength="80" placeholder="Ex.: Guarda-roupa do casal" />
      <p class="m-nota">{{ pedindo === 'modelo' ? 'O modelo guarda as regras: ao inserir com outra largura ou altura, colunas, prateleiras e dobradiças se recalculam.' : 'Os elementos selecionados saem do móvel onde estão e formam um móvel novo.' }}</p>
      <div class="sel__acoes">
        <BotaoMontador primario type="submit">{{ pedindo === 'modelo' ? 'Salvar modelo' : 'Criar móvel' }}</BotaoMontador>
        <BotaoMontador type="button" @click="pedindo = null">Cancelar</BotaoMontador>
      </div>
    </form>
  </section>
</template>

<style scoped>
.sel__acoes--bicama:empty {
  display: none;
}
.sel {
  display: grid;
  gap: 10px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--linha);
}
.sel__caminho {
  margin: 0;
  font-size: 12px;
  color: var(--texto-suave);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
}
.sel__subir {
  margin-left: auto;
  padding: 2px 6px;
  border: 1px solid var(--linha);
  border-radius: var(--raio);
  background: var(--superficie);
  color: var(--texto);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  transition: background var(--tempo) var(--curva), border-color var(--tempo) var(--curva);
}
.sel__subir:hover {
  background: var(--montador-hover);
  border-color: var(--destaque);
}
.sel__grupo {
  display: grid;
  gap: 8px;
  padding: 10px;
  border: 1px solid var(--linha);
  border-radius: var(--raio);
}
.sel__linha {
  display: flex;
  align-items: center;
  gap: 8px;
}
.sel__rotulo {
  font-size: 13px;
  font-weight: 600;
}
.sel__nome {
  flex: 1;
  min-width: 0;
}
.sel__acoes {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.sel__pedido {
  display: grid;
  gap: 6px;
}
.sel__cadeado {
  display: inline-flex;
  align-items: center;
  justify-self: start;
  gap: 6px;
  padding: 5px 10px;
  border: 1px solid var(--linha);
  border-radius: var(--raio);
  background: var(--superficie);
  color: var(--texto);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
  transition: background var(--tempo) var(--curva), color var(--tempo) var(--curva), border-color var(--tempo) var(--curva);
}
.sel__cadeado svg {
  width: 14px;
  height: 14px;
}
.sel__cadeado:hover {
  border-color: var(--destaque);
}
.sel__cadeado[aria-pressed='true'] {
  background: var(--destaque);
  border-color: var(--destaque);
  color: var(--sobre-destaque);
}
@media (prefers-reduced-motion: reduce) {
  .sel__subir,
  .sel__cadeado {
    transition: none;
  }
}
</style>
