<script setup>
// Novo ou editar item dos Cadastros do montador (textura, modelo de puxador ou pedra).
// Mudança vale para orçamentos novos; o que já foi salvo fica com o preço congelado.
import { computed, reactive, ref } from 'vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import CampoDinheiro from '@/components/global/forms/CampoDinheiro.vue'
import CampoPercentual from '@/components/global/forms/CampoPercentual.vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { useAvisosStore } from '@/stores/avisos'
import {
  CONTORNOS,
  FORMAS_PUXADOR,
  TIPOS_TEXTURA,
  idDoNome,
  lerEspessuras,
  salvarCadastro,
  trocarFotoCadastro,
} from '../services/cadastros'

const props = defineProps({
  tipo: { type: String, required: true }, // texturas | puxadores | pedras
  item: { type: Object, default: null },
  existentes: { type: Array, default: () => [] },
  grupos: { type: Array, default: () => [] },
})
const emit = defineEmits(['fechar', 'salvo'])
const avisos = useAvisosStore()
const NOMES = { texturas: 'textura', puxadores: 'modelo de puxador', pedras: 'pedra' }
const NOVOS = {
  texturas: { nome: '', grupo: 'Unicolor', tipo: 'liso', base: '#d9d9d6', veio: '', metal: false, adicional: 10, espessuras: [15, 18], ativo: true },
  puxadores: { nome: '', forma: 'sobreposto', contorno: 'barra', comprimento: 150, altura: 12, projecao: 30, entre_furos: 128, profundidade: 0, inteiro: false, onde: 'centro', recuo: 40, preco: 0, unidade: 'un', codigo: '', ativo: true },
  pedras: { nome: '', espessuras: [20, 30], preco_m2: 0, recorte: 120, fornecedor: 'Marmoraria parceira', ativo: true },
}
const SEM_ALIAS = { comprimento: 'C', altura: 'H', projecao: 'Pj', entre_furos: 'furos', profundidade: 'prof' }

const f = reactive({ ...NOVOS[props.tipo], ...(props.item ?? {}) })
const espessuras = ref((f.espessuras ?? []).join(', '))
const temVeio = ref(Boolean(f.veio))
const foto = ref(undefined) // undefined = não mexe; null = tirar; string = nova
const salvando = ref(false)
const erro = ref('')

const titulo = computed(() => (props.item ? `Editar ${props.item.nome}` : `Nova ${NOMES[props.tipo]}`.replace('Nova modelo', 'Novo modelo')))
const opcoesGrupo = computed(() => [...new Set([...props.grupos, 'Unicolor', 'Madeirado'])].map((g) => ({ valor: g, rotulo: g })))
const nomeOk = computed(() => f.nome.trim() && !/[<>]/.test(f.nome))
const medidas = computed(() => {
  const m = { sobreposto: ['comprimento', 'altura', 'projecao', 'entre_furos'], perfil: ['comprimento', 'altura', 'projecao'], embutido: ['comprimento', 'altura', 'profundidade'], recorte: ['comprimento', 'altura', 'profundidade', 'recuo'], toque: [] }
  return m[f.forma] ?? []
})
const ROTULO_MEDIDA = { comprimento: 'Comprimento (mm)', altura: 'Altura (mm)', projecao: 'Projeção (mm)', entre_furos: 'Entre furos (mm)', profundidade: 'Profundidade do rebaixo (mm)', recuo: 'Distância da borda (mm)' }

/** Lê a imagem escolhida e reduz para no máximo 480 px (JPEG), para caber no cadastro. */
function escolherFoto(evento) {
  const arquivo = evento.target.files?.[0]
  if (!arquivo) return
  if (!/^image\/(jpeg|png|webp)$/.test(arquivo.type)) {
    erro.value = 'Use JPEG, PNG ou WebP.'
    return
  }
  const img = new Image()
  const url = URL.createObjectURL(arquivo)
  img.onload = () => {
    const escala = Math.min(1, 480 / Math.max(img.width, img.height))
    const tela = document.createElement('canvas')
    tela.width = Math.round(img.width * escala)
    tela.height = Math.round(img.height * escala)
    tela.getContext('2d').drawImage(img, 0, 0, tela.width, tela.height)
    foto.value = tela.toDataURL('image/jpeg', 0.85)
    URL.revokeObjectURL(url)
  }
  img.onerror = () => {
    erro.value = 'Não foi possível ler a imagem.'
    URL.revokeObjectURL(url)
  }
  img.src = url
}

/** Corpo que a API espera para o tipo. */
function corpo() {
  const id = props.item?.id ?? idDoNome(f.nome, props.existentes)
  const { tem_foto: _, ...resto } = f
  const dados = { ...resto, id, nome: f.nome.trim() }
  if (props.tipo !== 'puxadores') dados.espessuras = lerEspessuras(espessuras.value)
  if (props.tipo === 'texturas') dados.veio = temVeio.value ? f.veio || '#000000' : ''
  if (props.tipo === 'puxadores') {
    for (const [campo, apelido] of Object.entries(SEM_ALIAS)) {
      dados[apelido] = Number(dados[campo]) || 0
      delete dados[campo]
    }
  }
  return dados
}

