// Paredes, piso, pilares, vigas, canos e pontos do cômodo em three.js, a partir da planta (mm).
// Cada malha leva userData.ve(direcao): a parede entre a câmera e o cômodo some (corte de maquete).
import * as THREE from 'three'
import { alturaCanto, paredes } from './planta.js'
import { COR_PONTO, PONTOS, externo } from './desenhoPlanta.js'
import { giroDaPorta } from './batidas.js'

/** Cores de tinta para as paredes (o padrão segue o tema). */
export const CORES_PAREDE = [
  ['', 'Padrão'], ['#f4f2ee', 'Branco gelo'], ['#e6e1d8', 'Areia'], ['#d9d6d0', 'Cinza claro'], ['#9aa596', 'Verde sálvia'],
  ['#c98f6b', 'Terracota'], ['#3f5f6b', 'Azul petróleo'], ['#4a4a4a', 'Grafite'],
]

/** Cor da parede i: a própria, senão a de todas, senão a do tema. */
export const corDaParede = (planta, i) => planta.coresParede?.[i] || planta.corParede || ''

const PISO = 60
const FUNDO_DETALHE = { viga: 150, rebaixo: 400, cano: 100 }

/** A parede fica visível quando a câmera olha para ela por dentro do cômodo. */
const visivel = (w) => (d) => d[0] * w.n[0] + d[2] * w.n[1] < 0.05
/** No modo render a parede só some com a câmera do lado de fora dela (as laterais ficam). */
const deDentro = (w) => (p) => (p[0] - w.a[0]) * w.n[0] + (p[2] - w.a[1]) * w.n[1] <= 0
/** O piso só aparece com a câmera acima dele. */
export const vePiso = (d) => d[1] > -0.02
const marcas = (w) => ({ ve: visivel(w), veDe: deDentro(w) })

/** Base da parede: x ao longo dela, y para cima e z para dentro do cômodo, partindo da face de fora. */
function base(w, t) {
  const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(w.u[0], 0, w.u[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-w.n[0], 0, -w.n[1]))
  m.setPosition(w.a[0] + w.n[0] * t, 0, w.a[1] + w.n[1] * t)
  return m
}

/** Vista de frente da parede (com o teto inclinado) e os furos das portas e janelas. */
function forma(w, planta, t) {
  const h0 = alturaCanto(planta, w.i), h1 = alturaCanto(planta, w.i + 1), L = w.comprimento
  const s = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(L, 0), new THREE.Vector2(L, h1), new THREE.Vector2(0, h0)])
  for (const o of planta.aberturas.filter((o) => o.parede === w.i)) {
    const y0 = o.tipo === 'janela' ? o.peitoril || 0 : 0, y1 = Math.min(y0 + o.altura, Math.min(h0, h1) - 1)
    const x0 = Math.max(1, o.x), x1 = Math.min(L - 1, o.x + o.largura)
    if (x1 - x0 < 2 || y1 - y0 < 2) continue
    s.holes.push(new THREE.Path([new THREE.Vector2(x0, Math.max(y0, 0.5)), new THREE.Vector2(x0, y1), new THREE.Vector2(x1, y1), new THREE.Vector2(x1, Math.max(y0, 0.5))]))
  }
  return s
}

/** Caixa presa na parede: de x a x+largura, de y0 a y1, avançando 'fundo' mm para dentro. */
function caixaNaParede(w, x, largura, y0, y1, fundo, material, linha) {
  const geo = new THREE.BoxGeometry(Math.max(1, largura), Math.max(1, y1 - y0), Math.max(1, fundo))
  const malha = new THREE.Mesh(geo, material)
  const c = [w.a[0] + w.u[0] * (x + largura / 2) - w.n[0] * (fundo / 2), w.a[1] + w.u[1] * (x + largura / 2) - w.n[1] * (fundo / 2)]
  malha.position.set(c[0], (y0 + y1) / 2, c[1])
  malha.rotation.y = Math.atan2(-w.u[1], w.u[0])
  if (linha) malha.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), linha))
  malha.userData = marcas(w)
  return malha
}

