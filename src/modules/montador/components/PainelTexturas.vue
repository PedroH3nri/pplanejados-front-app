<script setup>
// Painel da direita: textura das peças dos elementos selecionados (lista com busca, ~350 px).
import { computed, ref } from 'vue'
import { useProjetoStore } from '../stores/projeto.js'
import { emLinha, TEXTURAS_PADRAO } from '../nucleo/catalogo.js'

const store = useProjetoStore()
const busca = ref('')
const aberto = ref(true)

/** Texturas que batem com a busca, agrupadas. */
const grupos = computed(() => {
  void store.catalogo
  const termo = busca.value.trim().toLowerCase()
  const lista = emLinha(TEXTURAS_PADRAO).filter((t) => !termo || `${t.nome} ${t.grupo}`.toLowerCase().includes(termo))
  return [...new Set(lista.map((t) => t.grupo))].map((g) => ({ nome: g, itens: lista.filter((t) => t.grupo === g) }))
})

/** Textura comum às peças selecionadas, para marcar na lista. */
const atual = computed(() => {
  const texs = new Set(store.pecas.filter((p) => store.selecao.includes(p.el)).map((p) => p.tex || 'padrao'))
  return texs.size === 1 ? [...texs][0] : null
})
</script>

<template>
  <aside v-if="store.selecao.length" class="tex" :class="{ 'tex--fechado': !aberto }" aria-label="Texturas">
    <header class="tex__topo">
      <h2>Textura</h2>
      <button type="button" class="tex__fechar" :aria-expanded="aberto" @click="aberto = !aberto">{{ aberto ? '›' : '‹' }}</button>
    </header>
    <template v-if="aberto">
      <p class="tex__info">Muda só a aparência; o material entra no preço.</p>
      <input v-model="busca" class="tex__busca" type="search" placeholder="Buscar textura" aria-label="Buscar textura" />
      <div class="tex__lista">
        <section v-for="g in grupos" :key="g.nome">
          <h3>{{ g.nome }}</h3>
          <button v-for="t in g.itens" :key="t.id" type="button" class="tex__item" :aria-pressed="atual === t.id" @click="store.aplicarTextura(t.id)">
            <span class="tex__amostra" :style="{ '--base': t.base, '--veio': t.veio || t.base }" />
            {{ t.nome }}
          </button>
        </section>
      </div>
    </template>
  </aside>
</template>

<style scoped>
.tex {
  position: absolute;
  top: calc(var(--montador-espaco) * 5);
  right: var(--montador-espaco);
  width: 240px;
  max-height: calc(var(--montador-espaco) * 2 + 350px + 90px);
  display: grid;
  grid-template-rows: auto auto auto 1fr;
  gap: 6px;
  padding: var(--montador-espaco);
  background: var(--superficie);
  border-radius: var(--raio-cartao);
  box-shadow: var(--montador-sombra);
}
.tex--fechado {
  width: auto;
}
.tex__topo {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.tex__topo h2 {
  font-size: 15px;
  margin: 0;
}
.tex__fechar {
  font-size: 16px;
  color: var(--texto-suave);
  background: transparent;
  border: 0;
  cursor: pointer;
  transition: color var(--tempo) ease;
}
.tex__fechar:hover {
  color: var(--texto);
}
.tex__info {
  font-size: 11px;
  color: var(--texto-suave);
  margin: 0;
}
.tex__busca {
  font: inherit;
  font-size: 13px;
  color: var(--texto);
  background: var(--cartao);
  border: 1px solid var(--texto-suave);
  border-radius: var(--raio-cartao);
  padding: 6px 8px;
  transition: border-color var(--tempo) ease, box-shadow var(--tempo) ease;
}
.tex__busca:hover {
  border-color: var(--texto);
}
.tex__busca:focus {
  outline: none;
  border-color: var(--montador-destaque);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--montador-destaque) 25%, transparent);
}
.tex__lista {
  max-height: 350px;
  overflow-y: auto;
}
.tex__lista h3 {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--texto-suave);
  margin: 8px 0 4px;
}
.tex__item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  font: inherit;
  font-size: 13px;
  text-align: left;
  color: var(--texto);
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--raio-cartao);
  padding: 4px 6px;
  cursor: pointer;
  transition: background var(--tempo) ease, border-color var(--tempo) ease;
}
.tex__item:hover {
  background: var(--cartao);
  border-color: var(--montador-destaque);
}
.tex__item[aria-pressed='true'] {
  border-color: var(--montador-destaque);
  background: var(--cartao);
}
.tex__amostra {
  width: 22px;
  height: 22px;
  border-radius: var(--raio-cartao);
  background: repeating-linear-gradient(170deg, var(--base) 0 5px, var(--veio) 5px 7px);
  border: 1px solid var(--montador-aresta);
}
@media (prefers-reduced-motion: reduce) {
  .tex__item,
  .tex__busca,
  .tex__fechar {
    transition: none;
  }
}
</style>
