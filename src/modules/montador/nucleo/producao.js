import { configs, FUNDO, PECAS_DA_MAQUINA, pecasDoElemento, recortesTampo } from './geometria.js'
import { modeloMoldura, PEDRAS, TEXTURAS_PADRAO } from './catalogo.js'
import { nomeElemento } from './corte.js'
import { NOME_MATERIAL } from './custo.js'
import { fundoDoElemento } from './interno.js'

// Saída para a produção: ordem de produção, etiquetas, pedido da marmoraria e plano de montagem.
// Espelho de app/modules/montador/services/producao.py; os dois lados passam por casos/producao.json.

const MIOLO = { chapa: 'Mesma chapa', palhinha: 'Palhinha', vidro: 'Vidro 4 mm' }
const BORDAS = { reta: 'reta, polida', boleada: 'boleada na frente e nas laterais', saia: 'meia-esquadria com saia de 40 mm' }
export const ETAPAS_MONTAGEM = [
  ['estrutura', 'Montar a estrutura'], ['prateleiras', 'Prateleiras'], ['fundo', 'Fundo'],
  ['gavetas', 'Gavetas e trilhos'], ['portas', 'Portas e dobradiças'], ['acabamento', 'Puxadores, LED e rodapé'],
]
const G_PORTAS = new Set(['porta', 'dobradica', 'perfil-porta', 'quadro-porta', 'pistao', 'trilho-correr'])
const CAIXA_BASE = new Set(['caixa', 'nicho', 'gaveteiro'])
const FRENTES = new Set(['caixa', 'porta', 'gaveteiro', 'gavetas'])

/** Número em pt-BR (1.234,5), arredondado como no back. */
export function fmt(v, casas = 0) {
  const f = 10 ** casas
  return (Math.round(v * f) / f).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })
}

/** Código da peça na etiqueta (P01, P02...). */
export const cod = (n) => `P${String(n).padStart(2, '0')}`

const plural = (n, um, varios) => (n === 1 ? um : varios)
const semAparelho = (projeto) => projeto.elementos.filter((el) => el.tipo !== 'aparelho')
const raioCaixa = (el) => (CAIXA_BASE.has(el.tipo) ? el.raio || 0 : 0)
const correr = (el) => el.tipo === 'caixa' && el.abertura === 'correr'

/** Configuração das portas de giro do elemento (caixa ou porta avulsa). */
function giro(el) {
  if (el.tipo === 'caixa' && !correr(el)) return configs(el.cfgPortas, el.n || 0, el)
  if (el.tipo === 'porta') return configs(el.cfgPortas, 1, el)
  return []
}

/** Etapas da ordem de produção com as horas estimadas (separar, cortar, fita, usinar...). */
export function etapasProducao(projeto, calc) {
  const chapas = calc.plano.flatMap((g) => g.chapas)
  const comprar = chapas.filter((c) => c.origem === 'comprar').length
  const locais = [...new Set(chapas.map((c) => c.local).filter(Boolean))]
  const txtComprar = `${comprar} ${plural(comprar, 'chapa nova', 'chapas novas')}`
  const separar = chapas.length > comprar
    ? `Do estoque: ${locais.join(', ')}` + (comprar ? `. Comprar ${txtComprar}.` : '.')
    : `Comprar ${comprar} ${plural(comprar, 'chapa', 'chapas')}.`
  let fita = 0
  for (const p of calc.pecas) fita += p.fita
  fita = 1.1 * fita / 1000
  const nDob = projeto.elementos.reduce((a, el) => a + giro(el).reduce((b, c) => b + c.dob, 0), 0)
  const curvas = projeto.elementos.some((el) => raioCaixa(el) > 0)
  const nCh = chapas.length, nP = calc.pecas.length
  return [
    { nome: 'Separar material', info: separar, horas: 0.3 },
    { nome: 'Corte', info: `${nCh} ${plural(nCh, 'chapa', 'chapas')}, ${nP} peças, seguindo o PDF do plano`, horas: 0.35 * nCh + 0.03 * nP },
    { nome: 'Fita de borda', info: `${fmt(fita, 1)} m na coladeira`, horas: fita / 8 },
    { nome: 'Usinagem e furação', info: `${nDob} furos de caneco, sistema 32` + (curvas ? ', cantos arredondados na CNC' : ''), horas: 0.05 * nDob + 0.2 + (curvas ? 0.5 : 0) },
    { nome: 'Pré-montagem e conferência', info: 'Montar a caixa, testar portas e gavetas, conferir etiquetas', horas: 0.5 * semAparelho(projeto).length + 0.2 },
    { nome: 'Embalagem', info: 'Peças soltas com etiqueta para fora, ferragens no saco do móvel', horas: 0.3 },
  ]
}

