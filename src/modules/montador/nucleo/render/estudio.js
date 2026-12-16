// Modo render do montador: imagem com cara de foto do ambiente, feita no navegador (GPU de quem usa; a VPS só
// guarda a imagem). Usa o mesmo renderer da cena (as texturas e o reflexo são dele), com câmera em perspectiva
// e órbita própria. Prévia = 3D com sombra e reflexo; "Renderizar" = path tracing progressivo
// (three-gpu-pathtracer, MIT) e filtro de ruído no fim. Mexer na câmera para o render e volta à prévia.
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'
import { DenoiseMaterial, WebGLPathTracer } from 'three-gpu-pathtracer'
import { material } from '../biblioteca/materiais.js'
import { LUZES, QUALIDADES, vistaInicial } from './opcoes.js'

const MAX_LARGURA = 1600

/** Céu em gradiente (equiretangular) que ilumina pelas aberturas no path tracer. */
function ceu([alto, kAlto, baixo, kBaixo]) {
  const w = 256, h = 128, d = new Float32Array(w * h * 4)
  for (let y = 0; y < h; y++) {
    const t = y / (h - 1), c = t < 0.5 ? baixo.map((v) => v * kBaixo) : alto.map((v, i) => (v + (i < 2 ? 0.3 : 0) * (t - 0.5)) * kAlto)
    for (let x = 0; x < w; x++) d.set([c[0], c[1], c[2], 1], (y * w + x) * 4)
  }
  const tx = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.FloatType)
  tx.mapping = THREE.EquirectangularReflectionMapping
  tx.needsUpdate = true
  return tx
}

/**
 * Abre o estúdio no canvas do montador. copia = cena.copiaParaRender(); aoMudar recebe o estado
 * ({ fase: 'previa' | 'renderizando' | 'pronto', amostras, alvo, ms }) a cada quadro de render.
 */
