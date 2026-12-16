<script setup>
// Avaliações (protótipo aprovado): só clientes com montagem entregue recebem o link.
// Nada vai para o site sem a autorização do cliente e a aprovação da equipe (gerente e vendas).
import { computed, onMounted, ref, watch } from 'vue'
import ImagemProtegida from '@/components/global/cards/ImagemProtegida.vue'
import Paginacao from '@/components/global/tabelas/Paginacao.vue'
import EstadoVazio from '@/components/global/tabelas/EstadoVazio.vue'
import { confirmar } from '@/components/global/feedback/confirmar'
import { useAvisosStore } from '@/stores/avisos'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { diaMes, diaRelativo } from '@/services/formatos'
import {
  aprovarAvaliacao,
  arquivarAvaliacao,
  assinatura,
  enderecoFotoAvaliacao,
  estrelas,
  listarAvaliacoes,
  reenviarLink,
  resumoAvaliacoes,
} from '../services/avaliacoes'

const sessao = useSessaoStore()
const avisos = useAvisosStore()
const podeModerar = sessao.pode('gerir_site')
const podeReenviar = sessao.pode('pedir_avaliacao')
const aba = ref('aprovar')
const pagina = ref(0)
const resultado = ref({ itens: [], total: 0 })
const resumo = ref(null)
const estado = ref('carregando')
const ocupado = ref(null)

const VAZIO = {
  aprovar: { titulo: 'Nenhuma avaliação para aprovar', texto: 'Quando um cliente responder o link, a avaliação chega aqui para a equipe aprovar.' },
  aguardando: { titulo: 'Nenhum cliente com link pendente', texto: 'O link vai pelo WhatsApp depois que a montagem é entregue.' },
  publicada: { titulo: 'Nenhuma avaliação no site ainda', texto: 'Avaliações aprovadas, com autorização do cliente, aparecem aqui e no site.' },
}

const abas = computed(() => [
  { id: 'aprovar', rotulo: 'Para aprovar', n: resumo.value?.aprovar ?? '…' },
  { id: 'aguardando', rotulo: 'Aguardando cliente', n: resumo.value?.aguardando ?? '…' },
  { id: 'publicada', rotulo: 'Publicadas no site' },
])
const itens = computed(() => resultado.value.itens.map((a) => ({ ...a, estrelas: estrelas(a.nota), assinatura: assinatura(a, diaRelativo(a.respondida_em)) })))

async function carregar() {
  estado.value = 'carregando'
  try {
    resultado.value = await listarAvaliacoes({ situacao: aba.value, limite: 10, deslocamento: pagina.value * 10 })
    estado.value = 'pronto'
  } catch {
    estado.value = 'erro'
  }
}

async function atualizarResumo() {
  resumo.value = await resumoAvaliacoes().catch(() => resumo.value)
}

function trocarAba(id) {
  aba.value = id
  resultado.value = { itens: [], total: 0 }
  if (pagina.value === 0) carregar()
  else pagina.value = 0
}

async function agir(a, acao, texto) {
  ocupado.value = a.id
  try {
    await acao()
    avisos.mostrar(texto)
    await Promise.all([carregar(), atualizarResumo()])
  } catch (e) {
    avisos.erro(e.message || 'Não foi possível concluir.')
  } finally {
    ocupado.value = null
  }
}

const aprovar = (a) => agir(a, () => aprovarAvaliacao(a.id), 'Avaliação publicada no site.')

async function arquivar(a) {
  const noSite = a.situacao === 'publicada'
  const ok = await confirmar({
    titulo: noSite ? `Tirar a avaliação de ${a.nome_publico} do site?` : `Arquivar a avaliação de ${a.nome_publico}?`,
    texto: noSite ? 'Ela sai do site na hora e fica arquivada.' : 'Ela não vai para o site e sai desta lista.',
    botao: noSite ? 'Tirar do site' : 'Arquivar',
    perigo: true,
  })
  if (ok) await agir(a, () => arquivarAvaliacao(a.id), noSite ? 'Avaliação tirada do site.' : 'Avaliação arquivada.')
}

