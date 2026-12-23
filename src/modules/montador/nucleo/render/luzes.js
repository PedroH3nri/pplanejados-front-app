// Luzes do render com cara de foto: céu com sol macio, luz do céu entrando pelas janelas, spots embutidos no
// teto e as lâmpadas do projeto (pendentes e fitas de LED) iluminando de verdade.
import * as THREE from 'three'
import { PhysicalSpotLight, ShapedAreaLight } from 'three-gpu-pathtracer'
import { material } from '../biblioteca/materiais.js'

const PARA_BAIXO = new THREE.Vector3(0, -1, 0)

/** Direção do sol (x, y, z) a partir da posição dele na luz escolhida. */
export const direcaoDoSol = (sol) => new THREE.Vector3(...sol).normalize()

/**
 * Céu equiretangular: claro no horizonte, mais azul no alto, chão neutro e o disco do sol (sombra com borda
 * macia, como a de verdade). forca = luz que o sol deixa numa face virada para ele.
 */
export function ceuComSol({ alto, horizonte, chao, sol: [corSol, forca, posicao] }, largura = 1024) {
  const altura = largura / 2, d = new Float32Array(largura * altura * 4)
  const s = direcaoDoSol(posicao), cor = new THREE.Color(corSol)
  const raio = 0.028, brilho = forca / (Math.PI * raio * raio), borda = Math.cos(raio)
  for (let y = 0; y < altura; y++) {
    const fi = ((y + 0.5) / altura - 0.5) * Math.PI, sy = Math.sin(fi), cy = Math.cos(fi)
    const k = Math.pow(Math.max(0, sy), 0.45), base = sy < 0 ? chao : horizonte.map((v, i) => v + (alto[i] - v) * k)
    for (let x = 0; x < largura; x++) {
      const teta = ((x + 0.5) / largura - 0.5) * Math.PI * 2
      const noSol = forca > 0 && Math.cos(teta) * cy * s.x + sy * s.y + Math.sin(teta) * cy * s.z > borda ? brilho : 0
      d.set([base[0] + cor.r * noSol, base[1] + cor.g * noSol, base[2] + cor.b * noSol, 1], (y * largura + x) * 4)
    }
  }
  const t = new THREE.DataTexture(d, largura, altura, THREE.RGBAFormat, THREE.FloatType)
  t.mapping = THREE.EquirectangularReflectionMapping
  t.wrapS = THREE.RepeatWrapping
  t.minFilter = t.magFilter = THREE.LinearFilter
  t.needsUpdate = true
  return t
}

/** O que se vê pela janela: claridade forte com o horizonte desfocado, como na foto de interior (o lado de fora estoura). */
export function vistaDaJanela({ janela, corJanela }) {
  const largura = 16, altura = 256, d = new Float32Array(largura * altura * 4)
  for (let y = 0; y < altura; y++) {
    const fi = ((y + 0.5) / altura - 0.5) * 180
    // de baixo para cima: jardim em tom claro, faixa do horizonte quase branca, céu
    const k = Math.min(1, Math.max(0, (fi + 9) / 14)), suave = k * k * (3 - 2 * k), alto = Math.min(1, Math.max(0, fi / 60))
    const chao = [0.33, 0.34, 0.31], ceu = [1 - alto * 0.35, 1 - alto * 0.2, 1]
    for (let x = 0; x < largura; x++) d.set([...chao.map((v, i) => (v + (ceu[i] - v) * suave) * janela * corJanela[i]), 1], (y * largura + x) * 4)
  }
  const t = new THREE.DataTexture(d, largura, altura, THREE.RGBAFormat, THREE.FloatType)
  t.mapping = THREE.EquirectangularReflectionMapping
  t.minFilter = t.magFilter = THREE.LinearFilter
  t.needsUpdate = true
  return t
}

