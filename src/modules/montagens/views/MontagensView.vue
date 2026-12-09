<script setup>
// Montagens (protótipo aprovado): da entrega dos móveis até a vistoria com o cliente.
// Gerente e marceneiro concluem os passos, agendam a equipe e guardam fotos; gerente e vendas pedem a avaliação.
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import Paginacao from '@/components/global/tabelas/Paginacao.vue'
import EstadoVazio from '@/components/global/tabelas/EstadoVazio.vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import { confirmar } from '@/components/global/feedback/confirmar'
import { useAvisosStore } from '@/stores/avisos'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import PlanoOrdemModal from '@/modules/producao/components/PlanoOrdemModal.vue'
import AgendaMontagemModal from '../components/AgendaMontagemModal.vue'
import FotosMontagemModal from '../components/FotosMontagemModal.vue'
import { ENTREGUE, PASSOS, avancarMontagem, listarMontagens, pedirAvaliacao, textoConcluir, textoPendencia, textoProximo } from '../services/montagens'

const sessao = useSessaoStore()
const avisos = useAvisosStore()
const router = useRouter()
const podeEditar = sessao.pode('editar_montagens')
const podePedir = sessao.pode('pedir_avaliacao')
const verPlano = sessao.pode('ver_producao')
const usaMontador = sessao.pode('usar_montador')
const entregues = ref(false)
const pagina = ref(0)
const resultado = ref({ itens: [], total: 0 })
const estado = ref('carregando')
const ocupado = ref(null)
const plano = ref(null)
const agenda = ref(null)
const fotos = ref(null)
const escolherAR = ref(null)
const conversas = ref({})

const filtros = [{ id: false, rotulo: 'Em andamento' }, { id: true, rotulo: 'Entregues' }]
const montagens = computed(() =>
  resultado.value.itens.map((m) => ({
    ...m,
    tag: m.etapa >= ENTREGUE ? 'tag ok' : m.atrasada ? 'tag wn' : 'tag ac',
    proximo: textoProximo(m),
    passos: PASSOS.map((nome, i) => ({ nome, feito: i <= m.etapa })),
    pedir: m.etapa >= ENTREGUE && !m.avaliacao,
  })),
)

async function carregar() {
  estado.value = 'carregando'
  try {
    resultado.value = await listarMontagens({ entregues: entregues.value || undefined, limite: 10, deslocamento: pagina.value * 10 })
    estado.value = 'pronto'
  } catch {
    estado.value = 'erro'
  }
}

function trocarFiltro(id) {
  entregues.value = id
  if (pagina.value === 0) carregar()
  else pagina.value = 0
}

function trocar(nova) {
  resultado.value = { ...resultado.value, itens: resultado.value.itens.map((m) => (m.id === nova.id ? nova : m)) }
}

async function avancar(m) {
  if (m.etapa === ENTREGUE - 1) {
    const ok = await confirmar({
      titulo: `Concluir a vistoria de ${m.cliente}?`,
      texto: m.pendencias.length ? 'O tampo de pedra ainda não foi instalado pela marmoraria. A montagem fica como entregue mesmo assim.' : 'A montagem fica como entregue e libera o pedido de avaliação.',
      botao: 'Concluir vistoria',
    })
    if (!ok) return
  }
  ocupado.value = m.id
  try {
    const nova = await avancarMontagem(m.id)
    avisos.mostrar(`${m.cliente}: ${PASSOS[m.etapa].toLowerCase()} concluída.`)
    if (nova.etapa >= ENTREGUE && !entregues.value) await carregar()
    else trocar(nova)
  } catch (e) {
    avisos.erro(e.message || 'Não foi possível concluir.')
  } finally {
    ocupado.value = null
  }
}

async function pedir(m) {
  ocupado.value = m.id
  try {
    const r = await pedirAvaliacao(m.id)
    conversas.value = { ...conversas.value, [m.id]: r.whatsapp }
    trocar({ ...m, avaliacao: 'aguardando' })
    window.open(r.whatsapp, '_blank', 'noopener')
    avisos.mostrar(`Link de avaliação gerado para ${m.cliente}. Vale 30 dias.`)
  } catch (e) {
    avisos.erro(e.message || 'Não foi possível gerar o link.')
  } finally {
    ocupado.value = null
  }
}

function verAR(m, item = null) {
  if (item === null && m.moveis.length > 1) {
    escolherAR.value = m
    return
  }
  escolherAR.value = null
  router.push({ path: '/montador', query: { ordem: m.ordem_id, item: item ?? 0, ar: 1 } })
}

watch(pagina, carregar)
onMounted(carregar)
</script>

