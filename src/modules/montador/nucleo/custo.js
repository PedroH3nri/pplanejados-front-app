import { configs, corpoDe, metalonNaParede, pecasDoElemento, recortesTampo } from './geometria.js'
import { trilhoInterno } from './interno.js'
import { modeloMoldura, modeloPuxador, PEDRAS, PUXADORES_PADRAO, temMiolo, TEXTURAS_PADRAO } from './catalogo.js'
import { ESTOQUE_EXEMPLO, listaDeCorte, nomeElemento, planoCorte } from './corte.js'

// Ferragens, custo e preço do projeto, com os preços de exemplo do protótipo aprovado.
// Espelho de app/modules/montador/services/custo.py e calculo.py (casos/calculo.json).
// Preço de venda = custo / (1 − margem); a indicação sai do lucro.

const AREA_CHAPA_PADRAO = 2750 * 1850
const PRECO_CHAPA = { mdf: { 18: 289, 15: 249, 25: 389, 6: 159 }, mdp: { 18: 219, 15: 189, 25: 279 }, compensado: { 18: 320, 15: 280, 25: 410 }, hdf: { 3: 79 }, flexivel: { 10: 260 } }
export const NOME_MATERIAL = { mdf: 'MDF', mdp: 'MDP', compensado: 'Compensado', hdf: 'HDF', flexivel: 'MDF flexível' }
const MIOLOS = { palhinha: ['Palhinha', 190], vidro: ['Vidro 4 mm', 180], perfurado: ['Chapa perfurada', 140] }
const TRILHOS_GAVETA = [250, 300, 350, 400, 450, 500, 550]
export const GRUPOS = ['Chapas', 'Metalon', 'Pedra (marmoraria)', 'Vidros', 'Ferragens', 'Iluminação', 'Usinagem', 'Mão de obra', 'Adicionais']
export const PARAMETROS_PADRAO = { fita: '045', valorHora: 45, instalacaoH: 4, frete: 150, outros: 0, margem: 35, minima: 25, indicacao: 0 }

/** Arredonda como o protótipo, com 1 ou 2 casas. */
const r = (v, casas) => Math.round(v * 10 ** casas) / 10 ** casas

/** Área da face maior da peça, em m². */
function area(p) {
  const d = [p.x1 - p.x0, p.y1 - p.y0, p.z1 - p.z0].sort((a, b) => b - a)
  return d[0] * d[1] / 1e6
}

/** Nome do grupo do plano: MDF 18 mm · Freijó. */
export function nomeGrupo(g, texturas = TEXTURAS_PADRAO) {
  const tex = g.tex === 'padrao' ? 'branco (padrão)' : texturas.find((t) => t.id === g.tex)?.nome || g.tex
  return `${NOME_MATERIAL[g.mat]} ${g.esp} mm · ${tex}`
}

/** Preço da chapa nova do grupo: adicional da textura (padrão: madeirado +25%, outra +10%). */
export function precoChapa(g, texturas = TEXTURAS_PADRAO) {
  const v = PRECO_CHAPA[g.mat]?.[g.esp] || 289
  const adicional = texturas.find((t) => t.id === g.tex)?.adicional
  if (adicional != null) return v * (1 + adicional / 100)
  if (g.tex !== 'padrao' && texturas.find((t) => t.id === g.tex)?.tipo === 'madeira') return v * 1.25
  return g.tex !== 'padrao' ? v * 1.1 : v
}

/** Portas ou frentes de gaveta do elemento (as que levam puxador). */
function qtdFrentes(el) {
  if (el.tipo === 'caixa') return el.n || 0
  if (el.tipo === 'porta') return 1
  if (el.tipo === 'gaveteiro' || el.tipo === 'gavetas') return el.bandeja ? 0 : el.G
  return 0
}

/** Configuração de cada porta de giro do elemento (vazio para correr e outros tipos). */
function portasGiro(el) {
  if (el.tipo === 'caixa' && (el.abertura || 'giro') === 'giro') return configs(el.cfgPortas, el.n || 0, el)
  if (el.tipo === 'porta') return configs(el.cfgPortas, 1, el)
  return []
}

