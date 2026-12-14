<script setup>
// Novo estilo ou edição (protótipo aprovado, aba Estilos): texturas das frentes e do interno, pedra,
// puxador, base, ponto de personalidade, metalon e o contexto que vai para a IA. As cores vêm das texturas do catálogo.
import { computed, ref } from 'vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { BASES, ESTILOS_PADRAO, PERSONALIDADES } from '../nucleo/gerador/index.js'
import { emLinha, PEDRAS, PUXADORES_PADRAO, TEXTURAS_PADRAO } from '../nucleo/catalogo.js'
import { familiaDoEstilo } from '../nucleo/motor/comum/estilos.js'
import { salvarEstilo } from '../services/ambientes.js'

const props = defineProps({
  estilo: { type: Object, default: null }, // null = novo
  copia: { type: Boolean, default: false }, // duplicar: começa do estilo, com id novo
  existentes: { type: Array, default: () => [] },
})
const emit = defineEmits(['fechar', 'salvo'])

const PADRAO = { nome: '', descricao: '', familia: 'claro', frente: 'carvalho-claro', interno: 'carvalho-claro', tampo: 'branco-dallas', puxador: 'perfil-al', base: 'pes', personalidade: 'vidro', metalon: false, contexto: '', ativo: true }
const editando = !!props.estilo && !props.copia
const form = ref({ ...PADRAO, ...(props.estilo || {}), ...(props.copia ? { nome: `${props.estilo.nome} (cópia)`.slice(0, 80), ativo: true } : {}) })
if (!form.value.familia) form.value.familia = familiaDoEstilo(props.estilo)
const erro = ref('')
const salvando = ref(false)

const chapas = computed(() => emLinha(TEXTURAS_PADRAO).filter((t) => !t.metal && ['Unicolor', 'Madeirado'].includes(t.grupo)))
const pedras = computed(() => emLinha(PEDRAS).map((p) => ({ valor: p.id, rotulo: p.nome })))
const puxadores = computed(() => emLinha(PUXADORES_PADRAO).map((p) => ({ valor: p.id, rotulo: p.nome })))
const MAX_CONTEXTO = 1500
const contagem = computed(() => (form.value.contexto || '').length.toLocaleString('pt-BR'))
const familias = ESTILOS_PADRAO.map((e) => ({ valor: e.id, rotulo: e.nome }))
const GRUPOS = [['frente', 'Frentes'], ['interno', 'Interno (caixas e prateleiras)']]

/** Id a partir do nome: minúsculas sem acento, hífens, único entre os existentes. */
function novoId(nome) {
  const base = nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^[^a-z]+|-+$/g, '').slice(0, 34) || 'estilo'
  let id = base, n = 2
  while (props.existentes.includes(id)) id = `${base}-${n++}`
  return id
}

/** Texto inicial a partir das escolhas do estilo, para o usuário ajustar. */
function usarExemplo() {
  const f = form.value
  const textura = (id) => chapas.value.find((t) => t.id === id)?.nome.toLowerCase() || id
  const pux = puxadores.value.find((p) => p.valor === f.puxador)?.rotulo.toLowerCase() || f.puxador
  const pers = PERSONALIDADES.find(([v]) => v === f.personalidade)?.[1].toLowerCase() || f.personalidade
  f.contexto = `Ambiente aconchegante e funcional. Materiais: ${textura(f.frente)} nas frentes e ${textura(f.interno)} por dentro, ${pux}. Ponto de personalidade: ${pers}. Valorize a luz e a circulação; evite lotar as paredes.`
}

/** Valida e grava o estilo; o gerador passa a usar na hora. */
async function salvar() {
  const f = form.value
  if (!f.nome.trim()) return (erro.value = 'Dê um nome ao estilo.')
  if (/[<>]/.test(f.nome + f.descricao + f.contexto)) return (erro.value = 'Nome, descrição e contexto não podem ter < ou >.')
  if (/[\x00-\x09\x0b\x0c\x0e-\x1f]/.test(f.contexto)) return (erro.value = 'O contexto não pode ter tabulação nem caracteres de controle.')
  salvando.value = true
  erro.value = ''
  try {
    const dados = { ...f, nome: f.nome.trim(), descricao: f.descricao.trim(), contexto: (f.contexto || '').trim(), id: editando ? props.estilo.id : novoId(f.nome) }
    emit('salvo', await salvarEstilo(dados))
  } catch (e) {
    erro.value = e.status === 403 ? 'Só o gerente e o marceneiro editam estilos.' : e.message
  } finally {
    salvando.value = false
  }
}
</script>

