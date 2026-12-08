<script setup>
import { useSessaoStore } from '../stores/sessao'

const sessao = useSessaoStore()
</script>

<template>
  <section class="vazio">
    <h1>Olá, {{ sessao.usuario?.nome?.split(' ')[0] }}</h1>
    <p>As telas do sistema entram aqui conforme cada parte fica pronta: primeiro clientes e negociação.</p>
  </section>
</template>