/**
 * Corta as pontas da parede em meia-esquadria: a face de dentro vai de canto a canto e a de fora vai
 * até o ponto onde encontra a face de fora da parede vizinha (xs no início, xe no fim), em qualquer ângulo.
 */
function esquadriar(geo, L, t, xs, xe) {
  const pos = geo.attributes.position
  for (let k = 0; k < pos.count; k++) {
    const x = pos.getX(k), fora = 1 - pos.getZ(k) / t
    if (Math.abs(x) < 0.01) pos.setX(k, xs * fora)
    else if (Math.abs(x - L) < 0.01) pos.setX(k, L + (xe - L) * fora)
  }
  pos.needsUpdate = true
  geo.computeVertexNormals()
}

/** Arestas da parede sem os traços da emenda em meia-esquadria (fica só a quina em pé). */
function arestasSemEmenda(geo, L, t, xs, xe) {
  const ponta = (x, z) => {
    const fora = 1 - z / t
    if (Math.abs(x - xs * fora) < 0.5) return 'inicio'
    return Math.abs(x - (L + (xe - L) * fora)) < 0.5 ? 'fim' : null
  }
  const arestas = new THREE.EdgesGeometry(geo, 30), p = arestas.attributes.position.array, fica = []
  for (let k = 0; k < p.length; k += 6) {
    const emPe = Math.abs(p[k] - p[k + 3]) < 0.5 && Math.abs(p[k + 2] - p[k + 5]) < 0.5
    const pa = ponta(p[k], p[k + 2])
    if (!emPe && pa && pa === ponta(p[k + 3], p[k + 5])) continue
    fica.push(...p.slice(k, k + 6))
  }
  arestas.setAttribute('position', new THREE.Float32BufferAttribute(fica, 3))
  return arestas
}

