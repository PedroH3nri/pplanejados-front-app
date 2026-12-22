import { PECAS_DA_MAQUINA, pecasNoAmbiente } from './geometria.js'
import { PUXADORES_PADRAO, TEXTURAS_PADRAO } from './catalogo.js'

// Modelo 3D do móvel para a AR na obra, em escala 1:1. Espelho de
// app/modules/montador/services/exportacao.py (mesmas malhas, casos/exportacao.json).
// Cada peça vira caixa em metros, Y para cima, chão do projeto em y = 0 (o aéreo fica na altura
// dele) e móvel centrado em x e z.
// Eletrodomésticos e objetos de contexto ficam de fora: na obra aparece o que a marcenaria entrega.

const COR_PADRAO = '#cfcfcc', COR_METAL = '#a7a9ad', COR_PEDRA = '#e9e6df', COR_VIDRO = '#cfe3ea'
const METAL = new Set(['dobradica', 'tubo-cabide', 'suporte-cabide', 'puxador', 'trilho', 'trilho-correr', 'perfil-porta', 'pistao'])
const FORA = new Set(['recorte', 'queimador', 'led'])
const FACES = [
  [[1, 0, 0], [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]]],
  [[-1, 0, 0], [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]]],
  [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]],
  [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]],
  [[0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]],
  [[0, 0, -1], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]],
]

/** Cor #rrggbb em rgba de 0 a 1. */
const rgba = (hexa, op = 1) => [1, 3, 5].map((i) => parseInt(hexa.slice(i, i + 2), 16) / 255).concat(op)

/** Cor e opacidade da peça: vidro translúcido, ferragem em metal, pedra, textura ou padrão. */
function cor(p, pedra, ov, base) {
  if (p.folha === 'vidro' || p.folha === 'espelho' || p.miolo === 'vidro' || p.g === 'vidro-met') return [COR_VIDRO, 0.35]
  if (METAL.has(p.g)) return [COR_METAL, 1]
  if (pedra) return [COR_PEDRA, 1]
  return [base.get(ov?.tex) || COR_PADRAO, 1]
}

/** Peças visíveis do móvel agrupadas por cor, centradas em x e z e com o chão em y = 0. */
export function malhas(projeto, catalogo = PUXADORES_PADRAO, texturas = TEXTURAS_PADRAO) {
  const base = new Map(texturas.map((t) => [t.id, t.base]))
  const porCor = new Map()
  for (const el of projeto.elementos) {
    if (el.tipo === 'aparelho') continue
    const pedra = el.tipo === 'painel' && el.mat === 'pedra'
    for (const p of pecasNoAmbiente(el, catalogo)) {
      const chave = `${el.id}/${p.id}`
      if (FORA.has(p.g) || PECAS_DA_MAQUINA.has(p.g) || projeto.ocultas?.[chave]) continue
      const [hexa, op] = cor(p, pedra, projeto.ov?.[chave], base)
      const k = `${hexa}|${op}`
      if (!porCor.has(k)) porCor.set(k, { hexa, op, pecas: [] })
      porCor.get(k).pecas.push(p)
    }
  }
  const todas = [...porCor.values()].flatMap((g) => g.pecas)
  if (!todas.length) return []
  const cx = (Math.min(...todas.map((p) => p.x0)) + Math.max(...todas.map((p) => p.x1))) / 2
  const cz = (Math.min(...todas.map((p) => p.z0)) + Math.max(...todas.map((p) => p.z1))) / 2
  const y0 = Math.min(0, ...todas.map((p) => p.y0))
  const grupos = [...porCor.values()].sort((a, b) => (a.hexa < b.hexa ? -1 : a.hexa > b.hexa ? 1 : a.op - b.op))
  return grupos.map((g, i) => ({
    nome: `material_${i + 1}`,
    cor: rgba(g.hexa, g.op),
    caixas: g.pecas.map((p) => [(p.x0 - cx) / 1000, (p.y0 - y0) / 1000, (p.z0 - cz) / 1000, (p.x1 - cx) / 1000, (p.y1 - y0) / 1000, (p.z1 - cz) / 1000]),
  }))
}

