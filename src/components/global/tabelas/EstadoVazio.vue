<script setup>
// Aviso de "ainda não há registros" dentro da tabela ou da lista: ícone com anéis, título, texto curto e ações.
import IconeMenu from '@/components/global/sidebar/IconeMenu.vue'

defineProps({
  icone: { type: String, default: 'cadastros' },
  titulo: { type: String, required: true },
  texto: { type: String, default: '' },
  compacto: { type: Boolean, default: false },
})

const SATELITES = ['orcamentos', 'painel', 'portfolio', 'cadastros', 'catalogo']
</script>

<template>
  <div class="ev" :class="{ 'ev-compacto': compacto }">
    <div class="ev-arte" aria-hidden="true">
      <template v-if="!compacto">
        <span v-for="n in 3" :key="n" class="ev-anel" :class="`ev-anel-${n}`" />
        <span v-for="(s, i) in SATELITES" :key="s" class="ev-sat" :class="`ev-sat-${i}`"><IconeMenu :nome="s" /></span>
      </template>
      <span class="ev-icone"><IconeMenu :nome="icone" /></span>
    </div>
    <strong class="ev-titulo">{{ titulo }}</strong>
    <p v-if="texto" class="ev-texto">{{ texto }}</p>
    <div v-if="$slots.acoes" class="ev-acoes"><slot name="acoes" /></div>
  </div>
</template>
