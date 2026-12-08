<script setup>
// Montador em tela cheia: só o 3D; menus e painéis entram nas próximas fases (protótipo aprovado).
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useProjetoStore } from '../stores/projeto.js'
import { criarCena } from '../nucleo/cena.js'
import { aplicarZoom, cameraInicial, enquadrar, girar, precisaEnquadrar } from '../nucleo/camera.js'

const store = useProjetoStore()
const canvas = ref(null)
const cam = ref(cameraInicial())
let cena = null
let arraste = null

/** Redesenha com a câmera atual. */
const render = () => cena?.aplicarCamera(cam.value)

/** Começa a girar a vista ao apertar o botão esquerdo no fundo. */
function aoApertar(ev) {
  if (ev.button !== 0) return
  arraste = { x: ev.clientX, y: ev.clientY, cam: cam.value }
  ev.currentTarget.setPointerCapture(ev.pointerId)
}

/** Gira enquanto arrasta. */
function aoMover(ev) {
  if (!arraste) return
  cam.value = girar(arraste.cam, ev.clientX - arraste.x, ev.clientY - arraste.y)
  render()
}

/** Zoom pela roda: um clique por evento de roda, proporcional no trackpad. */
function aoRolar(ev) {
  ev.preventDefault()
  cam.value = aplicarZoom(cam.value, -ev.deltaY / 120)
  render()
}

/** Volta ao enquadramento das peças. */
function enquadrarAgora() {
  cam.value = enquadrar(cam.value, store.pecas)
  render()
}

watch(() => store.pecas, (pecas) => {
  cena?.desenhar(pecas)
  if (precisaEnquadrar(cam.value, pecas)) cam.value = enquadrar(cam.value, pecas)
  render()
})

onMounted(() => {
  cena = criarCena(canvas.value)
  cena.desenhar(store.pecas)
  cam.value = enquadrar(cam.value, store.pecas)
  render()
  window.addEventListener('resize', render)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', render)
  cena?.destruir()
})
</script>

<template>
  <main class="montador">
    <canvas
      ref="canvas"
      class="montador__cena"
      aria-label="Vista 3D do móvel"
      @pointerdown="aoApertar"
      @pointermove="aoMover"
      @pointerup="arraste = null"
      @wheel="aoRolar"
    />
    <div class="montador__barra">
      <button type="button" class="montador__botao" @click="enquadrarAgora">
        Zoom {{ Math.round(cam.zoom * 100) }}% · enquadrar
      </button>
    </div>
  </main>
</template>

<style scoped>
.montador {
  position: fixed;
  inset: 0;
  background: var(--color-bg);
}
.montador__cena {
  width: 100%;
  height: 100%;
  display: block;
  cursor: grab;
  touch-action: none;
}
.montador__cena:active {
  cursor: grabbing;
}
.montador__barra {
  position: absolute;
  top: var(--montador-espaco);
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: var(--montador-espaco);
  padding: calc(var(--montador-espaco) / 2);
  background: var(--color-surface);
  border-radius: var(--radius);
}
.montador__botao {
  font: inherit;
  color: var(--color-text);
  background: transparent;
  border: 1px solid var(--color-muted);
  border-radius: var(--radius);
  padding: 6px 12px;
  cursor: pointer;
  transition: background var(--transition), transform var(--transition), border-color var(--transition);
}
.montador__botao:hover {
  background: var(--color-bg);
  border-color: var(--color-text);
  transform: translateY(-1px);
}
.montador__botao:active {
  transform: scale(0.97);
}
.montador__botao:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  .montador__botao {
    transition: none;
  }
}
</style>
