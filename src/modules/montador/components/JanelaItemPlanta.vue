<script setup>
// Modal do item da planta (porta, janela, vão, pilar, coluna, detalhe ou peça da hidráulica): os campos mudam a
// planta na hora, com a parede vista de frente ao lado. A barra da planta continua com os botões de adicionar.
import { computed } from 'vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import { confirmar } from '@/components/global/feedback/confirmar'
import { usePlantaStore } from '../stores/planta.js'
import { LETRAS } from '../nucleo/planta.js'
import PainelItemPlanta from './PainelItemPlanta.vue'
import VistaPontos from './VistaPontos.vue'

const pl = usePlantaStore()
const naParede = computed(() => pl.sel?.tipo !== 'coluna' && pl.item?.parede != null)
const titulo = computed(() => (naParede.value ? `Item da parede ${LETRAS[pl.item.parede]}` : 'Coluna no meio do cômodo'))

/** Tira o item da planta, depois de confirmar. */
async function tirar() {
  const ok = await confirmar({ titulo: 'Tirar da planta?', texto: 'O item sai da planta do cômodo. Dá para desfazer com Ctrl+Z.', botao: 'Tirar da planta', perigo: true })
  if (ok) pl.removerItem()
}
</script>

<template>
  <JanelaModal :titulo="titulo" subtitulo="As medidas mudam a planta na hora." larga sobre-tela-cheia @fechar="pl.fecharItem()">
    <div class="jip" :class="{ 'jip--sem-previa': !naParede }">
      <VistaPontos v-if="naParede" :planta="pl.planta" :parede="pl.item.parede" :destaque="pl.item.id" />
      <PainelItemPlanta em-modal />
    </div>
    <template #rodape>
      <button class="btn bd jip__tirar" type="button" @click="tirar">Tirar da planta</button>
      <button class="btn bp" type="button" @click="pl.fecharItem()">Pronto</button>
    </template>
  </JanelaModal>
</template>

<style scoped>
.jip { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 20px; align-items: start; }
.jip--sem-previa { grid-template-columns: 1fr; }
.jip__tirar { margin-right: auto; }
@media (max-width: 760px) { .jip { grid-template-columns: 1fr; } }
</style>