/** Tamanho da corrediça: a maior de 250 a 550 que cabe na profundidade − 10. */
const trilho = (el) => TRILHOS_GAVETA.filter((t) => t <= corpoDe(el) - 10).pop() || 0
const correr = (el) => el.tipo === 'caixa' && el.abertura === 'correr' && el.n > 0

/** Tubos cortados na medida, suportes, corrediças e parafusos das gavetas internas. */
function internoFerragens(el, fz) {
  const pecas = pecasDoElemento(el)
  const tubos = pecas.filter((p) => p.g === 'tubo-cabide')
  for (const t of tubos) fz(`Tubo oval cromado 30 × 15 mm, corte de ${Math.round(t.x1 - t.x0)} mm`, 1, 'un', 'barra de 3 m')
  fz('Suporte de tubo oval (flange)', 2 * tubos.length, 'un', 'um em cada ponta')
  const g = pecas.filter((p) => p.g === 'gav-frente').length, tl = trilhoInterno(corpoDe(el), el.e)
  if (tl) fz(`Corrediça telescópica ${tl} mm (par)`, g, 'par', 'um par por gaveta')
  fz('Parafuso 3,5 × 12 (fixar corrediça)', g * 14, 'un', '7 por corrediça')
  fz('Parafuso 3,5 × 35 (caixa da gaveta)', g * 8, 'un')
}

/** Ferragens e parafusos do móvel (parafusos são estimativa, a confirmar com a marcenaria). */
export function ferragens(projeto, catalogo = PUXADORES_PADRAO) {
  const itens = new Map()
  const fz = (nome, qtd, un, obs = '') => {
    if (!qtd) return
    const atual = itens.get(nome)
    itens.set(nome, { nome, qtd: qtd + (atual ? atual.qtd : 0), un, obs: atual ? atual.obs : obs })
  }
  const grampos = (el) => { if (el.fundo ?? true) fz('Grampo ou prego para o fundo HDF', Math.ceil(2 * (el.L + el.A) / 150), 'un', 'a cada 150 mm') }
  for (const el of projeto.elementos) {
    if (el.tipo === 'gaveteiro' || el.tipo === 'gavetas') {
      const g = el.G, tl = trilho(el)
      if (tl) fz(`Corrediça ${el.trilho === 'oculto' ? 'oculta com amortecedor' : 'telescópica'} ${tl} mm (par)`, g, 'par', 'um par por gaveta')
      fz('Parafuso 3,5 × 12 (fixar corrediça)', g * 14, 'un', '7 por corrediça')
      fz('Parafuso 3,5 × 35 (caixa da gaveta)', g * 8, 'un')
      fz('Parafuso 3,5 × 25 (frente na caixa)', g * 4, 'un', 'regulagem da frente')
      if (el.bandeja) fz('Parafuso 3,5 × 30 (calço da corrediça)', g * 4, 'un', '2 por calço')
      if (el.tipo === 'gaveteiro') { fz('Parafuso 4,0 × 50 (estrutura)', 8, 'un'); grampos(el) }
    }
    if (el.tipo === 'cabideiro') internoFerragens(el, fz)
    if (el.tipo === 'caixa' || el.tipo === 'porta') {
      const dob = portasGiro(el).reduce((a, c) => a + c.dob, 0)
      fz('Dobradiça de caneco 35 mm', dob, 'un')
      fz('Parafuso 3,5 × 16 (dobradiça e calço)', dob * 4, 'un', '4 por dobradiça')
      if (correr(el)) fz('Kit de porta de correr (trilhos e roldanas)', 1, 'kit')
    }
    if ((el.tipo === 'caixa' || el.tipo === 'nicho') && !el.embutido) {
      const d = el.D || 0, n = el.N || 0
      fz('Parafuso 4,0 × 50 (estrutura)', 8 + 4 * d, 'un')
      const pinos = el.interno?.length ? pecasDoElemento(el).filter((p) => p.g === 'prateleira').length : n * (d + 1)
      fz('Suporte de prateleira (pino)', 4 * pinos, 'un')
      grampos(el)
      if (el.interno?.length) internoFerragens(el, fz)
    }
    const qtd = qtdFrentes(el), m = qtd ? modeloPuxador(el, catalogo) : null
    if (m && m.forma === 'sobreposto' && m.unidade !== 'm') {
      fz(`Puxador ${m.nome}`, qtd, 'un')
      fz('Parafuso M4 (puxador)', qtd * (m.furos > 0 ? 2 : 1), 'un')
    }
  }
  return [...itens.values()]
}

