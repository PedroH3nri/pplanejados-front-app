// Modo render do montador: imagem com cara de foto do ambiente, feita no navegador (GPU de quem usa; a VPS só
// guarda a imagem). Usa o mesmo renderer da cena (as texturas e o reflexo são dele), com câmera em perspectiva
// e órbita própria. Prévia = 3D com sombra e reflexo; "Renderizar" = path tracing progressivo
// (three-gpu-pathtracer, MIT) e limpeza do granulado no fim (limpeza.js). Mexer na câmera para o render e volta à prévia.
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { WebGLPathTracer } from 'three-gpu-pathtracer'
import { criarAcabamento } from './acabamento.js'
import { escolherLuzPelaImportancia } from './amostragem.js'
import { ceuComSol, vistaDaJanela, criarLuzes } from './luzes.js'
import { exposicaoDaCena, usarCurvaDaFoto } from './exposicao.js'
import { criarLimpeza } from './limpeza.js'
import { criarPbr } from './pbr.js'
import { material } from '../biblioteca/materiais.js'
import { paredes as paredesDaPlanta } from '../planta.js'
import { contornoDoTeto, LUZES, QUALIDADES, vistaInicial } from './opcoes.js'

// Imagem em alta (decisão do Pedro, 17/12): 2 pixels por ponto da tela, até 3.200 px de largura.
const ESCALA = 2
const MAX_LARGURA = 3200
const ESCURO = [0, 0, 0]

/**
 * Polimento do render: vidro e peças transparentes não fazem nem recebem sombra, não escrevem profundidade
 * (não "cortam" o que está atrás) e refletem menos o estúdio; o resto faz e recebe sombra.
 */
function polirMateriais(grupo) {
  const polidos = new Map()
  grupo.traverse((o) => {
    if (!o.isMesh) return
    const m = o.material
    if (!m?.transparent) {
      o.castShadow = true
      o.receiveShadow = true
      return
    }
    o.castShadow = false
    o.receiveShadow = false
    o.renderOrder = 1
    if (!polidos.has(m)) {
      const c = m.clone()
      c.depthWrite = false
      c.envMapIntensity = 0.35
      polidos.set(m, c)
    }
    o.material = polidos.get(m)
  })
}

/**
 * Teto do cômodo, só no render (Pedro, 17/12): fecha a caixa para a luz entrar só pelas janelas e a foto de dentro
 * não mostrar o céu. Entra com as paredes: aparece com a câmera abaixo dele e some quando ela olha de cima.
 */
function fecharComTeto(copia, contorno, peDireito) {
  if (!contorno) return false
  const forma = new THREE.Shape(contorno.map(([x, z]) => new THREE.Vector2(x, z)))
  const geo = new THREE.ExtrudeGeometry(forma, { depth: 60, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, peDireito + 60, 0)
  const teto = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.95 }))
  teto.userData = { veDe: (p) => p[1] < peDireito }
  copia.paredes.add(teto)
  copia.grupo.updateMatrixWorld(true)
  return true
}

const EIXO = { x: 0, y: 1, z: 2 }

/** Faces no mesmo plano (camadas.js polimentoDeFaces): encolhe a peça pelo lado da face, só na cópia do render. */
function afastarFaces(grupo, faces) {
  if (!faces.size) return
  grupo.traverse((o) => {
    const ajustes = o.isMesh && o.userData?.el && faces.get(`${o.userData.el}/${o.userData.id}`)
    const par = o.geometry?.parameters
    if (!ajustes || !par?.width || Math.abs(o.quaternion.w) < 0.9999) return // porta aberta (girada) fica como está
    const tam = [par.width, par.height, par.depth]
    for (const { lado, mm } of ajustes) {
      const i = EIXO[lado[0]], eixo = lado[0], len = tam[i] * o.scale[eixo]
      if (len <= mm * 2) continue
      o.scale[eixo] *= (len - mm) / len
      o.position[eixo] += lado[1] === '0' ? mm / 2 : -mm / 2
    }
  })
  grupo.updateMatrixWorld(true)
}

