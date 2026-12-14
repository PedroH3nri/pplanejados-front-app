import { MEDIDAS_PADRAO } from './aparelhos.js'
import { pecasDoElemento } from './geometria.js'

// Linha de cozinha: gera os móveis encostados na parede do fundo, da esquerda para a direita.
// Espelha app/modules/montador/services/cozinha.py do back; os dois passam por casos/linhas.json.

export const ALTURAS_PADRAO = { pes: 150, corpo: 700, tampo: 20, topo: 2300, aereo: 650, profB: 540, profA: 350 }
export const ACABAMENTO_PADRAO = { base: 'pes', tex: 'cinza-fosco', pux: 'cava-reta', pedra: 'sao-gabriel', nichoPreto: true }
export const NOMES_MODULOS = { torre: 'Torre quente', portas: 'Balcão com portas', pia: 'Balcão da pia', gav: 'Gaveteiro', fogao: 'Vão do fogão de piso', geladeira: 'Vão da geladeira', livre: 'Vão livre' }
export const NOMES_ANDARES = { porta: 'Porta', forno: 'Nicho do forno', micro: 'Nicho do micro-ondas', nicho: 'Nicho aberto', gavetas: '2 gavetas', basculante: 'Basculante' }
const NOMES_MOVEIS = { m1: 'Torre quente', m2: 'Balcões', m3: 'Fogão', m4: 'Geladeira', m5: 'Aéreos' }
const BALCOES = new Set(['portas', 'pia', 'gav'])
export const SEM_TEXTURA = new Set(['ap-corpo', 'ap-porta', 'ap-escuro', 'ap-vidro', 'ap-inox', 'ap-pe', 'ap-madeira', 'ap-luz', 'ap-borracha', 'ap-visor', 'ap-tecido', 'ap-garrafa', 'ap-lacre', 'ap-papel', 'cooktop', 'queimador', 'cuba', 'led', 'dobradica', 'trilho', 'rodabanca', 'rev-tijolo', 'rev-junta', 'rev-cimento', 'ap-couro', 'ap-tapete', 'ap-tapete2'])

/** Módulo novo com as medidas padrão do tipo. */
export function moduloPadrao(tipo) {
  const d = {
    torre: { L: 600, andares: [{ t: 'porta', A: 700 }, { t: 'forno', A: 450 }, { t: 'micro', A: 450 }, { t: 'basculante', A: 0 }] },
    portas: { L: 800, n: 2, aereo: true },
    pia: { L: 800, n: 2, aereo: true },
    gav: { L: 400, G: 2, aereo: true },
    fogao: { L: 780, aereo: true },
    geladeira: { L: 740, aereo: true },
    livre: { L: 300, aereo: false },
  }[tipo]
  return { tipo, ...JSON.parse(JSON.stringify(d)) }
}

/** Dobradiças recomendadas pela altura da porta: 2, 3, 4 ou 5. */
export const dobRecomendadas = (a) => (a <= 900 ? 2 : a <= 1600 ? 3 : a <= 2200 ? 4 : 5)

/** Configuração das portas: lado de abertura e dobradiças pela altura. */
const portas = (n, lado, A) => Array.from({ length: n }, (_, i) => ({ lado: lado || (i < n / 2 ? 'esquerda' : 'direita'), dob: lado === 'cima' ? 2 : dobRecomendadas(A) }))

