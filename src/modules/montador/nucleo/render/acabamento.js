// Acabamento do render: quina levemente arredondada (pega luz, como a fita de borda), veio diferente em cada
// peça, tampo com desenho de pedra, piso com paginação e parede com cor de tinta. Só na cópia do render.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { PEDRAS } from '../catalogo.js'
import { PISOS } from './opcoes.js'
import { sorteio } from './sorteio.js'

const RAIO = 1.2
const TINTA = '#f4f3f1'

/** Tipo do desenho da pedra pelo nome do cadastro. */
export function desenhoDaPedra(nome = '') {
  if (/m[áa]rmore|carrara|calacat/i.test(nome)) return 'veio'
  return /granito/i.test(nome) ? 'granito' : 'quartzo'
}

/** Ruído suave que se repete na borda (malha de n por n), de 0 a 1. */
function ruido(n, semente) {
  const v = Array.from({ length: n * n }, (_, i) => sorteio(`${i}`, semente))
  const suave = (t) => t * t * (3 - 2 * t)
  return (x, y) => {
    const fx = x * n, fy = y * n, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = suave(fx - x0), ty = suave(fy - y0)
    const p = (i, j) => v[(((j % n) + n) % n) * n + (((i % n) + n) % n)]
    return (p(x0, y0) * (1 - tx) + p(x0 + 1, y0) * tx) * (1 - ty) + (p(x0, y0 + 1) * (1 - tx) + p(x0 + 1, y0 + 1) * tx) * ty
  }
}

/** Mapa de cor desenhado ponto a ponto: tom(u, v) devolve quanto clareia ou escurece a cor base. */
function desenhar(base, lado, tom) {
  const tela = document.createElement('canvas')
  tela.width = tela.height = lado
  const ctx = tela.getContext('2d'), img = ctx.createImageData(lado, lado)
  const c = [1, 3, 5].map((i) => parseInt(base.slice(i, i + 2), 16))
  for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) {
    const k = tom(x / lado, y / lado), i = (y * lado + x) * 4
    for (let j = 0; j < 3; j++) img.data[i + j] = c[j] * k[j % k.length]
    img.data[i + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
  const t = new THREE.CanvasTexture(tela)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Mapa da pedra: veios finos (mármore), grãos (granito) ou grão quase invisível (quartzo). */
function mapaDaPedra(base, desenho) {
  const a = ruido(4, 1), b = ruido(9, 2), c = ruido(24, 3), d = ruido(128, 4), e = ruido(256, 5)
  if (desenho === 'granito') return desenhar(base, 512, (u, v) => [0.86 + (d(u, v) - 0.5) * 0.5 + (e(u, v) - 0.5) * 0.6 + (c(u, v) - 0.5) * 0.12 + 0.1])
  if (desenho === 'quartzo') return desenhar(base, 512, (u, v) => [0.975 + (e(u, v) - 0.5) * 0.05 + (b(u, v) - 0.5) * 0.02])
  return desenhar(base, 1024, (u, v) => {
    const onda = (k, forca) => Math.pow(1 - Math.abs(Math.sin(Math.PI * (k * (u + v) + forca * (a(u, v) * 1.2 + b(u, v) * 0.5 + c(u, v) * 0.12)))), 14)
    const veio = onda(2, 2.2) * 0.3 * a(v, u) + onda(1, 3.4) * 0.34 * b(u, v)
    const nuvem = (a(u, v) - 0.5) * 0.05
    return [1 + nuvem - veio, 1 + nuvem - veio * 0.97, 1 + nuvem - veio * 0.92]
  })
}

/** Mapa do porcelanato: quatro placas de 900 mm com junta fina e nuances leves. */
function mapaDoPorcelanato() {
  const a = ruido(5, 11), b = ruido(17, 12), c = ruido(60, 13)
  return desenhar('#dcdad5', 1024, (u, v) => {
    const du = Math.abs(((u * 2) % 1) - 0.5), dv = Math.abs(((v * 2) % 1) - 0.5)
    if (Math.max(du, dv) > 0.498) return [0.66]
    const placa = (sorteio(`${Math.floor(u * 2)}${Math.floor(v * 2)}`, 7) - 0.5) * 0.035
    return [0.985 + placa + (a(u, v) - 0.5) * 0.07 + (b(u, v) - 0.5) * 0.045 + (c(u, v) - 0.5) * 0.02]
  })
}

/** UV do plano do piso ou da pedra em mm, pela face (x-z em cima, x-y ou z-y de lado), já na posição do cômodo. */
export function uvPlano(o, tam) {
  const g = o.geometry.clone(), pos = g.attributes.position, nor = g.attributes.normal
  const uv = new THREE.Float32BufferAttribute(new Float32Array(pos.count * 2), 2)
  const p = new THREE.Vector3(), n = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld)
    n.fromBufferAttribute(nor, i).transformDirection(o.matrixWorld)
    const [x, y, z] = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)]
    const [a, b] = y >= x && y >= z ? [p.x, p.z] : x >= z ? [p.z, p.y] : [p.x, p.y]
    uv.setXY(i, a / tam, b / tam)
  }
  g.setAttribute('uv', uv)
  return g
}

