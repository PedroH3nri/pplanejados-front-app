import { pecasNoAmbiente, recortesTampo } from './geometria.js'
import { LETRAS, alturaCanto, dentro, distanciaParede, paredes, teto } from './planta.js'

// Conferência do ambiente: apoio, união lateral, vãos, corredor da ilha, colisão e paredes.
// Espelha app/modules/montador/services/conexoes.py do back; os dois passam por casos/conexoes.json.

export const AMBIENTE_PADRAO = { L: 3000, P: 2200, A: 2700, vaoMin: 600, vaoCook: 650 }
const FORA_DA_CAIXA = new Set(['cooktop', 'queimador', 'cuba', 'rodabanca'])
const SUSPENSO = 1000
// RENTE_AO_CHAO: tapete e o que fica rente ao chão não fecham a passagem; só a folha da porta, que varre a 10 mm do piso
const RENTE_AO_CHAO = 20
// FRENTE_PORTA: livre na frente da porta, como o batente dos motores (a folha que abre para dentro conta à parte)
const FRENTE_PORTA = 400
const ENCOSTADO = 30, FRENTE_JANELA = 100, PASSAGEM = 600, ALCANCE_TETO = 700, CUBA_ATE = 600, COOKTOP_ATE = 1000
const NOME_PONTO = { tomada: 'Tomada', interruptor: 'Interruptor', quadro: 'Quadro de luz', ar: 'Ponto do ar', luz: 'Ponto de luz' }
const FRENTE_LIVRE = { quadro: 700 }
const TITULOS_DE_PONTO = ['Ponto escondido', 'Recorte para tomada']
const NOME_ABERTURA = { porta: 'da porta', correr: 'da porta de correr', vao: 'do vão livre' }
const NOME_TIPO = { caixa: 'Caixa em chapa', metalon: 'Estrutura em metalon', gaveteiro: 'Gaveteiro', nicho: 'Nicho', porta: 'Porta', gavetas: 'Gavetas', aparelho: 'Eletrodoméstico', pes: 'Pés palito', painel: 'Chapa', barra: 'Barra de metalon' }
const NOME_LAVALOUCA = 'Lava-louças embutida', NOME_BANDEJAS = 'Prateleiras deslizantes'
const SEM_TIPO = new RegExp(` \\((?:${[...Object.values(NOME_TIPO), NOME_LAVALOUCA, NOME_BANDEJAS].map((n) => n.toLowerCase()).join('|')})\\)`, 'g')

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
    return nomeMovel(movelDe(el)) + (varios ? ` (${(el.embutido ? NOME_LAVALOUCA : el.bandeja ? NOME_BANDEJAS : NOME_TIPO[el.tipo]).toLowerCase()})` : '')
  }
  const caixaMovel = (mid) => {
    const cs = els.filter((e) => movelDe(e) === mid && caixa[e.id]).map((e) => caixa[e.id])
    return cs.length ? cs.reduce(juntar) : null
  }
  const caixasDoMovel = (mid) => els.filter((e) => movelDe(e) === mid && caixa[e.id]).map((e) => caixa[e.id]).sort((p, q) => q.y1 - p.y1)
  const idsDoMovel = (mid) => els.filter((e) => movelDe(e) === mid).map((e) => e.id)
  return { amb, els, moveis, pecas, caixa, movelDe, nomeMovel, nomeEl, caixaMovel, caixasDoMovel, idsDoMovel }
}

/** Confere o ambiente inteiro e resume em "Tudo encaixado" ou nos pontos para conferir. */
export function conferir(projeto, catalogo) {
  const a = preparar(projeto, catalogo)
  let conexoes = [...pares(a), ...vaos(a)]
  for (const m of a.moveis) conexoes.push(...movel(a, m))
  if (a.amb.planta) conexoes.push(...aparelhosEPontos(a))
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
    // bicama puxada só mostra o uso (passa por cima do tapete, ocupa a frente livre): não conta como colisão
    if ((p.bicama && p.aberta) || (q.bicama && q.aberta)) return
    out.push(...par(a, p, q))
  }))
  return out
}