/** Preço de exemplo da barra de 6 m de metalon por bitola (o real vem do cadastro). */
export const PRECO_BARRA_METALON = { 20: 48, 25: 56, 30: 64, 40: 88 }
const BARRA_COMERCIAL = 6000
const BARRA_TUBO_OVAL = 3000

/** Barras avulsas de metalon somadas por bitola, compradas em barras de 6 m (com perda de 5%). */
function barrasDeMetalon(add, projeto) {
  const porBitola = new Map()
  for (const el of projeto.elementos) if (el.tipo === 'barra') porBitola.set(el.tubo || 30, (porBitola.get(el.tubo || 30) || 0) + el.L)
  for (const [t, mm] of porBitola) {
    add('Metalon', `Tubo de metalon ${t} × ${t} mm (barra de 6 m)`, Math.ceil((mm * 1.05) / BARRA_COMERCIAL), 'barra', PRECO_BARRA_METALON[t] ?? PRECO_BARRA_METALON[30])
  }
}

/** Linhas do custo; uma linha igual já existente soma a quantidade. */
function acumuladorLinhas() {
  const lista = []
  const add = (grupo, nome, qtd, un, unit) => {
    if (!(qtd > 0)) return
    const i = lista.findIndex((l) => l.grupo === grupo && l.nome === nome && l.un === un && l.unit === unit)
    if (i >= 0) {
      const soma = lista[i].qtd + qtd
      lista[i] = { ...lista[i], qtd: soma, total: soma * unit }
    } else lista.push({ grupo, nome, qtd, un, unit, total: qtd * unit })
  }
  return { lista, add }
}

/** Parâmetros sem os vazios (null ou undefined), para não apagar o padrão. */
const definidos = (p) => Object.fromEntries(Object.entries(p || {}).filter(([, v]) => v != null))

/** Linhas do custo por grupo e o preço com margem, indicação e lucro. */
export function custo(projeto, pecas, plano, parametros = {}, catalogo = PUXADORES_PADRAO, texturas = TEXTURAS_PADRAO) {
  const par = { ...PARAMETROS_PADRAO, ...definidos(parametros) }
  const { lista, add } = acumuladorLinhas()
  const cont = { dobAmort: 0, dobSem: 0, portas: 0, gavetas: 0, kits: 0, pistoes: 0 }
  chapas(add, plano, pecas, par, texturas)
  for (const el of projeto.elementos) porElemento(add, cont, projeto, el, catalogo)
  barrasDeMetalon(add, projeto)
  add('Ferragens', 'Dobradiça de caneco com amortecedor', cont.dobAmort, 'un', 12.9)
  add('Ferragens', 'Dobradiça de caneco sem amortecedor', cont.dobSem, 'un', 7.9)
  add('Ferragens', 'Kit de porta de correr (trilhos e roldanas)', cont.kits, 'kit', 140)
  vidros(add, projeto, catalogo)
  add('Ferragens', 'Pistão a gás', cont.pistoes, 'un', 28)
  for (const el of projeto.elementos) if (el.tipo === 'painel' && el.mat === 'pedra') pedra(add, el)
  const recortes = projeto.elementos.filter((el) => el.tipo === 'painel' && el.mat !== 'pedra' && el.orient === 'horizontal' && !el.raio).reduce((a, el) => a + recortesTampo(el).length, 0)
  add('Usinagem', 'Recorte de cooktop ou cuba no tampo', recortes, 'un', par.recorte ?? 35)
  const nLed = iluminacao(add, projeto, catalogo)
  add('Ferragens', 'Parafusos, cavilhas e cola', pecas.length, 'peça', 0.5)
  // barra de metalon é uma peça da estrutura, não um móvel: conta a hora de uma peça (corte e solda)
  const nBarras = projeto.elementos.filter((el) => el.tipo === 'barra').length
  const nEls = projeto.elementos.filter((el) => el.tipo !== 'aparelho').length - nBarras
  const horas = r((pecas.length + nBarras) * 0.1 + nEls * 0.5 + cont.portas * 0.25 + cont.gavetas * 0.3 + nLed * 0.5, 1)
  add('Mão de obra', 'Corte, fita e montagem na marcenaria', horas, 'h', par.valorHora)
  add('Mão de obra', 'Instalação na obra', par.instalacaoH, 'h', par.horaInstalacao ?? par.valorHora)
  add('Adicionais', 'Frete e entrega', par.frete > 0 ? 1 : 0, 'un', par.frete)
  add('Adicionais', 'Outros', par.outros > 0 ? 1 : 0, 'un', par.outros)
  return { linhas: lista, preco: preco(lista, par, horas) }
}

