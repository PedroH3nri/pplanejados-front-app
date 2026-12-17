<script setup>
// Etapa 3 do editor da planta: a folha que vai para o cliente na proposta, com os móveis do montador
// desenhados dentro da planta. Medidas e pontos podem sair da folha; o PDF sai pelo navegador.
import { computed } from 'vue'
import { usePlantaStore } from '../stores/planta.js'
import { useProjetoStore } from '../stores/projeto.js'
import { moveisNaPlanta } from '../nucleo/desenhoPlanta.js'
import FolhaPlanta from '@/components/global/planta/FolhaPlanta.vue'
import BotaoMontador from './BotaoMontador.vue'
import ImpressaoPlanta from './ImpressaoPlanta.vue'

const pl = usePlantaStore()
const store = useProjetoStore()
const comMoveis = computed(() => ({ ...pl.planta, moveis: moveisNaPlanta(store.moveis, (mid) => store.medidaDoMovel(mid)) }))
const subtitulo = computed(() => [store.destino?.comodoNome, store.destino?.codigo].filter(Boolean).join(' · '))
</script>

<template>
  <div class="prop">
    <div class="prop__barra">
      <label class="grupo__marca"><input v-model="pl.verMedidas" type="checkbox"> Medidas</label>
      <label class="grupo__marca"><input v-model="pl.verPontos" type="checkbox"> Pontos de elétrica e hidráulica</label>
      <span class="prop__dica">{{ comMoveis.moveis.length ? `${comMoveis.moveis.length} ${comMoveis.moveis.length > 1 ? 'móveis' : 'móvel'} do montador na planta.` : 'Nenhum móvel ainda: monte no 3D e eles aparecem aqui.' }}{{ pl.foto ? '' : ' A vista do ambiente entra quando a planta é aberta pelo 3D.' }}</span>
      <BotaoMontador @click="pl.imprimindo = true">Baixar PDF</BotaoMontador>
    </div>
    <div class="prop__folha">
      <FolhaPlanta :planta="comMoveis" :subtitulo="subtitulo" :foto="pl.foto" :ver-medidas="pl.verMedidas" :ver-pontos="pl.verPontos" />
    </div>
    <ImpressaoPlanta v-if="pl.imprimindo" :planta="comMoveis" :subtitulo="subtitulo" :foto="pl.foto" :ver-medidas="pl.verMedidas" :ver-pontos="pl.verPontos" @fim="pl.imprimindo = false" />
  </div>
</template>

<style scoped src="./planta-etapa.css"></style>

<style scoped>
.prop { display: grid; grid-template-rows: auto 1fr; gap: 12px; height: 100%; min-height: 0; }
.prop__barra { display: flex; flex-wrap: wrap; gap: 16px; align-items: center; }
.prop__dica { flex: 1; font-size: 12px; color: var(--texto-suave); }
.prop__folha { justify-self: center; align-self: start; width: min(100%, calc((100vh - 150px) * 297 / 210)); aspect-ratio: 297 / 210; background: var(--cartao); border: 1px solid var(--linha); border-radius: var(--raio-cartao); box-shadow: var(--sombra-flutuante); padding: 20px; }
</style>
