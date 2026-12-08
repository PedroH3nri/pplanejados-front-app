import * as THREE from 'three'
import { USDZExporter } from 'three/examples/jsm/exporters/USDZExporter.js'
import { geometria } from './exportacao.js'

// AR na obra com o three.js que o montador já usa (sem dependência nova). O móvel entra em escala
// 1:1: Android com WebXR (Chrome) posiciona no chão com hit-test; iPhone abre o Quick Look com o
// USDZ gerado aqui. Nada de IA: o que aparece é o modelo das malhas, com as medidas do projeto.

/** Grupo three.js com uma malha por cor, igual ao GLB do back. */
export function grupoAR(ms) {
  const grupo = new THREE.Group()
  grupo.name = 'movel'
  for (const m of ms) {
    const { pos, nor, idx } = geometria(m.caixas)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
    g.setIndex(idx)
    const [r, gr, b, a] = m.cor
    const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(r, gr, b, THREE.SRGBColorSpace), roughness: 0.7, transparent: a < 1, opacity: a, side: THREE.DoubleSide })
    mat.name = m.nome
    const malha = new THREE.Mesh(g, mat)
    malha.name = m.nome
    grupo.add(malha)
  }
  return grupo
}

/** Libera geometrias e materiais do grupo. */
function descartar(grupo) {
  grupo.traverse((o) => {
    o.geometry?.dispose()
    o.material?.dispose()
  })
}

/** Arquivo USDZ (iPhone e iPad, Quick Look) das malhas. */
export async function usdzAR(ms) {
  const cena = new THREE.Scene()
  const grupo = grupoAR(ms)
  cena.add(grupo)
  try {
    return await new USDZExporter().parseAsync(cena, { quickLookCompatible: true })
  } finally {
    descartar(grupo)
  }
}

/** Diz se o navegador abre AR com WebXR (Android com Chrome e serviços de AR). */
export async function temWebXR() {
  try {
    return Boolean(navigator.xr && (await navigator.xr.isSessionSupported('immersive-ar')))
  } catch {
    return false
  }
}

/** Diz se o aparelho abre o Quick Look da Apple (iPhone e iPad com Safari). */
export function temQuickLook() {
  const a = document.createElement('a')
  return Boolean(a.relList?.supports?.('ar'))
}

/**
 * Abre a AR com WebXR: um anel marca o chão encontrado, tocar na tela põe o móvel ali em 1:1 e tocar
 * de novo muda o lugar. `sobreposicao` é o elemento HTML que fica por cima (botões e avisos).
 */
export async function abrirWebXR(ms, { sobreposicao, aoMudar = () => {}, aoSair = () => {} }) {
  const sessao = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['hit-test'], optionalFeatures: ['dom-overlay'], domOverlay: { root: sobreposicao } })
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(window.devicePixelRatio)
  renderer.setSize(window.innerWidth, window.innerHeight)
  renderer.xr.enabled = true
  renderer.xr.setReferenceSpaceType('local')
  const cena = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.01, 40)
  cena.add(new THREE.HemisphereLight(0xffffff, 0xbbbbbb, 2.5))
  const sol = new THREE.DirectionalLight(0xffffff, 1.2)
  sol.position.set(1, 3, 2)
  cena.add(sol)
  const anel = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.15, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial())
  anel.matrixAutoUpdate = false
  anel.visible = false
  cena.add(anel)
  const movel = grupoAR(ms)
  movel.visible = false
  cena.add(movel)

  const espacoVisao = await sessao.requestReferenceSpace('viewer')
  const fonte = await sessao.requestHitTestSource({ space: espacoVisao })
  const estado = { chao: false, colocado: false }
  sessao.addEventListener('select', () => {
    if (!anel.visible) return
    movel.position.setFromMatrixPosition(anel.matrix)
    const olhar = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld)
    movel.rotation.set(0, Math.atan2(olhar.x - movel.position.x, olhar.z - movel.position.z), 0)
    movel.visible = true
    estado.colocado = true
    aoMudar({ ...estado })
  })
  await renderer.xr.setSession(sessao)
  renderer.setAnimationLoop((_, quadro) => {
    if (quadro) {
      const achou = quadro.getHitTestResults(fonte)[0]
      const pose = achou?.getPose(renderer.xr.getReferenceSpace())
      anel.visible = Boolean(pose)
      if (pose) anel.matrix.fromArray(pose.transform.matrix)
      if (Boolean(pose) !== estado.chao) {
        estado.chao = Boolean(pose)
        aoMudar({ ...estado })
      }
    }
    renderer.render(cena, camera)
  })
  sessao.addEventListener('end', () => {
    renderer.setAnimationLoop(null)
    fonte.cancel()
    descartar(movel)
    anel.geometry.dispose()
    anel.material.dispose()
    renderer.dispose()
    aoSair()
  })
  return () => sessao.end()
}

/** Reduz a foto da câmera para no máximo 1600 px (JPEG), para caber no orçamento. */
export async function reduzirFoto(arquivo, lado = 1600) {
  if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(arquivo.type)) throw new Error('Escolha uma foto (JPG ou PNG).')
  const img = await createImageBitmap(arquivo)
  const k = Math.min(1, lado / Math.max(img.width, img.height))
  const tela = document.createElement('canvas')
  tela.width = Math.round(img.width * k)
  tela.height = Math.round(img.height * k)
  tela.getContext('2d').drawImage(img, 0, 0, tela.width, tela.height)
  img.close?.()
  for (const q of [0.85, 0.7, 0.55]) {
    const url = tela.toDataURL('image/jpeg', q)
    if (url.length <= 2_000_000) return url
  }
  throw new Error('Foto grande demais mesmo reduzida.')
}