/** Preço = custo / (1 − margem); indicação sai do lucro; confere a margem mínima. */
function preco(linhas, par, horas) {
  const total = linhas.reduce((a, l) => a + l.total, 0)
  const pv = total / (1 - Math.min(0.9, par.margem / 100))
  const indic = pv * par.indicacao / 100
  const lucro = pv - total - indic
  const margem = pv ? 100 * lucro / pv : 0
  return { custo: total, preco: pv, indicacao: indic, lucro, margem_final: margem, abaixo_minima: r(margem, 2) < par.minima, horas_marcenaria: horas }
}

/** Chapas novas a preço cheio, as do estoque pela área usada e a fita de borda (+10%). */
function chapas(add, plano, pecas, par, texturas) {
  for (const g of plano) {
    const pr = precoChapa(g, texturas), nome = nomeGrupo(g, texturas)
    const novas = g.chapas.filter((c) => c.origem === 'comprar').length
    let usada = 0
    for (const c of g.chapas) if (c.origem !== 'comprar') for (const q of c.pos) usada += q.w * q.h
    add('Chapas', `${nome} · chapa nova`, novas, 'chapa', pr)
    add('Chapas', `${nome} · do estoque (área usada)`, r(usada / AREA_CHAPA_PADRAO, 2), 'chapa', pr)
  }
  const fita = pecas.reduce((a, p) => a + p.fita, 0), um = par.fita === '1'
  add('Chapas', `Fita de borda ${um ? '1 mm' : '0,45 mm'}`, r(1.1 * fita / 1000, 1), 'm', um ? 2.1 : 1.2)
}

/** Trilhos, puxadores, moldura, curvatura, sapatas e pés de um elemento. */
function porElemento(add, cont, projeto, el, catalogo) {
  for (const c of portasGiro(el)) {
    if (c.amort) cont.dobAmort += c.dob
    else cont.dobSem += c.dob
    if (c.lado === 'cima' && c.pistao) cont.pistoes += 2
  }
  if (correr(el)) cont.kits += 1
  if (el.tipo === 'caixa' || el.tipo === 'porta') cont.portas += qtdFrentes(el)
  if (el.tipo === 'gaveteiro' || el.tipo === 'gavetas') {
    cont.gavetas += el.G
    const oculto = el.trilho === 'oculto'
    add('Ferragens', `Par de trilhos ${oculto ? 'ocultos com amortecedor' : 'telescópicos'} ${trilho(el)} mm`, el.G, 'par', oculto ? 95 : 38)
  }
  if (((el.tipo === 'caixa' || el.tipo === 'nicho') && el.interno?.length) || el.tipo === 'cabideiro') internoCusto(add, cont, el)
  const qtd = qtdFrentes(el)
  if (qtd) puxadorEFrentes(add, projeto, el, qtd, catalogo)
  if (['caixa', 'nicho', 'gaveteiro'].includes(el.tipo) && el.raio > 0) add('Usinagem', `Curvatura dos cantos (${nomeElemento(projeto, el)})`, 4, 'canto', 18)
  if (el.tipo === 'metalon' && !el.suspenso && !metalonNaParede(el)) add('Ferragens', 'Sapata niveladora', 4, 'un', 3.5)
  if (el.tipo === 'pes') add('Ferragens', `Pé palito de metal preto ${el.A} mm, com placa e parafusos`, 4, 'un', 24)
}

