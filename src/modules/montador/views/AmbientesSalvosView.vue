<script setup>
// Ambientes salvos (protótipo aprovado): planta e móveis juntos, com nome, tipo e estilo.
// Abrir leva ao montador; Duplicar cria uma cópia; Copiar guarda para colar no cômodo de outro orçamento.
import { onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import Paginacao from '@/components/global/tabelas/Paginacao.vue'
import LinhaVazia from '@/components/global/tabelas/LinhaVazia.vue'
import { confirmar } from '@/components/global/feedback/confirmar.js'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import UsarNoOrcamentoModal from '../components/UsarNoOrcamentoModal.vue'
import { NOME_TIPO, TIPOS_COMODO } from '../nucleo/gerador/index.js'
import { ambienteCopiado, apagarAmbiente, copiarAmbiente, duplicarAmbiente, listarAmbientes, listarEstilos } from '../services/ambientes.js'

const POR_PAGINA = 10
const router = useRouter()
const podeApagar = useSessaoStore().pode('apagar_ambientes')
const tipo = ref('')
const busca = ref('')
const pagina = ref(0)
const resultado = ref({ itens: [], total: 0 })
const estado = ref('carregando')
const aviso = ref('')
const colando = ref(null)
const copiado = ref(ambienteCopiado())
const estilos = ref({})
let espera = null

const abas = [{ id: '', rotulo: 'Todos' }, ...TIPOS_COMODO.map(([id, rotulo]) => ({ id, rotulo }))]
const data = (iso) => new Date(iso).toLocaleDateString('pt-BR')

/** Busca a página atual com o tipo e a busca escolhidos. */
async function carregar() {
  estado.value = 'carregando'
  try {
    resultado.value = await listarAmbientes({ tipo: tipo.value || undefined, busca: busca.value.trim() || undefined, limite: POR_PAGINA, deslocamento: pagina.value * POR_PAGINA })
    estado.value = 'pronto'
  } catch {
    estado.value = 'erro'
  }
}

/** Volta para a primeira página (ou recarrega se já está nela). */
function doInicio() {
  if (pagina.value === 0) carregar()
  else pagina.value = 0
}

/** Troca o filtro de tipo de cômodo. */
function trocarTipo(id) {
  tipo.value = id
  doInicio()
}

/** Limpa busca e filtro. */
function limparBusca() {
  tipo.value = ''
  if (busca.value) busca.value = ''
  else doInicio()
}

/** Cria a cópia com "(cópia)" no nome; o original não muda. */
async function duplicar(a) {
  try {
    const c = await duplicarAmbiente(a.id)
    aviso.value = `${c.nome} criado.`
    doInicio()
  } catch (e) {
    aviso.value = e.message
  }
}

/** Guarda o ambiente para colar no cômodo de outro orçamento. */
function copiar(a) {
  copiarAmbiente(a)
  copiado.value = { id: a.id, nome: a.nome }
  aviso.value = `${a.nome} copiado. Use “Colar no cômodo do orçamento” ou o botão Colar dentro do montador.`
}

/** Tira o ambiente da lista (só o gerente), depois de confirmar. */
async function apagar(a) {
  const ok = await confirmar({ titulo: `Apagar “${a.nome}”?`, texto: 'Ele sai da lista de ambientes salvos. Orçamentos que já usaram a planta não mudam.', botao: 'Apagar', perigo: true })
  if (!ok) return
  try {
    await apagarAmbiente(a.id)
    aviso.value = `${a.nome} apagado.`
    carregar()
  } catch (e) {
    aviso.value = e.message
  }
}

watch(pagina, carregar)
watch(busca, () => {
  clearTimeout(espera)
  espera = setTimeout(doInicio, 250)
})
onMounted(async () => {
  carregar()
  try {
    estilos.value = Object.fromEntries((await listarEstilos(true)).map((e) => [e.id, e.nome]))
  } catch {
    estilos.value = {}
  }
})
</script>

<template>
  <section class="tela">
    <div class="cab">
      <div>
        <h1>Ambientes salvos</h1>
        <p>Planta e móveis juntos, com nome, tipo de cômodo e estilo. Abrir leva ao montador; salvar de novo cria a versão seguinte.</p>
      </div>
      <div class="as-acoes">
        <button v-if="copiado" class="btn bg" type="button" @click="colando = copiado">Colar no cômodo do orçamento</button>
        <button class="btn bp" type="button" @click="router.push({ name: 'montador', query: { ambiente: 'novo' } })">Novo ambiente</button>
      </div>
    </div>
    <div class="as-filtros">
      <div class="seg rolagem-x" role="group" aria-label="Tipo de cômodo">
        <button v-for="a in abas" :key="a.id" type="button" :aria-pressed="tipo === a.id" @click="trocarTipo(a.id)">{{ a.rotulo }}</button>
      </div>
      <label class="as-busca"><span class="sr-only">Buscar ambiente</span><input v-model="busca" class="in" type="search" maxlength="80" placeholder="Nome, orçamento ou cômodo" /></label>
    </div>
    <p v-if="aviso" class="nota" role="status">{{ aviso }}</p>
    <p v-if="estado === 'erro'" class="aviso-erro" role="alert">Não foi possível carregar os ambientes salvos. Recarregue a página.</p>

    <div class="card rolagem-x">
      <table class="tbl" :aria-busy="estado === 'carregando'">
        <thead>
          <tr><th>Nome</th><th>Tipo</th><th>Estilo</th><th>Orçamento e cômodo</th><th class="direita">Móveis</th><th class="direita">Versão</th><th>Atualizado</th><th><span class="sr-only">Ações</span></th></tr>
        </thead>
        <tbody>
          <tr v-for="a in resultado.itens" :key="a.id">
            <td><strong>{{ a.nome }}</strong><span v-if="copiado?.id === a.id" class="tag ok as-tag">Copiado</span></td>
            <td class="sub-linha">{{ NOME_TIPO[a.tipo] || a.tipo }}</td>
            <td class="sub-linha">{{ estilos[a.estilo] || a.estilo }}</td>
            <td class="sub-linha">{{ a.orcamento ? `${a.orcamento}${a.comodo ? ` · ${a.comodo}` : ''}` : '—' }}</td>
            <td class="direita num">{{ a.moveis }}</td>
            <td class="direita num">{{ a.versao }}</td>
            <td class="sub-linha sem-quebra">{{ data(a.atualizado_em) }}</td>
            <td class="direita sem-quebra">
              <button class="btn bg bs" type="button" @click="router.push({ name: 'montador', query: { ambiente: a.id } })">Abrir</button>
              <button class="btn bg bs" type="button" @click="duplicar(a)">Duplicar</button>
              <button class="btn bg bs" type="button" @click="copiar(a)">Copiar</button>
              <button v-if="podeApagar" class="btn bd bs" type="button" @click="apagar(a)">Apagar</button>
            </td>
          </tr>
          <LinhaVazia
            v-if="estado === 'pronto' && !resultado.itens.length"
            :colunas="8"
            icone="ambientes"
            :titulo="busca || tipo ? 'Nenhum ambiente encontrado' : 'Ainda não há ambientes salvos'"
            :texto="busca || tipo ? 'Nada com essa busca ou tipo. Tente outros termos.' : 'No montador, abra o Ambiente, dê nome, tipo e estilo e use “Salvar ambiente”.'"
          >
            <template #acoes>
              <button v-if="busca || tipo" class="btn bg" type="button" @click="limparBusca">Limpar busca</button>
              <button v-else class="btn bp" type="button" @click="router.push({ name: 'montador', query: { ambiente: 'novo' } })">Novo ambiente</button>
            </template>
          </LinhaVazia>
        </tbody>
      </table>
      <Paginacao v-model:pagina="pagina" :total="resultado.total" />
    </div>
    <p class="nota">Duplicar cria uma cópia e o original não muda. Copiar guarda o ambiente para colar no cômodo de outro orçamento; se o cômodo já tem planta, o sistema pergunta antes de substituir.<template v-if="!podeApagar"> Só o gerente apaga.</template></p>
    <UsarNoOrcamentoModal
      v-if="colando"
      :movel="colando"
      chave="ambiente"
      :titulo="`Colar “${colando.nome}” no cômodo`"
      subtitulo="A planta e os móveis entram no cômodo escolhido; o ambiente salvo não muda."
      @fechar="colando = null"
    />
  </section>
</template>

<style scoped>
.as-acoes {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.as-filtros {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
}
.as-busca {
  flex: 0 1 280px;
}
.as-busca input {
  width: 100%;
}
.as-tag {
  margin-left: 8px;
}
.tbl td .btn + .btn {
  margin-left: 6px;
}
</style>
