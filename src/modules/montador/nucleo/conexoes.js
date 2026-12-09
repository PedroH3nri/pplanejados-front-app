import { pecasNoAmbiente, recortesTampo } from './geometria.js'

// Conferência do ambiente: apoio, união lateral, vãos, corredor da ilha, colisão e paredes.
// Espelha app/modules/montador/services/conexoes.py do back; os dois passam por casos/conexoes.json.

export const AMBIENTE_PADRAO = { L: 3000, P: 2200, A: 2700, vaoMin: 600, vaoCook: 650 }
const FORA_DA_CAIXA = new Set(['cooktop', 'queimador', 'cuba', 'rodabanca'])
const SUSPENSO = 1000
const NOME_TIPO = { caixa: 'Caixa em chapa', metalon: 'Estrutura em metalon', gaveteiro: 'Gaveteiro', nicho: 'Nicho', porta: 'Porta', gavetas: 'Gavetas', aparelho: 'Eletrodoméstico', pes: 'Pés palito', painel: 'Chapa', barra: 'Barra de metalon' }
const SEM_TIPO = new RegExp(` \\((?:${Object.values(NOME_TIPO).map((n) => n.toLowerCase()).join('|')})\\)`, 'g')

/** Milímetros arredondados com ponto no milhar (1.000). */
export const mm = (v) => Math.round(v).toLocaleString('pt-BR')

/** Caixa que envolve as duas. */
const juntar = (a, b) => ({ x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), y0: Math.min(a.y0, b.y0), y1: Math.max(a.y1, b.y1), z0: Math.min(a.z0, b.z0), z1: Math.max(a.z1, b.z1) })

/** Quanto as caixas se sobrepõem em x, y e z (negativo é folga). */
const sobrepoe = (a, b) => [Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0), Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0)]

/** Uma caixa fica em cima (ou embaixo) da outra, olhando de cima. */
const sobre = (a, b) => { const [ox, , oz] = sobrepoe(a, b); return ox > 2 && oz > 2 }

/** O elemento é um dos aparelhos citados. */
const ap = (el, ...nomes) => el.tipo === 'aparelho' && nomes.includes(el.ap)

/** Prepara peças, caixas por elemento e por móvel, e nomes. */
function preparar(projeto, catalogo) {
  const amb = { ...AMBIENTE_PADRAO, ...(projeto.amb || {}) }
  const els = projeto.elementos
  const moveis = projeto.moveis?.length ? projeto.moveis : [{ id: 'm1', nome: projeto.nome }]
  const pecas = {}, caixa = {}
  for (const el of els) {
    pecas[el.id] = pecasNoAmbiente(el, catalogo)
    const dentro = pecas[el.id].filter((p) => !FORA_DA_CAIXA.has(p.g))
    if (dentro.length) caixa[el.id] = dentro.reduce(juntar)
  }
  const movelDe = (el) => el.movel || 'm1'
  const nomeMovel = (mid) => moveis.find((m) => m.id === mid)?.nome || 'Móvel'
  const nomeEl = (el) => {
    const varios = els.filter((o) => movelDe(o) === movelDe(el)).length > 1
    return nomeMovel(movelDe(el)) + (varios ? ` (${NOME_TIPO[el.tipo].toLowerCase()})` : '')
  }
  const caixaMovel = (mid) => {
    const cs = els.filter((e) => movelDe(e) === mid && caixa[e.id]).map((e) => caixa[e.id])
    return cs.length ? cs.reduce(juntar) : null
  }
  const idsDoMovel = (mid) => els.filter((e) => movelDe(e) === mid).map((e) => e.id)
  return { amb, els, moveis, pecas, caixa, movelDe, nomeMovel, nomeEl, caixaMovel, idsDoMovel }
}

/** Confere o ambiente inteiro e resume em "Tudo encaixado" ou nos pontos para conferir. */
export function conferir(projeto, catalogo) {
  const a = preparar(projeto, catalogo)
  let conexoes = [...pares(a), ...vaos(a)]
  for (const m of a.moveis) conexoes.push(...movel(a, m))
  conexoes = semRepetidas(a, conexoes)
  const n = conexoes.filter((c) => c.tipo !== 'ok').length
  const resumo = n ? `${n} ${n === 1 ? 'ponto' : 'pontos'} para conferir` : 'Tudo encaixado'
  return { resumo, pontos_para_conferir: n, conexoes }
}