/** Peças soltas que podem ficar sobre o tapete. */
const SOBRE_O_TAPETE = ['cadeirahome', 'cadeiraescritorio', 'cadeira', 'poltrona', 'pufe', 'banqueta', 'mesalateral', 'sofa']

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
    // cadeira, poltrona e pufe ficam em cima do tapete (só marcenaria sobre o tapete é colisão)
    if ((ap(el1, 'tapete') && ap(el2, ...SOBRE_O_TAPETE)) || (ap(el2, 'tapete') && ap(el1, ...SOBRE_O_TAPETE))) return []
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

/** Chapa em pé (painel de parede, mural, pé lateral): não é bancada, nada se mede a partir do topo dela. */
const chapaEmPe = (el) => el.tipo === 'painel' && el.orient !== 'horizontal'

/** Vão entre a bancada (ou o que estiver logo abaixo) e cada elemento suspenso. */
function vaos(a) {
  const out = []
  for (const up of a.els) {
    const u = a.caixa[up.id]
    if (!u || u.y0 < SUSPENSO) continue
    const abaixo = a.els.filter((o) => a.movelDe(o) !== a.movelDe(up) && !chapaEmPe(o) && a.caixa[o.id] && a.caixa[o.id].y1 <= u.y0 + 1 && sobre(a.caixa[o.id], u))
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
  // prateleira suspensa não é bancada: ninguém trabalha em cima dela, não há vão mínimo
  if (baixo.tipo === 'painel' && a.caixa[baixo.id].y0 >= SUSPENSO) return []
  // apoiado em cima (testeira sobre o armário, torre empilhada; a geladeira já foi conferida acima): não tem vão para conferir
  if (v <= 2) return []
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
  else if (a.amb.planta) out.push(naParedeDaPlanta(a, m, c, ids, nome))
  else out.push(naParede(a, m, c, ids, nome))
  const tol = doMovel.every((e) => ap(e, 'parede')) ? 20 : 1
  if (a.amb.planta) {
    if (m.solto !== 'teto') out.push(...contraAPlanta(a, m, ids, nome))
    // revestimento (cimento, tijolinho) é acabamento da própria parede: pode entrar nela, e o resto do móvel é que não passa
    const corpo = doMovel.filter((e) => !ap(e, 'parede') && a.caixa[e.id]).map((e) => a.caixa[e.id])
    return [...out, ...foraDaPlanta(a, corpo.length ? corpo.reduce(juntar) : c, ids, nome, tol)]
  }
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
function naParede(a, m, c, ids, nome, encostado = false) {
  const fundo = c.z0, frente = a.amb.P - c.z1
  if (!encostado && Math.min(fundo, frente) > 2) {
    const naFrente = frente < fundo, dz = naFrente ? frente : fundo
    return conexao('aviso', ids, 'Afastado da parede', `${nome} está a ${mm(dz)} mm da parede ${naFrente ? 'da frente' : 'do fundo'}.`, correcao('Encostar na parede', m.id, { dz: naFrente ? dz : -dz }))
  }
  if (c.y0 >= SUSPENSO) return conexao('ok', ids, 'Pendurado na parede', `${nome}: trilho de aço e 2 suportes reguláveis por módulo, bucha 8 na alvenaria.`)
  const fixacao = c.y0 > 2 ? ': rodabanca de 100 mm e silicone na junta com a parede.' : ': sapatas reguláveis e 2 cantoneiras na parede.'
  return conexao('ok', ids, 'Encostado na parede', nome + fixacao)
}

/** Os quatro cantos do móvel no piso. */
const cantosNoPiso = (c) => [[c.x0, c.z0], [c.x1, c.z0], [c.x1, c.z1], [c.x0, c.z1]]

/** Caixa no piso de uma faixa da parede, de x0 a x1, entre 'fundo' e 'frente' mm para dentro. */
function faixa(p, x0, x1, fundo, frente) {
  const pts = [x0, x1].flatMap((x) => [fundo, frente].map((d) => p.ponto(x, d)))
  const xs = pts.map((q) => q[0]), zs = pts.map((q) => q[1])
  return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }
}

/** As duas caixas se sobrepõem olhando de cima. */
const noPiso = (a, b) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 2 && Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0) > 2

/** O móvel encosta num revestimento de parede (cimento, tijolinho) de outro móvel. */
function noRevestimento(a, m, c) {
  return a.els.some((e) => {
    const b = a.caixa[e.id]
    if (a.movelDe(e) === m.id || !b || !ap(e, 'parede')) return false
    const folga = Math.max(b.x0 - c.x1, c.x0 - b.x1, b.z0 - c.z1, c.z0 - b.z1)
    return folga <= 2 && Math.min(b.y1, c.y1) - Math.max(b.y0, c.y0) > 2
  })
}

