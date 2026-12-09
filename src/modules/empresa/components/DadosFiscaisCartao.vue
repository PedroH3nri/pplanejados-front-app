<script setup>
// Dados fiscais da empresa (Ajustes, só gerente): regime tributário, CNPJ, IE e UF.
// O regime muda como ICMS, PIS e COFINS aparecem no fiscal de cada produto.
import { computed, onMounted, ref } from 'vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { confirmar } from '@/components/global/feedback/confirmar'
import { cnpjFormatado } from '@/modules/fornecedores/services/fornecedores'
import { useAvisosStore } from '@/stores/avisos'
import { REGIMES, dadosFiscais, regime, salvarDadosFiscais } from '../services/empresa'

const UFS = 'AC AL AM AP BA CE DF ES GO MA MG MS MT PA PB PE PI PR RJ RN RO RR RS SC SE SP TO'.split(' ').map((uf) => ({ valor: uf, rotulo: uf }))
const avisos = useAvisosStore()
const form = ref(null)
const salvo = ref(null)
const erros = ref({})
const enviando = ref(false)

const opcoesRegime = REGIMES.map((r) => ({ valor: r.valor, rotulo: r.rotulo }))
const mudou = computed(() => form.value && JSON.stringify(form.value) !== JSON.stringify(salvo.value))

const doServidor = (d) => ({
  regime_tributario: d.regime_tributario,
  razao_social: d.razao_social ?? '',
  cnpj: d.cnpj ? cnpjFormatado(d.cnpj) : '',
  inscricao_estadual: d.inscricao_estadual ?? '',
  uf: d.uf,
})

async function salvar() {
  erros.value = {}
  if (form.value.regime_tributario !== salvo.value.regime_tributario) {
    const ok = await confirmar({
      titulo: `Trocar para ${regime(form.value.regime_tributario).rotulo}?`,
      texto: 'O fiscal de todos os produtos passa a seguir o novo regime. Combine com o contador antes.',
      botao: 'Trocar regime',
    })
    if (!ok) return
  }
  enviando.value = true
  try {
    const f = form.value
    const dados = await salvarDadosFiscais({
      regime_tributario: f.regime_tributario,
      razao_social: f.razao_social.trim() || null,
      cnpj: f.cnpj.replace(/\D/g, '') || null,
      inscricao_estadual: f.inscricao_estadual.trim() || null,
      uf: f.uf,
    })
    form.value = doServidor(dados)
    salvo.value = { ...form.value }
    avisos.mostrar('Dados fiscais salvos.')
  } catch (e) {
    erros.value = e.campos ?? {}
    if (!Object.keys(erros.value).length) avisos.erro(e.message)
  } finally {
    enviando.value = false
  }
}

onMounted(async () => {
  try {
    form.value = doServidor(await dadosFiscais())
    salvo.value = { ...form.value }
  } catch (e) {
    avisos.erro(e.message)
  }
})
</script>

<template>
  <div class="card cartao-ajuste">
    <div>
      <h2>Dados fiscais da empresa</h2>
      <p class="nota">O regime muda como o ICMS, o PIS e o COFINS aparecem no fiscal de cada produto e nas notas. Só o gerente troca. Combine com o contador antes.</p>
    </div>
    <template v-if="form">
      <div class="grade-campos">
        <div class="campo">
          <label for="fiscal-regime">Regime tributário</label>
          <SelectBusca id="fiscal-regime" v-model="form.regime_tributario" :opcoes="opcoesRegime" />
        </div>
        <label class="campo">Razão social<input v-model="form.razao_social" class="in" maxlength="150" /><span v-if="erros.razao_social" class="erro-campo">{{ erros.razao_social }}</span></label>
        <label class="campo">CNPJ<input v-model="form.cnpj" class="in num" inputmode="numeric" maxlength="18" placeholder="00.000.000/0000-00" /><span v-if="erros.cnpj" class="erro-campo">{{ erros.cnpj }}</span></label>
        <label class="campo">Inscrição estadual<input v-model="form.inscricao_estadual" class="in num" maxlength="20" /><span v-if="erros.inscricao_estadual" class="erro-campo">{{ erros.inscricao_estadual }}</span></label>
        <div class="campo">
          <label for="fiscal-uf">UF</label>
          <SelectBusca id="fiscal-uf" v-model="form.uf" :opcoes="UFS" />
        </div>
      </div>
      <p class="nota">{{ regime(form.regime_tributario).nota }}</p>
      <div><button class="btn bp" type="button" :disabled="!mudou || enviando" @click="salvar">{{ enviando ? 'Salvando…' : 'Salvar dados fiscais' }}</button></div>
    </template>
  </div>
</template>