/** Monta uma conexão no mesmo formato do back. */
const conexao = (tipo, ids, titulo, detalhe, correcao = null) => ({ tipo, ids, titulo, detalhe, correcao })

/** Ajuste sugerido: mover um móvel inteiro. */
const correcao = (texto, movel, { dx = 0, dy = 0, dz = 0 }) => ({ texto, movel, dx, dy, dz })

/** Colisão, apoio e união lateral entre elementos de móveis diferentes. */
function pares(a) {
  const out = []
  a.els.forEach((p, i) => a.els.slice(i + 1).forEach((q) => {
    if (a.movelDe(p) === a.movelDe(q) || !a.caixa[p.id] || !a.caixa[q.id]) return
    out.push(...par(a, p, q))
  }))
  return out
}

/** Sofá com chaise: a caixa dele tem um canto vazio. */
const sofaEmL = (el) => el.tipo === 'aparelho' && el.ap === 'sofa' && (el.chaise === 'esquerda' || el.chaise === 'direita')

/** Alguma peça de um elemento ocupa o espaço de uma peça do outro. */
const pecasBatem = (a, p, q) => a.pecas[p.id].some((x) => a.pecas[q.id].some((y) => Math.min(...sobrepoe(x, y)) > 2))

/** Confere um par de elementos de móveis diferentes. */
function par(a, el1, el2) {
  const c1 = a.caixa[el1.id], c2 = a.caixa[el2.id]
  const [ox, oy, oz] = sobrepoe(c1, c2)
  if (Math.min(ox, oy, oz) > 2) {
    if ((sofaEmL(el1) || sofaEmL(el2)) && !pecasBatem(a, el1, el2)) return []
    return [conexao('erro', [el1.id, el2.id], 'Colisão', `${a.nomeEl(el1)} e ${a.nomeEl(el2)} ocupam o mesmo espaço (${mm(Math.min(ox, oy, oz))} mm). Afaste um dos dois.`)]
  }
  const out = []
  for (const [p, cp, q, cq] of [[el1, c1, el2, c2], [el2, c2, el1, c1]]) {
    if (Math.abs(cp.y1 - cq.y0) <= 2 && ox > 2 && oz > 2) {
      const sobra = Math.round(cq.z1 - cp.z1)
      const fim = sobra > 0 ? `; sobra ${sobra} mm na frente (pingadeira).` : '.'
      out.push(conexao('ok', [p.id, q.id], 'Apoio', `${a.nomeEl(q)} apoiada sobre ${a.nomeEl(p)}. Fixar com cantoneira por baixo e silicone${fim}`))
    }
    if (Math.abs(cp.x1 - cq.x0) <= 2 && oy > 2 && oz > 2) {
      out.push(conexao('ok', [p.id, q.id], 'União lateral', `${a.nomeEl(p)} encosta em ${a.nomeEl(q)}: ${Math.max(2, Math.ceil(oy / 400))} parafusos de união, frentes alinhadas.`))
    }
  }
  return out
}

/** Vão entre a bancada (ou o que estiver logo abaixo) e cada elemento suspenso. */
function vaos(a) {
  const out = []
  for (const up of a.els) {
    const u = a.caixa[up.id]
    if (!u || u.y0 < SUSPENSO) continue
    const abaixo = a.els.filter((o) => a.movelDe(o) !== a.movelDe(up) && a.caixa[o.id] && a.caixa[o.id].y1 <= u.y0 + 1 && sobre(a.caixa[o.id], u))
    if (!abaixo.length) continue
    const baixo = abaixo.reduce((m, o) => (a.caixa[o.id].y1 > a.caixa[m.id].y1 ? o : m))
    out.push(...vao(a, up, u, baixo))
  }
  return out
}

