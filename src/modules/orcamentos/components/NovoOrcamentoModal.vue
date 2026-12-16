<script setup>
// "Novo orçamento" do topo da página do cliente: pergunta para qual endereço o orçamento é aberto.
import IconeMenu from '@/components/global/sidebar/IconeMenu.vue'
import { ref } from 'vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import { enderecoEmLinha } from '@/modules/clientes/services/rotulos'

const props = defineProps({
  cliente: { type: Object, required: true },
  enviando: { type: Boolean, default: false },
})
const emit = defineEmits(['fechar', 'escolhido', 'novo-endereco'])
const escolhido = ref(props.cliente.enderecos.length === 1 ? props.cliente.enderecos[0].id : '')
</script>

<template>
  <JanelaModal titulo="Novo orçamento" :subtitulo="`Para qual endereço de ${cliente.nome}?`" @fechar="emit('fechar')">
    <fieldset class="escolha-endereco">
      <legend class="sr-only">Endereço do orçamento</legend>
      <label v-for="e in cliente.enderecos" :key="e.id" class="opcao-endereco" :class="{ marcado: escolhido === e.id }">
        <input v-model="escolhido" type="radio" name="endereco-orcamento" :value="e.id" />
        <span>
          <strong>{{ e.apelido || 'Endereço' }}</strong>
          <span class="sub-linha bloco">{{ enderecoEmLinha(e) }}</span>
        </span>
      </label>
    </fieldset>
    <p v-if="!cliente.enderecos.length" class="nota">Este cliente ainda não tem endereço. Inclua um para abrir o orçamento.</p>
    <button class="btn bg bs" type="button" @click="emit('novo-endereco')"><IconeMenu nome="adicionar" />Novo endereço</button>
    <template #rodape>
      <button class="btn bg" type="button" @click="emit('fechar')">Cancelar</button>
      <button class="btn bp" type="button" :disabled="!escolhido || enviando" @click="emit('escolhido', escolhido)">Abrir orçamento</button>
    </template>
  </JanelaModal>
</template>
