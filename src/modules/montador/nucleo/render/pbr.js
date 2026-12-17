// PROTÓTIPO (não vai para PR): chapas do render com mapas PBR (cor, relevo e rugosidade) do Poly Haven, CC0.
import * as THREE from 'three'

const CONJUNTOS = { madeira: { nome: 'ash_veneer', tam: 1000, grao: 'u' }, marcado: { nome: 'oak_veneer_01', tam: 1830, grao: 'v' }, liso: { nome: 'ash_veneer', tam: 1000, grao: 'u' } }
/** Cor média do mapa de cor do ash_veneer, em linear: a cor do catálogo dividida por ela tinge a lâmina. */
const MEDIAS = { ash_veneer: new THREE.Color().setRGB(0.674, 0.581, 0.49, THREE.SRGBColorSpace), oak_veneer_01: new THREE.Color().setRGB(0.632, 0.494, 0.343, THREE.SRGBColorSpace) }
const carregador = new THREE.TextureLoader()
const cache = new Map()

/** Textura do conjunto, repetida e no espaço de cor certo. */
function mapa(nome, tipo, cor) {
  const k = `${nome}/${tipo}`
  if (!cache.has(k)) {
    const t = carregador.load(`/pbr/${nome}_${tipo}.jpg`)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.colorSpace = cor ? THREE.SRGBColorSpace : THREE.NoColorSpace
    t.anisotropy = 8
    cache.set(k, t)
  }
  return cache.get(k)
}

/** UV em milímetros reais: cada face usa os dois eixos dela, com o veio no eixo mais comprido da peça. */
function uvEmMm(geo, tam, grao, compridoY) {
  const g = geo.clone()
  const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i)), nz = Math.abs(nor.getZ(i))
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
    let a, b // b = eixo do veio
    if (nz >= nx && nz >= ny) [a, b] = compridoY ? [x, y] : [y, x]
    else if (nx >= ny) [a, b] = compridoY ? [z, y] : [y, z]
    else [a, b] = [z, x]
    const [u, v] = grao === 'v' ? [a, b] : [b, a]
    uv.setXY(i, u / tam + 0.37, v / tam + 0.11)
  }
  return g
}

/** Conjunto PBR para a cor da chapa: madeira clara, escura ou chapa lisa. */
function conjuntoDa(cor) {
  const c = new THREE.Color(cor)
  const hsl = c.getHSL({})
  if (hsl.s < 0.12) return 'liso'
  return window.__pbrVeio === 'marcado' ? 'marcado' : 'madeira'
}

/** Troca o material das chapas da cópia do render por um PBR com a cor da textura do catálogo. */
export function aplicarPbr(grupo) {
  const mats = new Map()
  grupo.traverse((o) => {
    if (!o.isMesh || !o.userData?.cor || o.material?.transparent || o.material?.metalness > 0.1) return
    const cor = o.userData.cor
    const conj = CONJUNTOS[conjuntoDa(cor)]
    const box = new THREE.Box3().setFromBufferAttribute(o.geometry.attributes.position)
    const s = box.getSize(new THREE.Vector3())
    o.geometry = uvEmMm(o.geometry, conj.tam, conj.grao, s.y >= Math.max(s.x, s.z) * 0.6)
    const k = `${cor}`
    if (!mats.has(k)) {
      const liso = conjuntoDa(cor) === 'liso'
      const m = new THREE.MeshPhysicalMaterial({
        color: liso ? new THREE.Color(cor) : (() => { const c = new THREE.Color(cor), m = MEDIAS[conj.nome]; return c.setRGB(c.r / m.r, c.g / m.g, c.b / m.b) })(),
        map: liso ? null : mapa(conj.nome, 'diff', true),
        normalMap: mapa(conj.nome, 'nor_gl'),
        normalScale: new THREE.Vector2(liso ? 0.25 : 0.6, liso ? 0.25 : 0.6),
        roughnessMap: mapa(conj.nome, 'rough'),
        roughness: liso ? 0.55 : 0.7,
        clearcoat: 0.25,
        clearcoatRoughness: 0.45,
        side: THREE.DoubleSide,
      })
      mats.set(k, m)
    }
    o.material = mats.get(k)
  })
}
