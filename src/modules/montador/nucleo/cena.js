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

  /** Troca as peças desenhadas pelas peças informadas (em mm, já no ambiente). */
  function desenhar(pecas) {
    limparGrupo(pecasGrupo)
    const mat = new THREE.MeshStandardMaterial({ color: token('--montador-peca'), roughness: 0.8 })
    const linha = new THREE.LineBasicMaterial({ color: token('--montador-aresta') })
    for (const p of pecas) {
      const geo = new THREE.BoxGeometry(p.x1 - p.x0, p.y1 - p.y0, p.z1 - p.z0)
      const malha = new THREE.Mesh(geo, mat)
      malha.position.set((p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2, (p.z0 + p.z1) / 2)
      malha.userData = { id: p.id, el: p.el }
      malha.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), linha))
      pecasGrupo.add(malha)
    }
  }

  /** Posiciona a câmera ortográfica pela órbita e pelo zoom e redesenha. */
  function aplicarCamera(cam) {
    const { width, height } = canvas.getBoundingClientRect()
    renderer.setSize(width, height, false)
    const meia = cam.raio / cam.zoom, asp = width / Math.max(1, height)
    Object.assign(camera, { left: -meia * Math.max(1, asp), right: meia * Math.max(1, asp), top: meia / Math.min(1, asp), bottom: -meia / Math.min(1, asp) })
    camera.updateProjectionMatrix()
    const d = direcao(cam), dist = cam.raio * 10
    camera.position.set(cam.centro[0] + d[0] * dist, cam.centro[1] + d[1] * dist, cam.centro[2] + d[2] * dist)
    camera.lookAt(...cam.centro)
    renderer.render(cena, camera)
  }

  /** Libera geometrias, materiais e o contexto WebGL. */
  function destruir() {
    limparGrupo(pecasGrupo)
    renderer.dispose()
  }

  return { desenhar, aplicarCamera, destruir }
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