async function reenviar(a) {
  ocupado.value = a.id
  try {
    const r = await reenviarLink(a.montagem_id)
    window.open(r.whatsapp, '_blank', 'noopener')
    avisos.mostrar(`Link novo gerado para ${a.cliente}. O anterior deixou de valer.`)
    await carregar()
  } catch (e) {
    avisos.erro(e.message || 'Não foi possível gerar o link.')
  } finally {
    ocupado.value = null
  }
}

watch(pagina, carregar)
onMounted(() => {
  carregar()
  atualizarResumo()
})
</script>

<template>
  <section class="tela">
    <div class="cab">
      <div>
        <h1>Avaliações</h1>
        <p>Só clientes com montagem concluída recebem o link. Nada vai para o site sem a autorização do cliente e a aprovação da equipe.</p>
      </div>
      <div v-if="!podeModerar" class="cab-acoes"><span class="tag">Somente leitura: quem aprova é o gerente ou vendas</span></div>
    </div>

    <div class="seg" role="group" aria-label="Ver">
      <button v-for="a in abas" :key="a.id" type="button" :aria-pressed="aba === a.id" @click="trocarAba(a.id)">{{ a.rotulo }} <span v-if="a.n != null" class="seg-n">{{ a.n }}</span></button>
    </div>

    <p v-if="estado === 'erro'" class="aviso-erro" role="alert">Não foi possível carregar as avaliações. Recarregue a página.</p>

    <div class="av-grade" :aria-busy="estado === 'carregando'">
      <template v-if="aba === 'aguardando'">
        <div v-for="a in itens" :key="a.id" class="card av-espera">
          <strong>{{ a.cliente }}</strong>
          <span class="sub-linha">{{ a.ambientes }} · link enviado {{ diaRelativo(a.enviado_em).toLowerCase() }}<template v-if="a.envios > 1"> ({{ a.envios }}ª vez)</template></span>
          <span class="tag">Link vale até {{ diaMes(a.expira_em) }}</span>
          <button v-if="podeReenviar" class="btn bg bs" type="button" :disabled="ocupado === a.id" @click="reenviar(a)">Reenviar no WhatsApp</button>
        </div>
      </template>
      <template v-else>
        <article v-for="a in itens" :key="a.id" class="card av-card">
          <div class="av-foto">
            <ImagemProtegida v-if="a.foto_id" :endereco="enderecoFotoAvaliacao(a.id)" :alt="`Foto da montagem: ${a.ambientes}`" />
            <span class="av-legenda">Foto da obra · {{ a.ambientes }}</span>
          </div>
          <div class="av-corpo">
            <div class="av-estrelas" role="img" :aria-label="`${a.nota} de 5 estrelas`">
              <svg v-for="(cheia, n) in a.estrelas" :key="n" width="16" height="16" viewBox="0 0 24 24" :fill="cheia ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z" /></svg>
            </div>
            <p class="av-texto">“{{ a.texto }}”</p>
            <span class="sub-linha">{{ a.assinatura }}</span>
            <span v-if="a.autoriza_publicar" class="tag ok">Autorizou publicar nome, bairro e foto</span>
            <span v-else class="tag">Não autorizou publicar: fica só para a equipe</span>
            <div v-if="podeModerar" class="av-acoes">
              <button v-if="a.situacao === 'aprovar' && a.autoriza_publicar" class="btn bp bs" type="button" :disabled="ocupado === a.id" @click="aprovar(a)">Aprovar e publicar</button>
              <button class="btn bg bs" type="button" :disabled="ocupado === a.id" @click="arquivar(a)">{{ a.situacao === 'publicada' ? 'Tirar do site' : 'Arquivar' }}</button>
            </div>
          </div>
        </article>
      </template>
    </div>
    <div class="card">
      <EstadoVazio v-if="estado === 'pronto' && !itens.length" icone="avaliacoes" :titulo="VAZIO[aba].titulo" :texto="VAZIO[aba].texto" />
      <Paginacao v-model:pagina="pagina" :total="resultado.total" />
    </div>
  </section>
</template>