/** Posições, normais e índices (2 triângulos por face) das caixas. */
export function geometria(caixas) {
  const pos = [], nor = [], idx = []
  for (const c of caixas) {
    for (const [normal, cantos] of FACES) {
      const n = pos.length / 3
      for (const [a, b, d] of cantos) pos.push(a ? c[3] : c[0], b ? c[4] : c[1], d ? c[5] : c[2]), nor.push(...normal)
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3)
    }
  }
  return { pos, nor, idx }
}

/** Arquivo GLB (glTF 2.0 binário) com uma malha por cor. */
export function glb(ms) {
  const partes = []
  let tamanho = 0
  const gltf = { asset: { version: '2.0', generator: 'PPlanejados montador' }, scene: 0, scenes: [{ nodes: ms.map((_, i) => i) }], nodes: [], meshes: [], materials: [], accessors: [], bufferViews: [] }
  const vista = (arr, alvo) => {
    const pad = -tamanho & 3
    if (pad) { partes.push(new Uint8Array(pad)); tamanho += pad }
    gltf.bufferViews.push({ buffer: 0, byteOffset: tamanho, byteLength: arr.byteLength, target: alvo })
    partes.push(new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength))
    tamanho += arr.byteLength
    return gltf.bufferViews.length - 1
  }
  ms.forEach((m, i) => {
    const { pos, nor, idx } = geometria(m.caixas)
    const n = pos.length / 3, eixo = (k) => pos.filter((_, j) => j % 3 === k)
    const acc = gltf.accessors.length
    const xs = eixo(0), ys = eixo(1), zs = eixo(2)
    gltf.accessors.push(
      { bufferView: vista(new Float32Array(pos), 34962), componentType: 5126, count: n, type: 'VEC3', min: [Math.min(...xs), Math.min(...ys), Math.min(...zs)], max: [Math.max(...xs), Math.max(...ys), Math.max(...zs)] },
      { bufferView: vista(new Float32Array(nor), 34962), componentType: 5126, count: n, type: 'VEC3' },
      { bufferView: vista(new Uint32Array(idx), 34963), componentType: 5125, count: idx.length, type: 'SCALAR' },
    )
    const metal = m.cor.slice(0, 3).every((v, j) => v === rgba(COR_METAL)[j])
    gltf.materials.push({ name: m.nome, pbrMetallicRoughness: { baseColorFactor: m.cor, metallicFactor: metal ? 0.6 : 0, roughnessFactor: 0.7 }, doubleSided: true, ...(m.cor[3] < 1 ? { alphaMode: 'BLEND' } : {}) })
    gltf.meshes.push({ primitives: [{ attributes: { POSITION: acc, NORMAL: acc + 1 }, indices: acc + 2, material: i }] })
    gltf.nodes.push({ mesh: i, name: m.nome })
  })
  const padFim = -tamanho & 3
  if (padFim) { partes.push(new Uint8Array(padFim)); tamanho += padFim }
  gltf.buffers = [{ byteLength: tamanho }]
  let texto = new TextEncoder().encode(JSON.stringify(gltf))
  const padJson = -texto.length & 3
  if (padJson) texto = Uint8Array.from([...texto, ...new Array(padJson).fill(0x20)])
  const total = 12 + 8 + texto.length + 8 + tamanho
  const saida = new Uint8Array(total), dv = new DataView(saida.buffer)
  dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true)
  dv.setUint32(12, texto.length, true); dv.setUint32(16, 0x4e4f534a, true)
  saida.set(texto, 20)
  let o = 20 + texto.length
  dv.setUint32(o, tamanho, true); dv.setUint32(o + 4, 0x004e4942, true)
  o += 8
  for (const p of partes) { saida.set(p, o); o += p.byteLength }
  return saida
}
