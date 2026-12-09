<script setup>
// Estilos (protótipo aprovado): cadastro da empresa que o gerador usa. Gerente e marceneiro
// adicionam, editam e duplicam; os outros só veem.
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import EstadoVazio from '@/components/global/tabelas/EstadoVazio.vue'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import EstiloModal from '../components/EstiloModal.vue'
import { BASES, PERSONALIDADES } from '../nucleo/gerador/index.js'
import { aplicarCadastros, PEDRAS, PUXADORES_PADRAO, TEXTURAS_PADRAO } from '../nucleo/catalogo.js'
import { listarCadastro } from '../services/cadastros.js'
import { listarEstilos } from '../services/ambientes.js'

const route = useRoute()
const podeEditar = useSessaoStore().pode('editar_cadastros')
const estilos = ref([])
const estado = ref('carregando')
const aviso = ref('')
const editando = ref(null) // { estilo, copia }
const catalogo = ref(0)

const nome = (lista, id) => (catalogo.value >= 0 && lista.find((x) => x.id === id)?.nome) || id
const rotulo = (pares, v) => Object.fromEntries(pares)[v] || v
const textura = (id) => TEXTURAS_PADRAO.find((t) => t.id === id)
const existentes = computed(() => estilos.value.map((e) => e.id))

/** Estilos (todos, até os desativados) e o catálogo para os nomes e as amostras. */
async function carregar() {
  estado.value = 'carregando'
  try {
    estilos.value = await listarEstilos(true)
    estado.value = 'pronto'
  } catch {
    estado.value = 'erro'
  }
  try {
    const [texturas, puxadores, pedras] = await Promise.all(['texturas', 'puxadores', 'pedras'].map(listarCadastro))
    aplicarCadastros({ texturas, puxadores, pedras })
    catalogo.value++
  } catch {
    // sem rede: nomes do catálogo padrão
  }
}

/** Depois de salvar: fecha, avisa e recarrega. */
function depoisDeSalvar(e) {
  editando.value = null
  aviso.value = `${e.nome} salvo. Já aparece no Ambiente do montador.`
  carregar()
}

onMounted(async () => {
  await carregar()
  if (route.query.novo && podeEditar) editando.value = { estilo: null, copia: false }
})
</script>

<template>
  <section class="tela">
    <div class="cab">
      <div>
        <h1>Estilos</h1>
        <p>Cadastro da empresa: gerente e marceneiro adicionam e editam. O gerador usa o estilo escolhido no ambiente, e o contexto de cada estilo vai junto para a IA.</p>
      </div>
      <button v-if="podeEditar" class="btn bp" type="button" @click="editando = { estilo: null, copia: false }">Novo estilo</button>
    </div>
    <p v-if="aviso" class="nota" role="status">{{ aviso }}</p>
    <p v-if="estado === 'erro'" class="aviso-erro" role="alert">Não foi possível carregar os estilos. Recarregue a página.</p>
    <p v-if="!podeEditar" class="nota">Somente leitura. Estilos são editados pelo gerente e pelo marceneiro.</p>

    <div class="est-grade" :aria-busy="estado === 'carregando'">
      <article v-for="e in estilos" :key="e.id" class="card est-cartao" :class="{ 'est-cartao--fora': !e.ativo }">
        <div class="est-faixa" aria-hidden="true">
          <span v-for="k in ['frente', 'interno']" :key="k" :style="{ background: textura(e[k])?.base }" />
          <span :style="{ background: PEDRAS.find((p) => p.id === e.tampo)?.base }" />
        </div>
        <header>
          <h2>{{ e.nome }}</h2>
          <span v-if="!e.ativo" class="tag">Desativado</span>
        </header>
        <p class="sub-linha">{{ e.descricao }}</p>
        <dl>
          <div><dt>Frentes</dt><dd>{{ nome(TEXTURAS_PADRAO, e.frente) }}</dd></div>
          <div><dt>Interno</dt><dd>{{ nome(TEXTURAS_PADRAO, e.interno) }}</dd></div>
          <div><dt>Tampo</dt><dd>{{ nome(PEDRAS, e.tampo) }}</dd></div>
          <div><dt>Puxador</dt><dd>{{ nome(PUXADORES_PADRAO, e.puxador) }}</dd></div>
          <div><dt>Base</dt><dd>{{ rotulo(BASES, e.base) }}</dd></div>
          <div><dt>Personalidade</dt><dd>{{ rotulo(PERSONALIDADES, e.personalidade) }}{{ e.metalon ? ' · metalon aparente' : '' }}</dd></div>
        </dl>
        <div class="est-contexto">
          <span>Contexto para a IA</span>
          <p>{{ e.contexto || 'Sem contexto: a IA usa só as cores e a personalidade.' }}</p>
        </div>
        <div v-if="podeEditar" class="est-acoes">
          <button class="btn bg bs" type="button" @click="editando = { estilo: e, copia: false }">Editar</button>
          <button class="btn bg bs" type="button" @click="editando = { estilo: e, copia: true }">Duplicar</button>
        </div>
      </article>
    </div>
    <div v-if="estado === 'pronto' && !estilos.length" class="card">
      <EstadoVazio icone="estilos" titulo="Ainda não há estilos" texto="Crie um estilo para o gerador montar os ambientes com as texturas e o puxador da empresa.">
        <template v-if="podeEditar" #acoes><button class="btn bp" type="button" @click="editando = { estilo: null, copia: false }">Novo estilo</button></template>
      </EstadoVazio>
    </div>
    <p class="nota">As cores vêm das texturas do catálogo (Cadastros do montador). Os estilos Claro monocromático e Industrial vêm prontos e podem ser editados.</p>
    <EstiloModal v-if="editando" :estilo="editando.estilo" :copia="editando.copia" :existentes="existentes" @fechar="editando = null" @salvo="depoisDeSalvar" />
  </section>
</template>

<style scoped>
.est-grade {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}
.est-contexto {
  background: var(--superficie);
  border-radius: var(--raio);
  padding: 10px 12px;
  display: grid;
  gap: 4px;
}
.est-contexto span {
  font-size: 12px;
  font-weight: 600;
  color: var(--texto-suave);
}
.est-contexto p {
  margin: 0;
  font-size: 13px;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  white-space: pre-line;
}
.est-cartao {
  display: grid;
  gap: 8px;
  align-content: start;
  padding: 16px;
  transition: transform var(--tempo) var(--curva), box-shadow var(--tempo) var(--curva);
}
.est-cartao:hover {
  transform: translateY(-1px);
  box-shadow: var(--sombra-flutuante);
}
.est-cartao--fora {
  opacity: 0.65;
}
.est-faixa {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr;
  height: 36px;
  border-radius: var(--raio-cartao);
  overflow: hidden;
  border: 1px solid var(--linha);
}
.est-cartao header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.est-cartao h2 {
  font-size: 16px;
  margin: 0;
}
.est-cartao p {
  margin: 0;
}
.est-cartao dl {
  display: grid;
  gap: 4px;
  margin: 0;
  font-size: 13px;
}
.est-cartao dl div {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}
.est-cartao dt {
  color: var(--texto-suave);
}
.est-cartao dd {
  margin: 0;
  text-align: right;
}
.est-acoes {
  display: flex;
  gap: 6px;
}
@media (prefers-reduced-motion: reduce) {
  .est-cartao {
    transition: none;
  }
}
</style>
