<script setup>
// Aba "Marcenaria" da janela Produção e montagem (protótipo v16 e v22): ordem de produção com etapas e
// horas, etiquetas das peças, PDF do plano de corte e o pedido do tampo para a marmoraria parceira.
import { computed, ref, watch } from 'vue'
import { useProjetoStore } from '../stores/projeto.js'
import { fmt } from '../nucleo/producao.js'
import OpcoesBotoes from './OpcoesBotoes.vue'
import BotaoMontador from './BotaoMontador.vue'
import EtiquetaPeca from './EtiquetaPeca.vue'
import DesenhoTampo from './DesenhoTampo.vue'

const POR_PAGINA = 10
const store = useProjetoStore()
const saida = computed(() => store.saida)
const vista = ref('op')
const pagina = ref(0)

const vistas = computed(() => [['op', 'Ordem de produção'], ['etiquetas', `Etiquetas (${saida.value.etiquetas.length})`], ...(saida.value.marmoraria.length ? [['marmoraria', 'Marmoraria']] : [])])
const paginas = computed(() => Math.max(1, Math.ceil(saida.value.etiquetas.length / POR_PAGINA)))
const etiquetasPagina = computed(() => saida.value.etiquetas.slice(pagina.value * POR_PAGINA, (pagina.value + 1) * POR_PAGINA))
watch(paginas, (n) => { if (pagina.value >= n) pagina.value = n - 1 })
watch(() => saida.value.marmoraria.length, (n) => { if (!n && vista.value === 'marmoraria') vista.value = 'op' })
</script>

<template>
  <div class="mc">
    <div class="mc__barra">
      <OpcoesBotoes v-model="vista" rotulo="Saída para a produção" :opcoes="vistas" />
      <span class="mc__espaco" />
      <BotaoMontador @click="store.impressao = 'corte'">Baixar PDF do plano de corte</BotaoMontador>
      <BotaoMontador @click="store.impressao = 'etiquetas'">Imprimir etiquetas</BotaoMontador>
    </div>

    <section v-if="vista === 'op'" class="mc__corpo" aria-label="Ordem de produção">
      <div class="mc__cabeca">
        <div>
          <b>Ordem de produção</b>
          <span class="mc__nota">O número da OP sai quando o móvel é salvo no orçamento.</span>
        </div>
        <div class="mc__total"><b>{{ fmt(saida.horas, 1) }} h</b><span>na marcenaria</span></div>
      </div>
      <ol class="mc__etapas">
        <li v-for="e in saida.etapas" :key="e.nome" class="mc__etapa">
          <span class="mc__nome"><b>{{ e.nome }}</b><span>{{ e.info }}</span></span>
          <span class="mc__horas">{{ fmt(e.horas, 1) }} h</span>
        </li>
      </ol>
      <div class="mc__enviar">
        <BotaoMontador primario disabled aria-describedby="mc-enviar-nota">Enviar para a marcenaria</BotaoMontador>
        <span id="mc-enviar-nota" class="mc__nota">Disponível quando o móvel estiver salvo no orçamento: enviar cria a OP e reserva as chapas do estoque.</span>
      </div>
    </section>

    <section v-else-if="vista === 'etiquetas'" class="mc__corpo" aria-label="Etiquetas">
      <span class="mc__nota">Etiqueta térmica 100 × 50 mm, uma por peça, colada antes da fita de borda. O código P01.. é o mesmo do plano de corte e da montagem.</span>
      <div class="mc__grade">
        <EtiquetaPeca v-for="e in etiquetasPagina" :key="e.n" :etiqueta="e" :pecas="store.pecas" />
      </div>
      <nav v-if="paginas > 1" class="mc__paginas" aria-label="Páginas das etiquetas">
        <BotaoMontador :disabled="pagina === 0" @click="pagina--">‹ Anterior</BotaoMontador>
        <span class="mc__nota">Página {{ pagina + 1 }} de {{ paginas }}</span>
        <BotaoMontador :disabled="pagina === paginas - 1" @click="pagina++">Próxima ›</BotaoMontador>
      </nav>
    </section>

    <section v-else class="mc__corpo" aria-label="Pedido para a marmoraria">
      <div v-for="pd in saida.marmoraria" :key="pd.el" class="mc__pedra">
        <div class="mc__cabeca">
          <div>
            <b>{{ pd.titulo }}</b>
            <span class="mc__nota">Marmoraria parceira: ela tira o gabarito na obra e instala.</span>
          </div>
          <BotaoMontador @click="store.impressao = `pedra:${pd.el}`">Baixar PDF do projeto</BotaoMontador>
          <BotaoMontador primario disabled title="Disponível quando o móvel estiver salvo no orçamento">Enviar para a marmoraria</BotaoMontador>
        </div>
        <DesenhoTampo :pedido="pd" />
        <ul class="mc__notas">
          <li v-for="n in pd.notas" :key="n">{{ n }}</li>
        </ul>
        <div class="mc__tabela">
          <div v-for="[k, v] in pd.linhas" :key="k + v" class="mc__tr"><span class="mc__nota">{{ k }}</span><span>{{ v }}</span></div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.mc {
  grid-column: 1 / -1;
  grid-row: 2 / -1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.mc__barra {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 20px;
  border-bottom: 1px solid var(--montador-linha);
}
.mc__espaco {
  flex: 1;
}
.mc__corpo {
  flex: 1;
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 20px;
}
.mc__cabeca {
  display: flex;
  align-items: center;
  gap: 12px;
}
.mc__cabeca > div:first-child {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.mc__nota {
  font-size: 12px;
  color: var(--texto-suave);
}
.mc__total {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  padding: 8px 14px;
  background: color-mix(in srgb, var(--montador-destaque) 14%, var(--cartao));
  border-radius: var(--raio-cartao);
}
.mc__total b {
  font-size: 22px;
}
.mc__total span {
  font-size: 12px;
  color: var(--texto-suave);
}
.mc__etapas {
  margin: 0;
  padding: 0;
  list-style: none;
  counter-reset: etapa;
  border: 1px solid var(--montador-linha);
  border-radius: var(--raio-cartao);
}
.mc__etapa {
  counter-increment: etapa;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  border-bottom: 1px solid var(--montador-linha);
}
.mc__etapa:last-child {
  border-bottom: 0;
}
.mc__etapa::before {
  content: counter(etapa);
  width: 22px;
  height: 22px;
  flex: none;
  display: grid;
  place-items: center;
  font-size: 12px;
  font-weight: 700;
  color: var(--cartao);
  background: var(--montador-destaque);
  border-radius: 50%;
}
.mc__nome {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 14px;
}
.mc__nome span {
  font-size: 12px;
  color: var(--texto-suave);
}
.mc__horas {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}
.mc__enviar {
  display: flex;
  align-items: center;
  gap: 12px;
}
.mc__grade {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 12px;
}
.mc__paginas {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
}
.mc__pedra {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--montador-linha);
}
.mc__notas {
  margin: 0;
  padding-left: 18px;
  font-size: 13px;
}
.mc__tabela {
  border: 1px solid var(--montador-linha);
  border-radius: var(--raio-cartao);
}
.mc__tr {
  display: grid;
  grid-template-columns: 150px 1fr;
  gap: 12px;
  padding: 8px 12px;
  font-size: 13px;
  border-bottom: 1px solid var(--montador-linha);
}
.mc__tr:last-child {
  border-bottom: 0;
}
</style>