/** Moldura do cadastro em texto para a etiqueta: nome, medidas que a CNC precisa e se pinta. */
export function descreverMoldura(m) {
  const cantos = m.cantos === 'arco' ? ', arco no topo' : m.cantos === 'redondos' ? `, cantos raio ${m.raio} mm` : ''
  const desenho = m.desenho === 'canais'
    ? `canais de ${m.canal} mm a cada ${m.passo} mm (${m.sentido === 'horizontal' ? 'horizontais' : 'verticais'})${m.margem ? `, margem ${m.margem} mm` : ''}`
    : `quadro ${m.larg} mm${m.desenho === 'duplo' ? ` + filete ${m.filete} mm a ${m.vao} mm` : ''}${cantos}, perfil ${m.perfil}`
  return `${m.nome}: ${desenho}, rebaixo ${m.prof} mm${m.pintar ? ' · pintar' : ''}`
}

/** Texto da moldura fresada, quando a frente ou a porta de chapa leva. */
function shaker(el, p) {
  if (!FRENTES.has(el.tipo) || !p.moldura) return ''
  if (!el.molModelo) return `moldura shaker ${el.molLarg ?? 65} mm, rebaixo ${el.molProf ?? 4} mm ${el.molPerfil || 'reto'} · pintar`
  return `moldura ${descreverMoldura(modeloMoldura(el))}`
}

/** O que a peça leva de usinagem e furação (caneco, sistema 32, moldura, recortes...). */
export function usinagem(el, p) {
  if ((p.g === 'quadro-porta' || p.g === 'quadro-frente') && FRENTES.has(el.tipo)) {
    const miolo = MIOLO[el.molMiolo || 'chapa'] || 'Chapa perfurada'
    return `${p.regua === 'travessa' ? 'travessa: ' : 'montante: '}rebaixo 10 × 8 mm por trás para o miolo de ${miolo.toLowerCase()} · cavilha 8 mm nas pontas`
  }
  const sk = shaker(el, p)
  if (p.g === 'porta' && p.porta) {
    if (correr(el)) return 'roldanas da porta de correr'
    const c = giro(el)[p.porta - 1]
    const base = c.dob ? `${c.dob} furos de caneco 35 mm` + (c.lado === 'cima' ? ' · base do pistão' : '') : el.embutido ? 'furação pelo gabarito da lava-louças' : 'sem dobradiça'
    return base + (sk ? ` · ${sk}` : '')
  }
  if (sk) return `${sk} · furação do puxador · trilho a 37 mm da base`
  return usinagemSimples(el, p)
}

const CANAL_DO_FUNDO = ` · canal do fundo de ${FUNDO.canal} mm a ${FUNDO.recuo} mm da traseira`

/** A caixa leva fundo no canal. */
const temFundo = (el) => CAIXA_BASE.has(el.tipo) && (el.fundo ?? true)

