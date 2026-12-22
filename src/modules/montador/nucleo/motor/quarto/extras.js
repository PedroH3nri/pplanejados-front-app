// Itens do pedido livre que o arranjo das rodadas não tem: poltrona de leitura, penteadeira, cômoda,
// estante e espelho de corpo. Entram depois do arranjo (cama, TV, guarda-roupa e mesa), nas paredes
// livres, sem bater em nada, sem fechar a frente de ninguém e com a porta chegando à frente deles.
import { acabamento } from '../comum/estilos.js'
import { acabamentoSala } from '../sala/estilos.js'
import { acessivel, APARELHO, bancoCabe, CAIXA, compativeis, falhaNaPlanta, METALON, PAINEL, ret } from './motor.js'
import { REGRAS } from './regras.js'

const E = 18

/** Medidas de cada extra (envelope na parede), a frente livre de uso e onde ele prefere ficar. */
export const EXTRAS = {
  poltrona: { nome: 'Poltrona de leitura', L: 1250, P: 850, topo: 1000, frente: 600, perto: 'janela', estreita: 850 },
  penteadeira: { nome: 'Penteadeira', L: 1000, P: 450, topo: 1950, frente: 700, perto: 'janela' },
  comoda: { nome: 'Cômoda', L: 1000, P: 500, topo: 850, frente: 700, perto: 'cama' },
  estante: { nome: 'Estante de livros', L: 900, P: 350, topo: 2200, frente: 600, perto: 'canto' },
  espelho: { nome: 'Espelho de corpo', L: 600, P: 30, topo: 1900, frente: 600, perto: 'guarda', fino: true },
}

