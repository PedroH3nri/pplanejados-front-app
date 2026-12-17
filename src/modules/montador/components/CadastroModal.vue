<script setup>
// Novo ou editar item dos Cadastros do montador (textura, modelo de puxador, modelo de moldura ou pedra).
// O modelo de moldura tem prévia ao vivo, gerada das mesmas faces do 3D.
// Mudança vale para orçamentos novos; o que já foi salvo fica com o preço congelado.
import { computed, reactive, ref } from 'vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import CampoDinheiro from '@/components/global/forms/CampoDinheiro.vue'
import CampoPercentual from '@/components/global/forms/CampoPercentual.vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { useAvisosStore } from '@/stores/avisos'
import PreviaMoldura from './PreviaMoldura.vue'
import {
  CANTOS_MOLDURA,
  CONTORNOS,
  DESENHOS_MOLDURA,
  PERFIS_MOLDURA,
  FORMAS_PUXADOR,
  LAMINAS,
  TIPOS_TEXTURA,
  idDoNome,
  lerEspessuras,
  salvarCadastro,
  trocarFotoCadastro,
} from '../services/cadastros'

const props = defineProps({
  tipo: { type: String, required: true }, // texturas | puxadores | molduras | pedras
  item: { type: Object, default: null },
  existentes: { type: Array, default: () => [] },
  grupos: { type: Array, default: () => [] },
})
const emit = defineEmits(['fechar', 'salvo'])
const avisos = useAvisosStore()
const NOMES = { texturas: 'textura', puxadores: 'modelo de puxador', molduras: 'modelo de moldura', pedras: 'pedra' }
const NOVOS = {
  texturas: { nome: '', grupo: 'Unicolor', tipo: 'liso', base: '#d9d9d6', veio: '', metal: false, lamina: 'fina', adicional: 10, espessuras: [15, 18], ativo: true },
  puxadores: { nome: '', forma: 'sobreposto', contorno: 'barra', C: 150, H: 12, Pj: 30, furos: 128, prof: 0, inteiro: false, onde: 'centro', recuo: 40, preco: 0, unidade: 'un', codigo: '', ativo: true },
  molduras: { nome: '', desenho: 'quadro', larg: 65, prof: 4, perfil: 'reto', cantos: 'retos', raio: 40, vao: 20, filete: 10, sentido: 'vertical', canal: 8, passo: 30, margem: 0, miolo: false, usinagem: 38, pintar: true, codigo: '', ativo: true },
  pedras: { nome: '', espessuras: [20, 30], preco_m2: 0, recorte: 120, fornecedor: 'Marmoraria parceira', ativo: true },
}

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
  const m = { sobreposto: ['C', 'H', 'Pj', 'furos'], perfil: ['C', 'H', 'Pj'], embutido: ['C', 'H', 'prof'], recorte: ['C', 'H', 'prof', 'recuo'], toque: [] }
  return m[f.forma] ?? []
})
/** Medidas que o desenho da moldura usa, com rótulo e limites. */
const camposMoldura = computed(() => {
  const c = [['prof', 'Rebaixo', 1, 12]]
  if (f.desenho === 'canais') return [['canal', 'Largura do canal', 2, 40], ['passo', 'Um canal a cada', 10, 400], ['margem', 'Margem lisa', 0, 200], ...c]
  const q = [['larg', 'Largura do quadro', 15, 200], ...c]
  if (f.cantos === 'redondos') q.push(['raio', 'Raio dos cantos', 5, 300])
  if (f.desenho === 'duplo') q.push(['vao', 'Até o filete', 5, 200], ['filete', 'Largura do filete', 4, 60])
  return q
})
const aceitaMiolo = computed(() => f.desenho === 'quadro' && f.cantos === 'retos')
const MEDIDAS_PREVIA = [['porta', 'Porta', 450, 700], ['gaveta', 'Gaveta', 600, 180], ['alta', 'Porta alta', 450, 2000]]
const previa = ref('porta')
const tamanhoPrevia = computed(() => MEDIDAS_PREVIA.find((p) => p[0] === previa.value))

