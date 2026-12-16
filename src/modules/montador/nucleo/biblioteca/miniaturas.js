// Miniaturas da biblioteca: cada modelo é fotografado uma vez, de 3/4, num canvas fora da tela, e guardado
// como imagem. Um renderer só para todas as fotos; sem WebGL (teste, navegador antigo) não há miniatura.
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { MODELOS } from './modelos.js'
import { mapaDeReflexo } from './materiais.js'

const TAMANHO = 256
const fotos = new Map()
let estudio = null

/** Renderer, cena e luzes das fotos (criados na primeira miniatura). */
function abrirEstudio() {
  if (estudio !== null) return estudio
  try {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = TAMANHO
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true })
    renderer.toneMapping = THREE.NeutralToneMapping
    const cena = new THREE.Scene()
    const reflexo = mapaDeReflexo(renderer, RoomEnvironment)
    const sol = new THREE.DirectionalLight(0xffffff, 1.2)
    sol.position.set(3000, 6000, 4000)
    cena.add(new THREE.HemisphereLight(0xffffff, 0x9a958c, 0.8), sol)
    estudio = { renderer, cena, canvas, reflexo, copias: new Map() }
  } catch {
    estudio = false
  }
  return estudio
}

/** Foto do item (data URL), ou '' quando não dá para desenhar. Do teto, a câmera fica quase na altura do item. */
export function miniatura(el, deCima = true) {
  const chave = `${deCima}|${JSON.stringify(el)}`
  if (fotos.has(chave)) return fotos.get(chave)
  const e = MODELOS[el.ap] && abrirEstudio()
  if (!e) return ''
  const g = MODELOS[el.ap](el)
  // o reflexo da cena principal é do outro renderer: aqui cada material usa uma cópia com o reflexo do estúdio
  g.traverse((o) => {
    if (!o.isMesh) return
    if (!e.copias.has(o.material)) e.copias.set(o.material, Object.assign(o.material.clone(), { envMap: e.reflexo }))
    o.material = e.copias.get(o.material)
  })
  e.cena.add(g)
  const esfera = new THREE.Box3().setFromObject(g).getBoundingSphere(new THREE.Sphere())
  const cam = new THREE.PerspectiveCamera(30, 1, 1, 1e5)
  const dir = deCima ? new THREE.Vector3(0.75, 0.55, 1) : new THREE.Vector3(0.7, 0.15, 1)
  cam.position.copy(esfera.center).add(dir.normalize().multiplyScalar(esfera.radius / Math.sin(THREE.MathUtils.degToRad(14.5))))
  cam.lookAt(esfera.center)
  e.renderer.render(e.cena, cam)
  e.cena.remove(g)
  g.traverse((o) => o.geometry?.dispose())
  const url = e.canvas.toDataURL('image/png')
  fotos.set(chave, url)
  if (fotos.size > 300) fotos.delete(fotos.keys().next().value)
  return url
}
