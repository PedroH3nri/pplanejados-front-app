// Peças da cabeceira e dos criados do casal nos formatos escolhidos pela planta; a cama e o formato reto são montados no motor.
import { APARELHO, CAIXA, METALON, PAINEL } from './motor.js'
import { REGRAS } from './regras.js'

const GAVETAS = { tipo: 'gaveteiro', trilho: 'telescopico', n: 0 }
/** Painel dos lados da cabeceira: a estofada fica só atrás da cama e o resto da parede segue em marcenaria. */
const DOS_LADOS = { estofadaQuadro: 'batten', estofada: 'liso' }

/** Painéis que levam a cabeceira até as duas pontas da parede (posições a partir do começo da cama). */
export function ladosDaCabeceira(c, A_, painelParede, [x0, x1], cor) {
  const tipo = DOS_LADOS[A_.cab] || A_.cab || 'ripado'
  return [['ce', c.faixa.a - c.s0, x0], ['cd', x1, c.faixa.b - c.s0]].filter(([, a, b]) => b - a >= 60)
    .flatMap(([id, a, b]) => painelParede(id, tipo, b - a, c.topo, 0, DOS_LADOS[A_.cab] ? 'frente' : cor).map((e) => ({ ...e, x: e.x + a })))
}

/** Cômoda de três gavetas por módulo no lugar de um criado, apoiada como os criados do estilo. */
export function comoda(c, { A_, cor, z, P, pesPalito }) {
  const F = REGRAS.cama.formatos, { w, lado } = c.comoda, x0 = lado === 'esq' ? c.c - w : c.c + c.bw, n = Math.ceil(w / F.moduloComoda), H = F.alturaComoda
  const modulos = (x, L, y, A, zz, PP, R = 0) => Array.from({ length: n }, (_, i) => ({ ...CAIXA, ...GAVETAS, id: `cm${i + 1}`, x: x + (i * L) / n, y, z: zz, L: L / n, A, P: PP, R, G: A > 450 ? 3 : 2, puxModelo: A_.puxGav || A_.pux, cor }))
  if (A_.criados === 'metalon') {
    const tb = 25, e = METALON.e, y = 100 + tb + e
    return [{ ...METALON, id: 'cmm', x: x0, y: 0, z, L: w, A: H, P, N: 0, tubo: tb }, ...modulos(x0 + tb, w - 2 * tb, y, H - e - tb - y, z + tb, P - tb)]
  }
  if (A_.criados === 'pes') return [...modulos(x0, w, REGRAS.estilo.pes, H - REGRAS.estilo.pes, z, P), pesPalito('cmp', x0, z, w, P, REGRAS.estilo.pes)]
  if (A_.criados === 'chao') return modulos(x0, w, 0, H, z, P, REGRAS.estilo.rodape)
  return modulos(x0, w, REGRAS.cama.criadoDoChao, H - REGRAS.cama.criadoDoChao, z, P)
}

/** Ponte: torres com gavetas, nicho aberto e porta em cima, ligadas pelo armário sobre a cama, com luz embaixo dele. */
export function ponte(c, { A_, cor, torreMetalon }) {
  const F = REGRAS.cama.formatos, P = F.profPonte, W = c.bw + 2 * c.c, base = F.basePonte, A = c.ponte.topo - base, pux = A_.pux, hg = REGRAS.cama.alturaCriado
  const torre = (id, x) => (A_.comp === 'metalon' ? torreMetalon(c.c, c.ponte.topo, P).map((e) => ({ ...e, id: `${id}${e.id}`, x: e.x + x })) : [
    { ...CAIXA, ...GAVETAS, id: `${id}g`, x, y: 0, z: 0, L: c.c, A: hg, P, R: REGRAS.estilo.rodape, G: 2, puxModelo: A_.puxGav || pux, cor },
    { ...CAIXA, id: `${id}n`, tipo: 'caixa', x, y: hg, z: 0, L: c.c, A: base - hg, P, R: 0, N: 1, n: 0, cor: A_.nicho },
    { ...CAIXA, id: `${id}p`, tipo: 'caixa', x, y: base, z: 0, L: c.c, A, P, R: 0, N: 1, n: 1, puxModelo: pux, cor },
  ])
  return [...torre('ta', 0), ...torre('tb', W - c.c),
    { ...CAIXA, id: 'pt', tipo: 'caixa', x: c.c, y: base, z: 0, L: c.bw, A, P, R: 0, N: 1, n: 2 * Math.round(c.bw / 900), puxModelo: pux, cor },
    { ...APARELHO, id: 'ptl', ap: 'ledbarra', x: c.c + 40, y: base - 6, z: P - 60, L: c.bw - 80, A: 6, P: 30 }]
}

/** Apoio de 150 mm atrás da cabeceira: tampo, laterais e fita de luz virada para a parede. */
export function apoioDoNicho(c, espessura, cor) {
  const W = c.bw + 2 * c.c, N = REGRAS.cama.formatos.nicho, E = 18, H = c.topo
  return [
    { ...PAINEL, id: 'nt', orient: 'horizontal', x: 0, y: H - 25, z: 0, L: W, A: 25, P: N.P + espessura, e: 25, cor },
    ...[0, W - E].map((x, i) => ({ ...PAINEL, id: `nl${i + 1}`, orient: 'lateral', x, y: 0, z: 0, L: E, A: H - 25, P: N.P, e: E, cor })),
  ]
}