/** Monta as malhas do cômodo; cor(nome do token) devolve a cor do tema. */
export function paredesDaPlanta(planta, cor, batidas = new Set()) {
  const grupo = [], t = planta.espessura || 150, ps = paredes(planta.cantos)
  const matParede = new THREE.MeshStandardMaterial({ color: cor('--montador-cena-parede'), roughness: 0.95, side: THREE.DoubleSide })
  const matDetalhe = new THREE.MeshStandardMaterial({ color: cor('--montador-cena-parede'), roughness: 0.9 })
  const linha = new THREE.LineBasicMaterial({ color: cor('--montador-aresta') })
  const piso = new THREE.Shape(planta.cantos.map(([x, z]) => new THREE.Vector2(x, z)))
  const geoPiso = new THREE.ExtrudeGeometry(piso, { depth: PISO, bevelEnabled: false }).rotateX(Math.PI / 2)
  const malhaPiso = new THREE.Mesh(geoPiso, new THREE.MeshStandardMaterial({ color: cor('--montador-cena-piso'), roughness: 1 }))
  // (Pedro, 18/12) olhando por baixo o piso some, para ver o fundo dos móveis; no render ele sempre fica
  malhaPiso.userData = { ve: vePiso, veDe: () => true, piso: true }
  grupo.push(malhaPiso)
  const ext = externo(planta.cantos, t)
  for (const w of ps) {
    const L = w.comprimento, fa = [w.a[0] + w.n[0] * t, w.a[1] + w.n[1] * t], fb = [w.b[0] + w.n[0] * t, w.b[1] + w.n[1] * t]
    const e0 = ext[w.i], e1 = ext[(w.i + 1) % ps.length]
    const xs = (e0[0] - fa[0]) * w.u[0] + (e0[1] - fa[1]) * w.u[1], xe = L + (e1[0] - fb[0]) * w.u[0] + (e1[1] - fb[1]) * w.u[1]
    const geo = new THREE.ExtrudeGeometry(forma(w, planta, t), { depth: t, bevelEnabled: false })
    esquadriar(geo, L, t, xs, xe)
    const arestas = arestasSemEmenda(geo, L, t, xs, xe)
    geo.applyMatrix4(base(w, t))
    arestas.applyMatrix4(base(w, t))
    const propria = corDaParede(planta, w.i)
    const malha = new THREE.Mesh(geo, propria ? new THREE.MeshStandardMaterial({ color: propria, roughness: 0.95, side: THREE.DoubleSide }) : matParede)
    malha.add(new THREE.LineSegments(arestas, linha))
    malha.userData = { ...marcas(w), semTinta: !propria }
    grupo.push(malha)
  }
  grupo.push(...aberturas3d(planta, ps, cor, linha, batidas))
  for (const p of planta.pilares) {
    const w = ps[p.parede], topo = Math.min(alturaCanto(planta, p.parede), alturaCanto(planta, p.parede + 1))
    const pilar = caixaNaParede(w, p.x, p.largura, 0, topo, p.prof, matParede, linha)
    pilar.userData.semTinta = true
    grupo.push(pilar)
  }
  for (const d of planta.detalhes) {
    if (!FUNDO_DETALHE[d.tipo]) continue
    const w = ps[d.parede], teto = Math.min(alturaCanto(planta, d.parede), alturaCanto(planta, d.parede + 1))
    const [y0, y1] = d.tipo === 'cano' ? [0, d.altura] : [teto - d.altura, teto]
    const detalhe = caixaNaParede(w, d.x, d.largura, y0, y1, FUNDO_DETALHE[d.tipo], matDetalhe, linha)
    detalhe.userData.semTinta = true
    grupo.push(detalhe)
  }
  const alturaInterna = Math.min(...planta.cantos.map((_, i) => alturaCanto(planta, i)))
  for (const w of planta.internas || []) {
    for (let k = 0; k + 1 < w.pontos.length; k++) {
      const [a, b] = [w.pontos[k], w.pontos[k + 1]], e = w.espessura || 100
      const c = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (c < 1) continue
      const geo = new THREE.BoxGeometry(c + e, alturaInterna, e)
      const malha = new THREE.Mesh(geo, matParede)
      malha.position.set((a[0] + b[0]) / 2, alturaInterna / 2, (a[1] + b[1]) / 2)
      malha.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0])
      malha.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), linha))
      malha.userData = { ve: () => true, semTinta: true }
      grupo.push(malha)
    }
  }
  for (const c of planta.colunas || []) {
    const redonda = c.formato === 'redonda', prof = redonda ? c.largura : c.prof
    const geo = redonda ? new THREE.CylinderGeometry(c.largura / 2, c.largura / 2, alturaInterna, 32) : new THREE.BoxGeometry(c.largura, alturaInterna, prof)
    const malha = new THREE.Mesh(geo, matParede)
    malha.position.set(c.x, alturaInterna / 2, c.z)
    malha.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), linha))
    malha.userData = { ve: () => true, semTinta: true }
    grupo.push(malha)
  }
  const porTipo = new Map()
  // as peças da hidráulica (vaso, máquina...) não viram marca: o projeto desenha o aparelho no lugar
  for (const q of planta.pontos.filter((p) => PONTOS[p.tipo])) {
    const nome = COR_PONTO[q.tipo] || '--texto'
    if (!porTipo.has(nome)) porTipo.set(nome, new THREE.MeshStandardMaterial({ color: cor(nome), roughness: 0.6 }))
    const l = q.ocupa?.largura || 80, a = q.ocupa?.altura || 80, sai = Math.max(12, Math.min(q.sai || 12, 300))
    const marca = caixaNaParede(ps[q.parede], q.x - l / 2, l, q.y - a / 2, q.y + a / 2, sai, porTipo.get(nome), null)
    marca.userData.marca = true
    grupo.push(marca)
  }
  return grupo
}

/**
 * Portas e janelas no 3D: folha da porta aberta a 90° com o arco do giro no piso (vermelho quando bate
 * em móvel), folhas da porta de correr e o vidro da janela no caixilho.
 */