/** Tubo oval por barra de 3 m (5% de perda), suportes e trilhos das gavetas internas. */
function internoCusto(add, cont, el) {
  const pecas = pecasDoElemento(el)
  const tubo = pecas.filter((p) => p.g === 'tubo-cabide').reduce((a, p) => a + p.x1 - p.x0, 0)
  add('Ferragens', 'Tubo oval cromado 30 × 15 mm (barra de 3 m)', Math.ceil((tubo * 1.05) / BARRA_TUBO_OVAL), 'barra', 38)
  add('Ferragens', 'Suporte de tubo oval (par)', pecas.filter((p) => p.g === 'suporte-cabide').length / 2, 'par', 3.5)
  const g = pecas.filter((p) => p.g === 'gav-frente').length
  cont.gavetas += g
  add('Ferragens', `Par de trilhos telescópicos ${trilhoInterno(corpoDe(el), el.e)} mm`, g, 'par', 38)
}

/** Diâmetro do furo e distância entre furos do miolo (palhinha 6/10, perfurada 5/12). */
function furo(el) {
  const pal = el.molMiolo === 'palhinha', d = el.furoD || (pal ? 6 : 5)
  return [d, Math.max(d + 2, el.furoPasso || (pal ? 10 : 12))]
}

/** Puxador do catálogo e o acabamento das frentes (moldura shaker ou moldura com miolo). */
function puxadorEFrentes(add, projeto, el, qtd, catalogo) {
  const m = modeloPuxador(el, catalogo)
  const grupo = m.forma === 'recorte' ? 'Usinagem' : 'Ferragens'
  const gaveta = el.tipo === 'gaveteiro' || el.tipo === 'gavetas'
  if (m.unidade === 'm') add(grupo, m.nome, Math.round(qtd * (gaveta ? el.L : el.A) / 100) / 10, 'm', m.preco)
  else add(grupo, m.nome, qtd, 'un', m.preco)
  if (el.frente !== 'shaker') return
  const nomeEl = nomeElemento(projeto, el), miolo = el.molMiolo || 'chapa'
  if (temMiolo(el)) {
    const miolos = pecasDoElemento(el, catalogo).filter((p) => p.miolo)
    const a = miolos.reduce((s, p) => s + area(p), 0)
    let [nome, pr] = MIOLOS[miolo]
    if (miolo !== 'vidro') nome += `, furo ${furo(el)[0]} a cada ${furo(el)[1]} mm`
    add('Usinagem', `Moldura de réguas com rebaixo para o miolo (${nomeEl})`, miolos.length, 'frente', 32)
    add('Adicionais', `Miolo: ${nome} (${nomeEl})`, r(a, 2), 'm²', pr)
    return
  }
  const nShk = gaveta ? el.G : portasGiro(el).filter((c) => c.folha === 'chapa').length
  const rodape = el.tipo === 'caixa' ? el.R || 0 : 0
  const a = el.L * (el.A - rodape) / 1e6 * (nShk / qtd)
  const md = modeloMoldura(el)
  if (!el.molModelo) add('Usinagem', `Moldura shaker ${el.molLarg || 65} mm fresada (${nomeEl})`, nShk, 'frente', 38)
  else add('Usinagem', `Moldura ${md.nome} fresada (${nomeEl})`, nShk, 'frente', md.usinagem)
  if (md.pintar) add('Adicionais', 'Pintura PU das frentes com moldura (2 faces e bordas)', r(a * 2.2, 2), 'm²', 160)
}