/** Canal da base da gaveta nas laterais, traseira e frente interna, ou como a base entra. */
function canalDaGaveta(el, p) {
  const f = fundoDoElemento(el)
  if (p.g === 'gav-fundo') return f.canal ? 'entra no canal das laterais' : 'parafusada entre as laterais'
  if (!f.canal) return 'base da gaveta parafusada entre as laterais'
  return `canal da base de ${f.esp} × ${f.canal} mm a ${f.base} mm da borda de baixo`
}

const DICA_BANDEJAS = 'Parafuse os calços nas laterais, na mesma altura dos dois lados, e fixe as corrediças neles. Encaixe as prateleiras e confira: com a porta aberta a 90 graus elas precisam sair sem raspar na dobradiça.'
const PECAS_DA_GAVETA = new Set(['gav-lateral', 'gav-traseira', 'gav-fundo'])

/** Uma das duas chapas cruzadas do nicho em X. */
const chapaDoX = (el) => el.tipo === 'painel' && el.orient === 'inclinada' && el.xis

/** Usinagem das peças de corpo, fundo, canto e tampo. */
function usinagemSimples(el, p) {
  if (el.bandeja && p.g === 'calco') return '2 furos escareados para fixar na lateral'
  if (PECAS_DA_GAVETA.has(p.g) || (el.bandeja && p.g === 'gav-frente')) return canalDaGaveta(el, p)
  const raio = CAIXA_BASE.has(el.tipo) || el.tipo === 'painel' ? el.raio || 0 : 0
  if (p.g === 'lateral') return 'furação sistema 32 para prateleiras' + (el.tipo === 'caixa' && (el.n || 0) > 0 && !correr(el) ? ' · calços das dobradiças' : '') + (temFundo(el) ? CANAL_DO_FUNDO : '')
  if (p.g === 'canto') return `MDF flexível: colar no gabarito do raio ${raio} mm`
  if (p.g === 'frente') return 'furação do puxador · trilho a 37 mm da base'
  if (p.g === 'fundo') return raio > 0 ? 'recorte com o raio dos cantos · entra no canal' : 'entra no canal'
  if (p.g === 'painel' && el.tipo === 'painel' && el.orient === 'horizontal' && !raio) return recortesTampo(el).map((r) => `${r.nome}: recorte ${r.w} × ${r.d} mm`).join(' · ')
  if (chapaDoX(el)) return `encaixe a meia madeira no meio: rasgo de ${el.e} × ${Math.ceil(el.P / 2)} mm`
  if (p.g === 'basetampo') return (raio > 0 ? 'cantos arredondados na CNC' : 'cavilhas e minifix') + (temFundo(el) ? CANAL_DO_FUNDO : '')
  return ''
}

/** Lados com fita na miniatura da etiqueta: cima, direita, baixo e esquerda. */
function ladosFita(p) {
  if (!p.fita) return []
  if (p.fita_txt === '4 lados') return ['t', 'r', 'b', 'l']
  return p.fita_txt.startsWith('2 lados') ? ['t', 'b'] : ['t']
}

/** Chapa de origem de cada peça (MDF 18 · chapa 2 · girada). */
function chapasDe(calc) {
  const porN = new Map(calc.pecas.map((p) => [p.n, p]))
  const saida = new Map()
  for (const g of calc.plano) {
    const ordem = [...g.chapas].sort((a, b) => b.L * b.A - a.L * a.A)
    ordem.forEach((c, i) => {
      for (const q of c.pos) saida.set(q.n, `${NOME_MATERIAL[g.mat]} ${g.esp} · chapa ${i + 1}${q.w !== porN.get(q.n).c ? ' · girada' : ''}`)
    })
  }
  return saida
}

/** Peças de cada elemento pelo id (para saber porta, régua e moldura). */
function geometria(projeto, catalogo) {
  return new Map(projeto.elementos.map((el) => [el.id, new Map(pecasDoElemento(el, catalogo).map((p) => [p.id, p]))]))
}

