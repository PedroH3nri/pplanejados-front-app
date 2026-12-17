<script setup>
// Menu do Ambiente: só resumos (móveis, conexões, vãos e paredes); listas e campos abrem em modal. A planta se edita no Planta do topo.
import { computed, ref } from 'vue'
import { useProjetoStore } from '../stores/projeto.js'
import { mm } from '../nucleo/conexoes.js'
import { area } from '../nucleo/planta.js'
import JanelaMedidas from './JanelaMedidas.vue'
import BotaoMontador from './BotaoMontador.vue'
import EsteAmbiente from './EsteAmbiente.vue'
import PainelGerado from './PainelGerado.vue'
import LinhaResumo from './LinhaResumo.vue'
import JanelaMoveis from './JanelaMoveis.vue'
import JanelaConexoes from './JanelaConexoes.vue'
import { useAmbientesStore } from '../stores/ambientes.js'

const store = useProjetoStore()
const ambientes = useAmbientesStore()
const aberto = ref(true)
const janela = ref('')
const PAREDES = [['L', 'Largura da parede do fundo', 500], ['P', 'Parede lateral', 500], ['A', 'Pé-direito', 500]]
const VAOS = [['vaoMin', 'Vão mínimo bancada e aéreo', 0], ['vaoCook', 'Vão mínimo sobre o cooktop', 0]]

const conf = computed(() => store.conferencia)
const planta = computed(() => store.ambiente.planta || null)
const resumoPlanta = computed(() => {
  const p = planta.value
  if (!p) return ''
  const n = p.cantos.length, m2 = (area(p.cantos) / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 2 })
  const a = p.aberturas.length, q = p.pontos.length
  return `${n} paredes, ${m2} m², ${a} ${a === 1 ? 'abertura' : 'aberturas'}, ${q} ${q === 1 ? 'ponto' : 'pontos'}`
})
const resumoVaos = computed(() => `Bancada ${mm(store.ambiente.vaoMin)} · cooktop ${mm(store.ambiente.vaoCook)} mm`)
const resumoParedes = computed(() => `Fundo ${mm(store.ambiente.L)} · lateral ${mm(store.ambiente.P)} · pé-direito ${mm(store.ambiente.A)} mm`)
const movelSel = computed(() => store.moveis.find((m) => m.id === store.movelSel))
const resumoMoveis = computed(() => {
  const n = store.moveis.length
  if (!n) return 'Nenhum móvel ainda'
  return `${n} ${n === 1 ? 'móvel' : 'móveis'}${movelSel.value ? ` · escolhido: ${movelSel.value.nome}` : ''}`
})
const problemas = computed(() => (conf.value?.conexoes || []).filter((c) => c.tipo !== 'ok').length)
const estadoConexoes = computed(() => (!conf.value?.conexoes?.length ? '' : problemas.value ? 'bloqueio' : 'ok'))
const resumoConexoes = computed(() => {
  const n = conf.value?.conexoes?.length || 0
  if (!n) return 'Nenhuma conexão ainda'
  return problemas.value ? `${problemas.value} para conferir de ${n}` : `${n} ${n === 1 ? 'conexão' : 'conexões'}, tudo certo`
})
</script>

<template>
  <aside v-if="!aberto" class="m-lateral amb amb--fechado" aria-label="Ambiente">
    <BotaoMontador icone invisivel aria-label="Abrir o painel do ambiente" title="Abrir o painel do ambiente" @click="aberto = true">
      <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M6.22 3.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.751.751 0 0 1-1.06-1.06L9.94 8 6.22 4.28a.75.75 0 0 1 0-1.06Z" /></svg>
    </BotaoMontador>
  </aside>
  <aside v-else class="m-lateral amb" aria-label="Ambiente">
    <header class="m-lateral__cab">
      <div class="amb__titulos">
        <h2>Ambiente</h2>
        <p class="amb__resumo" :class="conf?.pontos_para_conferir ? 'amb__resumo--aviso' : 'amb__resumo--ok'" role="status"><span class="amb__ponto" aria-hidden="true" />{{ conf?.resumo }}</p>
      </div>
      <BotaoMontador icone invisivel pequeno aria-label="Recolher o painel" title="Recolher o painel" @click="aberto = false">
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M9.78 12.78a.75.75 0 0 1-1.06 0L4.47 8.53a.75.75 0 0 1 0-1.06l4.25-4.25a.751.751 0 0 1 1.042.018.751.751 0 0 1 .018 1.042L6.06 8l3.72 3.72a.75.75 0 0 1 0 1.06Z" /></svg>
      </BotaoMontador>
    </header>
    <div class="m-lateral__corpo amb__corpo">
      <PainelGerado />
      <EsteAmbiente />

      <div v-if="store.antesDoExemplo && !ambientes.gerado" class="amb__faixa">
        <BotaoMontador @click="store.voltarDoExemplo()">Voltar ao meu projeto</BotaoMontador>
        <BotaoMontador @click="store.manterExemplo()">Ficar com este</BotaoMontador>
      </div>

      <section class="amb__grupo">
        <LinhaResumo rotulo="Móveis" :resumo="resumoMoveis" @abrir="janela = 'moveis'" />
        <LinhaResumo rotulo="Conexões entre os móveis" :resumo="resumoConexoes" :estado="estadoConexoes" @abrir="janela = 'conexoes'" />
      </section>

      <section class="amb__grupo">
        <LinhaResumo rotulo="Vãos deste projeto" :resumo="resumoVaos" @abrir="janela = 'vaos'" />
        <LinhaResumo v-if="!planta" rotulo="Paredes medidas na obra" :resumo="resumoParedes" @abrir="janela = 'paredes'" />
        <p v-else class="m-nota amb__planta"><b>Planta:</b> {{ resumoPlanta }}. Para mudar, use Planta no topo.</p>
      </section>
    </div>
    <JanelaMoveis v-if="janela === 'moveis'" @fechar="janela = ''" />
    <JanelaConexoes v-if="janela === 'conexoes'" @fechar="janela = ''" />
    <JanelaMedidas v-if="janela === 'vaos'" titulo="Vãos deste projeto" subtitulo="O motor e a conferência usam estes vãos entre a bancada e os aéreos." :campos="VAOS" @fechar="janela = ''" />
    <JanelaMedidas v-if="janela === 'paredes'" titulo="Paredes medidas na obra" subtitulo="Cômodo retangular, medido na obra." nota="Para desenhar a planta com aberturas, pontos e paredes em ângulo, use Planta no topo." :campos="PAREDES" @fechar="janela = ''" />
  </aside>
</template>

<style scoped>
.amb {
  width: var(--montador-lateral);
  flex: none;
  border-right: 1px solid var(--linha);
}
.amb--fechado {
  width: 48px;
  align-items: center;
  padding-top: 8px;
}
.amb__titulos {
  flex: 1;
  min-width: 0;
}
.amb__corpo {
  display: grid;
  align-content: start;
}
.amb__resumo {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--texto-suave);
}
.amb__ponto {
  width: 8px;
  height: 8px;
  flex: none;
  border-radius: 50%;
  background: currentColor;
}
.amb__resumo--ok .amb__ponto {
  color: var(--montador-ok);
}
.amb__resumo--aviso .amb__ponto {
  color: var(--montador-alerta);
}
.amb__faixa {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--linha);
}
.amb__grupo {
  display: grid;
  gap: 8px;
  padding: 16px;
  border-bottom: 1px solid var(--linha);
}
.amb__planta b {
  color: var(--texto);
  font-weight: 600;
}
</style>