async function salvar() {
  if (!nomeOk.value) return
  salvando.value = true
  erro.value = ''
  try {
    const salvo = await salvarCadastro(props.tipo, corpo())
    if (foto.value !== undefined) await trocarFotoCadastro(props.tipo, salvo.id, foto.value)
    avisos.mostrar(`${salvo.nome} salvo. Vale para orçamentos novos.`)
    emit('salvo')
  } catch (e) {
    erro.value = e.message || 'Não foi possível salvar.'
  } finally {
    salvando.value = false
  }
}
</script>

<template>
  <JanelaModal :titulo="titulo" subtitulo="Mudar vale para orçamentos novos; o que já foi salvo fica com o preço congelado." larga @fechar="emit('fechar')">
    <div class="grade-campos">
      <label class="campo campo-largo">Nome<input v-model="f.nome" class="in" maxlength="80" required /></label>

      <template v-if="tipo === 'texturas'">
        <div class="campo">
          <label for="cad-grupo">Linha</label>
          <SelectBusca id="cad-grupo" v-model="f.grupo" :opcoes="opcoesGrupo" />
        </div>
        <div class="campo">
          <label for="cad-tipo">Desenho no 3D</label>
          <SelectBusca id="cad-tipo" v-model="f.tipo" :opcoes="TIPOS_TEXTURA" />
        </div>
        <label class="campo">Cor base<input v-model="f.base" class="in cad-cor" type="color" /></label>
        <label class="campo">
          <span class="caixa-marcar"><input v-model="temVeio" type="checkbox" /><span>Tem veio ou segunda cor</span></span>
          <input v-if="temVeio" v-model="f.veio" class="in cad-cor" type="color" aria-label="Cor do veio" />
        </label>
        <label class="campo">Espessuras (mm)<input v-model="espessuras" class="in" placeholder="15, 18" /></label>
        <div class="campo">
          <label for="cad-adicional">Adicional sobre a chapa</label>
          <CampoPercentual id="cad-adicional" v-model="f.adicional" :maximo="300" />
        </div>
      </template>

      <template v-else-if="tipo === 'puxadores'">
        <div class="campo">
          <label for="cad-forma">Tipo</label>
          <SelectBusca id="cad-forma" v-model="f.forma" :opcoes="FORMAS_PUXADOR" />
        </div>
        <div v-if="f.forma === 'sobreposto'" class="campo">
          <label for="cad-contorno">Formato</label>
          <SelectBusca id="cad-contorno" v-model="f.contorno" :opcoes="CONTORNOS" />
        </div>
        <label v-for="m in medidas" :key="m" class="campo">{{ ROTULO_MEDIDA[m] }}<input v-model.number="f[m]" class="in num" type="number" min="0" max="3000" /></label>
        <label v-if="f.forma !== 'sobreposto' && f.forma !== 'toque'" class="caixa-marcar campo-largo"><input v-model="f.inteiro" type="checkbox" /><span>Ocupa a borda inteira da frente</span></label>
        <div class="campo">
          <label for="cad-preco">Preço</label>
          <CampoDinheiro id="cad-preco" v-model="f.preco" />
        </div>
        <div class="campo">
          <label for="cad-unidade">Cobrado por</label>
          <SelectBusca id="cad-unidade" v-model="f.unidade" :opcoes="[{ valor: 'un', rotulo: 'Unidade' }, { valor: 'm', rotulo: 'Metro' }]" />
        </div>
        <label class="campo">Código<input v-model.trim="f.codigo" class="in" maxlength="40" placeholder="PX-128P" /></label>
      </template>

      <template v-else>
        <label class="campo">Espessuras (mm)<input v-model="espessuras" class="in" placeholder="20, 30" /></label>
        <div class="campo">
          <label for="cad-m2">Preço por m²</label>
          <CampoDinheiro id="cad-m2" v-model="f.preco_m2" />
        </div>
        <div class="campo">
          <label for="cad-recorte">Recorte (cooktop ou cuba)</label>
          <CampoDinheiro id="cad-recorte" v-model="f.recorte" />
        </div>
        <label class="campo">Fornecedor<input v-model.trim="f.fornecedor" class="in" maxlength="80" /></label>
      </template>

      <label class="campo campo-largo">Foto (JPEG, PNG ou WebP)<input class="in" type="file" accept="image/jpeg,image/png,image/webp" @change="escolherFoto" /></label>
      <button v-if="item?.tem_foto && foto === undefined" class="lk pequeno campo-largo" type="button" @click="foto = null">Tirar a foto atual</button>
      <label class="caixa-marcar campo-largo"><input v-model="f.ativo" type="checkbox" /><span>Em linha (aparece no montador e nos orçamentos novos)</span></label>
    </div>
    <p v-if="erro" class="aviso-erro" role="alert">{{ erro }}</p>
    <template #rodape>
      <button class="btn bg" type="button" @click="emit('fechar')">Cancelar</button>
      <button class="btn bp" type="button" :disabled="salvando || !nomeOk" @click="salvar">{{ salvando ? 'Salvando…' : 'Salvar' }}</button>
    </template>
  </JanelaModal>
</template>
