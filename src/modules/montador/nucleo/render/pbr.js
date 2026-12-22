// Chapas do render com mapas PBR (cor, relevo e rugosidade) do Poly Haven, CC0 (aprovado pelo Pedro em 17/12).
// Vale na cópia do render e, com material mais leve, no 3D de trabalho; a produção e o preço seguem com a cor do catálogo.
// A cor do catálogo tinge o mapa de cor; cada madeira escolhe nos Cadastros a lâmina fina ou o veio marcado.
import * as THREE from 'three'
import { TEXTURAS_PADRAO } from '../catalogo.js'
import { sorteio } from './sorteio.js'

/** Mapas em public/render/pbr: tamanho real que o mapa cobre (mm), eixo do veio na imagem e cor média do mapa. */
export const CONJUNTOS = {
  fina: { nome: 'ash_veneer', tam: 1000, grao: 'u', media: [0.674, 0.581, 0.49] },
  marcada: { nome: 'oak_veneer_01', tam: 1830, grao: 'v', media: [0.632, 0.494, 0.343] },
}

/** Conjunto da textura da peça: madeira pela lâmina, lisa só com relevo e brilho, o resto fica como está. */
export function conjuntoDaTextura(texId, lista = TEXTURAS_PADRAO) {
  const t = lista.find((x) => x.id === (texId || 'padrao'))
  if (!t || t.metal) return null
  if (t.tipo === 'madeira') return t.lamina === 'marcada' ? 'marcada' : 'fina'
  return t.tipo === 'liso' ? 'liso' : null
}

/**
 * UV em milímetros reais: cada face usa os dois eixos dela, com o veio no eixo mais comprido da peça
 * (em pé: o veio sobe; deitada: corre na largura). Devolve uma geometria nova.
 * desvio = de que ponto da lâmina a peça foi cortada (0 a 1 em cada eixo).
 */
export function uvEmMm(geo, tam, grao, desvio = [0.37, 0.11]) {
  const g = geo.clone()
  const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv
  if (!pos || !nor || !uv) return g
  const box = new THREE.Box3().setFromBufferAttribute(pos)
  const s = box.getSize(new THREE.Vector3())
  const emPe = s.y >= Math.max(s.x, s.z) * 0.6
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i)), nz = Math.abs(nor.getZ(i))
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
    let a, b // b = eixo do veio
    if (nz >= nx && nz >= ny) [a, b] = emPe ? [x, y] : [y, x]
    else if (nx >= ny) [a, b] = emPe ? [z, y] : [y, z]
    else [a, b] = s.x >= s.z ? [z, x] : [x, z]
    const [u, v] = grao === 'v' ? [a, b] : [b, a]
    uv.setXY(i, u / tam + desvio[0], v / tam + desvio[1])
  }
  uv.needsUpdate = true
  return g
}

/** Cor do material: a do catálogo dividida pela média do mapa, para o mapa tingido dar a cor da chapa. */
export function corTingida(cor, media) {
  const c = new THREE.Color(cor)
  const m = new THREE.Color().setRGB(...media, THREE.SRGBColorSpace)
  return c.setRGB(Math.min(4, c.r / m.r), Math.min(4, c.g / m.g), Math.min(4, c.b / m.b))
}

/** Pixel neutro no lugar de um mapa que não carregou (cor média, relevo plano, rugosidade média). */
function neutro(t, tipo) {
  const tela = document.createElement('canvas')
  tela.width = tela.height = 1
  const ctx = tela.getContext('2d')
  ctx.fillStyle = tipo === 'nor_gl' ? 'rgb(128,128,255)' : tipo === 'rough' ? 'rgb(180,180,180)' : 'rgb(172,148,125)'
  ctx.fillRect(0, 0, 1, 1)
  t.image = tela
  t.needsUpdate = true
}

/**
 * Prepara os mapas e devolve uma função que troca os materiais e uma promessa de "tudo carregado".
 * Com trabalho = true os materiais saem sem o verniz, que custa caro a cada quadro (3D de todo dia).
 */
