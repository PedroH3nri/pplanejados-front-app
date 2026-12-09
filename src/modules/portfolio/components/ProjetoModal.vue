<script setup>
// Novo projeto (de uma montagem entregue) ou edição: título, ambiente, estilo, descrição e fotos.
import { computed, reactive, ref } from 'vue'
import ImagemProtegida from '@/components/global/cards/ImagemProtegida.vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { useAvisosStore } from '@/stores/avisos'
import { alternarFoto, criarProjeto, enderecoFotoProjeto, salvarProjeto } from '../services/portfolio'

const props = defineProps({
  opcoes: { type: Object, required: true }, // { ambientes, estilos, montagens }
  projeto: { type: Object, default: null },
})
const emit = defineEmits(['fechar', 'salvo'])
const avisos = useAvisosStore()
const p = props.projeto
const f = reactive({
  montagem_id: p?.montagem_id ?? null,
  titulo: p?.titulo ?? '',
  ambiente: p?.ambiente ?? null,
  estilo: p?.estilo ?? null,
  descricao: p?.descricao ?? '',
  fotos: [...(p?.fotos ?? [])],
})
const salvando = ref(false)
const erro = ref('')
const campos = ref({})

const opcoesMontagem = computed(() => props.opcoes.montagens.map((m) => ({ valor: m.id, rotulo: `${m.codigo} · ${m.cliente} · ${m.ambientes}` })))
const lista = (itens) => itens.map((x) => ({ valor: x, rotulo: x }))
const fotosDisponiveis = computed(() => (p ? p.fotos_da_montagem : (props.opcoes.montagens.find((m) => m.id === f.montagem_id)?.fotos ?? []).map((x) => x.id)))

function escolherMontagem(id) {
  f.montagem_id = id
  f.fotos = []
}

async function salvar() {
  erro.value = ''
  campos.value = {}
  if (!p && !f.montagem_id) campos.value.montagem_id = 'Escolha a montagem.'
  if (f.titulo.trim().length < 3) campos.value.titulo = 'Escreva um título de pelo menos 3 letras.'
  if (!f.ambiente) campos.value.ambiente = 'Escolha o ambiente.'
  if (!f.estilo) campos.value.estilo = 'Escolha o estilo.'
  if (Object.keys(campos.value).length) return
  salvando.value = true
  const dados = { titulo: f.titulo.trim(), ambiente: f.ambiente, estilo: f.estilo, descricao: f.descricao.trim() || null, fotos: f.fotos }
  try {
    const salvo = p ? await salvarProjeto(p.id, dados) : await criarProjeto({ ...dados, montagem_id: f.montagem_id })
    avisos.mostrar(p ? 'Projeto salvo.' : 'Projeto criado como rascunho. Publique quando estiver pronto.')
    emit('salvo', salvo)
  } catch (e) {
    erro.value = e.message || 'Não foi possível salvar.'
    campos.value = e.campos ?? {}
  } finally {
    salvando.value = false
  }
}
</script>

<template>
  <JanelaModal :titulo="p ? `Editar ${p.titulo}` : 'Novo projeto de uma montagem'" :subtitulo="p ? `${p.montagem} · ${p.cliente}` : 'O site mostra título, ambiente, estilo, descrição e fotos. Nunca o cliente nem o endereço.'" larga @fechar="emit('fechar')">
    <div class="grade-campos">
      <div v-if="!p" class="campo campo-largo">
        <label for="pf-montagem">Montagem entregue</label>
        <SelectBusca id="pf-montagem" :model-value="f.montagem_id" :opcoes="opcoesMontagem" vazio="Escolha a montagem…" @update:model-value="escolherMontagem" />
        <small v-if="campos.montagem_id" class="erro-campo">{{ campos.montagem_id }}</small>
        <small v-if="!opcoesMontagem.length" class="dica">Nenhuma montagem entregue ainda.</small>
      </div>
      <div class="campo campo-largo">
        <label for="pf-titulo">Título</label>
        <input id="pf-titulo" v-model="f.titulo" class="in" maxlength="80" placeholder="Cozinha Ipê" />
        <small v-if="campos.titulo" class="erro-campo">{{ campos.titulo }}</small>
      </div>
      <div class="campo">
        <label for="pf-ambiente">Ambiente</label>
        <SelectBusca id="pf-ambiente" v-model="f.ambiente" :opcoes="lista(opcoes.ambientes)" />
        <small v-if="campos.ambiente" class="erro-campo">{{ campos.ambiente }}</small>
      </div>
      <div class="campo">
        <label for="pf-estilo">Estilo</label>
        <SelectBusca id="pf-estilo" v-model="f.estilo" :opcoes="lista(opcoes.estilos)" />
        <small v-if="campos.estilo" class="erro-campo">{{ campos.estilo }}</small>
      </div>
      <div class="campo campo-largo">
        <label for="pf-descricao">Descrição <span class="dica">opcional, até 600 letras</span></label>
        <textarea id="pf-descricao" v-model="f.descricao" class="in" maxlength="600" rows="3" />
      </div>
    </div>
    <fieldset class="pf-escolha">
      <legend>Fotos <span class="dica">clique na ordem em que devem aparecer; a primeira é a capa</span></legend>
      <div v-if="fotosDisponiveis.length" class="pf-fotos">
        <button v-for="(id, n) in fotosDisponiveis" :key="id" type="button" class="pf-foto" :class="{ on: f.fotos.includes(id) }" :aria-pressed="f.fotos.includes(id)" :aria-label="`Foto ${n + 1}`" @click="f.fotos = alternarFoto(f.fotos, id)">
          <ImagemProtegida :endereco="enderecoFotoProjeto(p?.montagem_id ?? f.montagem_id, id)" alt="" />
          <span v-if="f.fotos.includes(id)" class="pf-ordem">{{ f.fotos.indexOf(id) === 0 ? 'Capa' : f.fotos.indexOf(id) + 1 }}</span>
        </button>
      </div>
      <p v-else class="sub-linha">{{ f.montagem_id || p ? 'Esta montagem ainda não tem fotos. Envie em Montagens > Fotos.' : 'Escolha a montagem para ver as fotos.' }}</p>
    </fieldset>
    <p v-if="erro" class="aviso-erro" role="alert">{{ erro }}</p>
    <template #rodape>
      <button class="btn bg" type="button" @click="emit('fechar')">Cancelar</button>
      <button class="btn bp" type="button" :disabled="salvando" @click="salvar">{{ salvando ? 'Salvando…' : p ? 'Salvar' : 'Criar rascunho' }}</button>
    </template>
  </JanelaModal>
</template>