function aberturas3d(planta, ps, cor, linha, batidas) {
  const r = [], t = planta.espessura || 150
  const matFolha = new THREE.MeshStandardMaterial({ color: cor('--montador-peca'), roughness: 0.7 })
  const matVidro = new THREE.MeshStandardMaterial({ color: cor('--montador-vidro'), roughness: 0.1, transparent: true, opacity: 0.35 })
  const matCaixilho = new THREE.MeshStandardMaterial({ color: cor('--montador-metal'), roughness: 0.5 })
  for (const o of planta.aberturas) {
    const w = ps[o.parede]
    if (!w) continue
    const bate = batidas.has(o.id)
    if (o.tipo === 'porta' && o.abre === 'vao') continue
    if (o.tipo === 'porta') {
      const g = giroDaPorta(planta, o)
      const folha = new THREE.BoxGeometry(35, Math.max(1, o.altura - 10), Math.max(1, o.largura - 10))
      const m = new THREE.Mesh(folha, matFolha)
      const c = [g.h[0] + g.dir[0] * (o.largura / 2), g.h[1] + g.dir[1] * (o.largura / 2)]
      m.position.set(c[0] + g.ao[0] * 18, o.altura / 2, c[1] + g.ao[1] * 18)
      m.rotation.y = Math.atan2(g.dir[0], g.dir[1])
      m.add(new THREE.LineSegments(new THREE.EdgesGeometry(folha), linha))
      // a folha aberta some junto com a parede dela (parede da frente da câmera), senão tapa o cômodo; o arco no piso fica
      m.userData = marcas(w)
      r.push(m)
      const a0 = Math.atan2(g.ao[1], g.ao[0]), a1 = Math.atan2(g.dir[1], g.dir[0])
      let d = a1 - a0
      if (d > Math.PI) d -= 2 * Math.PI
      if (d < -Math.PI) d += 2 * Math.PI
      const corArco = cor(bate ? '--montador-erro' : '--montador-guia')
      for (const [geo, opacidade] of [[new THREE.CircleGeometry(o.largura, 32, d > 0 ? a0 : a1, Math.abs(d)), bate ? 0.3 : 0.12], [new THREE.RingGeometry(o.largura - 30, o.largura, 32, 1, d > 0 ? a0 : a1, Math.abs(d)), 0.9]]) {
        const piso = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: corArco, side: THREE.DoubleSide, transparent: true, opacity: opacidade, depthWrite: false }))
        piso.rotation.x = Math.PI / 2
        piso.position.set(g.h[0], 3, g.h[1])
        piso.userData = { ve: () => true, marca: true }
        r.push(piso)
      }
    } else if (o.tipo === 'correr') {
      for (const [x0, x1, fundo] of [[o.x, o.x + o.largura * 0.55, t * 0.35], [o.x + o.largura * 0.45, o.x + o.largura, t * 0.65]]) {
        const m = caixaFina(w, x0, x1 - x0, 0, o.altura, fundo, 30, matVidro, linha)
        r.push(m)
      }
    } else if (o.tipo === 'janela') {
      const y0 = o.peitoril || 0, y1 = y0 + o.altura
      r.push(caixaFina(w, o.x, o.largura, y0, y1, t * 0.5, 8, matVidro, linha))
      r.push(caixaFina(w, o.x, o.largura, y0 - 20, y0, t * 0.5, 60, matCaixilho, linha))
      r.push(caixaFina(w, o.x + o.largura / 2 - 15, 30, y0, y1, t * 0.5, 50, matCaixilho, linha))
    }
  }
  return r
}

/** Placa fina dentro da espessura da parede: de x a x+largura, y0 a y1, a 'meio' mm da face de dentro. */
function caixaFina(w, x, largura, y0, y1, meio, esp, material, linha) {
  const geo = new THREE.BoxGeometry(Math.max(1, largura), Math.max(1, y1 - y0), esp)
  const m = new THREE.Mesh(geo, material)
  const c = [w.a[0] + w.u[0] * (x + largura / 2) + w.n[0] * meio, w.a[1] + w.u[1] * (x + largura / 2) + w.n[1] * meio]
  m.position.set(c[0], (y0 + y1) / 2, c[1])
  m.rotation.y = Math.atan2(-w.u[1], w.u[0])
  if (linha) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), linha))
  m.userData = marcas(w)
  return m
}
