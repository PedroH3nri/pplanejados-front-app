// Cena three.js do montador: desenha as peças e o chão e aplica a câmera do núcleo.
// Fica fora dos componentes Vue para poder ser trocada ou testada à parte.
import * as THREE from 'three'
import { direcao } from './camera.js'

/** Lê uma cor dos tokens de tema (nada de cor solta no código). */
function token(nome) {
  return getComputedStyle(document.documentElement).getPropertyValue(nome).trim() || '#888888'
}

/** Cria a cena num canvas e devolve funções para desenhar, mover a câmera e liberar memória. */
export function criarCena(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  const cena = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 100000)
  cena.add(new THREE.HemisphereLight(0xffffff, 0x666666, 2.2))
  const sol = new THREE.DirectionalLight(0xffffff, 1.2)
  sol.position.set(3000, 6000, 4000)
  cena.add(sol)
  const chao = new THREE.GridHelper(40000, 400, token('--montador-grade-forte'), token('--montador-grade'))
  cena.add(chao)
  const pecasGrupo = new THREE.Group()
  cena.add(pecasGrupo)
  const guiaGrupo = new THREE.Group()
  cena.add(guiaGrupo)
  const paredesGrupo = new THREE.Group()
  cena.add(paredesGrupo)
  const raio = new THREE.Raycaster()
  let selecionados = new Set()
  let ultimaCam = null

  const abertura = new Map()
  let animando = false
  const semMovimento = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  /** Troca as peças desenhadas pelas informadas (em mm, no ambiente); abertas diz se a porta/gaveta está aberta e destaque pinta a peça com a cor de seleção. */
  function desenhar(pecas, abertas = () => false, destaque = () => false) {
    limparGrupo(pecasGrupo)
    const mat = new THREE.MeshStandardMaterial({ color: token('--montador-peca'), roughness: 0.8, side: THREE.DoubleSide })
    const matSel = new THREE.MeshStandardMaterial({ color: token('--montador-selecao'), roughness: 0.6, side: THREE.DoubleSide })
    const matVidro = new THREE.MeshStandardMaterial({ color: token('--montador-vidro'), roughness: 0.1, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    const linha = new THREE.LineBasicMaterial({ color: token('--montador-aresta') })
    const porCor = new Map()
    const matCor = (cor) => porCor.get(cor) || porCor.set(cor, new THREE.MeshStandardMaterial({ color: cor, roughness: 0.75, side: THREE.DoubleSide })).get(cor)
    for (const p of pecas) {
      const centro = [(p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2, (p.z0 + p.z1) / 2]
      const geo = p.solidos ? geometriaSolida(p.solidos, centro) : new THREE.BoxGeometry(Math.max(0.5, p.x1 - p.x0), Math.max(0.5, p.y1 - p.y0), Math.max(0.5, p.z1 - p.z0))
      const vidro = p.folha === 'vidro' || p.folha === 'espelho' || p.miolo === 'vidro'
      const malha = new THREE.Mesh(geo, selecionados.has(p.el) || destaque(p) ? matSel : vidro ? matVidro : p.cor ? matCor(p.cor) : mat)
      malha.userData = { id: p.id, el: p.el, movel: p.movel, porta: p.porta, gaveta: p.gaveta, semDob: p.semDob, abre: p.abre, centro }
      malha.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), linha))
      if (p.abre) {
        const chave = `${p.el}/${p.id}`, alvo = abertas(p) ? 1 : 0
        const atual = abertura.get(chave) ?? { t: alvo, alvo }
        abertura.set(chave, { t: semMovimento ? alvo : atual.t, alvo })
      }
      posicionar(malha)
      pecasGrupo.add(malha)
    }
    if (!animando && [...abertura.values()].some((a) => a.t !== a.alvo)) animar(performance.now())
  }

  /** Coloca a peça no lugar, girando no pivô ou deslizando conforme a abertura atual. */
  function posicionar(malha) {
    const { centro, abre, el, id } = malha.userData
    const c = new THREE.Vector3(...centro)
    const t = abre ? abertura.get(`${el}/${id}`)?.t ?? 0 : 0
    if (!abre || !t) return malha.position.copy(c)
    if (abre.tipo === 'desliza') return malha.position.copy(c.add(new THREE.Vector3(...abre.d).multiplyScalar(t)))
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...abre.eixo).normalize(), THREE.MathUtils.degToRad(abre.ang * t))
    const pivo = new THREE.Vector3(...abre.p)
    malha.quaternion.copy(q)
    malha.position.copy(c.sub(pivo).applyQuaternion(q).add(pivo))
  }

  /** Anima portas e gavetas até o estado pedido (~180 ms). */
  function animar(antes) {
    animando = true
    requestAnimationFrame((agora) => {
      const passo = (agora - antes) / 180
      let falta = false
      for (const a of abertura.values()) {
        if (a.t === a.alvo) continue
        a.t = a.alvo > a.t ? Math.min(a.alvo, a.t + passo) : Math.max(a.alvo, a.t - passo)
        falta ||= a.t !== a.alvo
      }
      pecasGrupo.children.forEach(posicionar)
      if (ultimaCam) aplicarCamera(ultimaCam)
      if (falta) animar(agora)
      else animando = false
    })
  }

  /** Marca os elementos selecionados (cor de seleção dos tokens). */
  function selecionar(ids) {
    selecionados = new Set(ids)
  }

  /** Elemento e peça sob o ponteiro, ou null no fundo vazio. */
  function pegar(clientX, clientY) {
    const r = canvas.getBoundingClientRect()
    raio.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), camera)
    const hit = raio.intersectObjects(pecasGrupo.children, false)[0]
    return hit ? hit.object.userData : null
  }

  /** Quantos pixels da tela anda 1 mm em cada eixo (x, y, z), para arrastar na guia. */
  function eixosTela() {
    const r = canvas.getBoundingClientRect()
    const base = new THREE.Vector3(0, 0, 0).project(camera)
    return ['x', 'y', 'z'].map((k) => {
      const v = new THREE.Vector3(k === 'x' ? 1000 : 0, k === 'y' ? 1000 : 0, k === 'z' ? 1000 : 0).project(camera)
      return [((v.x - base.x) * r.width) / 2 / 1000, (-(v.y - base.y) * r.height) / 2 / 1000]
    })
  }

  /** Mostra uma linha-guia tracejada entre dois pontos (ou nenhuma, com null). */
  function guia(a, b) {
    limparGrupo(guiaGrupo)
    if (a && b) {
      const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...a), new THREE.Vector3(...b)])
      const l = new THREE.Line(geo, new THREE.LineDashedMaterial({ color: token('--montador-guia'), dashSize: 30, gapSize: 20 }))
      l.computeLineDistances()
      guiaGrupo.add(l)
    }
    if (ultimaCam) aplicarCamera(ultimaCam)
  }

  /** Paredes e piso do ambiente (null tira). As paredes entre a câmera e o ambiente somem (corte de maquete). */
  function paredes(amb) {
    limparGrupo(paredesGrupo)
    chao.visible = !amb
    if (amb) {
      const { L, P, A } = amb, t = 60
      const matParede = new THREE.MeshStandardMaterial({ color: token('--montador-parede'), roughness: 0.95, side: THREE.DoubleSide })
      const linha = new THREE.LineBasicMaterial({ color: token('--montador-aresta') })
      const caixas = [
        ['fundo', -t, L, 0, A, -t, 0, (d) => d[2] > 0],
        ['esquerda', -t, 0, 0, A, 0, P, (d) => d[0] > 0],
        ['frente', 0, L + t, 0, A, P, P + t, (d) => d[2] < 0],
        ['direita', L, L + t, 0, A, -t, P, (d) => d[0] < 0],
        ['piso', -t, L + t, -t, 0, -t, P + t, () => true],
      ]
      for (const [nome, x0, x1, y0, y1, z0, z1, ve] of caixas) {
        const geo = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0)
        const malha = new THREE.Mesh(geo, nome === 'piso' ? new THREE.MeshStandardMaterial({ color: token('--montador-piso'), roughness: 1 }) : matParede)
        malha.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
        malha.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), linha))
        malha.userData = { ve }
        paredesGrupo.add(malha)
      }
    }
    if (ultimaCam) aplicarCamera(ultimaCam)
  }

  /** Posiciona a câmera ortográfica pela órbita e pelo zoom e redesenha. */
  function aplicarCamera(cam) {
    ultimaCam = cam
    const { width, height } = canvas.getBoundingClientRect()
    renderer.setSize(width, height, false)
    const meia = cam.raio / cam.zoom, asp = width / Math.max(1, height)
    Object.assign(camera, { left: -meia * Math.max(1, asp), right: meia * Math.max(1, asp), top: meia / Math.min(1, asp), bottom: -meia / Math.min(1, asp) })
    camera.updateProjectionMatrix()
    const d = direcao(cam), dist = cam.raio * 10
    for (const m of paredesGrupo.children) m.visible = m.userData.ve(d)
    camera.position.set(cam.centro[0] + d[0] * dist, cam.centro[1] + d[1] * dist, cam.centro[2] + d[2] * dist)
    camera.lookAt(...cam.centro)
    renderer.render(cena, camera)
  }

  /** Foto da vista atual em JPEG (fundo do tema, no máximo 1200 px de largura) para o orçamento. */
  function foto() {
    renderer.render(cena, camera)
    const origem = renderer.domElement, k = Math.min(1, 1200 / origem.width)
    const tela = document.createElement('canvas')
    tela.width = Math.round(origem.width * k)
    tela.height = Math.round(origem.height * k)
    const ctx = tela.getContext('2d')
    ctx.fillStyle = token('--color-bg')
    ctx.fillRect(0, 0, tela.width, tela.height)
    ctx.drawImage(origem, 0, 0, tela.width, tela.height)
    return tela.toDataURL('image/jpeg', 0.85)
  }

  /** Libera geometrias, materiais e o contexto WebGL. */
  function destruir() {
    limparGrupo(pecasGrupo)
    limparGrupo(paredesGrupo)
    renderer.dispose()
  }

  return { desenhar, aplicarCamera, destruir, foto, selecionar, pegar, eixosTela, guia, paredes }
}

/** Malha de faces (polígonos convexos em leque) centrada no meio da peça. */
function geometriaSolida(solidos, centro) {
  const v = []
  for (const sol of solidos) for (const f of sol) {
    for (let k = 1; k < f.length - 1; k++) for (const q of [f[0], f[k], f[k + 1]]) v.push(q[0] - centro[0], q[1] - centro[1], q[2] - centro[2])
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
  geo.computeVertexNormals()
  return geo
}

/** Remove os filhos de um grupo liberando a memória da placa de vídeo. */
function limparGrupo(grupo) {
  for (const m of [...grupo.children]) {
    m.traverse((o) => {
      o.geometry?.dispose()
      o.material?.dispose()
    })
    grupo.remove(m)
  }
}
