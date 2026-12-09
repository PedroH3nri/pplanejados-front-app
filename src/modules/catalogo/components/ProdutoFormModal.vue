<script setup>
// Cadastro e edição de produto (gerente e marceneiro). Geral, plano de corte (chapa) e fiscal.
// No fiscal, campo que fica igual ao da categoria é herdado; o que mudar vira próprio do produto.
import { computed, onMounted, reactive, ref, watch } from 'vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { dadosFiscais } from '@/modules/empresa/services/empresa'
import { TEXTURAS_PADRAO } from '@/modules/montador/nucleo/catalogo'
import { criarProduto, atualizarProduto, trocarFoto } from '../services/catalogo'
import { CFOPS, CST_IPI, MATERIAIS_CHAPA, ORIGENS, UNIDADES, UNIDADES_TRIBUTAVEIS, opcoesIcms } from '../services/unidades'

const props = defineProps({
  produto: { type: Object, default: null },
  categorias: { type: Array, required: true },
})
const emit = defineEmits(['fechar', 'salvo'])

const GRUPOS_CHAPA = new Set(['Sem textura', 'Unicolor', 'Madeirado'])
const TEXTURAS = TEXTURAS_PADRAO.filter((t) => GRUPOS_CHAPA.has(t.grupo)).map((t) => ({ valor: t.id, rotulo: `${t.nome} · ${t.grupo}` }))
const FISCAIS = ['ncm', 'cest', 'origem', 'unidade_tributavel', 'cfop', 'icms_cst', 'icms_aliquota', 'ipi_cst', 'ipi_aliquota']
const GERAIS = ['codigo', 'nome', 'categoria_id', 'unidade', 'compra_por', 'chapa_largura', 'chapa_altura', 'espessura', 'material_chapa', 'textura_id', 'uso_montador', 'perda_percentual', 'estoque_minimo']

const editando = Boolean(props.produto)
const aba = ref('geral')
const f = reactive(Object.fromEntries([...GERAIS, ...FISCAIS].map((c) => [c, props.produto?.[c] ?? null])))
if (!editando) Object.assign(f, { unidade: 'un', estoque_minimo: '0' })
const original = { ...f }
const foto = ref(null)
const erro = ref('')
const erros = ref({})
const enviando = ref(false)
const porCsosn = ref(true)

const categoria = computed(() => props.categorias.find((c) => c.id === f.categoria_id) ?? null)
const opcoesCategorias = computed(() => props.categorias.map((c) => ({ valor: c.id, rotulo: c.nome })))
const ehChapa = computed(() => f.unidade === 'ch')
const icms = computed(() => opcoesIcms(porCsosn.value))

// Produto novo: ao escolher a categoria, traz unidade, perda e o fiscal padrão dela.
watch(
  () => f.categoria_id,
  (id, antes) => {
    const c = props.categorias.find((x) => x.id === id)
    if (!c || editando || id === antes) return
    f.unidade = c.unidade
    for (const campo of FISCAIS) f[campo] = c[campo] ?? null
  },
)

const vazioParaNulo = (v) => (v === '' || v === undefined ? null : v)

function corpo() {
  const dados = {}
  for (const campo of [...GERAIS, ...FISCAIS]) {
    const valor = vazioParaNulo(f[campo])
    if (editando) {
      if (String(valor ?? '') !== String(original[campo] ?? '')) dados[campo] = valor
    } else if (FISCAIS.includes(campo)) {
      // Igual ao da categoria: não manda, para o produto herdar.
      if (categoria.value && String(valor ?? '') !== String(categoria.value[campo] ?? '') && valor !== null) dados[campo] = valor
    } else if (valor !== null) {
      dados[campo] = valor
    }
  }
  if (!ehChapa.value && !editando) {
    delete dados.chapa_largura
    delete dados.chapa_altura
  }
  return dados
}

async function salvar() {
  erro.value = ''
  erros.value = {}
  if (!f.codigo || !f.nome || !f.categoria_id) {
    erro.value = 'Preencha código, nome e categoria.'
    return
  }
  if (ehChapa.value && !(f.chapa_largura && f.chapa_altura)) {
    erro.value = 'Chapa precisa da largura e da altura em mm.'
    return
  }
  enviando.value = true
  try {
    const dados = corpo()
    let salvo = editando ? (Object.keys(dados).length ? await atualizarProduto(props.produto.id, dados) : props.produto) : await criarProduto(dados)
    if (foto.value) salvo = await trocarFoto(salvo.id, foto.value)
    emit('salvo', salvo)
  } catch (e) {
    erro.value = e.message
    erros.value = e.campos ?? {}
  } finally {
    enviando.value = false
  }
}

function escolherFoto(evento) {
  const arquivo = evento.target.files?.[0] ?? null
  if (arquivo && (arquivo.size > 5 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(arquivo.type))) {
    erro.value = 'Envie uma foto JPEG, PNG ou WebP até 5 MB.'
    evento.target.value = ''
    foto.value = null
    return
  }
  foto.value = arquivo
}

onMounted(async () => {
  try {
    porCsosn.value = (await dadosFiscais()).icms_por === 'csosn'
  } catch {
    porCsosn.value = true
  }
})
</script>

