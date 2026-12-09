<script setup>
// Ajustes da equipe (protótipo aprovado): unidade de medida, lembrete padrão da agenda e meta de vendas do mês.
// A tela só mostra estes cartões para quem tem editar_ajustes (gerente); cada um salva na hora.
import { computed, ref, watch } from 'vue'
import CampoDinheiro from '@/components/global/forms/CampoDinheiro.vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { LEMBRETES } from '@/modules/agenda/services/agenda'
import { useAjustesStore } from '@/stores/ajustes'
import { useAvisosStore } from '@/stores/avisos'

const ajustes = useAjustesStore()
const avisos = useAvisosStore()
const meta = ref(0)
const salvando = ref(false)

watch(() => ajustes.dados.meta_mensal, (v) => (meta.value = Number(v) || 0), { immediate: true })

const lembrete = computed({
  get: () => ajustes.dados.lembrete_agenda_min ?? 0,
  set: (v) => salvar({ lembrete_agenda_min: Number(v) || null }, 'Lembrete padrão salvo.'),
})
const exemplo = computed(() => (ajustes.dados.unidade_medida === 'cm' ? '2.750 mm aparece como 275 cm' : '275 cm aparece como 2.750 mm'))

async function salvar(mudanca, aviso) {
  salvando.value = true
  try {
    await ajustes.salvar({ ...ajustes.dados, ...mudanca })
    avisos.mostrar(aviso)
  } catch (e) {
    avisos.erro(e.message)
  } finally {
    salvando.value = false
  }
}

const trocarUnidade = (u) => u !== ajustes.dados.unidade_medida && salvar({ unidade_medida: u }, `Medidas agora em ${u === 'cm' ? 'centímetros' : 'milímetros'}.`)
const salvarMeta = () => salvar({ meta_mensal: meta.value > 0 ? meta.value.toFixed(2) : null }, meta.value > 0 ? 'Meta do mês salva.' : 'Meta retirada.')
</script>

<template>
  <div class="card cartao-ajuste">
    <div>
      <h2>Unidade de medida</h2>
      <p class="nota">Como as medidas aparecem e são digitadas no orçamento, no montador, no plano de corte e nas etiquetas. Vale para toda a equipe.</p>
    </div>
    <div class="seg" role="group" aria-label="Unidade de medida">
      <button v-for="u in [['mm', 'Milímetros (mm)'], ['cm', 'Centímetros (cm)']]" :key="u[0]" type="button" :aria-pressed="ajustes.dados.unidade_medida === u[0]" :disabled="salvando" @click="trocarUnidade(u[0])">{{ u[1] }}</button>
    </div>
    <p class="nota">O sistema guarda tudo em milímetros, então trocar não muda nenhuma medida já salva. Exemplo: {{ exemplo }}.</p>
  </div>

  <div class="card cartao-ajuste">
    <div>
      <h2>Lembretes da agenda</h2>
      <p class="nota">Antes de cada visita, medição ou montagem, o responsável recebe um aviso. Quem marca a visita pode trocar o lembrete só daquela visita.</p>
    </div>
    <div class="campo campo-curto">
      <label for="aj-lembrete">Avisar</label>
      <SelectBusca id="aj-lembrete" v-model="lembrete" :opcoes="LEMBRETES" />
    </div>
  </div>

  <div class="card cartao-ajuste">
    <div>
      <h2>Meta de vendas do mês</h2>
      <p class="nota">Aparece no relatório Previsão de fechamento, com quanto já foi fechado e quanto falta. Deixe em branco para não usar meta.</p>
    </div>
    <div class="linha-meta">
      <div class="campo campo-curto">
        <label for="aj-meta">Meta mensal</label>
        <CampoDinheiro id="aj-meta" v-model="meta" />
      </div>
      <button class="btn bp" type="button" :disabled="salvando || meta === (Number(ajustes.dados.meta_mensal) || 0)" @click="salvarMeta">Salvar meta</button>
    </div>
  </div>
</template>

<style scoped>
.seg {
  align-self: flex-start;
}
.campo-curto {
  max-width: 280px;
}
.linha-meta {
  display: flex;
  align-items: flex-end;
  gap: 12px;
  flex-wrap: wrap;
}
</style>