<template>
  <section class="tela">
    <div class="cab">
      <div>
        <h1>Montagens</h1>
        <p>Da entrega dos móveis até a vistoria com o cliente</p>
      </div>
    </div>

    <div class="seg" role="group" aria-label="Situação">
      <button v-for="f in filtros" :key="String(f.id)" type="button" :aria-pressed="entregues === f.id" @click="trocarFiltro(f.id)">{{ f.rotulo }}</button>
    </div>

    <p v-if="estado === 'erro'" class="aviso-erro" role="alert">Não foi possível carregar as montagens. Recarregue a página.</p>

    <div class="mt-grade" :aria-busy="estado === 'carregando'">
      <article v-for="m in montagens" :key="m.id" class="card mt-card">
        <header class="mt-cab">
          <div class="mt-quem">
            <h2>{{ m.cliente }}</h2>
            <span class="sub-linha">{{ m.ambientes }}<template v-if="m.bairro"> · {{ m.bairro }}</template></span>
          </div>
          <span :class="m.tag">{{ m.etapa_nome }}</span>
        </header>
        <ol class="mt-passos" :aria-label="`${m.codigo}: ${m.etapa_nome}`">
          <li v-for="p in m.passos" :key="p.nome" :class="{ feito: p.feito }"><span />{{ p.nome }}</li>
        </ol>
        <dl class="mt-dl">
          <dt>Equipe</dt>
          <dd>{{ m.equipe || 'Sem equipe' }}</dd>
          <dt>Próximo</dt>
          <dd>
            <span :class="{ 'texto-alerta': m.atrasada }">{{ m.proximo }}</span>
            <button v-if="podeEditar && m.etapa < ENTREGUE" class="lk" type="button" @click="agenda = m">Agendar</button>
          </dd>
          <dt>Pendência</dt>
          <dd>
            <template v-if="m.pendencias.length">
              <span v-for="p in m.pendencias" :key="p.codigo" class="tag wn">{{ textoPendencia(p) }}</span>
              <RouterLink v-if="verPlano" class="lk" :to="{ path: '/producao', query: { aba: 'marmoraria' } }">Ver na marmoraria</RouterLink>
            </template>
            <span v-else class="sub-linha">Nenhuma</span>
          </dd>
        </dl>
        <footer class="mt-pe">
          <div class="mt-sec">
            <button class="btn bg bs" type="button" title="Plano de montagem" :disabled="!verPlano" @click="plano = m">Plano</button>
            <button class="btn bg bs" type="button" title="Ver o móvel no local em AR" :disabled="!usaMontador" @click="verAR(m)">Ver em AR</button>
            <button class="btn bg bs" type="button" title="Fotos da montagem" @click="fotos = m">Fotos<template v-if="m.fotos.length"> ({{ m.fotos.length }})</template></button>
          </div>
          <button v-if="podeEditar && m.etapa < ENTREGUE" class="btn bp mt-pri" type="button" :disabled="ocupado === m.id" @click="avancar(m)">{{ textoConcluir(m) }}</button>
          <button v-else-if="m.pedir && podePedir" class="btn bp mt-pri" type="button" :disabled="ocupado === m.id" @click="pedir(m)">Pedir avaliação no WhatsApp</button>
          <div v-else-if="m.avaliacao === 'aguardando'" class="mt-pri mt-ok">
            <span class="tag ok">Link de avaliação enviado</span>
            <a v-if="conversas[m.id]" class="lk" :href="conversas[m.id]" target="_blank" rel="noopener">Abrir conversa</a>
          </div>
          <div v-else-if="m.avaliacao" class="mt-pri mt-ok"><span class="tag ok">Cliente avaliou</span></div>
        </footer>
      </article>
      <div v-if="estado === 'pronto' && !montagens.length" class="card mt-vazio">
        <EstadoVazio
          icone="montagens"
          :titulo="entregues ? 'Ainda não há montagens entregues' : 'Nenhuma montagem em andamento'"
          :texto="entregues ? 'Montagens concluídas aparecem aqui, com as fotos e a avaliação do cliente.' : 'Elas aparecem aqui quando a produção termina a embalagem.'"
        />
      </div>
    </div>
    <Paginacao v-model:pagina="pagina" :total="resultado.total" />

    <PlanoOrdemModal v-if="plano" :ordem="{ id: plano.ordem_id, codigo: plano.ordem, venda: plano.venda, cliente: plano.cliente }" aba="montagem" @fechar="plano = null" />
    <AgendaMontagemModal v-if="agenda" :montagem="agenda" @fechar="agenda = null" @salvo="(nova) => { trocar(nova); agenda = null }" />
    <FotosMontagemModal v-if="fotos" :montagem="fotos" :pode-editar="podeEditar" @fechar="fotos = null; carregar()" />
    <JanelaModal v-if="escolherAR" titulo="Ver em AR" :subtitulo="`Qual móvel de ${escolherAR.cliente}?`" @fechar="escolherAR = null">
      <ul class="mt-moveis">
        <li v-for="(nome, i) in escolherAR.moveis" :key="i"><button class="btn bg" type="button" @click="verAR(escolherAR, i)">{{ nome }}</button></li>
      </ul>
    </JanelaModal>
  </section>
</template>