/** Vidro e espelho das portas, perfil de alumínio e prateleiras de vidro do metalon. */
function vidros(add, projeto, catalogo) {
  let vidro = 0, espelho = 0, perfil = 0, vidro8 = 0
  for (const el of projeto.elementos) {
    for (const p of pecasDoElemento(el, catalogo)) {
      if ((p.g === 'porta' && p.folha === 'vidro') || p.g === 'vidro-met') vidro += area(p)
      else if (p.g === 'porta' && p.folha === 'espelho') espelho += area(p)
      else if (p.g === 'perfil-porta') perfil += 2 * (p.x1 - p.x0 + p.y1 - p.y0)
      else if (p.g === 'prat-met' && el.tipo === 'metalon' && el.matPrat === 'vidro') vidro8 += area(p)
    }
  }
  add('Vidros', 'Vidro 4 mm', r(vidro, 2), 'm²', 180)
  add('Vidros', 'Espelho 4 mm', r(espelho, 2), 'm²', 220)
  add('Vidros', 'Perfil de alumínio da porta', r(perfil / 1000, 1), 'm', 38)
  add('Vidros', 'Vidro temperado 8 mm (prateleiras)', r(vidro8, 2), 'm²', 260)
}

/** Tampo de pedra da marmoraria parceira: m², recortes, acabamento e instalação. */
function pedra(add, el) {
  const pd = PEDRAS.find((x) => x.id === el.pedra) || PEDRAS.find((x) => x.id === 'carrara')
  const { L, P } = el, rb = el.rodabanca || 0, borda = el.borda || 'reta'
  let a = L * P / 1e6 + (rb ? L * rb / 1e6 : 0)
  a += borda === 'saia' ? L * 40 / 1e6 : 0
  const extras = (rb ? ', com rodabanca' : '') + (borda === 'saia' ? ' e saia' : '')
  add('Pedra (marmoraria)', `${pd.nome} ${el.e} mm${extras}`, r(a, 2), 'm²', pd.m2 * (el.e === 30 ? 1.3 : 1))
  add('Pedra (marmoraria)', 'Recortes de cooktop e cuba na pedra', recortesTampo(el).length, 'un', pd.recorte ?? 120)
  if (borda !== 'reta') {
    const saia = borda === 'saia'
    add('Pedra (marmoraria)', saia ? 'Acabamento meia-esquadria' : 'Acabamento boleado', r((L + 2 * P) / 1000, 1), 'm', saia ? 90 : 45)
  }
  add('Pedra (marmoraria)', 'Gabarito, transporte e instalação', 1, 'serviço', 250)
}

/** Fita de LED (+10%), fonte por elemento e sensor; devolve quantos elementos têm LED. */
function iluminacao(add, projeto, catalogo) {
  const comLed = projeto.elementos.filter((el) => ['caixa', 'nicho', 'gaveteiro'].includes(el.tipo) && el.led && el.led !== 'nenhum')
  let metros = 0
  for (const el of comLed) for (const p of pecasDoElemento(el, catalogo)) if (p.g === 'led') metros += Math.max(p.x1 - p.x0, p.y1 - p.y0, p.z1 - p.z0) / 1000
  add('Iluminação', 'Fita de LED 12 V com perfil e difusor', r(metros * 1.1, 1), 'm', 38)
  add('Iluminação', 'Fonte 12 V', comLed.length, 'un', 65)
  add('Iluminação', 'Sensor de porta ou toque', comLed.filter((el) => el.ledAcion === 'sensor' || el.ledAcion === 'toque').length, 'un', 45)
  return comLed.length
}

/** Calcula tudo a partir do projeto, do estoque e dos parâmetros (o mesmo do back). */
export function calcular(projeto, { estoque = ESTOQUE_EXEMPLO, usarEstoque = true, parametros = {} } = {}, catalogo = PUXADORES_PADRAO, texturas = TEXTURAS_PADRAO) {
  const pecas = listaDeCorte(projeto, catalogo, texturas)
  const plano = planoCorte(pecas, estoque, usarEstoque)
  const { linhas, preco: pr } = custo(projeto, pecas, plano, parametros, catalogo, texturas)
  return { pecas, plano, ferragens: ferragens(projeto, catalogo), linhas, preco: pr }
}