/** Confere o vão de um suspenso sobre o elemento de baixo. */
function vao(a, up, u, baixo) {
  const v = Math.round(u.y0 - a.caixa[baixo.id].y1), mid = a.movelDe(up), ids = [baixo.id, up.id]
  if (ap(baixo, 'geladeira')) {
    if (v < 30) return [conexao('aviso', ids, `Folga de ${mm(v)} mm`, `${a.nomeEl(up)} sobre a geladeira: deixe pelo menos 30 mm para a ventilação (confira o manual).`, correcao(`Subir o aéreo ${30 - v} mm`, mid, { dy: 30 - v }))]
    return [conexao('ok', ids, 'Sobre a geladeira', `${a.nomeEl(up)} com ${mm(v)} mm de folga para a ventilação.`)]
  }
  if (baixo.tipo === 'aparelho' && baixo.ap !== 'fogao') return []
  if (ap(up, 'pendente', 'barra', 'parede', 'tv')) return []
  if (a.els.some((o) => o !== up && a.movelDe(o) === mid && a.caixa[o.id] && Math.abs(a.caixa[o.id].y1 - u.y0) <= 2 && sobre(a.caixa[o.id], u))) return []
  const coifaEmCima = a.els.some((o) => ap(o, 'coifa') && a.movelDe(o) === mid && a.caixa[o.id] && sobre(a.caixa[o.id], u))
  if (ap(baixo, 'fogao') && up.tipo !== 'aparelho' && coifaEmCima) return []
  const sobreCooktop = ap(baixo, 'fogao') || (baixo.tipo === 'painel' && recortesTampo(baixo).some((r) => r.tipo === 'cooktop' && r.cx + (baixo.x || 0) + r.w / 2 > u.x0 && r.cx + (baixo.x || 0) - r.w / 2 < u.x1))
  const minimo = sobreCooktop ? a.amb.vaoCook : a.amb.vaoMin
  const titulo = `Vão de ${mm(v)} mm`, entre = `Entre ${a.nomeEl(baixo)} e ${a.nomeEl(up)}`
  if (v < minimo) {
    const regra = sobreCooktop ? `Está em cima do cooktop: o mínimo deste projeto é ${mm(minimo)} mm (confira o manual do cooktop e da coifa).` : `O mínimo deste projeto é ${mm(minimo)} mm.`
    const falta = Math.round(minimo - v)
    return [conexao('aviso', ids, titulo, `${entre}. ${regra}`, correcao(`Subir o aéreo ${falta} mm`, mid, { dy: falta }))]
  }
  let fim
  if (sobreCooktop) fim = `. Sobre o fogão: o mínimo deste projeto é ${mm(minimo)} mm (confira o manual da coifa).`
  else if (v > 800) fim = '. Acima de 800 mm o aéreo fica alto para alcançar.'
  else fim = `. Dentro do mínimo do projeto (${mm(minimo)} mm).`
  return [conexao('ok', ids, titulo, entre + fim)]
}

/** Como o móvel fica preso (parede, piso, teto, ilha) e se cabe nas paredes medidas. */
function movel(a, m) {
  const c = a.caixaMovel(m.id)
  if (!c) return []
  const ids = a.idsDoMovel(m.id), nome = a.nomeMovel(m.id), doMovel = a.els.filter((e) => a.movelDe(e) === m.id)
  const out = []
  if (m.solto === 'ilha') out.push(ilha(a, m, c, ids, nome))
  else if (m.solto === 'teto') {
    const coifa = doMovel.some((e) => ap(e, 'coifailha')) ? 'coifa fixada na laje com chumbador e duto até a saída de ar; ' : ''
    out.push(conexao('ok', ids, 'Preso no teto', `${nome}: ${coifa}pendentes no ponto de luz do teto.`))
  } else if (m.solto) out.push(conexao('ok', ids, 'Solto', `${nome}: peças soltas, fora da marcenaria.`))
  else out.push(naParede(a, m, c, ids, nome))
  const tol = doMovel.every((e) => ap(e, 'parede')) ? 20 : 1
  if (c.x1 > a.amb.L + tol || c.y1 > a.amb.A + 1 || c.z1 > a.amb.P + tol) out.push(conexao('erro', ids, 'Fora do ambiente', `${nome} passa das paredes medidas. Confira as medidas do ambiente.`))
  return out
}