/** Etiqueta de cada peça do plano de corte, na ordem dos códigos P01.. */
export function etiquetas(projeto, calc, catalogo, texturas = TEXTURAS_PADRAO) {
  const geo = geometria(projeto, catalogo), chapa = chapasDe(calc)
  const els = new Map(projeto.elementos.map((el) => [el.id, el]))
  const nomes = new Map([...texturas.map((t) => [t.id, t.nome]), ['padrao', 'branco']])
  return calc.pecas.map((p) => ({
    n: p.n,
    cod: cod(p.n),
    id: p.id,
    el: p.el,
    nome: p.nome,
    el_nome: p.el_nome,
    medidas: `${fmt(p.c)} × ${fmt(p.l)} × ${p.esp}`,
    material: `${NOME_MATERIAL[p.mat]} ${nomes.get(p.tex) ?? p.tex}`,
    chapa: chapa.get(p.n) || '',
    fita: p.fita_txt + (p.girar ? '' : ' · veio ↔'),
    lados_fita: ladosFita(p),
    usinagem: usinagem(els.get(p.el), geo.get(p.el).get(p.id)),
  }))
}

/** Observações do desenho do tampo: acabamento das pontas, cuba e gabarito. */
function notasPedra(nome, el, esq, dir, cuba) {
  let pontas = 'Pontas livres com o mesmo acabamento da frente.'
  if (esq || dir) {
    const lados = [esq && 'esquerda', dir && 'direita'].filter(Boolean).join(' e ')
    pontas = `Ponta ${lados} encostada na parede, sem acabamento; ` + (esq && dir ? 'nenhuma ponta livre.' : 'a outra ponta com o mesmo acabamento da frente.')
  }
  return [
    `${nome}, ${el.e} mm, polido.`, pontas,
    ...(cuba ? ['Cuba fixada por baixo da pedra (sob a pedra), com silicone e suporte.'] : []),
    'Medidas em mm, vista de cima. Conferir com gabarito na obra antes de cortar.',
  ]
}

/** Pedido de cada tampo de pedra para a marmoraria parceira (gabarito na obra). */
export function pedidosMarmoraria(projeto) {
  const amb = projeto.amb
  return projeto.elementos.filter((el) => el.tipo === 'painel' && el.mat === 'pedra').map((el) => {
    const { nome } = PEDRAS.find((x) => x.id === el.pedra) || PEDRAS.find((x) => x.id === 'carrara')
    const x = el.x || 0, borda = el.borda || 'reta', rodabanca = el.rodabanca || 0
    const esq = !!amb && x <= 2
    const dir = !!amb && x + el.L >= amb.L - 2
    const recs = recortesTampo(el)
    const linhas = [
      ['Medida', `${fmt(el.L)} × ${fmt(el.P)} mm (confirmar por gabarito na obra)`],
      ['Borda', BORDAS[borda]],
      ['Rodabanca', rodabanca ? `${rodabanca} mm na parede do fundo` : 'sem'],
      ...recs.map((r) => [r.tipo === 'cuba' ? 'Recorte cuba' : 'Recorte cooktop', `${r.w} × ${r.d} mm, centro a ${fmt(r.cx)} mm da esquerda e ${fmt(r.cz)} mm da parede` + (r.tipo === 'cuba' ? '; cuba sob a pedra, colada' : '')]),
    ]
    return {
      el: el.id,
      titulo: `${nomeElemento(projeto, el)} · ${nome} ${el.e} mm`,
      largura: el.L, profundidade: el.P, espessura: el.e, borda, rodabanca,
      ponta_esquerda_na_parede: esq, ponta_direita_na_parede: dir,
      recortes: recs.map(({ tipo, w, d, cx, cz }) => ({ tipo, w, d, cx, cz })),
      linhas,
      notas: notasPedra(nome, el, esq, dir, recs.some((r) => r.tipo === 'cuba')),
    }
  })
}

