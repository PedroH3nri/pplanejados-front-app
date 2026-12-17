<script setup>
// Modal das conexões entre os móveis: o que precisa conferir vem primeiro; "Mostrar" fecha o modal e realça as peças.
import { computed } from 'vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import { useProjetoStore } from '../stores/projeto.js'
import BotaoMontador from './BotaoMontador.vue'

const emit = defineEmits(['fechar'])
const store = useProjetoStore()
const ORDEM = { erro: 0, aviso: 1, ok: 2 }
const conexoes = computed(() => [...(store.conferencia?.conexoes || [])].sort((a, b) => ORDEM[a.tipo] - ORDEM[b.tipo]))

/** Fecha o modal e realça no desenho as peças da conexão. */
function mostrar(c) {
  store.movelSel = null
  store.selecao = [...c.ids]
  emit('fechar')
}
</script>

<template>
  <JanelaModal titulo="Conexões entre os móveis" :subtitulo="store.conferencia?.resumo || ''" larga @fechar="emit('fechar')">
    <ul class="jc montador" aria-label="Conexões">
      <li v-for="(c, i) in conexoes" :key="i" class="jc__item" :class="`jc__item--${c.tipo}`">
        <div class="jc__textos">
          <b>{{ c.titulo }}</b>
          <span>{{ c.detalhe }}</span>
        </div>
        <div class="jc__acoes">
          <BotaoMontador v-if="c.correcao" @click="store.corrigir(c)">{{ c.correcao.texto }}</BotaoMontador>
          <BotaoMontador v-if="c.ids?.length" secundario @click="mostrar(c)">Mostrar no desenho</BotaoMontador>
        </div>
      </li>
      <li v-if="!conexoes.length" class="m-nota">Nenhuma conexão: o ambiente ainda não tem móveis encostados ou apoiados.</li>
    </ul>
    <template #rodape>
      <button class="btn bp" type="button" @click="emit('fechar')">Pronto</button>
    </template>
  </JanelaModal>
</template>

<style scoped>
.jc {
  display: grid;
  gap: 8px;
  max-height: 62vh;
  margin: 0;
  padding: 0 4px 0 0;
  overflow-y: auto;
  list-style: none;
}
.jc__item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  font-size: 13px;
  border: 1px solid var(--linha);
  border-left: 3px solid var(--montador-ok);
  border-radius: var(--raio);
}
.jc__item--aviso {
  border-left-color: var(--montador-alerta);
}
.jc__item--erro {
  border-left-color: var(--montador-erro);
}
.jc__textos {
  display: grid;
  flex: 1;
  gap: 2px;
}
.jc__textos span {
  font-size: 12px;
  color: var(--texto-suave);
}
.jc__acoes {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 6px;
}
</style>