const ROTULO_MEDIDA = { C: 'Comprimento (mm)', H: 'Altura (mm)', Pj: 'Projeção (mm)', furos: 'Entre furos (mm)', prof: 'Profundidade do rebaixo (mm)', recuo: 'Distância da borda (mm)' }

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
  if (props.tipo === 'molduras') {
    for (const m of ['larg', 'prof', 'raio', 'vao', 'filete', 'canal', 'passo', 'margem', 'usinagem']) dados[m] = Math.max(0, Number(dados[m]) || 0)
    dados.miolo = aceitaMiolo.value && !!dados.miolo
    return dados
  }
  if (props.tipo !== 'puxadores') dados.espessuras = lerEspessuras(espessuras.value)
  if (props.tipo === 'texturas') dados.veio = temVeio.value ? f.veio || '#000000' : ''
  if (props.tipo === 'puxadores') for (const m of ['C', 'H', 'Pj', 'furos', 'prof', 'recuo']) dados[m] = Number(dados[m]) || 0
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
    emit('salvo', salvo)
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
        <div v-if="f.tipo === 'madeira'" class="campo">
          <label for="cad-lamina">Veio no render</label>
          <SelectBusca id="cad-lamina" v-model="f.lamina" :opcoes="LAMINAS" />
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

      <template v-else-if="tipo === 'molduras'">
        <div class="campo-largo cad-moldura">
          <div class="cad-moldura__campos">
            <div class="campo">
              <label for="cad-desenho">Desenho</label>
              <SelectBusca id="cad-desenho" v-model="f.desenho" :opcoes="DESENHOS_MOLDURA" />
            </div>
            <template v-if="f.desenho === 'canais'">
              <div class="campo">
                <span class="cad-rotulo">Sentido</span>
                <div class="seg cad-seg" role="group" aria-label="Sentido dos canais">
                  <button v-for="[v, t] in [['vertical', 'Ripado'], ['horizontal', 'Frisos']]" :key="v" type="button" :aria-pressed="f.sentido === v" @click="f.sentido = v">{{ t }}</button>
                </div>
              </div>
            </template>
            <template v-else>
              <div class="campo">
                <label for="cad-cantos">Cantos de dentro</label>
                <SelectBusca id="cad-cantos" v-model="f.cantos" :opcoes="CANTOS_MOLDURA" />
              </div>
              <div class="campo">
                <label for="cad-perfil">Perfil da borda</label>
                <SelectBusca id="cad-perfil" v-model="f.perfil" :opcoes="PERFIS_MOLDURA" />
              </div>
            </template>
            <label v-for="[m, r, min, max] in camposMoldura" :key="m" class="campo" :title="m === 'margem' ? '0 = canais até a borda' : undefined">
              {{ r }}
              <span class="in-suf"><input v-model.number="f[m]" class="in num" type="number" :min="min" :max="max" /><span>mm</span></span>
            </label>
            <label v-if="aceitaMiolo" class="caixa-marcar"><input v-model="f.miolo" type="checkbox" /><span>Aceita miolo de palhinha, vidro ou chapa perfurada (vira moldura de réguas)</span></label>
            <label class="caixa-marcar"><input v-model="f.pintar" type="checkbox" /><span>Fresada em MDF cru e pintada (entra a pintura PU no custo)</span></label>
            <div class="campo">
              <label for="cad-usinagem">Usinagem por frente</label>
              <CampoDinheiro id="cad-usinagem" v-model="f.usinagem" />
            </div>
            <label class="campo">Código<input v-model.trim="f.codigo" class="in" maxlength="40" placeholder="MD-SH65" /></label>
          </div>
          <figure class="cad-moldura__previa">
            <div class="cad-moldura__desenho">
              <PreviaMoldura :modelo="f" :largura="tamanhoPrevia[2]" :altura="tamanhoPrevia[3]" />
            </div>
            <figcaption>
              <div class="seg" role="group" aria-label="Tamanho da prévia">
                <button v-for="[v, t] in MEDIDAS_PREVIA" :key="v" type="button" :aria-pressed="previa === v" @click="previa = v">{{ t }}</button>
              </div>
              <span>{{ tamanhoPrevia[2] }} × {{ tamanhoPrevia[3] }} mm · o mesmo desenho do 3D</span>
            </figcaption>
          </figure>
        </div>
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

      <label v-if="tipo !== 'molduras'" class="campo campo-largo">Foto (JPEG, PNG ou WebP)<input class="in" type="file" accept="image/jpeg,image/png,image/webp" @change="escolherFoto" /></label>
      <button v-if="tipo !== 'molduras' && item?.tem_foto && foto === undefined" class="lk pequeno campo-largo" type="button" @click="foto = null">Tirar a foto atual</button>
      <label class="caixa-marcar campo-largo"><input v-model="f.ativo" type="checkbox" /><span>Em linha (aparece no montador e nos orçamentos novos)</span></label>
    </div>
    <p v-if="erro" class="aviso-erro" role="alert">{{ erro }}</p>
    <template #rodape>
      <button class="btn bg" type="button" @click="emit('fechar')">Cancelar</button>
      <button class="btn bp" type="button" :disabled="salvando || !nomeOk" @click="salvar">{{ salvando ? 'Salvando…' : 'Salvar' }}</button>
    </template>
  </JanelaModal>
</template>

<style scoped>
.cad-moldura {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 260px;
  gap: 20px;
  align-items: start;
}
.cad-moldura__campos {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 16px;
}
.cad-moldura input[type='number'] {
  appearance: textfield;
}
.cad-moldura input[type='number']::-webkit-inner-spin-button,
.cad-moldura input[type='number']::-webkit-outer-spin-button {
  appearance: none;
  margin: 0;
}
.cad-moldura__campos > .campo {
  justify-content: space-between;
}
.cad-moldura__campos .caixa-marcar {
  grid-column: 1 / -1;
}
.cad-seg {
  display: flex;
  width: 100%;
  box-sizing: border-box;
}
.cad-seg button {
  flex: 1;
  padding-inline: 6px;
}
.cad-rotulo {
  display: block;
  margin-bottom: 4px;
}
.cad-moldura__previa {
  position: sticky;
  top: 0;
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 12px;
  border: 1px solid var(--linha);
  border-radius: var(--raio);
  background: var(--superficie);
}
.cad-moldura__desenho {
  height: 300px;
}
.cad-moldura__previa figcaption {
  display: grid;
  gap: 6px;
  font-size: 12px;
  color: var(--texto-suave);
  text-align: center;
}
.cad-moldura__previa .seg {
  justify-self: center;
}
@media (max-width: 720px) {
  .cad-moldura {
    grid-template-columns: 1fr;
  }
}
</style>