/**
 * Prepara o acabamento da cópia do render: arredondar() troca as caixas antes dos mapas PBR (o UV sai da
 * geometria nova) e vestir() põe pedra, piso e tinta. liberar() solta o que foi criado.
 */
export function criarAcabamento({ base = '/render/pbr' } = {}) {
  const criados = new Set(), guardados = new Map()
  const guardar = (chave, criar) => {
    if (!guardados.has(chave)) guardados.set(chave, criar())
    return guardados.get(chave)
  }
  const novo = (x) => (criados.add(x), x)

  /** Caixa de quina viva vira caixa com quina de 1,2 mm, que pega um fio de luz na borda. */
  function arredondar(grupo) {
    grupo.traverse((o) => {
      const par = o.geometry?.parameters
      if (!o.isMesh || o.geometry.type !== 'BoxGeometry' || !o.userData.el || !par?.width || o.material?.transparent) return
      const lados = [par.width, par.height, par.depth], menor = Math.min(...lados)
      if (menor < 5) return
      o.geometry = guardar(lados.join('|'), () => novo(new RoundedBoxGeometry(...lados, 1, Math.min(RAIO, menor / 4))))
    })
  }

  /** Material da pedra do tampo pela cor do cadastro. */
  function pedra(cor) {
    const nome = PEDRAS.find((p) => p.base === cor)?.nome
    return guardar(`pedra|${cor}`, () => {
      const desenho = desenhoDaPedra(nome)
      return novo(new THREE.MeshPhysicalMaterial({ map: novo(mapaDaPedra(cor, desenho)), roughness: desenho === 'quartzo' ? 0.28 : 0.16, clearcoat: 0.4, clearcoatRoughness: 0.12, side: THREE.DoubleSide }))
    })
  }

  /** Material do piso escolhido; o de madeira espera os mapas. */
  function materialDoPiso(qual) {
    return guardar(`piso|${qual}`, async () => {
      if (qual !== 'madeira') return novo(new THREE.MeshPhysicalMaterial({ map: novo(mapaDoPorcelanato()), roughness: 0.22 }))
      const l = new THREE.TextureLoader()
      const [map, normalMap, roughnessMap] = await Promise.all(['diff', 'nor_gl', 'rough'].map((t) => l.loadAsync(`${base}/laminate_floor_02_${t}.jpg`)))
      map.colorSpace = THREE.SRGBColorSpace
      for (const t of [map, normalMap, roughnessMap]) {
        t.wrapS = t.wrapT = THREE.RepeatWrapping
        t.anisotropy = 8
        novo(t)
      }
      return novo(new THREE.MeshPhysicalMaterial({ map, normalMap, roughnessMap, roughness: 0.8, color: new THREE.Color(1.25, 1.2, 1.12) }))
    })
  }

  const tinta = novo(new THREE.MeshStandardMaterial({ color: TINTA, roughness: 0.92, side: THREE.DoubleSide }))

  /** Pedra nos tampos e tinta nas paredes sem cor escolhida. */
  function vestir(grupo, paredes) {
    const cores = new Set(PEDRAS.map((p) => p.base))
    grupo.updateMatrixWorld(true)
    grupo.traverse((o) => {
      if (!o.isMesh || !o.userData.cor || !cores.has(o.userData.cor) || o.userData.tex) return
      o.geometry = novo(uvPlano(o, 1600))
      o.material = pedra(o.userData.cor)
    })
    for (const m of paredes.children) if (m.isMesh && m.userData.semTinta) m.material = tinta
  }

  /** Troca o piso do cômodo. */
  async function trocarPiso(paredes, qual) {
    // sem os mapas (rede), o piso de madeira cai no porcelanato: o render não pode ficar esperando
    const mat = await materialDoPiso(qual).catch(() => materialDoPiso('porcelanato'))
    for (const m of paredes.children) {
      if (!m.userData.piso) continue
      m.geometry = guardar(`uv|${qual}`, () => novo(uvPlano(m, PISOS[qual].tam)))
      m.material = mat
    }
  }

  /** Solta geometrias, mapas e materiais criados aqui. */
  function liberar() {
    for (const x of criados) x.dispose()
  }

  return { arredondar, vestir, trocarPiso, liberar }
}