<template>
  <JanelaModal :titulo="editando ? `Editar “${estilo.nome}”` : 'Novo estilo'" subtitulo="O estilo aparece na lista do ambiente e no gerador na hora." @fechar="emit('fechar')">
    <p v-if="erro" class="aviso-erro" role="alert">{{ erro }}</p>
    <div class="campo">
      <label for="es-nome">Nome</label>
      <input id="es-nome" v-model="form.nome" class="in" maxlength="80" placeholder="Ex.: Rústico com palhinha" />
    </div>
    <div class="campo">
      <label for="es-desc">Descrição curta</label>
      <input id="es-desc" v-model="form.descricao" class="in" maxlength="120" placeholder="Ex.: Freijó, palhinha nas frentes e alça meia-lua" />
    </div>
    <div class="campo">
      <label for="es-familia">Família do motor</label>
      <span class="dica">O gerador monta o ambiente com o arranjo aprovado desta família e usa as cores e o puxador escolhidos aqui.</span>
      <SelectBusca id="es-familia" v-model="form.familia" :opcoes="familias" vazio="Escolha a família" />
    </div>
    <fieldset v-for="[chave, rotulo] in GRUPOS" :key="chave" class="campo es-grupo">
      <legend>{{ rotulo }}: <b>{{ chapas.find((t) => t.id === form[chave])?.nome || form[chave] }}</b></legend>
      <div class="es-amostras" role="radiogroup" :aria-label="rotulo">
        <button
          v-for="t in chapas"
          :key="t.id"
          type="button"
          role="radio"
          class="es-amostra"
          :aria-checked="form[chave] === t.id"
          :title="t.nome"
          :aria-label="t.nome"
          :style="{ background: t.veio ? `linear-gradient(90deg, ${t.base}, ${t.veio}, ${t.base})` : t.base }"
          @click="form[chave] = t.id"
        />
      </div>
    </fieldset>
    <div class="es-duas">
      <div class="campo">
        <label for="es-tampo">Tampo (pedra)</label>
        <SelectBusca id="es-tampo" v-model="form.tampo" :opcoes="pedras" vazio="Escolha a pedra" />
      </div>
      <div class="campo">
        <label for="es-pux">Puxador</label>
        <SelectBusca id="es-pux" v-model="form.puxador" :opcoes="puxadores" vazio="Escolha o puxador" />
      </div>
    </div>
    <div class="campo">
      <span id="es-base">Base dos balcões</span>
      <div class="seg" role="group" aria-labelledby="es-base">
        <button v-for="[v, r] in BASES" :key="v" type="button" :aria-pressed="form.base === v" @click="form.base = v">{{ r }}</button>
      </div>
    </div>
    <div class="campo">
      <span id="es-pers">Ponto de personalidade</span>
      <div class="seg es-quebra" role="group" aria-labelledby="es-pers">
        <button v-for="[v, r] in PERSONALIDADES" :key="v" type="button" :aria-pressed="form.personalidade === v" @click="form.personalidade = v">{{ r }}</button>
      </div>
    </div>
    <label class="es-check"><input v-model="form.metalon" type="checkbox" /> Usa metalon aparente (estante de metalon no ambiente)</label>
    <div class="campo">
      <label for="es-contexto">Contexto para a IA</label>
      <span class="dica">Explique o estilo como um designer explicaria ao projetista: clima, materiais, o que valorizar e o que evitar. A IA usa este texto junto com o pedido do vendedor para montar o ambiente.</span>
      <textarea id="es-contexto" v-model="form.contexto" class="in es-contexto" :maxlength="MAX_CONTEXTO" rows="6" placeholder="Ex.: Ambientes claros e calmos, com muita madeira clara e linhas retas…" />
      <div class="es-contexto-pe">
        <button class="btn bg bs" type="button" @click="usarExemplo">Usar texto de exemplo</button>
        <span class="dica">{{ contagem }} de 1.500 caracteres</span>
      </div>
      <p class="es-nota">O contexto orienta o gosto, não as regras: a IA continua sem poder sair da planta, bloquear porta ou mudar o formato do plano. O vendedor não vê nem muda este texto no montador; só quem edita estilos.</p>
    </div>
    <label v-if="editando" class="es-check"><input v-model="form.ativo" type="checkbox" /> Ativo (aparece para escolher no ambiente)</label>
    <template #rodape>
      <button class="btn bg" type="button" @click="emit('fechar')">Cancelar</button>
      <button class="btn bp" type="button" :disabled="salvando" @click="salvar">Salvar estilo</button>
    </template>
  </JanelaModal>
</template>

<style scoped>
.es-grupo {
  border: 0;
  padding: 0;
  margin: 0;
}
.es-grupo legend {
  padding: 0;
  margin-bottom: 6px;
}
.es-amostras {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.es-amostra {
  width: 30px;
  height: 30px;
  border-radius: var(--raio-cartao);
  border: 2px solid var(--linha);
  cursor: pointer;
  transition: transform var(--tempo) ease, border-color var(--tempo) ease, box-shadow var(--tempo) ease;
}
.es-amostra:hover {
  transform: translateY(-1px);
  border-color: var(--texto-suave);
}
.es-amostra:active {
  transform: scale(0.95);
}
.es-amostra:focus-visible {
  outline: none;
  box-shadow: 0 0 0 3px var(--anel-foco);
}
.es-amostra[aria-checked='true'] {
  border-color: var(--destaque);
  box-shadow: 0 0 0 3px var(--anel-foco);
}
.es-duas {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 12px;
}
.es-quebra {
  flex-wrap: wrap;
  height: auto;
}
.es-check {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 14px;
}
.es-contexto {
  min-height: 140px;
  padding: 10px 12px;
  line-height: 1.5;
  resize: vertical;
}
.es-contexto-pe {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.es-nota {
  margin: 0;
  padding: 10px 12px;
  border-radius: var(--raio);
  background: var(--superficie);
  color: var(--texto-suave);
  font-size: 13px;
  font-weight: 400;
}
@media (prefers-reduced-motion: reduce) {
  .es-amostra {
    transition: none;
  }
}
</style>
