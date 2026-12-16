<script setup>
// Portfólio do site (protótipo aprovado): o que aparece na galeria. Cada projeto nasce de uma montagem entregue.
import { onMounted, ref, watch } from 'vue'
import ImagemProtegida from '@/components/global/cards/ImagemProtegida.vue'
import Paginacao from '@/components/global/tabelas/Paginacao.vue'
import EstadoVazio from '@/components/global/tabelas/EstadoVazio.vue'
import { confirmar } from '@/components/global/feedback/confirmar'
import { useAvisosStore } from '@/stores/avisos'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import ProjetoModal from '../components/ProjetoModal.vue'
import { detalheProjeto, enderecoFotoProjeto, listarProjetos, opcoesPortfolio, publicarProjeto, tirarDoSite } from '../services/portfolio'

const POR_PAGINA = 10
const sessao = useSessaoStore()
const avisos = useAvisosStore()
const podeGerir = sessao.pode('gerir_site')
const pagina = ref(0)
const resultado = ref({ itens: [], total: 0 })
const estado = ref('carregando')
const ocupado = ref(null)
const opcoes = ref(null)
const editando = ref(null) // { projeto } ou { projeto: null } para novo

async function carregar() {
  estado.value = 'carregando'
  try {
    resultado.value = await listarProjetos({ limite: POR_PAGINA, deslocamento: pagina.value * POR_PAGINA })
    estado.value = 'pronto'
  } catch {
    estado.value = 'erro'
  }
}

async function abrir(projeto = null) {
  try {
    opcoes.value = await opcoesPortfolio()
    editando.value = { projeto }
  } catch (e) {
    avisos.erro(e.message || 'Não foi possível abrir.')
  }
}

async function alternar(p) {
  if (p.publicado) {
    const ok = await confirmar({ titulo: `Tirar ${p.titulo} do site?`, texto: 'O projeto sai da galeria na hora e volta a ser rascunho.', botao: 'Tirar do site', perigo: true })
    if (!ok) return
  }
  ocupado.value = p.id
  try {
    const novo = p.publicado ? await tirarDoSite(p.id) : await publicarProjeto(p.id)
    resultado.value = { ...resultado.value, itens: resultado.value.itens.map((x) => (x.id === p.id ? novo : x)) }
    avisos.mostrar(novo.publicado ? `${p.titulo} publicado no site.` : `${p.titulo} saiu do site.`)
  } catch (e) {
    avisos.erro(e.message || 'Não foi possível concluir.')
  } finally {
    ocupado.value = null
  }
}

function salvo() {
  editando.value = null
  carregar()
}

watch(pagina, carregar)
onMounted(carregar)
</script>

<template>
  <section class="tela">
    <div class="cab">
      <div>
        <h1>Portfólio do site</h1>
        <p>O que aparece na galeria do site. Cada projeto nasce de uma montagem concluída.</p>
      </div>
      <div class="cab-acoes">
        <button v-if="podeGerir" class="btn bp" type="button" @click="abrir()">Novo projeto de uma montagem</button>
        <span v-else class="tag">Somente leitura: quem publica é o gerente ou vendas</span>
      </div>
    </div>

    <p v-if="estado === 'erro'" class="aviso-erro" role="alert">Não foi possível carregar o portfólio. Recarregue a página.</p>

    <div class="pf-grade" :aria-busy="estado === 'carregando'">
      <article v-for="p in resultado.itens" :key="p.id" class="card pf-card">
        <div class="pf-capa">
          <ImagemProtegida v-if="p.fotos.length" :endereco="enderecoFotoProjeto(p.montagem_id, p.fotos[0])" :alt="`Capa de ${p.titulo}`" />
          <span class="av-legenda">{{ p.ambiente }}</span>
        </div>
        <div class="pf-corpo">
          <div class="pf-linha"><strong>{{ p.titulo }}</strong><span :class="p.publicado ? 'tag ok' : 'tag'">{{ p.publicado ? 'Publicado' : 'Rascunho' }}</span></div>
          <span class="sub-linha">{{ detalheProjeto(p) }}</span>
          <div v-if="podeGerir" class="pf-acoes">
            <button class="btn bg bs" type="button" :disabled="ocupado === p.id" @click="alternar(p)">{{ p.publicado ? 'Tirar do site' : 'Publicar' }}</button>
            <button class="btn bg bs" type="button" @click="abrir(p)">Editar</button>
          </div>
        </div>
      </article>
    </div>
    <div class="card">
      <EstadoVazio v-if="estado === 'pronto' && !resultado.itens.length" icone="portfolio" titulo="Ainda não há projetos no portfólio" texto="Crie o primeiro a partir de uma montagem entregue, escolhendo as melhores fotos.">
        <template v-if="podeGerir" #acoes><button class="btn bp" type="button" @click="abrir()">Novo projeto de uma montagem</button></template>
      </EstadoVazio>
      <Paginacao v-model:pagina="pagina" :total="resultado.total" />
    </div>

    <ProjetoModal v-if="editando && opcoes" :opcoes="opcoes" :projeto="editando.projeto" @fechar="editando = null" @salvo="salvo" />
  </section>
</template>