/**
 * Abre o estúdio no canvas do montador. copia = cena.copiaParaRender(); aoMudar recebe o estado
 * ({ fase: 'previa' | 'renderizando' | 'pronto', amostras, alvo, ms }) a cada quadro de render.
 */
export function abrirEstudio(renderer, canvas, copia, { peDireito = 2700, ambiente = null, piso = 'porcelanato', faces = new Map(), aoMudar = () => {}, aoMexer = () => {} } = {}) {
  const cena = new THREE.Scene()
  const contorno = contornoDoTeto(ambiente)
  fecharComTeto(copia, contorno, peDireito)
  cena.add(copia.grupo)
  const camera = new THREE.PerspectiveCamera(48, 1, 30, 80000)
  const orbita = new OrbitControls(camera, canvas)
  orbita.enableDamping = true
  orbita.maxPolarAngle = Math.PI * 0.6
  orbita.screenSpacePanning = false
  orbita.zoomToCursor = true
  orbita.minDistance = 50

  const sol = new THREE.DirectionalLight()
  sol.castShadow = true
  sol.shadow.mapSize.set(2048, 2048)
  sol.shadow.radius = 4
  sol.shadow.bias = -0.0004 // sem "acne" de sombra (listras) nas faces que recebem a própria sombra
  sol.shadow.normalBias = 6
  const centro = copia.caixa.getCenter(new THREE.Vector3())
  const tam = Math.max(4000, copia.caixa.getSize(new THREE.Vector3()).length())
  Object.assign(sol.shadow.camera, { left: -tam, right: tam, top: tam, bottom: -tam, near: 100, far: tam * 5 })
  sol.target.position.copy(centro)
  const hemi = new THREE.HemisphereLight(0xdfe9ff, 0x8a7a66, 0.35)
  cena.add(sol, sol.target, hemi)
  // luzes da foto: só entram na cena durante o path tracing (a prévia segue leve, com sol e reflexo)
  const luzes = criarLuzes({ copia: copia.grupo, contorno, planta: ambiente?.planta, paredes: ambiente?.planta ? paredesDaPlanta(ambiente.planta.cantos) : [], peDireito })
  polirMateriais(copia.grupo)
  afastarFaces(copia.grupo, faces)
  // chapas com veio, relevo e brilho de verdade (mapas PBR); o path tracing espera os mapas carregarem
  const pbr = criarPbr()
  const acabamento = criarAcabamento()
  acabamento.arredondar(copia.grupo)
  acabamento.vestir(copia.grupo, copia.paredes)
  let mapasProntos = Promise.all([pbr.aplicar(copia.grupo), acabamento.trocarPiso(copia.paredes, piso)])
  mapasProntos.then(() => vivo && fase === 'previa' && previa())

  const antes = { tone: renderer.toneMapping, exp: renderer.toneMappingExposure, sombra: renderer.shadowMap.enabled, tipo: renderer.shadowMap.type, ratio: renderer.getPixelRatio(), luz: material('luz').emissiveIntensity }
  usarCurvaDaFoto()
  renderer.toneMapping = THREE.CustomToneMapping // as cores do catálogo saem como são, sem o contraste de filme
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.setPixelRatio(1)
  const pm = new THREE.PMREMGenerator(renderer)
  const sala = pm.fromScene(new RoomEnvironment(), 0.04).texture
  pm.dispose()

  const pt = new WebGLPathTracer(renderer)
  escolherLuzPelaImportancia(pt._pathTracer.material)
  pt.tiles.set(2, 2)
  pt.renderDelay = 0
  pt.fadeDuration = 0
  pt.minSamples = 1
  pt.bounces = 8
  pt.filterGlossyFactor = 0.5 // sem os pontinhos brilhantes (fireflies) no tecido e no vidro
  const limpeza = criarLimpeza(renderer)

  let luz = 'dia', fase = 'previa', alvo = QUALIDADES.boa.n, inicio = 0, meio = 0, medir = 2, exposicao = 1, ceuAtual = null, fundoAtual = null, quadro = 0, vivo = true

  /** Só some a parede que fica entre a câmera e o cômodo (câmera do lado de fora dela); com a câmera dentro, todas aparecem. */
  function paredesPelaCamera() {
    const p = camera.position.toArray(), d = camera.position.clone().sub(orbita.target).normalize().toArray()
    for (const m of copia.paredes.children) m.visible = m.userData.veDe ? m.userData.veDe(p) : m.userData.ve ? m.userData.ve(d) : true
  }

  const teclas = new Set()
  const ANDAR = { w: [0, 1], arrowup: [0, 1], s: [0, -1], arrowdown: [0, -1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0] }
  // (Pedro, 16/12) Q gira para a esquerda e E para a direita; Shift sobe e Ctrl desce
  const SUBIR = { shift: 1, pageup: 1, control: -1, pagedown: -1 }
  const GIRAR = { q: 1, e: -1 }
  let ultimo = 0

  /** Guarda as teclas de andar, girar, subir e descer; fora de campos de texto, e sem atalhos do sistema (Cmd, Ctrl + outra tecla). */
  function aoTeclar(ev) {
    const k = ev.key.toLowerCase()
    if (!(k in ANDAR || k in SUBIR || k in GIRAR) || ev.target.closest?.('input, select, textarea')) return
    if (ev.type === 'keyup') return teclas.delete(k)
    if (ev.metaKey || (ev.ctrlKey && k !== 'control') || ev.altKey) return
    ev.preventDefault()
    // (Pedro, 17/12) durante o render nada mexe na câmera: só o botão Parar interrompe
    if (fase === 'renderizando') return
    if (!teclas.size) { ultimo = performance.now(); if (fase !== 'previa') parar(); aoMexer() }
    teclas.add(k)
  }
  const soltarTudo = () => teclas.clear()
  window.addEventListener('keydown', aoTeclar)
  window.addEventListener('keyup', aoTeclar)
  window.addEventListener('blur', soltarTudo)

  /** Anda com a câmera e o ponto para onde ela olha juntos, no plano do piso (1,5 m/s), sobe e desce, e gira em volta da câmera (90°/s). */
  function andar(agora) {
    const dt = Math.min(0.1, (agora - ultimo) / 1000)
    ultimo = agora
    if (!teclas.size || !dt) return false
    let f = 0, l = 0, y = 0, g = 0
    for (const k of teclas) {
      if (ANDAR[k]) { l += ANDAR[k][0]; f += ANDAR[k][1] }
      if (SUBIR[k]) y += SUBIR[k]
      if (GIRAR[k]) g += GIRAR[k]
    }
    if (g) {
      const olhar = orbita.target.clone().sub(camera.position).applyAxisAngle(new THREE.Vector3(0, 1, 0), g * (Math.PI / 2) * dt)
      orbita.target.copy(camera.position).add(olhar)
    }
    const frente = orbita.target.clone().sub(camera.position).setY(0)
    if (frente.lengthSq() < 1) frente.set(0, 0, -1)
    frente.normalize()
    const lado = new THREE.Vector3(-frente.z, 0, frente.x)
    const passo = 1500 * dt
    const mov = frente.multiplyScalar(f * passo).add(lado.multiplyScalar(l * passo))
    mov.y = y * passo * 0.6
    const novoY = THREE.MathUtils.clamp(camera.position.y + mov.y, 200, 20000)
    mov.y = novoY - camera.position.y
    camera.position.add(mov)
    orbita.target.add(mov)
    return true
  }

  /** Câmera na altura dos olhos (1,60 m), olhando para a frente, para andar dentro do cômodo. */
  function alturaDosOlhos() {
    if (fase === 'renderizando') return
    const frente = orbita.target.clone().sub(camera.position).setY(0)
    if (frente.lengthSq() < 1) frente.set(0, 0, -1)
    frente.normalize()
    const dentro = camera.position.clone()
    if (!copia.caixa.containsPoint(dentro.setY(centro.y))) dentro.copy(centro).sub(frente.clone().multiplyScalar(Math.min(1200, tam / 6)))
    camera.position.set(dentro.x, 1600, dentro.z)
    orbita.target.copy(camera.position).add(frente.multiplyScalar(1000)).setY(1450)
    orbita.update()
    parar()
  }

  /** Resolução do desenho: o dobro do tamanho da tela, no máximo 3.200 px de largura. */
  function ajustar() {
    const { width, height } = canvas.getBoundingClientRect()
    const k = Math.min(ESCALA, MAX_LARGURA / Math.max(1, width))
    renderer.setSize(Math.round(width * k), Math.round(height * k), false)
    camera.aspect = width / Math.max(1, height)
    camera.updateProjectionMatrix()
  }

  /** Prévia: o 3D de sempre, com sombra e reflexo. */
  function previa() {
    renderer.toneMappingExposure = 1
    paredesPelaCamera()
    cena.environment = sala
    cena.environmentIntensity = luz === 'noite' ? 0.12 : 0.55
    cena.background = new THREE.Color(luz === 'noite' ? 0x1a1e27 : 0xdfe6ee)
    renderer.setRenderTarget(null)
    renderer.render(cena, camera)
  }

  /** Muda a luz (dia, fim de tarde, noite); para o render, se estiver rodando. */
  function definirLuz(nome) {
    if (fase === 'renderizando') return
    luz = LUZES[nome] ? nome : 'dia'
    const L = LUZES[luz]
    sol.color.set(L.sol[0])
    sol.intensity = L.sol[1] / 3
    sol.position.copy(centro).add(new THREE.Vector3(...L.sol[2]))
    material('luz').emissiveIntensity = 1.5 + L.lampada * 5
    luzes.regular(L)
    hemi.intensity = luz === 'noite' ? 0.05 : 0.35
    parar()
  }

  /** Troca o piso do cômodo na foto; para o render pronto e volta à prévia. */
  function definirPiso(nome) {
    if (fase === 'renderizando') return
    mapasProntos = mapasProntos.then(() => acabamento.trocarPiso(copia.paredes, nome)).then(() => vivo && fase !== 'renderizando' && parar())
  }

  /** Leva a câmera para a vista ({ pos, alvo }). */
  function irPara(v) {
    if (fase === 'renderizando') return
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
    if (fase === 'pronto') mostrarFoto()
    else previa()
    return c.toDataURL('image/jpeg', 0.8)
  }

  /** Vista atual da câmera, para guardar. */
  const vistaAtual = () => ({ pos: camera.position.toArray().map(Math.round), alvo: orbita.target.toArray().map(Math.round) })

  /** Começa o path tracing na câmera atual com as amostras da qualidade (depois dos mapas PBR). */
  async function renderizar(qualidade = 'boa') {
    await mapasProntos
    if (!vivo || fase === 'renderizando') return
    paredesPelaCamera()
    ceuAtual?.dispose()
    const { ceu: [alto, horizonte, chao], sol: solDaLuz } = LUZES[luz]
    // cômodo com janela: a claridade do céu entra pela placa de luz do vão e o céu guarda só o sol
    ceuAtual = ceuComSol(luzes.temJanela ? { alto: ESCURO, horizonte: ESCURO, chao: ESCURO, sol: solDaLuz } : { alto, horizonte, chao, sol: solDaLuz })
    fundoAtual?.dispose()
    fundoAtual = contorno ? vistaDaJanela(LUZES[luz]) : null
    Object.assign(cena, { environment: ceuAtual, background: fundoAtual || ceuAtual, environmentIntensity: 1 })
    sol.visible = false
    luzes.mostrarAros(camera.position.y < peDireito)
    cena.add(luzes.grupo)
    pt.setScene(cena, camera)
    cena.remove(luzes.grupo)
    sol.visible = true
    alvo = QUALIDADES[qualidade]?.n ?? QUALIDADES.boa.n
    meio = 0
    medir = 2
    fase = 'renderizando'
    teclas.clear()
    orbita.enabled = false
    inicio = performance.now()
    aoMudar({ fase, amostras: 0, alvo, ms: 0 })
  }

  /** Para o render e volta à prévia. */
  function parar() {
    const era = fase
    fase = 'previa'
    orbita.enabled = true
    previa()
    if (era !== 'previa') aoMudar({ fase, amostras: 0, alvo, ms: 0 })
  }

  /** Troca a qualidade no meio do render (vale para o alvo de amostras). */
  const definirQualidade = (q) => { alvo = QUALIDADES[q]?.n ?? alvo }

  /** Mede a claridade da foto numa malha de pontos e acerta a exposição para o cômodo. */
  function medirLuz() {
    const { width: w, height: h } = pt.target, linhas = 24, faixa = new Float32Array(w * 4), pontos = []
    for (let i = 0; i < linhas; i++) {
      renderer.readRenderTargetPixels(pt.target, 0, Math.floor(((i + 0.5) / linhas) * h), w, 1, faixa)
      for (let x = 0; x < w; x += 8) pontos.push(...faixa.subarray(x * 4, x * 4 + 4))
    }
    exposicao = exposicaoDaCena(pontos, LUZES[luz].exp)
    renderer.toneMappingExposure = exposicao
  }

  /** Põe na tela a foto pronta, na exposição dela (a prévia usa outra). */
  function mostrarFoto() {
    renderer.toneMappingExposure = exposicao
    limpeza.mostrar()
  }

  /** Um quadro: avança o render ou a órbita. */
  function passo() {
    if (!vivo) return
    quadro = requestAnimationFrame(passo)
    if (fase === 'renderizando') {
      pt.renderSample()
      const n = Math.floor(pt.samples), ms = performance.now() - inicio
      // com 2, 8, 32... amostras a medida já é boa; no fim ela é refeita com a imagem inteira
      if (n >= medir || n >= alvo) {
        medirLuz()
        medir = n * 4
      }
      if (n >= alvo) {
        fase = 'pronto'
        orbita.enabled = true
        cena.add(luzes.grupo)
        limpeza.limpar(pt.target, n, cena, camera)
        cena.remove(luzes.grupo)
        mostrarFoto()
      } else if (!meio && n >= alvo / 2) {
        meio = n
        limpeza.meio(pt.target, n)
      }
      aoMudar({ fase, amostras: Math.min(n, alvo), alvo, ms })
    } else if ((andar(performance.now()) | orbita.update()) && fase === 'previa') previa()
  }

  /** Imagem pronta (ou a prévia) como Blob; redesenha no mesmo instante, porque o canvas não guarda o quadro. */
  function imagem(tipo = 'image/jpeg', q = 0.9) {
    if (fase === 'pronto') mostrarFoto()
    else previa()
    return new Promise((ok) => canvas.toBlob(ok, tipo, q))
  }

  orbita.addEventListener('start', () => {
    if (fase !== 'previa') parar()
    aoMexer()
  })
  orbita.addEventListener('change', () => fase === 'previa' && previa())
  // durante o render a imagem só estica na tela; refazer o tamanho pararia o render
  const observador = new ResizeObserver(() => { if (fase === 'renderizando') return; ajustar(); if (fase === 'previa') previa(); else parar() })
  observador.observe(canvas)

  /** Fecha o estúdio e devolve o renderer como estava. */
  function fechar() {
    vivo = false
    cancelAnimationFrame(quadro)
    window.removeEventListener('keydown', aoTeclar)
    window.removeEventListener('keyup', aoTeclar)
    window.removeEventListener('blur', soltarTudo)
    observador.disconnect()
    orbita.dispose()
    pt.dispose()
    limpeza.liberar()
    sala.dispose()
    ceuAtual?.dispose()
    fundoAtual?.dispose()
    cena.remove(copia.grupo)
    pbr.liberar(copia.grupo)
    acabamento.liberar()
    luzes.liberar()
    renderer.toneMapping = antes.tone
    renderer.toneMappingExposure = antes.exp
    renderer.shadowMap.enabled = antes.sombra
    renderer.shadowMap.type = antes.tipo
    renderer.setPixelRatio(antes.ratio)
    material('luz').emissiveIntensity = antes.luz
  }

  ajustar()
  definirLuz('dia')
  irPara(vistaInicial(copia.caixa, copia.cam, contorno))
  passo()
  return { irPara, alturaDosOlhos, vistaAtual, miniDaVista, definirLuz, definirPiso, definirQualidade, renderizar, parar, imagem, fechar, previa }
}