/** Pontos dos spots no teto: malha regular a 600 mm das paredes, um a cada ~1.500 mm (até 5 por lado). */
export function malhaDeSpots(caixa, dentro = () => true) {
  const eixo = (a, b) => {
    const util = Math.max(0, b - a - 1200), n = Math.min(5, Math.max(1, Math.round(util / 1500) + 1))
    return Array.from({ length: n }, (_, i) => (n === 1 ? (a + b) / 2 : a + 600 + (util * i) / (n - 1)))
  }
  const pontos = []
  for (const x of eixo(caixa.min.x, caixa.max.x)) for (const z of eixo(caixa.min.z, caixa.max.z)) if (dentro(x, z)) pontos.push([x, z])
  return pontos
}

/** O ponto (x, z) está dentro do contorno? */
export function dentroDoContorno(contorno, x, z) {
  let dentro = false
  for (let i = 0, j = contorno.length - 1; i < contorno.length; j = i++) {
    const [xi, zi] = contorno[i], [xj, zj] = contorno[j]
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) dentro = !dentro
  }
  return dentro
}

/** Placa de luz de w por h mm no ponto, virada para a direção. */
function placa(cor, brilho, w, h, ponto, direcao, redonda = false) {
  const l = new ShapedAreaLight(cor, brilho, w, h)
  l.isCircular = redonda
  l.position.copy(ponto)
  // a luz sai pelo -z local; o eixo x fica deitado
  l.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), direcao)
  return l
}

/** Spots embutidos (aro e lâmpada no teto) para o cômodo fechado. */
function spotsNoTeto(grupo, contorno, peDireito) {
  const caixa = new THREE.Box3()
  for (const [x, z] of contorno) caixa.expandByPoint(new THREE.Vector3(x, 0, z))
  const pontos = malhaDeSpots(caixa, (x, z) => dentroDoContorno(contorno, x, z))
  const aro = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 })
  const lampada = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff8f0, emissiveIntensity: 6 })
  const aros = []
  const spots = pontos.map(([x, z]) => {
    const s = new PhysicalSpotLight(0xfff8f0, 0, 0, Math.PI / 3.1, 0.9, 2)
    s.radius = 35
    s.position.set(x, peDireito - 12, z)
    s.target.position.set(x, 0, z)
    // o aro e a lâmpada acompanham o teto: com a câmera por cima, os dois somem
    const a = new THREE.Mesh(new THREE.RingGeometry(36, 48, 32).rotateX(Math.PI / 2).translate(x, peDireito - 3, z), aro)
    const b = new THREE.Mesh(new THREE.CircleGeometry(36, 32).rotateX(Math.PI / 2).translate(x, peDireito - 2, z), lampada)
    aros.push(a, b)
    grupo.add(s, s.target, a, b)
    return s
  })
  return { spots, lampada, aros }
}

/**
 * Luz do céu em cada janela: uma placa do tamanho do vão, do lado de fora do vidro, virada para dentro. Com
 * cortina na frente, a placa fica logo depois dela, mais fraca: o tecido deixa passar a claridade.
 */
function luzDasJanelas(grupo, copia, planta, paredes) {
  const t = planta?.espessura || 150
  return (planta?.aberturas || []).filter((o) => o.tipo === 'janela' || o.tipo === 'correr').flatMap((o) => {
    const w = paredes[o.parede]
    if (!w) return []
    const y0 = o.tipo === 'janela' ? o.peitoril || 0 : 0, x = o.x + o.largura / 2
    const p = new THREE.Vector3(w.a[0] + w.u[0] * x, y0 + o.altura / 2, w.a[1] + w.u[1] * x), cortina = avancoDaCortina(copia, w, p)
    p.addScaledVector(new THREE.Vector3(w.n[0], 0, w.n[1]), cortina ? -(cortina + 5) : t + 5)
    const l = placa(0xffffff, 0, o.largura, o.altura, p, new THREE.Vector3(-w.n[0], 0, -w.n[1]))
    l.userData.passa = cortina ? 0.4 : 1
    grupo.add(l)
    return [l]
  })
}

/** Luz espalhada pelo teto, para o canto e o móvel escuro terem claridade em volta como num cômodo mobiliado. */
function luzDifusa(grupo, contorno, peDireito) {
  const xs = contorno.map((c) => c[0]), zs = contorno.map((c) => c[1])
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]
  const l = placa(0xfffaf4, 0, (x1 - x0) * 0.7, (z1 - z0) * 0.7, new THREE.Vector3((x0 + x1) / 2, peDireito - 20, (z0 + z1) / 2), PARA_BAIXO)
  grupo.add(l)
  return l
}