/** O móvel está apoiado em cima de outro (testeira sobre o armário): é preso nele, não na parede. */
const apoiadoEmOutro = (a, m, c) => a.els.some((e) => a.movelDe(e) !== m.id && a.caixa[e.id] && Math.abs(a.caixa[e.id].y1 - c.y0) <= 2 && sobre(a.caixa[e.id], c))

/** Móvel preso na parede mais perto dele na planta; avisa se ficou afastado. */
function naParedeDaPlanta(a, m, c, ids, nome) {
  const planta = a.amb.planta, cs = cantosNoPiso(c)
  let p = null, d = Infinity
  for (const w of paredes(planta.cantos)) {
    const dw = Math.min(...cs.map((q) => distanciaParede(w, q)))
    if (dw < d) { p = w; d = dw }
  }
  if (d > 2 && cs.every(([x, z]) => dentro(planta, x, z)) && !noRevestimento(a, m, c) && !apoiadoEmOutro(a, m, c)) {
    const reta = Math.abs(p.u[0]) > 0.999 || Math.abs(p.u[1]) > 0.999
    const cor = reta ? correcao('Encostar na parede', m.id, { dx: Math.round(p.n[0] * d) + 0, dz: Math.round(p.n[1] * d) + 0 }) : null
    return conexao('aviso', ids, 'Afastado da parede', `${nome} está a ${mm(d)} mm da parede ${LETRAS[p.i]}.`, cor)
  }
  return naParede(a, m, c, ids, nome, true)
}

/** O móvel passa das paredes ou do teto da planta. */
function foraDaPlanta(a, c, ids, nome, tol) {
  const planta = a.amb.planta
  const tetoMax = Math.max(...planta.cantos.map((_, i) => alturaCanto(planta, i)))
  const fora = cantosNoPiso(c).some(([x, z]) => !dentro(planta, x, z, tol)) || c.y1 > tetoMax + 1
  return fora ? [conexao('erro', ids, 'Fora do ambiente', `${nome} passa das paredes medidas. Confira a planta do cômodo.`)] : []
}

/**
 * Pilar, porta, janela, viga e pontos que algum elemento do móvel encobre ou em que bate. Confere elemento por
 * elemento: a caixa do móvel inteiro cobriria o vão entre o balcão e o aéreo (tomada da bancada, janela sobre a
 * cuba) e o canto vazio de um móvel em L.
 */
function contraAPlanta(a, m, ids, nome) {
  const planta = a.amb.planta, ps = paredes(planta.cantos), out = []
  // a cortina existe para ficar na frente da janela: só a porta conta para ela
  const cortina = a.els.filter((e) => a.movelDe(e) === m.id).every((e) => ap(e, 'cortina'))
  for (const c of a.caixasDoMovel(m.id)) {
    out.push(...pilaresEColunas(planta, ps, c, ids, nome))
    for (const o of planta.aberturas || []) if (!(cortina && o.tipo === 'janela')) out.push(...abertura(ps[o.parede], o, c, ids, nome))
    for (const d of planta.detalhes || []) {
      if (d.tipo === 'viga' || d.tipo === 'rebaixo') out.push(...tetoBaixo(planta, ps[d.parede], d, c, m.id, ids, nome))
    }
    out.push(...pontosAtras(planta, ps, c, ids, nome))
  }
  return out
}

/** Pilar encostado ou coluna solta no lugar do elemento. */
function pilaresEColunas(planta, ps, c, ids, nome) {
  const out = []
  for (const pi of planta.pilares || []) {
    if (noPiso(c, faixa(ps[pi.parede], pi.x, pi.x + pi.largura, 0, pi.prof))) out.push(conexao('erro', ids, 'Bate no pilar', `${nome} ocupa o lugar do pilar da parede ${LETRAS[pi.parede]}.`))
  }
  for (const co of planta.colunas || []) {
    const mx = co.largura / 2, mz = (co.formato === 'redonda' ? co.largura : co.prof) / 2
    if (noPiso(c, { x0: co.x - mx, x1: co.x + mx, z0: co.z - mz, z1: co.z + mz })) out.push(conexao('erro', ids, 'Bate na coluna', `${nome} ocupa o lugar da coluna ${co.id}.`))
  }
  return out
}