export function criarPbr({ base = '/render/pbr', trabalho = false } = {}) {
  const carregador = new THREE.TextureLoader()
  const mapas = new Map()
  const carregando = []
  const mapa = (nome, tipo, cor) => {
    const k = `${nome}/${tipo}`
    if (!mapas.has(k)) {
      let t
      // sem o arquivo (rede, cache), o mapa vira um pixel neutro: o render segue com a cor lisa, nunca preto
      carregando.push(new Promise((ok) => { t = carregador.load(`${base}/${nome}_${tipo}.jpg`, ok, undefined, () => ok(neutro(t, tipo))) }))
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.colorSpace = cor ? THREE.SRGBColorSpace : THREE.NoColorSpace
      t.anisotropy = 8
      mapas.set(k, t)
    }
    return mapas.get(k)
  }
  const materiais = new Map()

  /** Material PBR da peça (um por cor e conjunto). */
  function material(cor, qual) {
    const k = `${cor}|${qual}`
    if (materiais.has(k)) return materiais.get(k)
    const liso = qual === 'liso'
    const c = CONJUNTOS[liso ? 'fina' : qual]
    const opcoes = {
      color: liso ? new THREE.Color(cor) : corTingida(cor, c.media),
      map: liso ? null : mapa(c.nome, 'diff', true),
      normalMap: mapa(c.nome, 'nor_gl'),
      normalScale: new THREE.Vector2(liso ? 0.25 : 0.6, liso ? 0.25 : 0.6),
      roughnessMap: mapa(c.nome, 'rough'),
      roughness: liso ? 0.55 : 0.7,
      side: THREE.DoubleSide,
    }
    const m = trabalho ? new THREE.MeshStandardMaterial(opcoes) : new THREE.MeshPhysicalMaterial({ ...opcoes, clearcoat: 0.25, clearcoatRoughness: 0.45 })
    materiais.set(k, m)
    return m
  }

  /**
   * Troca o material das chapas da cópia do render (peças com cor do catálogo, sem vidro nem metal) quando
   * os mapas chegam; até lá a prévia segue com a cor lisa (mapa sem imagem sairia preto).
   */
  function aplicar(grupo) {
    const trocas = []
    grupo.traverse((o) => {
      const { cor, tex } = o.userData || {}
      if (!o.isMesh || !cor || o.material?.transparent || o.material?.metalness > 0.1) return
      const qual = conjuntoDaTextura(tex)
      if (!qual) return
      const c = CONJUNTOS[qual === 'liso' ? 'fina' : qual]
      // cada peça sai de um ponto da chapa: sem isso todas as portas repetem o mesmo desenho
      const peca = `${o.userData.el}/${o.userData.id}`
      trocas.push([o, uvEmMm(o.geometry, c.tam, c.grao, [sorteio(peca, 1), sorteio(peca, 2)]), material(cor, qual)])
    })
    return Promise.all(carregando).then(() => {
      for (const [o, geo, mat] of trocas) Object.assign(o, { geometry: geo, material: mat })
    })
  }

  /** Libera mapas, materiais e as geometrias com UV nova (as originais são da cena do montador). */
  function liberar(grupo) {
    const nossos = new Set(materiais.values())
    grupo?.traverse((o) => { if (o.isMesh && nossos.has(o.material)) o.geometry.dispose() })
    for (const m of materiais.values()) m.dispose()
    for (const t of mapas.values()) t.dispose()
  }

  /** Pede os mapas dos dois conjuntos e avisa quando chegarem. */
  function carregar() {
    for (const c of Object.values(CONJUNTOS)) for (const [tipo, cor] of [['diff', true], ['nor_gl'], ['rough']]) mapa(c.nome, tipo, cor)
    return Promise.all(carregando)
  }

  return { aplicar, liberar, material, carregar }
}