/** Quanto a cortina avança da parede na frente da janela (0 = sem cortina). */
function avancoDaCortina(copia, w, centro) {
  let avanco = 0
  const b = new THREE.Box3()
  copia.traverse((o) => {
    if (!o.isMesh || o.material !== material('cortina')) return
    b.setFromObject(o)
    if (centro.y < b.min.y || centro.y > b.max.y) return
    const cantos = [[b.min.x, b.min.z], [b.min.x, b.max.z], [b.max.x, b.min.z], [b.max.x, b.max.z]]
    const ao = cantos.map(([x, z]) => (x - centro.x) * w.u[0] + (z - centro.z) * w.u[1])
    const dentro = cantos.map(([x, z]) => -((x - w.a[0]) * w.n[0] + (z - w.a[1]) * w.n[1]))
    if (Math.min(...ao) < 0 && Math.max(...ao) > 0 && Math.min(...dentro) < 400) avanco = Math.max(avanco, ...dentro)
  })
  return avanco
}

/** Lâmpadas do projeto: cada peça de vidro aceso (pendente, coifa, luminária) e cada fita de LED joga luz para baixo. */
function luzesDoProjeto(grupo, copia) {
  const lampadas = [], fitas = [], acesa = material('luz'), c = new THREE.Vector3(), s = new THREE.Vector3()
  copia.traverse((o) => {
    if (!o.isMesh || (o.material !== acesa && !o.userData.led)) return
    const b = new THREE.Box3().setFromObject(o)
    b.getCenter(c)
    b.getSize(s)
    c.y = b.min.y - 2
    if (o.userData.led && s.y > Math.max(s.x, s.z)) return
    const l = placa(o.userData.led ? o.material.emissive : 0xfff3e4, 0, Math.max(8, s.x), Math.max(8, s.z), c, PARA_BAIXO, !o.userData.led && Math.abs(s.x - s.z) < 2)
    l.userData.area = s.x * s.z
    grupo.add(l)
    ;(o.userData.led ? fitas : lampadas).push(l)
  })
  return { lampadas, fitas }
}

/**
 * Monta as luzes do render num grupo (ligado só durante o path tracing) e devolve como regular a força delas.
 * contorno null = projeto sem cômodo: sem teto, sem spots nem janelas.
 */
export function criarLuzes({ copia, contorno, planta, paredes = [], peDireito }) {
  const grupo = new THREE.Group()
  const { spots, lampada, aros } = contorno ? spotsNoTeto(grupo, contorno, peDireito) : { spots: [], aros: [] }
  const janelas = contorno ? luzDasJanelas(grupo, copia, planta, paredes) : []
  const teto = contorno ? luzDifusa(grupo, contorno, peDireito) : null
  const { lampadas, fitas } = luzesDoProjeto(grupo, copia)
  return {
    grupo,
    temJanela: janelas.length > 0,
    /** Mostra ou esconde os aros dos spots, junto com o teto. */
    mostrarAros(sim) { for (const o of aros) o.visible = sim },
    /** Força de cada luz: spots e lâmpadas em luz que chega embaixo, janela em brilho do céu. */
    regular({ spot, difusa, corSala, janela, corJanela, lampada: forte, fita }) {
      // candela para dar 'spot' de luz no piso, com a distância em milímetros
      for (const s of spots) {
        s.intensity = spot * peDireito * peDireito
        s.color.set(corSala)
      }
      if (teto) {
        teto.intensity = difusa
        teto.color.set(corSala)
      }
      if (lampada) lampada.emissiveIntensity = spot * 8
      for (const l of janelas) {
        l.color.setRGB(...corJanela)
        l.intensity = janela * l.userData.passa
      }
      for (const l of lampadas) l.intensity = (forte * 1e6) / Math.max(400, l.userData.area)
      for (const l of fitas) l.intensity = (fita * 1000) / Math.max(5, Math.min(l.width, l.height))
    },
    /** Solta a memória das luzes e dos aros. */
    liberar() {
      grupo.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.() })
    },
  }
}