/** Corredor entre a ilha e o balcão da parede: de 900 a 1.200 mm. */
function ilha(a, m, c, ids, nome) {
  const soltos = new Set(a.moveis.filter((o) => o.solto).map((o) => o.id))
  const dist = a.els.filter((e) => {
    const b = a.caixa[e.id]
    return !soltos.has(a.movelDe(e)) && b && b.y0 < SUSPENSO && (b.z1 <= c.z0 + 1 || b.z0 >= c.z1 - 1) && Math.min(b.x1, c.x1) - Math.max(b.x0, c.x0) > 2
  }).map((e) => { const b = a.caixa[e.id]; return b.z1 <= c.z0 + 1 ? c.z0 - b.z1 : b.z0 - c.z1 })
  if (!dist.length) return conexao('ok', ids, 'Ilha', `${nome} solta no ambiente, sem balcão em frente.`)
  const cor = Math.round(Math.min(...dist)), titulo = `Corredor de ${mm(cor)} mm`, entre = `Entre ${nome.toLowerCase()} e o balcão da parede`
  if (cor < 900) return conexao('aviso', ids, titulo, `${entre}. Para duas pessoas e porta de lava-louças aberta, deixe de 900 a 1.200 mm.`, correcao('Afastar para 1.000 mm', m.id, { dz: 1000 - cor }))
  if (cor > 1300) return conexao('ok', ids, titulo, `${entre}. Acima de 1.300 mm a cozinha fica com passos demais entre pia e cooktop.`)
  const temCooktop = a.els.some((e) => a.movelDe(e) === m.id && e.tipo === 'painel' && recortesTampo(e).some((r) => r.tipo === 'cooktop'))
  const energia = temCooktop ? '; elétrica do cooktop pelo piso.' : '; tomada no piso ou na lateral da ilha para os eletroportáteis.'
  return conexao('ok', ids, titulo, `${entre}: dentro do recomendado (900 a 1.200 mm). Ilha presa no piso com cantoneiras${energia}`)
}

/** Móvel preso na parede do fundo ou da frente; avisa se ficou afastado. */
function naParede(a, m, c, ids, nome) {
  const fundo = c.z0, frente = a.amb.P - c.z1
  if (Math.min(fundo, frente) > 2) {
    const naFrente = frente < fundo, dz = naFrente ? frente : fundo
    return conexao('aviso', ids, 'Afastado da parede', `${nome} está a ${mm(dz)} mm da parede ${naFrente ? 'da frente' : 'do fundo'}.`, correcao('Encostar na parede', m.id, { dz: naFrente ? dz : -dz }))
  }
  if (c.y0 >= SUSPENSO) return conexao('ok', ids, 'Pendurado na parede', `${nome}: trilho de aço e 2 suportes reguláveis por módulo, bucha 8 na alvenaria.`)
  const fixacao = c.y0 > 2 ? ': rodabanca de 100 mm e silicone na junta com a parede.' : ': sapatas reguláveis e 2 cantoneiras na parede.'
  return conexao('ok', ids, 'Encostado na parede', nome + fixacao)
}

/** Junta conexões com o mesmo título entre os mesmos móveis (sem o tipo do elemento). */
function semRepetidas(a, conexoes) {
  const porId = Object.fromEntries(a.els.map((e) => [e.id, e]))
  const chave = (c) => `${c.titulo}|${c.ids.filter((i) => porId[i]).map((i) => a.movelDe(porId[i])).sort().join(',')}`
  const out = [], vistos = new Map()
  for (const c of conexoes) {
    const k = chave(c)
    if (!vistos.has(k)) { vistos.set(k, out.length); out.push(c); continue }
    const j = vistos.get(k)
    out[j] = { ...out[j], ids: [...new Set([...out[j].ids, ...c.ids])], detalhe: out[j].detalhe.replace(SEM_TIPO, '') }
  }
  return out
}

/** Move um móvel inteiro, como pede a correção de uma conexão. */
export function aplicarCorrecao(projeto, { movel: mid, dx = 0, dy = 0, dz = 0 }) {
  return { ...projeto, elementos: projeto.elementos.map((e) => ((e.movel || 'm1') === mid ? { ...e, x: (e.x || 0) + dx, y: (e.y || 0) + dy, z: (e.z || 0) + dz } : e)) }
}
