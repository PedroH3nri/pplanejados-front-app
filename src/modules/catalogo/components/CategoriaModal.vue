<script setup>
// Categoria (protótipo aprovado): abas Geral e Fiscal padrão. Ao salvar, os produtos que herdam acompanham;
// os que têm campo próprio ficam como estão.
import { computed, onMounted, reactive, ref } from 'vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { dadosFiscais, regime } from '@/modules/empresa/services/empresa'
import { atualizarCategoria, criarCategoria } from '../services/catalogo'
import { CFOPS, CST_IPI, ORIGENS, UNIDADES, UNIDADES_TRIBUTAVEIS, opcoesIcms } from '../services/unidades'

const props = defineProps({
  categoria: { type: Object, default: null },
  podeEditar: { type: Boolean, default: false },
})
const emit = defineEmits(['fechar', 'salva'])

const CAMPOS = ['nome', 'descricao', 'unidade', 'perda_percentual', 'margem_padrao', 'ncm', 'cest', 'origem', 'unidade_tributavel', 'cfop', 'icms_cst', 'icms_aliquota', 'ipi_cst', 'ipi_aliquota']
const editando = Boolean(props.categoria)
const f = reactive(Object.fromEntries(CAMPOS.map((c) => [c, props.categoria?.[c] ?? null])))
if (!editando) Object.assign(f, { unidade: 'un', perda_percentual: '0', origem: '0', cfop: '5102', icms_aliquota: '18', ipi_cst: '53', ipi_aliquota: '0' })
const original = { ...f }
const aba = ref('geral')
const empresa = ref(null)
const erro = ref('')
const enviando = ref(false)

const porCsosn = computed(() => (empresa.value ? empresa.value.icms_por === 'csosn' : true))
const icms = computed(() => opcoesIcms(porCsosn.value))
const somenteLeitura = !props.podeEditar

async function salvar() {
  erro.value = ''
  if (!f.nome || String(f.nome).trim().length < 2) {
    erro.value = 'Dê um nome à categoria.'
    return
  }
  const dados = {}
  for (const campo of CAMPOS) {
    const valor = f[campo] === '' ? null : f[campo]
    if (!editando ? valor !== null : String(valor ?? '') !== String(original[campo] ?? '')) dados[campo] = valor
  }
  enviando.value = true
  try {
    const salva = editando ? await atualizarCategoria(props.categoria.id, dados) : await criarCategoria(dados)
    emit('salva', salva)
  } catch (e) {
    erro.value = e.message
  } finally {
    enviando.value = false
  }
}

onMounted(async () => {
  empresa.value = await dadosFiscais().catch(() => null)
})
</script>

<template>
  <JanelaModal
    :titulo="editando ? `Categoria ${categoria.nome}` : 'Nova categoria'"
    :subtitulo="editando ? `${categoria.produtos} ${categoria.produtos === 1 ? 'produto' : 'produtos'} · ${categoria.com_fiscal_proprio ? `${categoria.com_fiscal_proprio} com fiscal próprio` : 'todos herdam o fiscal'}` : 'Ela já aparece no cadastro de produto.'"
    @fechar="emit('fechar')"
  >
    <div class="seg" role="tablist" aria-label="Partes da categoria">
      <button type="button" role="tab" :aria-selected="aba === 'geral'" :aria-pressed="aba === 'geral'" @click="aba = 'geral'">Geral</button>
      <button type="button" role="tab" :aria-selected="aba === 'fiscal'" :aria-pressed="aba === 'fiscal'" @click="aba = 'fiscal'">Fiscal padrão</button>
    </div>
    <fieldset class="sem-borda" :disabled="somenteLeitura">
      <div v-show="aba === 'geral'" class="grade-campos">
        <label class="campo campo-largo">Nome<input v-model.trim="f.nome" class="in" maxlength="60" /></label>
        <label class="campo campo-largo">Descrição<input v-model.trim="f.descricao" class="in" maxlength="160" /></label>
        <div class="campo">
          <label for="cat-unidade">Unidade padrão</label>
          <SelectBusca id="cat-unidade" v-model="f.unidade" :opcoes="UNIDADES" />
        </div>
        <label class="campo">Perda no uso (%)<input v-model="f.perda_percentual" class="in num" type="number" min="0" max="50" step="0.5" /></label>
        <label class="campo">Margem sugerida (%)<input v-model="f.margem_padrao" class="in num" type="number" min="1" max="89" step="1" placeholder="a do montador" /></label>
      </div>
      <div v-show="aba === 'fiscal'" class="grade-campos">
        <label class="campo">NCM<input v-model.trim="f.ncm" class="in num" maxlength="10" placeholder="4411.14.00" /></label>
        <label class="campo">CEST<input v-model.trim="f.cest" class="in num" maxlength="9" /></label>
        <div class="campo">
          <label for="cat-origem">Origem</label>
          <SelectBusca id="cat-origem" v-model="f.origem" :opcoes="ORIGENS" />
        </div>
        <div class="campo">
          <label for="cat-trib">Unidade tributável</label>
          <SelectBusca id="cat-trib" v-model="f.unidade_tributavel" :opcoes="UNIDADES_TRIBUTAVEIS" vazio="Pela unidade" />
        </div>
        <div class="campo">
          <label for="cat-cfop">CFOP de saída</label>
          <SelectBusca id="cat-cfop" v-model="f.cfop" :opcoes="CFOPS" />
        </div>
        <div class="campo">
          <label for="cat-icms">ICMS</label>
          <SelectBusca id="cat-icms" v-model="f.icms_cst" :opcoes="icms" vazio="A definir" />
        </div>
        <label v-if="!porCsosn" class="campo">Alíquota de ICMS (%)<input v-model="f.icms_aliquota" class="in num" type="number" min="0" max="30" step="0.01" /></label>
        <div class="campo">
          <label for="cat-ipi">IPI</label>
          <SelectBusca id="cat-ipi" v-model="f.ipi_cst" :opcoes="CST_IPI" />
        </div>
      </div>
    </fieldset>
    <p v-show="aba === 'fiscal'" class="nota">Produto novo da categoria já nasce com este fiscal. Regime: {{ regime(empresa?.regime_tributario).rotulo }}. Confirme os códigos com o contador.</p>
    <p v-if="somenteLeitura" class="nota">Só gerente e marceneiro editam categorias.</p>
    <p v-if="erro" class="aviso-erro" role="alert">{{ erro }}</p>
    <template #rodape>
      <button class="btn bg" type="button" @click="emit('fechar')">{{ somenteLeitura ? 'Fechar' : 'Cancelar' }}</button>
      <button v-if="!somenteLeitura" class="btn bp" type="button" :disabled="enviando" @click="salvar">{{ enviando ? 'Salvando…' : 'Salvar' }}</button>
    </template>
  </JanelaModal>
</template>