<template>
  <JanelaModal :titulo="editando ? `Editar ${produto.nome}` : 'Novo produto'" subtitulo="Saldo e custo médio só mudam pelo estoque (notas e ajustes)." larga @fechar="emit('fechar')">
    <div class="seg" role="tablist" aria-label="Partes do cadastro">
      <button type="button" role="tab" :aria-selected="aba === 'geral'" :aria-pressed="aba === 'geral'" @click="aba = 'geral'">Geral</button>
      <button type="button" role="tab" :aria-selected="aba === 'fiscal'" :aria-pressed="aba === 'fiscal'" @click="aba = 'fiscal'">Fiscal</button>
    </div>

    <div v-show="aba === 'geral'" class="grade-campos">
      <label class="campo">Código<input v-model.trim="f.codigo" class="in" maxlength="30" placeholder="CH-18BTX" required /><span v-if="erros.codigo" class="erro-campo">{{ erros.codigo }}</span></label>
      <label class="campo campo-largo">Nome<input v-model.trim="f.nome" class="in" maxlength="120" placeholder="MDF 18 mm Branco TX" required /></label>
      <div class="campo">
        <label for="prod-categoria">Categoria</label>
        <SelectBusca id="prod-categoria" v-model="f.categoria_id" :opcoes="opcoesCategorias" vazio="Escolha a categoria" />
      </div>
      <div class="campo">
        <label for="prod-unidade">Unidade</label>
        <SelectBusca id="prod-unidade" v-model="f.unidade" :opcoes="UNIDADES" />
      </div>
      <template v-if="ehChapa">
        <label class="campo">Largura da chapa (mm)<input v-model.number="f.chapa_largura" class="in num" type="number" min="100" max="6000" /></label>
        <label class="campo">Altura da chapa (mm)<input v-model.number="f.chapa_altura" class="in num" type="number" min="100" max="6000" /></label>
      </template>
      <label v-else class="campo">Compra por<input v-model.trim="f.compra_por" class="in" maxlength="60" placeholder="rolo de 50 m" /></label>
      <label class="campo">Espessura (mm)<input v-model="f.espessura" class="in num" type="number" min="0.1" max="100" step="0.1" /></label>
      <label class="campo">Perda no uso (%)<input v-model="f.perda_percentual" class="in num" type="number" min="0" max="50" step="0.5" :placeholder="categoria ? `${Number(categoria.perda_percentual)} (da categoria)` : ''" /></label>
      <label class="campo">Estoque mínimo<input v-model="f.estoque_minimo" class="in num" type="number" min="0" step="1" /></label>
      <label class="campo campo-largo">No montador (uso)<input v-model.trim="f.uso_montador" class="in" maxlength="80" placeholder="caixas e portas" /></label>
      <template v-if="ehChapa">
        <div class="campo">
          <label for="prod-material">Material no plano de corte</label>
          <SelectBusca id="prod-material" v-model="f.material_chapa" :opcoes="MATERIAIS_CHAPA" vazio="Não entra no plano" />
        </div>
        <div class="campo">
          <label for="prod-textura">Textura</label>
          <SelectBusca id="prod-textura" v-model="f.textura_id" :opcoes="TEXTURAS" vazio="Padrão" />
        </div>
      </template>
      <label class="campo campo-largo">Foto (JPEG, PNG ou WebP até 5 MB)<input class="in" type="file" accept="image/jpeg,image/png,image/webp" @change="escolherFoto" /></label>
    </div>
    <p v-show="aba === 'geral' && ehChapa" class="nota">Com material, espessura e tamanho, o plano de corte do montador usa as chapas livres deste produto antes de pedir chapa nova.</p>

    <div v-show="aba === 'fiscal'" class="grade-campos">
      <label class="campo">NCM<input v-model.trim="f.ncm" class="in num" maxlength="10" placeholder="4411.14.00" /><span v-if="erros.ncm" class="erro-campo">{{ erros.ncm }}</span></label>
      <label class="campo">CEST<input v-model.trim="f.cest" class="in num" maxlength="9" /></label>
      <div class="campo">
        <label for="prod-origem">Origem</label>
        <SelectBusca id="prod-origem" v-model="f.origem" :opcoes="ORIGENS" />
      </div>
      <div class="campo">
        <label for="prod-trib">Unidade tributável</label>
        <SelectBusca id="prod-trib" v-model="f.unidade_tributavel" :opcoes="UNIDADES_TRIBUTAVEIS" vazio="Pela unidade" />
      </div>
      <div class="campo">
        <label for="prod-cfop">CFOP de saída</label>
        <SelectBusca id="prod-cfop" v-model="f.cfop" :opcoes="CFOPS" />
      </div>
      <div class="campo">
        <label for="prod-icms">ICMS</label>
        <SelectBusca id="prod-icms" v-model="f.icms_cst" :opcoes="icms" vazio="A definir" />
      </div>
      <label v-if="!porCsosn" class="campo">Alíquota de ICMS (%)<input v-model="f.icms_aliquota" class="in num" type="number" min="0" max="30" step="0.01" /></label>
      <div class="campo">
        <label for="prod-ipi">IPI</label>
        <SelectBusca id="prod-ipi" v-model="f.ipi_cst" :opcoes="CST_IPI" />
      </div>
      <label v-if="f.ipi_cst === '50'" class="campo">Alíquota de IPI (%)<input v-model="f.ipi_aliquota" class="in num" type="number" min="0" max="50" step="0.01" /></label>
    </div>
    <p v-show="aba === 'fiscal'" class="nota">{{ editando ? 'Campo diferente do da categoria vira próprio do produto e não muda quando a categoria mudar.' : 'O fiscal vem da categoria. Mude só o que for diferente para este produto.' }} Confirme os códigos com o contador.</p>

    <p v-if="erro" class="aviso-erro" role="alert">{{ erro }}</p>
    <template #rodape>
      <button class="btn bg" type="button" @click="emit('fechar')">Cancelar</button>
      <button class="btn bp" type="button" :disabled="enviando" @click="salvar">{{ enviando ? 'Salvando…' : editando ? 'Salvar' : 'Cadastrar produto' }}</button>
    </template>
  </JanelaModal>
</template>