export function abrirEstudio(renderer, canvas, copia, { peDireito = 2700, aoMudar = () => {}, aoMexer = () => {} } = {}) {
  const cena = new THREE.Scene()
  cena.add(copia.grupo)
  const camera = new THREE.PerspectiveCamera(48, 1, 10, 80000)
  const orbita = new OrbitControls(camera, canvas)
  orbita.enableDamping = true
  orbita.maxPolarAngle = Math.PI * 0.6

  const sol = new THREE.DirectionalLight()
  sol.castShadow = true
  sol.shadow.mapSize.set(2048, 2048)
  sol.shadow.radius = 6
  const centro = copia.caixa.getCenter(new THREE.Vector3())
  const tam = Math.max(4000, copia.caixa.getSize(new THREE.Vector3()).length())
  Object.assign(sol.shadow.camera, { left: -tam, right: tam, top: tam, bottom: -tam, near: 100, far: tam * 5 })
  sol.target.position.copy(centro)
  const hemi = new THREE.HemisphereLight(0xdfe9ff, 0x8a7a66, 0.35)
  const teto = new THREE.RectAreaLight(0xffe2b8, 0, Math.max(800, copia.caixa.max.x - copia.caixa.min.x) * 0.6, Math.max(600, copia.caixa.max.z - copia.caixa.min.z) * 0.6)
  teto.position.set(centro.x, peDireito - 5, centro.z)
  teto.lookAt(centro.x, 0, centro.z)
  cena.add(sol, sol.target, hemi, teto)
  for (const m of copia.grupo.children) m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true } })

  const antes = { tone: renderer.toneMapping, exp: renderer.toneMappingExposure, sombra: renderer.shadowMap.enabled, tipo: renderer.shadowMap.type, ratio: renderer.getPixelRatio(), luz: material('luz').emissiveIntensity }
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.VSMShadowMap
  renderer.setPixelRatio(1)
  const pm = new THREE.PMREMGenerator(renderer)
  const sala = pm.fromScene(new RoomEnvironment(), 0.04).texture
  pm.dispose()

  const pt = new WebGLPathTracer(renderer)
  pt.tiles.set(2, 2)
  pt.renderDelay = 0
  pt.fadeDuration = 0
  pt.minSamples = 1
  pt.bounces = 6
  const filtro = new FullScreenQuad(new DenoiseMaterial({ sigma: 3.5, kSigma: 1, threshold: 0.05 }))

  let luz = 'dia', fase = 'previa', alvo = QUALIDADES.boa.n, inicio = 0, ceuAtual = null, quadro = 0, vivo = true

  /** Paredes entre a câmera e o centro somem (a mesma regra do montador). */
  function paredesPelaCamera() {
    const d = camera.position.clone().sub(orbita.target).normalize().toArray()
    for (const m of copia.paredes.children) m.visible = m.userData.ve ? m.userData.ve(d) : true
  }

  /** Resolução do desenho: o tamanho da tela no máximo 1.600 px de largura. */
  function ajustar() {
    const { width, height } = canvas.getBoundingClientRect()
    const k = Math.min(1, MAX_LARGURA / Math.max(1, width))
    renderer.setSize(Math.round(width * k), Math.round(height * k), false)
    camera.aspect = width / Math.max(1, height)
    camera.updateProjectionMatrix()
  }

  /** Prévia: o 3D de sempre, com sombra e reflexo. */
  function previa() {
    paredesPelaCamera()
    cena.environment = sala
    cena.environmentIntensity = luz === 'noite' ? 0.12 : 0.55
    cena.background = new THREE.Color(luz === 'noite' ? 0x1a1e27 : 0xdfe6ee)
    renderer.setRenderTarget(null)
    renderer.render(cena, camera)
  }

  /** Muda a luz (dia, fim de tarde, noite); para o render, se estiver rodando. */
  function definirLuz(nome) {
    luz = LUZES[nome] ? nome : 'dia'
    const L = LUZES[luz]
    sol.color.set(L.sol[0])
    sol.intensity = L.sol[1]
    sol.position.copy(centro).add(new THREE.Vector3(...L.sol[2]))
    material('luz').emissiveIntensity = L.luz
    teto.intensity = L.teto
    hemi.intensity = luz === 'noite' ? 0.05 : 0.35
    renderer.toneMappingExposure = L.exp
    parar()
  }

  /** Leva a câmera para a vista ({ pos, alvo }). */
  function irPara(v) {
    camera.position.set(...v.pos)
    orbita.target.set(...v.alvo)
    orbita.update()
    parar()
  }

  /** Foto pequena (JPEG) da prévia numa vista, sem mexer na câmera de quem está escolhendo. */
  function miniDaVista(v, w = 240, h = 150) {
    const pos = camera.position.clone(), alvoAntes = orbita.target.clone()
    camera.position.set(...v.pos)
    camera.lookAt(...v.alvo)
    previa()
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    c.getContext('2d').drawImage(canvas, 0, 0, w, h)
    camera.position.copy(pos)
    orbita.target.copy(alvoAntes)
    camera.lookAt(alvoAntes)
    if (fase === 'pronto') filtro.render(renderer)
    else previa()
    return c.toDataURL('image/jpeg', 0.8)
  }

  /** Vista atual da câmera, para guardar. */
  const vistaAtual = () => ({ pos: camera.position.toArray().map(Math.round), alvo: orbita.target.toArray().map(Math.round) })

  /** Começa o path tracing na câmera atual com as amostras da qualidade. */
  function renderizar(qualidade = 'boa') {
    paredesPelaCamera()
    ceuAtual?.dispose()
    ceuAtual = ceu(LUZES[luz].ceu)
    Object.assign(cena, { environment: ceuAtual, background: ceuAtual, environmentIntensity: 1 })
    pt.setScene(cena, camera)
    alvo = QUALIDADES[qualidade]?.n ?? QUALIDADES.boa.n
    fase = 'renderizando'
    inicio = performance.now()
    aoMudar({ fase, amostras: 0, alvo, ms: 0 })
  }

  /** Para o render e volta à prévia. */
  function parar() {
    const era = fase
    fase = 'previa'
    previa()
    if (era !== 'previa') aoMudar({ fase, amostras: 0, alvo, ms: 0 })
  }

  /** Troca a qualidade no meio do render (vale para o alvo de amostras). */
  const definirQualidade = (q) => { alvo = QUALIDADES[q]?.n ?? alvo }

  /** Um quadro: avança o render ou a órbita. */
  function passo() {
    if (!vivo) return
    quadro = requestAnimationFrame(passo)
    if (fase === 'renderizando') {
      pt.renderSample()
      const n = Math.floor(pt.samples), ms = performance.now() - inicio
      if (n >= alvo) {
        fase = 'pronto'
        filtro.material.map = pt.target.texture
        renderer.setRenderTarget(null)
        filtro.render(renderer)
      }
      aoMudar({ fase, amostras: Math.min(n, alvo), alvo, ms })
    } else if (orbita.update() && fase === 'previa') previa()
  }

  /** Imagem pronta (ou a prévia) como Blob; redesenha no mesmo instante, porque o canvas não guarda o quadro. */
  function imagem(tipo = 'image/jpeg', q = 0.9) {
    if (fase === 'pronto') {
      renderer.setRenderTarget(null)
      filtro.render(renderer)
    } else previa()
    return new Promise((ok) => canvas.toBlob(ok, tipo, q))
  }

  orbita.addEventListener('start', () => {
    if (fase !== 'previa') parar()
    aoMexer()
  })
  orbita.addEventListener('change', () => fase === 'previa' && previa())
  const observador = new ResizeObserver(() => { ajustar(); if (fase === 'previa') previa(); else parar() })
  observador.observe(canvas)

  /** Fecha o estúdio e devolve o renderer como estava. */
  function fechar() {
    vivo = false
    cancelAnimationFrame(quadro)
    observador.disconnect()
    orbita.dispose()
    pt.dispose()
    filtro.dispose()
    filtro.material.dispose()
    sala.dispose()
    ceuAtual?.dispose()
    cena.remove(copia.grupo)
    renderer.toneMapping = antes.tone
    renderer.toneMappingExposure = antes.exp
    renderer.shadowMap.enabled = antes.sombra
    renderer.shadowMap.type = antes.tipo
    renderer.setPixelRatio(antes.ratio)
    material('luz').emissiveIntensity = antes.luz
  }

  ajustar()
  definirLuz('dia')
  irPara(vistaInicial(copia.caixa, copia.cam))
  passo()
  return { irPara, vistaAtual, miniDaVista, definirLuz, definirQualidade, renderizar, parar, imagem, fechar, previa }
}