/** A folha da porta varre a caixa (quarto de círculo a partir da dobradiça), olhando de cima. */
function naFolha(p, o, c) {
  const q = faixa(p, o.x, o.x + o.largura, 0, o.largura)
  const x0 = Math.max(c.x0, q.x0), x1 = Math.min(c.x1, q.x1), z0 = Math.max(c.z0, q.z0), z1 = Math.min(c.z1, q.z1)
  const [hx, hz] = p.ponto((o.lado || 'esq') === 'esq' ? o.x : o.x + o.largura, 0)
  return Math.hypot(Math.min(Math.max(hx, x0), x1) - hx, Math.min(Math.max(hz, z0), z1) - hz) < o.largura - 2
}

/** Móvel na passagem de porta ou vão, ou na frente da janela. */
function abertura(p, o, c, ids, nome) {
  const letra = LETRAS[p.i], peitoril = o.peitoril || 0
  if (o.tipo === 'janela') {
    if (!noPiso(c, faixa(p, o.x, o.x + o.largura, 0, FRENTE_JANELA))) return []
    if (c.y0 >= peitoril + o.altura || c.y1 <= peitoril) return []
    return [conexao('aviso', ids, 'Cobre a janela', `${nome} fica na frente da janela da parede ${letra} (peitoril de ${mm(peitoril)} mm).`)]
  }
  // porta: o quarto de círculo da folha (abrindo para dentro) e 400 livres na frente do vão; vão sem porta: 600
  const giro = o.tipo === 'porta' && (o.abre || 'dentro') === 'dentro', frente = o.tipo === 'porta' ? FRENTE_PORTA : PASSAGEM
  if (c.y0 >= o.altura) return []
  const naFrente = c.y1 > RENTE_AO_CHAO && noPiso(c, faixa(p, o.x, o.x + o.largura, 0, frente))
  if (!naFrente && !(giro && noPiso(c, faixa(p, o.x, o.x + o.largura, 0, o.largura)) && naFolha(p, o, c))) return []
  return [conexao('erro', ids, 'Na frente da porta', `${nome} fica na passagem ${NOME_ABERTURA[o.tipo]} da parede ${letra}.`)]
}

/** Móvel que sobe além da viga ou do rebaixo junto da parede. */
function tetoBaixo(planta, p, d, c, mid, ids, nome) {
  if (!noPiso(c, faixa(p, d.x, d.x + d.largura, 0, ALCANCE_TETO))) return []
  const limite = Math.min(teto(planta, p.i, d.x), teto(planta, p.i, d.x + d.largura)) - d.altura
  if (c.y1 <= limite + 1) return []
  const qual = d.tipo === 'viga' ? 'a viga' : 'o rebaixo', desce = Math.round(c.y1 - limite)
  return [conexao('aviso', ids, `Bate n${qual}`, `${nome} sobe até ${mm(c.y1)} mm e ${qual} da parede ${LETRAS[p.i]} desce até ${mm(limite)} mm.`, correcao(`Descer ${mm(desce)} mm`, mid, { dy: -desce }))]
}

/** Retângulo do ponto na parede (x0, x1, y0, y1) com a zona morta em volta. */
function areaDoPonto(pt) {
  if (!pt.ocupa) return [pt.x - 5, pt.x + 5, pt.y, pt.y]
  const z = pt.zona || 0, l = pt.ocupa.largura / 2 + z, h = pt.ocupa.altura / 2 + z
  return [pt.x - l, pt.x + l, pt.y - h, pt.y + h]
}

/** O elemento cobre o ponto (com a zona morta) ou ocupa a frente livre dele. */
function cobrePonto(c, p, pt, frente) {
  const [x0, x1, y0, y1] = areaDoPonto(pt)
  if (!noPiso(c, faixa(p, x0, x1, 0, Math.max(ENCOSTADO, frente)))) return false
  return pt.ocupa ? Math.min(c.y1, y1) - Math.max(c.y0, y0) > 2 : c.y0 < pt.y && pt.y < c.y1
}

/** Onde o ponto está na parede, pelo centro. */
const ondeNaParede = (pt) => `${mm(pt.x)} mm da esquerda, ${mm(pt.y)} mm do chão`

