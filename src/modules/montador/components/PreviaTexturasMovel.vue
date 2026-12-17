<script setup>
// Prévia do modal "Texturas do móvel": as peças selecionadas em 3D, com as texturas do rascunho.
// A parte em foco fica cheia e o resto apagado; clicar numa peça escolhe a parte dela. Arrastar gira.
// Sem WebGL (teste, navegador antigo) a prévia some e o modal segue funcionando pela lista.
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps({
  pecas: { type: Array, required: true },
  cores: { type: Object, required: true },
  foco: { type: String, default: '' },
  vista: { type: String, default: '3d' },
  frente: { type: Array, default: () => [0, 0, 1] },
})
const emit = defineEmits(['escolher', 'passar'])
const caixa = ref(null)
const semWebgl = ref(false)
let renderer = null, cena = null, camera = null, orbita = null, observador = null, malhas = []
const mira = new THREE.Raycaster()

/** Redesenha a cena (só quando algo muda). */
const desenhar = () => renderer?.render(cena, camera)

/** Cor e transparência de cada peça pela parte dela e pelo foco. */
function pintar() {
  for (const m of malhas) {
    const { parte, corFixa } = m.userData
    m.material.color.set(parte ? props.cores[parte] || '#cfcfcc' : corFixa || '#9a9a9a')
    const apagada = !!props.foco && parte !== props.foco
    m.material.opacity = apagada ? 0.22 : 1
    m.material.transparent = apagada
    m.material.depthWrite = !apagada
  }
  desenhar()
}

/** Câmera de 3/4 ou de frente, enquadrando o móvel inteiro. */
function enquadrar() {
  const box = new THREE.Box3()
  for (const m of malhas) box.expandByObject(m)
  if (box.isEmpty()) return
  const centro = box.getCenter(new THREE.Vector3()), raio = box.getSize(new THREE.Vector3()).length() / 2
  const f = new THREE.Vector3(...props.frente).normalize()
  const dir = props.vista === 'frente' ? f : f.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 5).add(new THREE.Vector3(0, 0.45, 0)).normalize()
  const dist = raio / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.08
  camera.position.copy(centro).add(dir.multiplyScalar(dist))
  camera.near = dist / 50
  camera.far = dist * 6
  camera.updateProjectionMatrix()
  orbita.target.copy(centro)
  orbita.update()
  desenhar()
}

/** Monta uma caixa por peça, na posição do ambiente. */
function montar() {
  for (const m of malhas) { cena.remove(m); m.geometry.dispose(); m.material.dispose() }
  malhas = props.pecas.map((p) => {
    const geo = new THREE.BoxGeometry(Math.max(1, p.x1 - p.x0), Math.max(1, p.y1 - p.y0), Math.max(1, p.z1 - p.z0))
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.75 }))
    m.position.set((p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2, (p.z0 + p.z1) / 2)
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18 })))
    m.userData = { parte: p.parte, corFixa: p.cor }
    cena.add(m)
    return m
  })
  pintar()
  enquadrar()
}

/** Ajusta o desenho ao tamanho da caixa. */
function ajustar() {
  const { clientWidth: w, clientHeight: h } = caixa.value
  if (!w || !h) return
  renderer.setSize(w, h)
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  desenhar()
}

/** Parte da peça sob o ponteiro. */
function parteNoPonteiro(ev) {
  const r = renderer.domElement.getBoundingClientRect()
  mira.setFromCamera(new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1), camera)
  return mira.intersectObjects(malhas, false).find((i) => i.object.userData.parte)?.object.userData.parte || ''
}
let apertou = null
const aoApertar = (ev) => (apertou = [ev.clientX, ev.clientY])
/** Clique sem arrastar escolhe a parte; arrastar só gira. */
function aoSoltar(ev) {
  if (apertou && Math.hypot(ev.clientX - apertou[0], ev.clientY - apertou[1]) < 4) {
    const parte = parteNoPonteiro(ev)
    if (parte) emit('escolher', parte)
  }
  apertou = null
}
const aoPassar = (ev) => !apertou && emit('passar', parteNoPonteiro(ev))
const aoSair = () => emit('passar', '')

onMounted(() => {
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  } catch {
    semWebgl.value = true
    return
  }
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
  renderer.toneMapping = THREE.NeutralToneMapping
  caixa.value.appendChild(renderer.domElement)
  cena = new THREE.Scene()
  const sol = new THREE.DirectionalLight(0xffffff, 1.6)
  sol.position.set(3000, 6000, 5000)
  cena.add(new THREE.HemisphereLight(0xffffff, 0x8f8a80, 1.4), sol)
  camera = new THREE.PerspectiveCamera(35, 1, 10, 100000)
  orbita = new OrbitControls(camera, renderer.domElement)
  orbita.enablePan = false
  orbita.addEventListener('change', desenhar)
  renderer.domElement.addEventListener('pointerdown', aoApertar)
  renderer.domElement.addEventListener('pointerup', aoSoltar)
  renderer.domElement.addEventListener('pointermove', aoPassar)
  renderer.domElement.addEventListener('pointerleave', aoSair)
  observador = new ResizeObserver(ajustar)
  observador.observe(caixa.value)
  ajustar()
  montar()
})
onBeforeUnmount(() => {
  observador?.disconnect()
  orbita?.dispose()
  for (const m of malhas) { m.geometry.dispose(); m.material.dispose() }
  renderer?.dispose()
  renderer?.domElement.remove()
})
watch(() => [props.cores, props.foco], () => renderer && pintar(), { deep: true })
watch(() => props.vista, () => renderer && enquadrar())
</script>

<template>
  <div ref="caixa" class="pvt" :class="{ 'pvt--sem': semWebgl }">
    <p v-if="semWebgl" class="m-nota">A prévia em 3D precisa de WebGL. Escolha pela lista ao lado.</p>
  </div>
</template>

<style scoped>
.pvt {
  position: absolute;
  inset: 0;
  cursor: grab;
}
.pvt:active {
  cursor: grabbing;
}
.pvt--sem {
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: default;
}
</style>