/** Monta a cozinha da linha: elementos, móveis, texturas e a largura usada da parede. */
export function gerarLinha(linha, alturas = {}) {
  const alt = { ...ALTURAS_PADRAO, ...alturas }, ac = { ...ACABAMENTO_PADRAO, ...(linha.acab || {}) }
  const els = []
  const ad = (o) => els.push({ id: `e${els.length + 1}`, z: 0, rot: 0, ...o })
  const caixa = (o) => ad({ tipo: 'caixa', e: 18, D: 0, N: 1, R: 0, fundo: true, matCaixa: 'mdf', matPortas: 'mdf', puxModelo: ac.pux, ...o })
  const gaveteiro = (o) => ad({ tipo: 'gaveteiro', e: 18, trilho: 'telescopico', fundo: true, matCaixa: 'mdf', matFrentes: 'mdf', puxModelo: ac.pux, ...o })
  const pes = ac.base === 'pes', yb = pes ? alt.pes : 0, R = pes ? 0 : alt.pes, P = alt.profB, Pt = alt.profB + 20
  let x = 0, trecho = null
  const trechos = []
  for (const m of linha.mods) {
    const L = Math.max(100, Math.round(m.L || 0))
    if (BALCOES.has(m.tipo)) {
      if (!trecho) { trecho = { x0: x, x1: x, pias: [] }; trechos.push(trecho) }
      trecho.x1 = x + L
      if (m.tipo === 'pia') trecho.pias.push(x + L / 2)
    } else trecho = null
    if (m.tipo === 'torre') {
      if (pes) ad({ movel: 'm1', tipo: 'pes', x, y: 0, L, A: alt.pes, P: Pt, diam: 30 })
      const andares = m.andares?.length ? m.andares : moduloPadrao('torre').andares
      let y = yb
      andares.forEach((a, j) => {
        const r0 = j === 0 ? R : 0, A = Math.max(150, j === andares.length - 1 ? alt.topo - y : Math.round(a.A || 0)) + r0
        if (a.t === 'porta' || a.t === 'basculante') caixa({ movel: 'm1', x, y, L, A, P: Pt, N: a.t === 'porta' ? 1 : 0, n: 1, R: r0, cfgPortas: portas(1, a.t === 'basculante' ? 'cima' : 'direita', A) })
        else if (a.t === 'gavetas') gaveteiro({ movel: 'm1', x, y, L, A, P: Pt, R: r0, G: 2 })
        else {
          ad({ movel: 'm1', tipo: 'nicho', x, y, L, A, P: Pt, e: 18, D: 0, N: a.t === 'nicho' ? 1 : 0, n: 0, R: 0, raio: 0, fundo: true, matCaixa: 'mdf', nichoEscuro: ac.nichoPreto })
          const d = MEDIDAS_PADRAO[a.t]
          if (d) ad({ movel: 'm1', tipo: 'aparelho', ap: a.t, x: x + Math.round((L - d.L) / 2), y: y + 18, z: Pt - d.P - 20, ...d, L: Math.min(d.L, L - 60) })
        }
        y += A
      })
    } else if (BALCOES.has(m.tipo)) {
      if (pes) ad({ movel: 'm2', tipo: 'pes', x, y: 0, L, A: alt.pes, P, diam: 30 })
      if (m.tipo === 'gav') gaveteiro({ movel: 'm2', x, y: yb, L, A: alt.corpo + R, P, R, G: m.G || 2 })
      else {
        const n = m.n || (L > 600 ? 2 : 1)
        caixa({ movel: 'm2', x, y: yb, L, A: alt.corpo + R, P, n, R, cfgPortas: portas(n, n === 1 ? 'direita' : null, alt.corpo) })
      }
    } else if (m.tipo === 'fogao' || m.tipo === 'geladeira') {
      const d = MEDIDAS_PADRAO[m.tipo], largura = Math.min(d.L, L)
      ad({ movel: m.tipo === 'fogao' ? 'm3' : 'm4', tipo: 'aparelho', ap: m.tipo, x: x + Math.round((L - largura) / 2), y: 0, ...d, L: largura })
    }
    if (m.aereo && m.tipo !== 'torre' && m.tipo !== 'livre') {
      const curto = m.tipo === 'fogao' || m.tipo === 'geladeira', A = curto ? 400 : alt.aereo, n = curto ? 1 : L > 600 ? 2 : 1
      caixa({ movel: 'm5', x, y: alt.topo - A, L, A, P: alt.profA, N: curto ? 0 : 1, n, cfgPortas: portas(n, curto ? 'cima' : n === 1 ? 'direita' : null, A), led: curto ? 'nenhum' : 'embaixo', ledCor: 'neutra', ledAcion: 'interruptor' })
      if (m.tipo === 'fogao') {
        const cL = Math.min(600, L - 100)
        ad({ movel: 'm5', tipo: 'aparelho', ap: 'coifa', x: x + Math.round((L - cL) / 2), y: alt.topo - A - 100, L: cL, A: 100, P: 480 })
      }
    }
    x += L
  }
  for (const t of trechos) {
    ad({ movel: 'm2', tipo: 'painel', x: t.x0, y: alt.pes + alt.corpo, L: t.x1 - t.x0, A: 600, P: P + 40, orient: 'horizontal', raio: 0, cantos: 'todos', mat: 'pedra', pedra: ac.pedra, e: alt.tampo, borda: 'reta', rodabanca: 0, cooktop: 0, cuba: t.pias.length ? 'simples' : 'nenhum', cubaX: t.pias.length ? Math.round(t.pias[0] - t.x0) : 0 })
  }
  const moveis = Object.keys(NOMES_MOVEIS).filter((id) => els.some((e) => e.movel === id)).map((id) => ({ id, nome: NOMES_MOVEIS[id] }))
  return { elementos: els, moveis, ov: texturizar(els, ac.tex), larguraUsada: x }
}

/** Textura única em toda peça de móvel; aparelhos, pedra, LED e ferragens ficam de fora. */
export function texturizar(els, tex, ov = {}) {
  for (const el of els) {
    if (el.mat === 'pedra') continue
    for (const p of pecasDoElemento(el)) {
      if (SEM_TEXTURA.has(p.g) || p.g.startsWith('gav-')) continue
      ov[`${el.id}/${p.id}`] = { tex: el.nichoEscuro ? 'preto-tx' : tex }
    }
  }
  return ov
}