/** Passo da montagem em que a peça entra. */
function etapa(p) {
  if (PECAS_DA_MAQUINA.has(p.g)) return 'aparelho'
  if (p.g === 'prateleira' || p.g === 'prat-met') return 'prateleiras'
  if (p.g === 'fundo') return 'fundo'
  if (p.gaveta && p.g !== 'puxador' && p.g !== 'recorte') return 'gavetas'
  if (G_PORTAS.has(p.g)) return 'portas'
  if (['puxador', 'recorte', 'led', 'rodape'].includes(p.g)) return 'acabamento'
  return 'estrutura'
}

/** Passos por elemento (estrutura, prateleiras, fundo, gavetas, portas, acabamento). */
export function planoMontagem(projeto, calc, catalogo) {
  const corte = new Map(calc.pecas.map((p) => [`${p.el}|${p.id}`, p]))
  const passos = []
  for (const el of semAparelho(projeto)) {
    if (el.tipo === 'painel' && el.mat === 'pedra') continue
    const pecas = pecasDoElemento(el, catalogo)
    for (const [k, titulo] of ETAPAS_MONTAGEM) {
      const ps = pecas.filter((p) => etapa(p) === k)
      if (!ps.length) continue
      const [dica, ferragens, ferramentas] = instrucoes(k, el, ps)
      passos.push({
        k, titulo, el: el.id, el_nome: nomeElemento(projeto, el), ids: ps.map((p) => p.id),
        pecas: ps.filter((p) => corte.has(`${el.id}|${p.id}`)).map((p) => pecaPasso(el, corte.get(`${el.id}|${p.id}`))),
        dica, ferragens, ferramentas,
      })
    }
  }
  return passos
}

/** Peça do passo com código e medidas (o canto curvo mostra o raio). */
function pecaPasso(el, p) {
  const medidas = p.g === 'canto' ? `curva no raio ${raioCaixa(el)} mm` : `${fmt(p.c)} × ${fmt(p.l)} × ${p.esp} mm`
  return { n: p.n, cod: cod(p.n), id: p.id, nome: p.nome, medidas }
}

