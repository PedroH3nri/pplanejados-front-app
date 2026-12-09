<script setup>
// Fotos da montagem: quem monta envia e remove; o portfólio do site escolhe entre elas.
import { ref } from 'vue'
import ImagemProtegida from '@/components/global/cards/ImagemProtegida.vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import { confirmar } from '@/components/global/feedback/confirmar'
import { useAvisosStore } from '@/stores/avisos'
import { enderecoFotoMontagem, enviarFotoMontagem, removerFotoMontagem } from '../services/montagens'

const props = defineProps({ montagem: { type: Object, required: true }, podeEditar: { type: Boolean, default: false } })
const emit = defineEmits(['fechar', 'mudou'])
const avisos = useAvisosStore()
const fotos = ref([...props.montagem.fotos])
const enviando = ref(false)
const erro = ref('')
const arquivo = ref(null)

async function enviar(evento) {
  const escolhidas = [...evento.target.files]
  evento.target.value = ''
  if (!escolhidas.length) return
  enviando.value = true
  erro.value = ''
  for (const foto of escolhidas) {
    try {
      fotos.value.push(await enviarFotoMontagem(props.montagem.id, foto))
    } catch (e) {
      erro.value = e.message || 'Não foi possível enviar a foto.'
      break
    }
  }
  enviando.value = false
  emit('mudou')
}

async function remover(foto, n) {
  const ok = await confirmar({
    titulo: `Remover a foto ${n}?`,
    texto: 'Ela sai da montagem e dos projetos do portfólio que a usam, inclusive do site.',
    botao: 'Remover foto',
    perigo: true,
  })
  if (!ok) return
  try {
    await removerFotoMontagem(props.montagem.id, foto.id)
    fotos.value = fotos.value.filter((f) => f.id !== foto.id)
    avisos.mostrar('Foto removida.')
    emit('mudou')
  } catch (e) {
    avisos.erro(e.message || 'Não foi possível remover.')
  }
}
</script>

<template>
  <JanelaModal :titulo="`Fotos da montagem · ${montagem.codigo}`" :subtitulo="`${montagem.cliente} · ${montagem.ambientes}`" larga @fechar="emit('fechar')">
    <div v-if="fotos.length" class="mt-fotos">
      <figure v-for="(f, n) in fotos" :key="f.id" class="mt-foto">
        <ImagemProtegida :endereco="enderecoFotoMontagem(montagem.id, f.id)" :alt="`Foto ${n + 1} da montagem de ${montagem.cliente}`" />
        <figcaption>
          <span class="sub-linha">Foto {{ n + 1 }}</span>
          <button v-if="podeEditar" class="btn bg bs" type="button" @click="remover(f, n + 1)">Remover</button>
        </figcaption>
      </figure>
    </div>
    <p v-else class="sub-linha">Nenhuma foto ainda. {{ podeEditar ? 'Envie as fotos da montagem pronta: o portfólio do site escolhe entre elas.' : '' }}</p>
    <p v-if="erro" class="aviso-erro" role="alert">{{ erro }}</p>
    <template #rodape>
      <input ref="arquivo" class="sr-only" type="file" accept="image/jpeg,image/png,image/webp" multiple aria-label="Escolher fotos" @change="enviar" />
      <button class="btn bg" type="button" @click="emit('fechar')">Fechar</button>
      <button v-if="podeEditar" class="btn bp" type="button" :disabled="enviando" @click="arquivo.click()">{{ enviando ? 'Enviando…' : 'Enviar fotos' }}</button>
    </template>
  </JanelaModal>
</template>