// na parede da janela a poltrona fica à frente da cortina
const RECUO_CORTINA = REGRAS.cortina.prof + 50
const PRINCIPAIS = ['cama', 'tv', 'guarda', 'mesa']

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const centro = (r) => [(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2]

/** Lugares possíveis do extra em cada parede, de 50 em 50 mm. */
function lugares(L, id) {
  const X = EXTRAS[id], out = []
  for (const p of L.ps) {
    const naJanela = L.zonas.janelas.some((j) => j.parede === p.letra)
    const d0 = id === 'poltrona' && naJanela ? RECUO_CORTINA : 0
    // a poltrona também tenta a versão estreita (sem a luminária de piso ao lado; a luz vem do pendente)
    for (const w of [X.L, ...(X.estreita ? [X.estreita] : [])]) for (let s0 = 0; s0 + w <= p.comprimento; s0 += REGRAS.passo) {
      const corpoR = ret(p, s0, s0 + w, d0, d0 + X.P, X.nome)
      out.push({
        tipo: id, id, p, parede: p.letra, s0, s1: s0 + w, L: w, estreita: w < X.L, prof: d0 + X.P, d0, topo: X.topo,
        pe: X.fino ? [] : [corpoR], fino: X.fino ? [corpoR] : [], usos: [ret(p, s0, s0 + w, d0 + X.P, d0 + X.P + X.frente, `frente: ${X.nome.toLowerCase()}`)],
      })
    }
  }
  return out
}

/** Quanto menor, melhor: perto do que o extra pede (janela, cama, guarda-roupa) e encostado num canto ou vizinho. */
function custo(it, c, L) {
  const X = EXTRAS[it.id], meio = centro(it.fino[0] || it.pe[0])
  const alvo = X.perto === 'janela' ? L.zonas.janelas.map((j) => centro(j.r))
    : X.perto === 'cama' ? c.cama.pe.map(centro)
    : X.perto === 'guarda' ? c.guarda.pe.map(centro) : []
  const perto = alvo.length ? Math.min(...alvo.map((a) => dist(a, meio))) : 0
  const vizinhos = [...PRINCIPAIS.map((k) => c[k]), ...(c.extras || [])].filter((o) => o.parede === it.parede && !o.ausente)
  const folgas = [it.s0, it.p.comprimento - it.s1, ...vizinhos.flatMap((o) => [Math.abs(it.s0 - o.s1), Math.abs(o.s0 - it.s1)])]
  return perto + 0.5 * Math.min(...folgas) + (it.estreita ? 400 : 0)
}

/** Põe um extra no quarto montado; null se não há lugar que respeite a planta, os móveis e a circulação. */
function porUm(c, L, id) {
  const outros = [...PRINCIPAIS.map((k) => c[k]).filter((o) => !o.ausente), ...(c.extras || [])]
  const livres = lugares(L, id).filter((it) => !falhaNaPlanta(L, it) && outros.every((o) => compativeis(o, it)))
  livres.sort((a, b) => custo(a, c, L) - custo(b, c, L))
  for (const it of livres.slice(0, 40)) {
    if (acessivel({ ...c, extras: [...(c.extras || []), it] }, L).ok) return it
  }
  return null
}

/** Tenta os extras pedidos (os obrigatórios primeiro) numa combinação; devolve a cópia com os que couberam. */
function tentar(c0, L, pedidos) {
  const c = { ...c0, cama: { ...c0.cama }, extras: [] }, faltou = []
  for (const { id, peso } of [...pedidos].sort((a, b) => (a.peso === b.peso ? 0 : a.peso === 'obrigatoria' ? -1 : 1))) {
    if (id === 'banco') { if (c.cama.ausente || !bancoCabe(c, L)) faltou.push({ id, peso }); else c.cama.banco = true; continue }
    const it = EXTRAS[id] && porUm(c, L, id)
    if (it) c.extras.push(it)
    else if (EXTRAS[id]) faltou.push({ id, peso })
  }
  return { c, faltou }
}

/**
 * Escolhe, entre as melhores combinações do motor, a que acomoda todos os extras obrigatórios
 * (senão, a que acomoda mais deles) e põe também os "se couber" que cabem.
 */
export function comExtras(melhores, L, pedidos) {
  let melhor = null
  for (const c of melhores) {
    const t = tentar(c, L, pedidos), obrig = t.faltou.filter((f) => f.peso === 'obrigatoria').length
    if (!melhor || obrig < melhor.obrig || (obrig === melhor.obrig && t.faltou.length < melhor.t.faltou.length)) melhor = { t, obrig }
    if (!t.faltou.length) break
  }
  return melhor.t
}

/** Elementos da poltrona de leitura: poltrona no estilo da sala e luminária de piso ao lado. */
function poltronaEls(it, estilo) {
  const S = acabamentoSala(estilo), d = it.d0
  if (it.estreita) return [
    { ...APARELHO, id: 'xp', ap: 'poltrona', modelo: S.sofaModelo || '', x: 25, y: 0, z: d + 25, L: 800, A: 850, P: 800 },
    { ...APARELHO, id: 'xl', ap: 'pendente', domo: true, x: 275, y: 1500, z: d + 275, L: 300, A: 1100, P: 300 },
  ]
  return [
    { ...APARELHO, id: 'xl', ap: 'luminaria', x: 0, y: 0, z: d + 225, L: 400, A: 1600, P: 400 },
    { ...APARELHO, id: 'xp', ap: 'poltrona', modelo: S.sofaModelo || '', x: 450, y: 0, z: d + 25, L: 800, A: 850, P: 800 },
  ]
}

/** Penteadeira: tampo suspenso em duas laterais, gaveta sob o tampo, espelho na parede e banqueta. */
function penteadeiraEls(A_) {
  const X = EXTRAS.penteadeira, H = 750, TP = 30, lat = (id, x) => ({ ...PAINEL, id, orient: 'lateral', x, y: 0, z: 0, L: E, A: H - TP, P: X.P, e: E, cor: A_.tampo })
  return [
    { ...PAINEL, id: 'xt', orient: 'horizontal', x: 0, y: H - TP, z: 0, L: X.L, A: TP, P: X.P, e: TP, cor: A_.tampo },
    lat('xa', 0), lat('xb', X.L - E),
    { ...CAIXA, id: 'xg', tipo: 'gaveteiro', x: X.L - E - 450, y: H - TP - 180, z: 0, L: 450, A: 180, P: X.P - 50, R: 0, G: 1, trilho: 'telescopico', n: 0, puxModelo: A_.puxGav || A_.pux, cor: A_.caixa },
    { ...APARELHO, id: 'xe', ap: 'espelhobanho', formato: 'retangular', moldura: A_.metalon ? 'preta' : 'madeira', x: (X.L - 700) / 2, y: 1000, z: 4, L: 700, A: 900, P: 30 },
    { ...APARELHO, id: 'xq', ap: 'banqueta', x: (X.L - 420) / 2, y: 0, z: X.P - 120, L: 420, A: 450, P: 420 },
  ]
}

/** Cômoda de 4 gavetas sobre rodapé, na cor dos criados. */
function comodaEls(A_) {
  const X = EXTRAS.comoda
  return [{ ...CAIXA, id: 'xc', tipo: 'gaveteiro', x: 0, y: 0, z: 0, L: X.L, A: X.topo, P: X.P, R: REGRAS.estilo.rodape, G: 4, trilho: 'telescopico', n: 0, puxModelo: A_.puxGav || A_.pux, cor: A_.caixa }]
}

/** Estante de livros: metalon no estilo industrial, senão laterais e prateleiras na cor dos nichos. */
function estanteEls(A_) {
  const X = EXTRAS.estante, n = 4
  if (A_.comp === 'metalon') return [{ ...METALON, id: 'xm', x: 0, y: 0, z: 0, L: X.L, A: X.topo, P: X.P, N: n }]
  const vao = (X.topo - 100 - E) / (n + 1), lat = (id, x) => ({ ...PAINEL, id, orient: 'lateral', x, y: 0, z: 0, L: E, A: X.topo, P: X.P, e: E, cor: A_.nicho })
  const hor = (id, y) => ({ ...PAINEL, id, orient: 'horizontal', x: E, y, z: 0, L: X.L - 2 * E, A: E, P: X.P, e: E, cor: A_.nicho })
  return [lat('xa', 0), lat('xb', X.L - E), hor('xh0', 100), hor('xht', X.topo - E), ...Array.from({ length: n }, (_, k) => hor(`xh${k + 1}`, Math.round(100 + (k + 1) * vao)))]
}

/** Espelho de corpo na parede: retangular, moldura preta no industrial e de madeira nos outros. */
function espelhoEls(A_) {
  return [{ ...APARELHO, id: 'xe', ap: 'espelhobanho', formato: 'retangular', moldura: A_.metalon ? 'preta' : 'madeira', x: 0, y: 250, z: 0, L: EXTRAS.espelho.L, A: 1600, P: 30 }]
}

/** Móvel de um extra no formato do arranjo do motor. */
function movelDoExtra(it, estilo, A_) {
  const X = EXTRAS[it.id]
  const els = it.id === 'poltrona' ? poltronaEls(it, estilo) : it.id === 'penteadeira' ? penteadeiraEls(A_) : it.id === 'comoda' ? comodaEls(A_) : it.id === 'estante' ? estanteEls(A_) : espelhoEls(A_)
  return { mv: { nome: X.nome, parede: it.parede, inicio_mm: it.s0, largura_mm: it.L, altura_mm: X.topo, profundidade_mm: it.prof, altura_do_chao_mm: 0, intencao: X.nome, porque: 'Pedido do cliente.', atende: [], papel: 'apoio' }, els }
}

/** Junta os extras ao resultado de montar (arranjo e elementos), no acabamento do estilo. */
export function juntarExtras(m, c, estilo) {
  if (!c.extras?.length) return m
  const A_ = acabamento(estilo), partes = c.extras.map((it) => movelDoExtra(it, estilo, A_))
  return { ...m, arranjo: { ...m.arranjo, moveis: [...m.arranjo.moveis, ...partes.map((x) => x.mv)] }, moveis: [...m.moveis, ...partes.map((x) => x.els)] }
}