/** Dica, ferragens (quantidade × item) e ferramentas do passo. */
function instrucoes(k, el, ps) {
  const conta = (g) => ps.filter((p) => p.g === g).length
  const ferr = []
  const f = (q, t) => { if (q > 0) ferr.push(`${q} × ${t}`) }
  const ferramentas = 'Parafusadeira, esquadro e trena'
  const raio = raioCaixa(el)
  if (k === 'estrutura') {
    if (el.tipo === 'metalon') {
      f(4 * conta('montante'), 'ponto de solda por nó')
      return ['Ponteie os montantes nas travessas no gabarito, confira o esquadro na diagonal e só então solde tudo.', ferr, 'Máquina de solda, esquadro magnético e esmerilhadeira']
    }
    if (el.tipo === 'barra') {
      f(2, 'ponto de solda nas pontas')
      return [`Corte o tubo de ${el.tubo || 30} mm em ${fmt(el.L)} mm no esquadro, ponteie nas barras vizinhas e confira o prumo antes de soldar.`, ferr, 'Policorte, máquina de solda e esquadro magnético']
    }
    if (el.tipo === 'pes') {
      f(4 * ps.length, 'parafuso 4 × 25')
      return ['Vire o móvel de lado, marque os pés a 50 mm das bordas e parafuse. Confira o nível antes de apoiar o tampo.', ferr, ferramentas]
    }
    if (chapaDoX(el)) return ['Encaixe as duas chapas do X a meia madeira e corra o X pronto para dentro do vão.', ferr, 'Esquadro e martelo de borracha']
    if (el.tipo === 'painel') {
      f(4, 'cantoneira oculta')
      f(8, 'parafuso 4 × 40')
      return ['Marque a posição na parede ou no móvel vizinho e fixe com cantoneira oculta.', ferr, ferramentas]
    }
    const juntas = 2 * (conta('lateral') + conta('divisoria'))
    f(juntas * 2, 'minifix com tambor')
    f(juntas * 2, 'cavilha 8 × 30')
    if (raio > 0) {
      f(conta('canto'), 'canto em MDF flexível colado')
      return ['Cole os cantos de MDF flexível no gabarito do raio antes de unir laterais, base e tampo. Deixe a cola curar 30 min.', ferr, ferramentas]
    }
    return ['Deite a lateral no chão, encaixe base e tampo nas cavilhas e aperte os minifix. Confira o esquadro nas diagonais.', ferr, ferramentas]
  }
  if (k === 'prateleiras') {
    f(4 * conta('prateleira') + 4 * conta('prat-met'), 'suporte de prateleira')
    return ['Prateleiras apoiadas em suportes no sistema 32. Use a mesma altura dos dois lados.', ferr, ferramentas]
  }
  if (k === 'fundo') {
    const dica = raio > 0 ? 'Solte o tampo, corra o fundo recortado no raio pelos canais e feche o tampo de novo.' : 'Solte o tampo, corra o fundo pelos canais das laterais e da base e feche o tampo de novo. Confira o esquadro nas diagonais.'
    return [dica, ferr, 'Martelo de borracha']
  }
  if (k === 'gavetas') {
    const gav = el.tipo === 'gaveteiro' || el.tipo === 'gavetas'
    const g = gav ? el.G : 0
    f(g, 'par de corrediças ' + (gav && el.trilho === 'oculto' ? 'ocultas' : 'telescópicas'))
    f(8 * g, 'parafuso 3,5 × 16')
    if (el.bandeja) {
      f(4 * g, 'parafuso 3,5 × 30')
      return [DICA_BANDEJAS, ferr, ferramentas]
    }
    return ['Fixe os trilhos na lateral pela linha de 37 mm, monte as caixas e encaixe. Regule a frente pelos parafusos excêntricos.', ferr, ferramentas]
  }
  if (k === 'portas') {
    let dica
    if (el.embutido) {
      f(1, 'kit de fixação da frente (vem com a lava-louças)')
      dica = 'Nivele a lava-louças pelos pés e prenda no tampo. Marque a frente com o gabarito do fabricante, fixe na porta da máquina e regule a mola pelo peso da frente.'
    } else if (correr(el)) {
      f(1, 'kit de porta de correr')
      dica = 'Fixe o trilho de cima, depois o de baixo, e encaixe as portas de trás para a frente. Regule as roldanas.'
    } else {
      f(conta('dobradica'), 'dobradiça de caneco 35 mm')
      dica = 'Fixe as calças na lateral, encaixe as portas e regule a folga de 3 mm pelos parafusos da dobradiça.'
    }
    f(giro(el).filter((c) => c.lado === 'cima' && c.pistao).length * 2, 'pistão a gás')
    f(conta('perfil-porta'), 'porta de vidro no perfil')
    return [dica, ferr, 'Parafusadeira e chave Philips para a regulagem']
  }
  f(conta('puxador'), 'puxador')
  f(conta('led') ? 1 : 0, 'fonte 12 V')
  f(conta('rodape'), 'rodapé com sapata regulável')
  return ['Puxadores pela furação da fábrica. A fita de LED vai no perfil e a fonte fica escondida atrás do fundo.', ferr, ferramentas]
}

/** Ordem de produção, etiquetas, pedidos da marmoraria e plano de montagem do projeto. */
export function producao(projeto, calc, catalogo, texturas = TEXTURAS_PADRAO) {
  const etapas = etapasProducao(projeto, calc)
  let horas = 0
  for (const e of etapas) horas += e.horas
  return {
    etapas, horas,
    etiquetas: etiquetas(projeto, calc, catalogo, texturas),
    marmoraria: pedidosMarmoraria(projeto),
    montagem: planoMontagem(projeto, calc, catalogo),
  }
}
