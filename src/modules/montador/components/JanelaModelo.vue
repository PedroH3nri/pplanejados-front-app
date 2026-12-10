<script setup>
// Inserir modelo (template paramétrico): escolhe o modelo, digita largura e altura e ele se reescala.
import { computed, ref, watch } from 'vue'
import { useProjetoStore } from '../stores/projeto.js'
import BotaoMontador from './BotaoMontador.vue'
import CampoMedida from './CampoMedida.vue'

const store = useProjetoStore()
const escolhido = ref(store.modelos[0]?.id || null)
const modelo = computed(() => store.modelos.find((m) => m.id === escolhido.value) || null)
const L = ref(0)
const A = ref(0)
// A lista chega da API depois de a janela abrir: escolhe o primeiro quando chegar.
watch(() => store.modelos, (lista) => {
  if (!lista.some((m) => m.id === escolhido.value)) escolhido.value = lista[0]?.id || null
})
watch(modelo, (m) => {
  L.value = m?.L || 0
  A.value = m?.A || 0
}, { immediate: true })

/** Insere com as medidas digitadas e fecha. */
function inserir() {
  if (!modelo.value) return
  store.inserirModelo(modelo.value.id, { L: L.value, A: A.value })
  store.janelaModelo = false
}
</script>

<template>
  <div class="m-veu" @pointerdown.self="store.janelaModelo = false" @keydown.esc.stop="store.janelaModelo = false">
    <div class="m-janela jm" role="dialog" aria-modal="true" aria-labelledby="jm-titulo">
      <header class="m-janela__cab">
        <h2 id="jm-titulo">Inserir modelo</h2>
        <span class="jm__espaco" />
        <BotaoMontador icone invisivel aria-label="Fechar" title="Fechar (Esc)" @click="store.janelaModelo = false">
          <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M3.72 3.72a.75.75 0 0 1 1.06 0L8 6.94l3.22-3.22a.749.749 0 0 1 1.275.326.749.749 0 0 1-.215.734L9.06 8l3.22 3.22a.749.749 0 0 1-.326 1.275.749.749 0 0 1-.734-.215L8 9.06l-3.22 3.22a.751.751 0 0 1-1.042-.018.751.751 0 0 1-.018-1.042L6.94 8 3.72 4.78a.75.75 0 0 1 0-1.06Z" /></svg>
        </BotaoMontador>
      </header>
      <div class="jm__corpo">
        <p v-if="!store.modelos.length" class="m-nota">Nenhum modelo ainda. Selecione as peças de um móvel pronto e use "Salvar como modelo" na lateral.</p>
        <template v-else>
          <ul class="jm__lista">
            <li v-for="m in store.modelos" :key="m.id">
              <button type="button" class="jm__item" :aria-pressed="m.id === escolhido" @click="escolhido = m.id">
                <strong>{{ m.nome }}</strong>
                <span>{{ m.L }} × {{ m.A }} × {{ m.P }} mm · {{ m.elementos.length }} elementos</span>
              </button>
              <BotaoMontador pequeno invisivel perigo :aria-label="`Apagar o modelo ${m.nome}`" title="Apagar o modelo" @click="store.apagarModelo(m.id)">×</BotaoMontador>
            </li>
          </ul>
          <div v-if="modelo" class="jm__medidas">
            <CampoMedida rotulo="Largura" :model-value="L" :minimo="100" @update:model-value="L = $event" @passo="(d, p) => (L += d * p)" />
            <CampoMedida rotulo="Altura" :model-value="A" :minimo="100" @update:model-value="A = $event" @passo="(d, p) => (A += d * p)" />
          </div>
          <p class="m-nota">Espessuras, rodapé e pés ficam iguais; larguras e alturas acompanham, as prateleiras seguem o passo do modelo e as dobradiças voltam ao recomendado. Coluna fora de 250 a 1.000 mm gera aviso.</p>
        </template>
      </div>
      <footer class="jm__pe">
        <BotaoMontador @click="store.janelaModelo = false">Cancelar</BotaoMontador>
        <BotaoMontador primario :disabled="!modelo" @click="inserir">Inserir</BotaoMontador>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.jm {
  width: min(440px, 94vw);
}
.jm__espaco {
  flex: 1;
}
.jm__corpo {
  display: grid;
  gap: 12px;
  padding: 16px;
}
.jm__lista {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 6px;
}
.jm__lista li {
  display: flex;
  align-items: center;
  gap: 6px;
}
.jm__item {
  flex: 1;
  display: grid;
  gap: 2px;
  text-align: left;
  padding: 8px 10px;
  border: 1px solid var(--linha);
  border-radius: var(--raio);
  background: var(--superficie);
  color: var(--texto);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
  transition: border-color var(--tempo) var(--curva), background var(--tempo) var(--curva);
}
.jm__item span {
  font-size: 12px;
  color: var(--texto-suave);
}
.jm__item:hover {
  border-color: var(--destaque);
}
.jm__item[aria-pressed='true'] {
  border-color: var(--destaque);
  background: var(--destaque-suave);
}
.jm__medidas {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.jm__pe {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--linha);
}
@media (prefers-reduced-motion: reduce) {
  .jm__item {
    transition: none;
  }
}
</style>