/** Medida do recorte no fundo para a tomada (tamanho dela mais 20 mm). */
const recorteTomada = (pt) => (pt.ocupa ? `recorte de ${mm(pt.ocupa.largura + 20)} × ${mm(pt.ocupa.altura + 20)} mm no fundo` : 'recorte no fundo para alcançar')

/** Tomada atrás do móvel vira recorte no fundo; os outros pontos e a zona morta ficam livres. */
function pontosAtras(planta, ps, c, ids, nome) {
  const out = []
  for (const pt of planta.pontos || []) {
    if (!NOME_PONTO[pt.tipo] || (pt.tipo === 'luz' && !pt.ocupa)) continue
    const frente = pt.ocupa ? FRENTE_LIVRE[pt.tipo] || 0 : 0
    if (!cobrePonto(c, ps[pt.parede], pt, frente)) continue
    const letra = `${LETRAS[pt.parede]} (${ondeNaParede(pt)})`
    if (pt.tipo === 'tomada' && !pt.zona) {
      out.push(conexao('ok', ids, 'Recorte para tomada', `Tomada da parede ${letra} atrás de ${nome}: ${recorteTomada(pt)}.`))
      continue
    }
    const extra = frente ? ` A frente dele precisa de ${mm(frente)} mm livres.` : pt.zona ? ` A zona morta em volta é de ${mm(pt.zona)} mm.` : ''
    out.push(conexao('aviso', ids, 'Ponto escondido', `${NOME_PONTO[pt.tipo]} da parede ${letra} fica escondido atrás de ${nome}.${extra}`))
  }
  return out
}

/** Centro no piso de cada cuba ou cooktop, com o elemento dono. */
function centros(a, grupo) {
  const out = []
  for (const el of a.els) {
    const ps = a.pecas[el.id].filter((q) => q.g === grupo)
    if (!ps.length) continue
    const x = (Math.min(...ps.map((q) => q.x0)) + Math.max(...ps.map((q) => q.x1))) / 2
    const z = (Math.min(...ps.map((q) => q.z0)) + Math.max(...ps.map((q) => q.z1))) / 2
    out.push([el, [x, z]])
  }
  return out
}

/** Distância no piso até o ponto mais perto dos tipos pedidos (null se não houver). */
function maisPerto(planta, tipos, [cx, cz]) {
  const ps = paredes(planta.cantos)
  const ds = (planta.pontos || []).filter((pt) => tipos.includes(pt.tipo)).map((pt) => {
    const [x, z] = ps[pt.parede].ponto(pt.x)
    return Math.hypot(x - cx, z - cz)
  })
  return ds.length ? Math.min(...ds) : null
}

/** Cuba perto da água e do esgoto; cooktop perto do gás ou de uma tomada. */
function aparelhosEPontos(a) {
  const planta = a.amb.planta, out = []
  for (const [el, centro] of centros(a, 'cuba')) {
    for (const [tipos, nomePonto, titulo] of [[['agua', 'quente'], 'água', 'Cuba longe da água'], [['esgoto'], 'esgoto', 'Cuba longe do esgoto']]) {
      const d = maisPerto(planta, tipos, centro)
      if (d === null) out.push(conexao('aviso', [el.id], titulo, `Nenhum ponto de ${nomePonto} marcado na planta para a cuba de ${a.nomeEl(el)}.`))
      else if (d > CUBA_ATE) out.push(conexao('aviso', [el.id], titulo, `Cuba de ${a.nomeEl(el)} a ${mm(d)} mm do ponto de ${nomePonto} (até 600 mm).`))
    }
  }
  for (const [el, centro] of centros(a, 'cooktop')) {
    const d = maisPerto(planta, ['gas', 'tomada'], centro)
    if (d === null || d > COOKTOP_ATE) out.push(conexao('aviso', [el.id], 'Cooktop sem gás nem tomada', `Nenhum ponto de gás ou tomada a menos de 1 m do cooktop de ${a.nomeEl(el)}.`))
  }
  return out
}

/** Junta conexões com o mesmo título entre os mesmos móveis (sem o tipo do elemento). */
function semRepetidas(a, conexoes) {
  const porId = Object.fromEntries(a.els.map((e) => [e.id, e]))
  const chave = (c) => `${c.titulo}|${c.ids.filter((i) => porId[i]).map((i) => a.movelDe(porId[i])).sort().join(',')}|${TITULOS_DE_PONTO.includes(c.titulo) ? c.detalhe : ''}`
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
