// Gerador de ambiente por regras (sem IA): com a planta, o tipo de cômodo e o estilo, escolhe as
// paredes livres, monta os móveis, pinta com o estilo e explica por que ficou assim.
// "Outra opção" (variante) troca a parede da peça principal pela próxima que serve.
import { gerarLinha, SEM_TEXTURA as SEM_TEXTURA_COZINHA } from '../cozinha.js'
import { pecasDoElemento } from '../geometria.js'
import { dimsEl } from '../edicao.js'
import { PECAS_DE_METAL, PEDRAS, PUXADORES_PADRAO, SEM_TEXTURA, TEXTURAS_PADRAO } from '../catalogo.js'
import { normalizar, retangular } from '../planta.js'
import { PONTOS } from '../desenhoPlanta.js'
import { fundoLivre, levarAoMundo, obstaculosDaPlanta, paredesDoComodo, subtrair, vagas } from './espaco.js'
import * as P from './pecas.js'
import { listaEmModulos } from '../modulos.js'

export const TIPOS_COMODO = [
  ['quarto_casal', 'Quarto de casal'], ['quarto_solteiro', 'Quarto de solteiro'], ['quarto_infantil', 'Quarto infantil'],
  ['cozinha', 'Cozinha'], ['sala', 'Sala de TV'], ['sala_estar', 'Sala de estar'], ['home_office', 'Home office'], ['closet', 'Closet'],
  ['banheiro', 'Banheiro'], ['lavabo', 'Lavabo'], ['lavanderia', 'Lavanderia'], ['area_gourmet', 'Área gourmet'],
]
export const NOME_TIPO = Object.fromEntries(TIPOS_COMODO)

export const ESTILOS_PADRAO = [
  { id: 'claro', nome: 'Claro monocromático', descricao: 'Carvalho claro, perfil de alumínio, granito claro e LED', frente: 'carvalho-claro', interno: 'carvalho-claro', tampo: 'branco-dallas', puxador: 'perfil-al', base: 'pes', personalidade: 'vidro', metalon: false, ativo: true },
  { id: 'industrial', nome: 'Industrial', descricao: 'Freijó com grafite, metalon preto e alça barra', frente: 'grafite', interno: 'freijo', tampo: 'quartzo-cinza', puxador: 'alca-160', base: 'rodape', personalidade: 'metalon', metalon: true, ativo: true },
  { id: 'americano', nome: 'Americano moderno', descricao: 'Branco com carvalho natural, azul-marinho, botão e moldura shaker', frente: 'branco-tx', interno: 'branco-tx', tampo: 'carrara', puxador: 'botao-30', base: 'rodape', personalidade: 'nicho', metalon: false, ativo: true },
  { id: 'japandi', nome: 'Japandi', descricao: 'Carvalho claro com off-white, ripado fino, palhinha e abertura por toque', frente: 'carvalho-claro', interno: 'off-white', tampo: 'quartzo', puxador: 'toque', base: 'suspenso', personalidade: 'ripado', metalon: false, ativo: true },
  { id: 'organico', nome: 'Orgânico moderno', descricao: 'Areia com carvalho natural, cantos redondos, terracota e puxador meia-lua', frente: 'areia', interno: 'off-white', tampo: 'carrara', puxador: 'meia-lua', base: 'rodape', personalidade: 'nicho', metalon: false, ativo: true },
  { id: 'midcentury', nome: 'Mid-century moderno', descricao: 'Nogueira com off-white, mostarda, pés palito e ripado largo', frente: 'off-white', interno: 'nogueira', tampo: 'branco-dallas', puxador: 'meia-lua', base: 'pes', personalidade: 'ripado', metalon: false, ativo: true },
  { id: 'rustico', nome: 'Rústico contemporâneo', descricao: 'Cumaru com off-white, verde-sálvia, tábuas, palhinha e alça preta', frente: 'cumaru', interno: 'off-white', tampo: 'sao-gabriel', puxador: 'alca-128', base: 'rodape', personalidade: 'palhinha', metalon: false, ativo: true },
]
export const PERSONALIDADES = [['vidro', 'Vidro em sequência'], ['nicho', 'Nichos abertos'], ['metalon', 'Estante de metalon'], ['palhinha', 'Palhinha nas frentes'], ['ripado', 'Painel ripado']]
export const BASES = [['pes', 'Pés palito'], ['rodape', 'Rodapé recuado'], ['suspenso', 'Suspenso']]

const PASSAGEM = 600
const PASSAGEM_ARMARIO = 700
const FUNDO = 3
const FRENTES = new Set(['porta', 'frente', 'quadro-porta'])

/** Metros com até duas casas (3,2 m). */
const metros = (v) => `${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} m`
const nomeTextura = (id) => TEXTURAS_PADRAO.find((t) => t.id === id)?.nome || id
const nomePuxador = (id) => PUXADORES_PADRAO.find((t) => t.id === id)?.nome || id
const nomePedra = (id) => PEDRAS.find((t) => t.id === id)?.nome || id

/** Estado da montagem: paredes, obstáculos (fixos e móveis já postos), móveis e explicações. */
function novaMontagem(planta, estilo, variante) {
  const ps = paredesDoComodo(planta)
  return { planta, estilo, variante, ps, obs: obstaculosDaPlanta(planta, ps), moveis: [], motivos: [], avisos: [], opcoes: 1 }
}

/** Paredes que servem para a peça, a de maior trecho livre primeiro (um trecho por parede). */
function candidatos(m, req) {
  const out = []
  for (const p of m.ps) {
    const tr = vagas(m.planta, p, m.obs, req).filter(([a, b]) => b - a >= req.minimo)
    const melhor = tr.sort((x, y) => y[1] - y[0] - (x[1] - x[0]))[0]
    if (melhor && (!req.paralelaA || (p.giro + 180) % 360 === req.paralelaA.giro)) out.push({ p, trecho: melhor, livre: melhor[1] - melhor[0] })
  }
  const molhada = (c) => (req.agua && temAgua(m.planta, c.p) ? 1 : 0)
  return out.sort((a, b) => molhada(b) - molhada(a) || b.livre - a.livre)
}

/** A parede tem ponto de água ou esgoto marcado na planta. */
const temAgua = (planta, p) => (planta.pontos || []).some((q) => q.parede === p.i && (q.tipo === 'agua' || q.tipo === 'esgoto'))

/** Frase sobre o ponto de água da parede escolhida (vazia se não tem). */
const fraseAgua = (m, p) => (temAgua(m.planta, p) ? ', onde estão os pontos de água e esgoto' : '')

/** Escolhe a parede: a peça principal anda com a variante ("Outra opção"). */
function escolher(m, req, principal = false) {
  if (m.forcar) return forcado(m, req)
  const cs = candidatos(m, req)
  if (principal) m.opcoes = Math.max(1, cs.length)
  return cs.length ? cs[principal ? m.variante % cs.length : 0] : null
}

/** Parede e trecho que o plano da IA mandou; avisa quando o trecho não está livre (vale uma vez). */
function forcado(m, req) {
  const f = m.forcar
  m.forcar = null
  m.recusado = true
  const p = m.ps.find((x) => x.letra === f.parede)
  if (!p) return m.avisos.push(`${f.nome}: a parede ${f.parede} não existe na planta.`) && null
  if (!p.esquadro) return m.avisos.push(`${f.nome}: a parede ${f.parede} é diagonal e fica sem móvel.`) && null
  if (f.largura < req.minimo) return m.avisos.push(`${f.nome}: precisa de pelo menos ${metros(req.minimo)}, o plano deu ${metros(f.largura)}.`) && null
  const fim = f.inicio + f.largura
  const livre = vagas(m.planta, p, m.obs, req).some(([a, b]) => a <= f.inicio + 1 && b >= fim - 1)
  if (!livre) return m.avisos.push(`${f.nome}: o trecho de ${f.inicio} a ${fim} mm da parede ${f.parede} não está livre (porta, janela, coluna, outro móvel ou falta de passagem na frente).`) && null
  m.recusado = false
  return { p, trecho: [f.inicio, fim], livre: f.largura }
}

/** Põe os elementos na parede a partir de s; a frente ganha a faixa de passagem como obstáculo. */
function colocar(m, nome, p, s, els, { prof, passagem }) {
  const r = levarAoMundo(p, s, els.map((el) => ({ ...el, z: (el.z || 0) + (el.fundo ? FUNDO : 0) })))
  const largura = Math.max(...els.map((el) => el.x + dimsEl(el)[0]))
  m.obs.push(r.ocupa)
  const frente = levarAoMundo(p, s, [{ tipo: 'nicho', x: 0, y: 0, z: prof, L: largura, A: 1, P: passagem }]).ocupa
  m.obs.push({ ...frente, nome: 'passagem' })
  const grupos = new Map()
  for (const el of r.elementos) {
    const g = el.movelNome || nome
    if (!grupos.has(g)) grupos.set(g, [])
    grupos.get(g).push(el)
  }
  for (const [g, lista] of grupos) m.moveis.push({ nome: g, elementos: lista })
}

/** Trecho centralizado de largura w dentro de [a, b]. */
const centro = ([a, b], w) => Math.round(a + (b - a - w) / 2)

/** Guarda-roupa na maior parede alta livre, encostado no canto; de correr se falta espaço na frente. */
function receitaGuardaRoupa(m, maximo, principal) {
  const req = { prof: 600, passagem: PASSAGEM_ARMARIO, alto: true, minimo: 1000 }
  const c = escolher(m, req, principal)
  if (!c) return m.avisos.push(`Não coube guarda-roupa: nenhuma parede com 1 m livre sem porta ou janela e ${metros(1300)} até o outro lado.`)
  const largura = Math.min(c.livre, maximo), s = c.trecho[0]
  const frente = fundoLivre(m.planta, c.p, s + largura / 2, m.obs) - 600
  const correr = typeof m.correr === 'boolean' ? m.correr : frente < 1000
  const { personalidade } = m.estilo
  const els = P.guardaRoupa(m.estilo, largura, c.p.livres.altura_livre, { correr, vidro: personalidade === 'vidro', palhinha: personalidade === 'palhinha' })
  colocar(m, 'Guarda-roupa', c.p, s, els, req)
  m.motivos.push(`Guarda-roupa de ${metros(largura)} na parede ${c.p.letra}: é o maior trecho sem porta nem janela (${metros(c.livre)}), vai até 30 mm do teto com portas inteiras (maleiro por dentro).`)
  m.motivos.push(correr ? `Portas de correr porque sobram só ${metros(frente)} na frente do guarda-roupa; porta de giro precisaria de 1 m.` : `Portas de giro: sobram ${metros(frente)} na frente, mais que 1 m.`)
}

/** Cama de casal com criados e cabeceira, centralizada na parede livre com 600 mm nos pés. */
function receitaCamaCasal(m, principal) {
  const ripada = m.estilo.personalidade === 'ripado', prof = 1980 + (ripada ? 36 : 18), nichos = m.estilo.personalidade === 'nicho'
  const req = { prof, passagem: PASSAGEM, alto: false, minimo: 1700, ate: nichos ? 1650 : 1250 }
  const c = escolher(m, req, principal)
  if (!c) return m.avisos.push('Não coube a cama de casal: falta uma parede com 1,7 m livre e 2,6 m até o outro lado.')
  const largura = Math.min(c.livre, 2580)
  const els = P.camaComCriados(m.estilo, largura, { ripada, nichos })
  colocar(m, 'Cama e criados', c.p, centro(c.trecho, largura), els, req)
  m.paredeCama = c.p
  m.motivos.push(`Cama na parede ${c.p.letra}, no meio do trecho livre, com cabeceira${ripada ? ' ripada' : ''}${largura >= 2180 ? ' e criados dos dois lados' : ' (sem espaço para criados)'}; ficam 600 mm livres nos pés.`)
}

/** Cama de solteiro de lado na parede, com nicho em cima. */
function receitaCamaSolteiro(m) {
  const req = { prof: 900, passagem: PASSAGEM, alto: false, minimo: 1900, ate: 1450 }
  const c = escolher(m, req)
  if (!c) return m.avisos.push('Não coube a cama de solteiro: falta uma parede com 1,9 m livre.')
  const els = [P.objeto('cama', { x: 0, z: 0, L: 880, P: 1880, rot: 90 }), P.nicho({ x: 340, y: 1100, z: 0, L: 1200, A: 300, P: 250, D: 2 })]
  colocar(m, 'Cama', c.p, c.trecho[0], els, req)
  m.paredeCama = c.p
  m.motivos.push(`Cama de solteiro de lado na parede ${c.p.letra} (libera o meio do quarto), com nicho em cima.`)
}

/** Escrivaninha com gaveteiro e nichos; precisa de 800 mm atrás para a cadeira. */
function receitaEscrivaninha(m, maximo, principal = false) {
  const req = { prof: 600, passagem: 800, alto: false, minimo: 900, ate: 1650 }
  const c = escolher(m, req, principal)
  if (!c) return m.avisos.push('Não coube escrivaninha: falta uma parede com 0,9 m livre e 1,4 m até o outro lado.')
  const largura = Math.min(c.livre, maximo)
  colocar(m, 'Escrivaninha', c.p, centro(c.trecho, largura), P.escrivaninha(m.estilo, largura), req)
  m.motivos.push(`Escrivaninha de ${metros(largura)} na parede ${c.p.letra}, com 800 mm livres para a cadeira.`)
}

/** Parede da TV com rack suspenso e o sofá de frente, na parede paralela. */
function receitaSala(m) {
  const { personalidade } = m.estilo, ripada = personalidade === 'ripado'
  const req = { prof: 500, passagem: 1300, alto: true, minimo: 1800 }
  const c = escolher(m, req, true)
  if (!c) return m.avisos.push('Não coube a parede da TV: falta uma parede com 1,8 m livre sem porta ou janela.')
  const largura = Math.min(c.livre, 3000)
  colocar(m, 'Painel e rack', c.p, centro(c.trecho, largura), P.paredeDaTv(m.estilo, largura, c.p.livres.altura_livre, { ripada, palhinha: personalidade === 'palhinha' }), { prof: 500, passagem: 1200 })
  m.motivos.push(`Painel${ripada ? ' ripado' : ''} e rack suspenso na parede ${c.p.letra}, o maior trecho fechado; TV a 1,05 m do chão.`)
  const s = escolher(m, { prof: 950, passagem: 0, alto: false, minimo: 2000, paralelaA: c.p })
  if (!s) m.avisos.push('O sofá não coube na parede da frente: posicione um sofá solto (Adicionar > Outros aparelhos e objetos).')
  else {
    const w = Math.min(s.livre, 2600)
    colocar(m, 'Sofá', s.p, centro(s.trecho, w), [P.objeto('sofa', { x: 0, L: w })], { prof: 950, passagem: 0 })
    m.motivos.push(`Sofá de ${metros(w)} na parede ${s.p.letra}, de frente para a TV.`)
  }
  if (personalidade === 'vidro' || personalidade === 'nicho') receitaEstante(m, personalidade === 'vidro')
}

/** Estante alta (de vidro ou aberta) numa parede que sobrou. */
function receitaEstante(m, vidro) {
  const req = { prof: 400, passagem: PASSAGEM, alto: true, minimo: 600 }
  const c = escolher(m, req)
  if (!c) return
  const largura = Math.min(c.livre, 900)
  colocar(m, vidro ? 'Cristaleira' : 'Estante', c.p, c.trecho[0], P.estante(m.estilo, largura, c.p.livres.altura_livre, { vidro }), req)
  m.motivos.push(vidro ? `Cristaleira com portas de vidro e LED na parede ${c.p.letra}: o vidro fica num bloco só.` : `Estante aberta na parede ${c.p.letra}.`)
}

/** Módulos da linha de cozinha para a largura: geladeira, gaveteiro, pia, fogão e torre quente. */
export function modulosDaCozinha(largura) {
  const L = (tipo, l, extra = {}) => ({ tipo, L: l, aereo: tipo !== 'torre' && tipo !== 'livre', ...extra })
  const torre = largura >= 4320, geladeira = largura >= 3320
  const nucleo = largura >= 2580 ? [L('gav', 400, { G: 3 }), L('pia', 800), L('portas', 600), L('fogao', 780)] : largura >= 2180 ? [L('pia', 800), L('portas', 600), L('fogao', 780)] : [L('pia', 800)]
  const mods = [...(geladeira ? [L('geladeira', 740)] : []), ...nucleo, ...(torre ? [L('portas', 400), L('torre', 600)] : [])]
  let sobra = largura - mods.reduce((t, x) => t + x.L, 0)
  const portas = mods.filter((x) => x.tipo === 'portas')
  for (const x of portas) {
    const mais = Math.min(sobra, 900 - x.L)
    x.L += mais
    sobra -= mais
  }
  const fim = torre ? mods.length - 1 : mods.length
  while (sobra >= 300) {
    const l = Math.min(900, sobra)
    mods.splice(fim, 0, L('portas', l))
    sobra -= l
  }
  if (sobra > 0) {
    const alvo = [...mods].reverse().find((x) => x.tipo === 'portas' || x.tipo === 'pia')
    alvo.L += sobra
  }
  return mods
}

/** Aéreos separados por janela viram móveis diferentes (Aéreos, Aéreos 2...). */
function separarAereos(els) {
  const aereos = els.filter((el) => el.movelNome === 'Aéreos').sort((a, b) => a.x - b.x)
  let grupo = 1, fim = -Infinity
  for (const el of aereos) {
    if (el.x > fim + 1 && fim > -Infinity) grupo++
    fim = Math.max(fim, el.x + el.L)
    if (grupo > 1) el.movelNome = `Aéreos ${grupo}`
  }
  return els
}

/** Cozinha em linha na maior parede, com aéreos até perto do teto e sem aéreo sobre janela. */
function receitaCozinha(m) {
  const req = { prof: 700, passagem: PASSAGEM_ARMARIO, alto: false, minimo: 1200, agua: true }
  const c = escolher(m, req, true)
  if (!c) return m.avisos.push('Não coube a cozinha: falta uma parede com 1,2 m livre e 1,4 m até o outro lado.')
  const largura = Math.min(c.livre, 6000), s = c.trecho[0]
  const livre = c.p.livres.altura_livre, aereo = Math.max(400, Math.min(1100, livre - 30 - 1480))
  const mods = modulosDaCozinha(largura)
  let x = s
  const tapado = (a, b) => !c.p.livres.aereo.some(([u, v]) => u <= a + 1 && v >= b - 1)
  for (const md of mods) {
    if (tapado(x, x + md.L)) {
      if (md.tipo === 'torre' || md.tipo === 'geladeira') Object.assign(md, { tipo: 'portas', n: md.L > 600 ? 2 : 1 })
      md.aereo = false
    }
    x += md.L
  }
  const est = m.estilo, vidro = est.personalidade === 'vidro'
  const g = gerarLinha({ mods, acab: { base: est.base === 'suspenso' ? 'pes' : est.base, pux: est.puxador, pedra: est.tampo, tex: est.frente } }, { topo: 1480 + aereo, aereo })
  const nomes = Object.fromEntries(g.moveis.map((mv) => [mv.id, mv.nome]))
  const aereos = g.elementos.filter((el) => el.movel === 'm5' && el.tipo === 'caixa' && el.A === aereo)
  if (vidro && aereos.length) {
    const ultimo = aereos[aereos.length - 1]
    ultimo.cfgPortas = ultimo.cfgPortas.map((p) => ({ ...p, folha: 'vidro' }))
    Object.assign(ultimo, { led: 'prateleiras', ledCor: 'quente', ledAcion: 'sensor' })
  }
  if (est.personalidade === 'palhinha' && aereos.length) Object.assign(aereos[0], { frente: 'shaker', molMiolo: P.PALHINHA })
  const els = separarAereos(g.elementos.map(({ id, movel, ...el }) => ({ ...el, movelNome: nomes[movel] })))
  colocar(m, 'Cozinha', c.p, s, els, req)
  m.motivos.push(`Cozinha em linha de ${metros(largura)} na parede ${c.p.letra}${fraseAgua(m, c.p) || ', a maior livre'}: geladeira numa ponta${mods.some((md) => md.tipo === 'torre') ? ' e torre quente na outra' : ''}, longe do fogão.`)
  m.motivos.push('Cuba e fogão com pelo menos 600 mm de bancada entre eles; gaveteiro ao lado da pia.')
  m.motivos.push(`Aéreos de ${aereo} mm com o vão de 600 mm sobre a bancada, até perto do teto${mods.some((md) => !md.aereo && md.tipo !== 'torre' && md.tipo !== 'livre') ? '; sem aéreo onde há janela' : ''}.`)
  if (vidro && aereos.length) m.motivos.push('Último aéreo com portas de vidro e LED nas prateleiras: o vidro fica num bloco só, longe do fogão.')
}

/** Peça única encostada no canto do maior trecho: gabinete, lavanderia ou estante. */
function receitaSimples(m, nome, req, maximo, montar, motivo) {
  const c = escolher(m, req, true)
  if (!c) return m.avisos.push(`Não coube ${nome.toLowerCase()}: falta uma parede com ${metros(req.minimo)} livre.`)
  const largura = Math.min(c.livre, maximo)
  colocar(m, nome, c.p, c.trecho[0], montar(largura, c.p.livres.altura_livre), req)
  m.motivos.push(motivo(c.p.letra + fraseAgua(m, c.p), largura))
}

/** Closet aberto em até três paredes. */
function receitaCloset(m) {
  const req = { prof: 550, passagem: PASSAGEM_ARMARIO, alto: true, minimo: 600 }
  for (let i = 0; i < 3; i++) {
    const c = escolher(m, req, i === 0)
    if (!c) break
    const largura = Math.min(c.livre, 3200)
    colocar(m, `Closet ${i + 1}`, c.p, c.trecho[0], P.closet(m.estilo, largura, c.p.livres.altura_livre), req)
    m.motivos.push(`Módulos abertos de ${metros(largura)} na parede ${c.p.letra}, com gaveteiro no meio.`)
  }
  if (!m.moveis.length) m.avisos.push('Não coube closet: falta uma parede com 0,6 m livre e 1,25 m até o outro lado.')
}

/** O vendedor marcou o item nas perguntas da IA (sem respostas, vale a receita de sempre). */
const pediu = (m, re) => (m.precisa || []).some((t) => re.test(P.semAcento(t)))
const temMovel = (m, re) => m.moveis.some((mv) => re.test(P.semAcento(mv.nome)))

/** Painel de TV pedido fora da sala: de frente para a cama quando há cama, senão na maior parede livre. */
function receitaTvPedida(m) {
  if (temMovel(m, /\btv\b|painel/)) return
  const { personalidade } = m.estilo, req = { prof: 500, passagem: PASSAGEM, alto: true, minimo: 1400 }
  const c = (m.paredeCama && escolher(m, { ...req, paralelaA: m.paredeCama })) || escolher(m, req)
  if (!c) return m.avisos.push('O painel de TV pedido não coube: falta uma parede com 1,4 m livre sem porta ou janela.')
  const largura = Math.min(c.livre, 2200)
  colocar(m, 'Painel de TV', c.p, centro(c.trecho, largura), P.paredeDaTv(m.estilo, largura, c.p.livres.altura_livre, { ripada: personalidade === 'ripado', palhinha: personalidade === 'palhinha' }), req)
  m.motivos.push(`Painel de TV de ${metros(largura)} na parede ${c.p.letra}${m.paredeCama ? ', de frente para a cama' : ''}, como foi pedido.`)
}

/** Itens marcados nas perguntas que a receita do cômodo não traz: TV e estante. */
function receitasPedidas(m) {
  if (pediu(m, /\btv\b|televis/)) receitaTvPedida(m)
}

/** Estante de metalon quando o estilo pede metalon à mostra. */
function receitaMetalon(m) {
  const req = { prof: 350, passagem: PASSAGEM, alto: true, minimo: 800 }
  const c = escolher(m, req)
  if (!c) return m.avisos.push('O estilo pede metalon, mas não sobrou parede para a estante.')
  colocar(m, 'Estante de metalon', c.p, c.trecho[0], [P.estanteMetalon({ x: 0, A: Math.min(2100, c.p.livres.altura_livre - 300) })], req)
  m.motivos.push(`Estante aberta de metalon na parede ${c.p.letra}: o estilo pede metalon à mostra como móvel.`)
}

const RECEITAS = {
  quarto_casal: (m) => { receitaGuardaRoupa(m, 3600, true); receitaCamaCasal(m) },
  quarto_solteiro: (m) => { receitaGuardaRoupa(m, 1800, true); receitaCamaSolteiro(m); if (!m.precisa?.length || pediu(m, /escrivaninha/)) receitaEscrivaninha(m, 1200) },
  quarto_infantil: (m) => { receitaGuardaRoupa(m, 1500, true); receitaCamaSolteiro(m); if (!m.precisa?.length || pediu(m, /escrivaninha/)) receitaEscrivaninha(m, 1000) },
  cozinha: receitaCozinha,
  area_gourmet: receitaCozinha,
  sala: receitaSala,
  sala_estar: receitaSala,
  home_office: (m) => { receitaEscrivaninha(m, 1600, true); receitaEstante(m, m.estilo.personalidade === 'vidro') },
  closet: receitaCloset,
  banheiro: (m) => receitaSimples(m, 'Gabinete', { prof: 500, passagem: PASSAGEM, alto: true, minimo: 600, agua: true }, 1200, (l) => P.gabinete(m.estilo, l), (p, l) => `Gabinete suspenso de ${metros(l)} na parede ${p}, com cuba na pedra e espelheira com portas de espelho.`),
  lavanderia: (m) => receitaSimples(m, 'Lavanderia', { prof: 600, passagem: PASSAGEM_ARMARIO, alto: true, minimo: 800, agua: true }, 2200, (l, h) => P.lavanderia(m.estilo, l, h), (p, l) => `Balcão do tanque de ${metros(l)} na parede ${p}${l >= 1500 ? ', com armário de vassouras na ponta' : ''} e aéreo em cima.`),
}

/** Pintura dos tubos: preto fosco no estilo com metalon (industrial), senão a padrão. */
export const pinturaDoEstilo = (estilo) => (estilo.metalon || estilo.personalidade === 'metalon' ? 'aco-preto' : null)

/** Metalon e barra: tubos com a pintura do estilo e prateleiras de MDF com a madeira do interno. */
function pintarMetalon(el, estilo, ov) {
  const pintura = pinturaDoEstilo(estilo)
  for (const p of pecasDoElemento(el)) {
    if (PECAS_DE_METAL.has(p.g)) {
      if (pintura) ov[`${el.id}/${p.id}`] = { tex: pintura }
    } else if (p.g === 'prat-met' && el.matPrat !== 'vidro') ov[`${el.id}/${p.id}`] = { tex: estilo.interno }
  }
}

/** Textura de cada peça: frentes com a do estilo, interno com a outra; painel de papel definido. */
export function pintar(elementos, estilo) {
  const ov = {}
  for (const el of elementos) {
    if (el.tipo === 'metalon' || el.tipo === 'barra') {
      pintarMetalon(el, estilo, ov)
      continue
    }
    if (el.tipo === 'aparelho' || el.tipo === 'pes' || el.mat === 'pedra') continue
    for (const p of pecasDoElemento(el)) {
      if (SEM_TEXTURA.has(p.g) || SEM_TEXTURA_COZINHA.has(p.g) || p.g.startsWith('gav-') || p.miolo || p.g === 'perfil-porta') continue
      const tex = el.papel === 'preto' ? 'preto-tx' : el.papel === 'frente' || FRENTES.has(p.g) ? estilo.frente : el.nichoEscuro ? 'preto-tx' : estilo.interno
      ov[`${el.id}/${p.id}`] = { tex }
    }
  }
  return ov
}

/** Numera móveis e elementos e tira os campos que só o gerador usa. */
function fechar(moveis, estilo) {
  const els = [], lista = []
  moveis.forEach((mv, i) => {
    const id = `m${i + 1}`
    lista.push({ id, nome: mv.nome.slice(0, 80) })
    for (const el of mv.elementos) els.push({ ...el, id: `e${els.length + 1}`, movel: id })
  })
  const ov = pintar(els, estilo)
  return { moveis: lista, elementos: els.map(({ papel, movelNome, ...el }) => el), ov }
}

/**
 * Gera o ambiente planejado: { projeto: { moveis, elementos, ov }, motivos, avisos, opcoes }.
 * Sem planta, usa o retângulo L × P × A do ambiente. Paredes diagonais ficam sem móveis.
 */
export function gerarAmbiente({ planta, amb, tipo, estilo, variante = 0, precisa = [] }) {
  const pl = normalizar(planta || retangular(amb.L, amb.P, amb.A))
  const est = { ...ESTILOS_PADRAO[0], ...estilo }
  if (!RECEITAS[tipo]) return { projeto: null, motivos: [], avisos: ['Escolha o tipo do cômodo.'], opcoes: 0 }
  const primeira = montar(pl, est, tipo, 0, precisa)
  const todas = [primeira, ...Array.from({ length: primeira.opcoes - 1 }, (_, k) => montar(pl, est, tipo, k + 1, precisa))]
  const boas = todas.filter((r) => r.projeto).sort((a, b) => a.avisos.length - b.avisos.length || b.projeto.moveis.length - a.projeto.moveis.length)
  if (!boas.length) return { ...primeira, opcoes: 0 }
  return { ...boas[variante % boas.length], opcoes: boas.length }
}

/** Uma montagem com a peça principal na parede de índice 'variante' entre as que servem. */
function montar(pl, est, tipo, variante, precisa = []) {
  const m = { ...novaMontagem(pl, est, variante), precisa }
  RECEITAS[tipo](m)
  receitasPedidas(m)
  if (est.metalon || est.personalidade === 'metalon') receitaMetalon(m)
  if (pediu(m, /estante/) && !temMovel(m, /estante|cristaleira/)) receitaEstante(m, est.personalidade === 'vidro')
  const diagonais = m.ps.filter((p) => !p.esquadro).map((p) => p.letra)
  if (diagonais.length) m.motivos.push(`Parede${diagonais.length > 1 ? 's' : ''} ${diagonais.join(', ')} em diagonal ficou sem móvel nesta versão.`)
  if (m.moveis.length) {
    m.motivos.push(`Passagem livre de pelo menos ${PASSAGEM} mm na frente de cada móvel (${PASSAGEM_ARMARIO} mm na frente de armários), sem fechar portas nem colunas.`)
    const pedra = ['cozinha', 'area_gourmet', 'banheiro', 'lavanderia'].includes(tipo) ? `, tampo ${nomePedra(est.tampo)}` : ''
    m.motivos.push(`Estilo ${est.nome}: frentes ${nomeTextura(est.frente)}, interno ${nomeTextura(est.interno)}, puxador ${nomePuxador(est.puxador)}${pedra}.`)
  }
  return { projeto: m.moveis.length ? fechar(m.moveis, est) : null, motivos: m.motivos, avisos: m.avisos, opcoes: m.opcoes }
}


/** Perguntas antes de gerar com IA: o que o cômodo pode ter, pelo tipo. */
export const OPCOES_PRECISA = {
  cozinha: ['Balcão com pia', 'Aéreos', 'Torre quente (forno e micro)', 'Geladeira embutida', 'Ilha ou península', 'Despensa', 'Adega', 'Cantinho do café'],
  area_gourmet: ['Balcão com pia', 'Churrasqueira', 'Aéreos', 'Adega', 'Bancada para refeições', 'Cantinho do café'],
  quarto_casal: ['Guarda-roupa', 'Cabeceira', 'Criados-mudos', 'Painel de TV', 'Penteadeira', 'Escrivaninha', 'Sapateira', 'Closet aberto'],
  quarto_solteiro: ['Guarda-roupa', 'Cama com cabeceira', 'Escrivaninha', 'Estante', 'Painel de TV', 'Nichos'],
  quarto_infantil: ['Guarda-roupa', 'Cama', 'Escrivaninha', 'Baús para brinquedos', 'Estante baixa', 'Nichos'],
  sala: ['Painel de TV', 'Rack', 'Estante', 'Aparador', 'Bar ou adega', 'Nichos com LED'],
  home_office: ['Escrivaninha', 'Estante', 'Armário com portas', 'Gaveteiro', 'Painel organizador', 'Nichos'],
  closet: ['Cabideiro longo', 'Cabideiro curto', 'Gavetas', 'Sapateira', 'Prateleiras', 'Penteadeira', 'Maleiro'],
  banheiro: ['Gabinete com cuba', 'Espelheira', 'Armário alto', 'Nichos', 'Prateleira de toalhas'],
  lavanderia: ['Balcão do tanque', 'Aéreos', 'Armário de vassouras', 'Espaço da máquina', 'Cabideiro'],
}

/** Prioridade do cômodo, como o back espera. */
export const PRIORIDADES_IA = [['guardar', 'Guardar o máximo'], ['circulacao', 'Circulação livre'], ['visual', 'Visual marcante'], ['custo', 'Custo enxuto']]
/** Nível de orçamento: quanto vidro, metalon, LED e palhinha a IA pode usar. */
export const NIVEIS_IA = [
  ['economico', 'Econômico', 'Sem vidro, metalon ou LED'],
  ['intermediario', 'Intermediário', 'Um bloco de destaque'],
  ['alto', 'Alto padrão', 'Vidro, metalon e LED'],
]

const PAPEL_DA_COR = { frente: 'frente', contraste: 'preto' }
const cruza = (a, b) => Math.min(a[1], b[1]) - Math.max(a[0], b[0]) > 2
const cruzaPlanta = (a, b) => cruza([a.x0, a.x1], [b.x0, b.x1]) && cruza([a.z0, a.z1], [b.z0, b.z1])

/**
 * Monta no cômodo os móveis que a IA compôs elemento por elemento: cada móvel vai para a parede e o
 * início do arranjo, sobe pela altura do chão e ganha as texturas do estilo. Móvel que a IA não
 * conseguiu montar vai pelo gerador de regras no mesmo volume; o que bate em outro no canto fica de
 * fora com aviso. Devolve o mesmo formato de gerarAmbiente.
 */
export function montarMoveisIa({ planta, amb, estilo, arranjo, moveis, falhas = [], completar = true }) {
  const pl = normalizar(planta || retangular(amb.L, amb.P, amb.A))
  const est = { ...ESTILOS_PADRAO[0], ...estilo }
  const ps = paredesDoComodo(pl)
  const postos = [], motivos = [], avisos = []
  arranjo = alinharTvNaCama(ps, alinharCamaNaParede(pl, ps, arranjo, moveis), moveis)
  const livres = liberarFrentes(pl, ps, arranjo)
  arranjo = livres.arranjo
  avisos.push(...livres.avisos)
  arranjo.moveis.forEach((mv, i) => {
    if (livres.fora.has(i)) return
    const p = ps.find((x) => x.letra === mv.parede)
    if (!p?.esquadro) return avisos.push(`${mv.nome}: a parede ${mv.parede} não serve para móvel.`)
    const porRegras = !moveis[i]?.length
    const els = porRegras ? P.movelPorRegras(est, mv) : moveis[i]
    if (porRegras) avisos.push(`${mv.nome}: a IA não conseguiu montar este móvel${falhas[i] ? ` (${falhas[i]})` : ''}; montei pelo gerador por regras no mesmo lugar.`)
    const chao = mv.altura_do_chao_mm || 0, faixa = [chao, chao + mv.altura_mm]
    const locais = listaEmModulos(els).map(({ cor, id, movel, ...el }) => ({ ...el, y: (el.y || 0) + chao, ...(PAPEL_DA_COR[cor] ? { papel: PAPEL_DA_COR[cor] } : {}) }))
    const r = levarAoMundo(p, mv.inicio_mm, locais)
    const bate = postos.find((o) => cruzaPlanta(o.ocupa, r.ocupa) && cruza(o.faixa, faixa))
    if (bate) return avisos.push(`${mv.nome}: bate em ${bate.nome} no canto e ficou de fora.`)
    postos.push({ nome: mv.nome, elementos: r.elementos, ocupa: r.ocupa, faixa, frente: ehCama(mv) ? null : frenteDoMovel(p, mv) })
    motivos.push(`${mv.nome} na parede ${mv.parede}${porRegras ? ' (pelas regras)' : ''}: ${mv.porque || mv.intencao}`)
  })
  if (completar && postos.length) completarSobras(pl, ps, est, postos, motivos)
  if (postos.length) motivos.push(`Estilo ${est.nome}: frentes ${nomeTextura(est.frente)}, interno ${nomeTextura(est.interno)}, puxador ${nomePuxador(est.puxador)}.`)
  return { projeto: postos.length ? fechar(postos, est) : null, motivos, avisos, opcoes: 1, resumo: arranjo.resumo || '' }
}

const FRENTE_LIVRE = 700
const ehCama = (mv) => /\bcama|cabeceira/.test(P.semAcento(mv.nome))
const ehTv = (mv) => /\btv\b|televis|home theater/.test(P.semAcento(`${mv.nome} ${mv.intencao || ''}`)) && !ehCama(mv)

/** Faixa de 700 mm na frente do móvel, vista de cima, que precisa ficar livre para abrir portas e gavetas. */
function frenteDoMovel(p, mv) {
  const s0 = mv.inicio_mm, s1 = mv.inicio_mm + mv.largura_mm, d0 = mv.profundidade_mm, d1 = d0 + FRENTE_LIVRE
  const pts = [[s0, d0], [s1, d0], [s0, d1], [s1, d1]].map(([s, d]) => p.mundo(s, d))
  const xs = pts.map((q) => q[0]), zs = pts.map((q) => q[1])
  return { x0: Math.min(...xs) + 2, x1: Math.max(...xs) - 2, z0: Math.min(...zs) + 2, z1: Math.max(...zs) - 2 }
}

const topoDe = (mv) => (mv.altura_do_chao_mm || 0) + mv.altura_mm
/** Dois balcões (até 1.100 de topo) ou dois aéreos (de 1.200 para cima): torre nunca entra no canto. */
const mesmoNivel = (a, b) => (topoDe(a) <= 1100 && topoDe(b) <= 1100) || ((a.altura_do_chao_mm || 0) >= 1200 && (b.altura_do_chao_mm || 0) >= 1200)
const ehLinhaDeCozinha = (mv) => /balcao|bancada|\bpia|cozinha|aereo|cooktop|torre|forno|geladeira|despens|lavanderia|tanque|gabinete/.test(P.semAcento(mv.nome))

/**
 * Canto em L da cozinha ou da lavanderia: o balcão que entra no canto tem a ponta morta; o da
 * outra parede pode ocupar a frente dela (a faixa da profundidade dele no começo ou no fim da
 * parede). Só vale entre móveis da linha (até 700 mm de fundo); na frente de guarda-roupa,
 * armário ou estante com portas o canto também precisa ficar livre.
 */
function soNoCanto(a, o, frente) {
  if (o.parede === a.parede || o.mv.profundidade_mm > 700 || !ehLinhaDeCozinha(a.mv) || !ehLinhaDeCozinha(o.mv)) return false
  if (!mesmoNivel(a.mv, o.mv)) return false
  const [p0, p1] = [a.p.mundo(0, 0), a.p.mundo(1, 0)]
  const dir = [p1[0] - p0[0], p1[1] - p0[1]]
  const x0 = Math.max(o.ocupa.x0, frente.x0), x1 = Math.min(o.ocupa.x1, frente.x1)
  const z0 = Math.max(o.ocupa.z0, frente.z0), z1 = Math.min(o.ocupa.z1, frente.z1)
  const ss = [[x0, z0], [x1, z1]].map(([x, z]) => (x - p0[0]) * dir[0] + (z - p0[1]) * dir[1])
  const [s0, s1] = [Math.min(...ss), Math.max(...ss)], faixa = o.mv.profundidade_mm + 50
  const fim = a.p.comprimento - faixa, entraNoInicio = a.mv.inicio_mm <= faixa
  const entraNoFim = a.mv.inicio_mm + a.mv.largura_mm >= fim
  return (entraNoInicio && s1 <= faixa) || (entraNoFim && s0 >= fim)
}

/** Direção para dentro do cômodo, perpendicular à parede. */
const paraDentro = (p) => {
  const [a, b] = [p.mundo(0, 0), p.mundo(0, 1)]
  return [b[0] - a[0], b[1] - a[1]]
}

/** Aviso quando a TV, já na parede de frente, fica mais de 300 mm fora do eixo da cama. */
function foraDoEixo(cama, tv) {
  const centro = (o) => o.p.mundo(o.mv.inicio_mm + o.mv.largura_mm / 2, 0)
  const [c, t] = [centro(cama), centro(tv)], [p0, p1] = [cama.p.mundo(0, 0), cama.p.mundo(1, 0)]
  const desvio = Math.round(Math.abs((t[0] - c[0]) * (p1[0] - p0[0]) + (t[1] - c[1]) * (p1[1] - p0[1])))
  if (desvio <= 300) return []
  return [`${tv.nome} (parede ${tv.parede}) está ${desvio} mm fora do eixo de ${cama.nome}: alinhe o centro da TV com o centro da cama (até 300 mm de diferença).`]
}

/** Aviso quando há cama e TV e a TV não está na parede de frente para os pés da cama (ou fora do eixo dela). */
function tvDeFrenteParaCama(ps, postos) {
  const cama = postos.find((o) => ehCama(o.mv)), tv = postos.find((o) => ehTv(o.mv))
  if (!cama || !tv) return []
  const [a, b] = [paraDentro(cama.p), paraDentro(tv.p)]
  if (a[0] * b[0] + a[1] * b[1] < -0.9) return foraDoEixo(cama, tv)
  const opostas = ps.filter((x) => x.esquadro && (() => { const c = paraDentro(x); return a[0] * c[0] + a[1] * c[1] < -0.9 })()).map((x) => x.letra)
  const onde = opostas.length ? `na parede ${opostas.join(' ou ')}, de frente para os pés da cama` : 'de frente para os pés da cama'
  return [`${tv.nome} (parede ${tv.parede}) não fica de frente para ${cama.nome} (parede ${cama.parede}): ponha a TV ${onde}, ou a cama de frente para a TV.`]
}

/** Caixa do móvel vista de cima, no mundo, com o início dado na parede. */
function ocupaNaParede(p, mv, inicio) {
  const chao = mv.altura_do_chao_mm || 0
  return levarAoMundo(p, inicio, [{ tipo: 'nicho', x: 0, y: chao, z: 0, L: mv.largura_mm, A: mv.altura_mm, P: mv.profundidade_mm }]).ocupa
}

/** Centro do aparelho (cama ou tv) dentro do móvel, ao longo da parede; sem ele, o meio do móvel. */
function centroDoAparelho(mv, els, ap) {
  const el = (els || []).find((o) => o.tipo === 'aparelho' && o.ap === ap)
  return mv.inicio_mm + (el ? (el.x || 0) + el.L / 2 : mv.largura_mm / 2)
}

/**
 * Cama no eixo da janela da parede dela, ou no meio do trecho livre da parede (entre portas e os
 * móveis vizinhos). Desliza a cama com os criados sem bater em outro móvel; se não couber inteira,
 * chega o mais perto possível.
 */
export function alinharCamaNaParede(pl, ps, arranjo, moveis = []) {
  const lista = arranjo.moveis.map((mv, i) => ({ mv, i, p: ps.find((x) => x.letra === mv.parede) })).filter((o) => o.p?.esquadro)
  const cama = lista.find((o) => ehCama(o.mv))
  if (!cama) return arranjo
  const centro = centroDoAparelho(cama.mv, moveis[cama.i], 'cama')
  let lo = 0, hi = cama.p.comprimento
  const fecha = ([a, b]) => {
    if (b <= centro) lo = Math.max(lo, b)
    else if (a >= centro) hi = Math.min(hi, a)
  }
  const outros = lista.filter((o) => o !== cama).map((o) => ({ ocupa: ocupaNaParede(o.p, o.mv, o.mv.inicio_mm), faixa: faixaDoMovel(o.mv) }))
  for (const o of outros) {
    const b = sombraNaParede(cama.p, o.ocupa, cama.mv.profundidade_mm)
    if (b) fecha(b)
  }
  const aberturas = (pl.aberturas || []).filter((o) => o.parede === cama.p.i)
  for (const o of aberturas.filter((o) => o.tipo !== 'janela')) fecha([o.x, o.x + o.largura])
  const janela = aberturas.filter((o) => o.tipo === 'janela' && o.x + o.largura / 2 > lo && o.x + o.largura / 2 < hi)
    .sort((a, b) => Math.abs(a.x + a.largura / 2 - centro) - Math.abs(b.x + b.largura / 2 - centro))[0]
  const alvo = janela ? janela.x + janela.largura / 2 : (lo + hi) / 2
  const desvio = Math.round(alvo - centro)
  if (Math.abs(desvio) < 5) return arranjo
  const maximo = cama.p.comprimento - cama.mv.largura_mm
  for (let d = desvio; Math.abs(d) >= 5; d -= Math.sign(desvio) * 10) {
    const inicio = Math.round(Math.min(maximo, Math.max(0, cama.mv.inicio_mm + d)))
    const ocupa = ocupaNaParede(cama.p, cama.mv, inicio)
    if (outros.some((o) => cruzaPlanta(o.ocupa, ocupa) && cruza(o.faixa, faixaDoMovel(cama.mv)))) continue
    return { ...arranjo, moveis: arranjo.moveis.map((mv, i) => (i === cama.i ? { ...mv, inicio_mm: inicio } : mv)) }
  }
  return arranjo
}

/** Móvel com portas ou gavetas na frente, que precisa dos 700 mm livres. */
const protegeFrente = (mv) => !ehCama(mv) && mv.profundidade_mm >= 300

/**
 * Nada na frente das portas, nem no canto: móvel que invade os 700 mm na frente de outro desliza
 * na própria parede, o mais perto possível de onde estava, até sair da frente sem bater em nada e
 * sem tapar porta ou janela. Sem lugar, fica de fora com aviso (a cama fica, com aviso).
 */
export function liberarFrentes(pl, ps, arranjo) {
  const obs = obstaculosDaPlanta(pl, ps), fora = new Set(), avisos = [], inicios = new Map()
  const lista = arranjo.moveis.map((mv, i) => ({ mv, i, p: ps.find((x) => x.letra === mv.parede) })).filter((o) => o.p?.esquadro)
  const inicio = (o) => inicios.get(o.i) ?? o.mv.inicio_mm
  const posto = (o, s = inicio(o)) => ({ i: o.i, p: o.p, parede: o.mv.parede, mv: { ...o.mv, inicio_mm: s }, ocupa: ocupaNaParede(o.p, o.mv, s), faixa: faixaDoMovel(o.mv) })
  const ativos = (o) => lista.filter((a) => a !== o && !fora.has(a.i)).map((a) => posto(a))
  const naFrente = (a, b) => {
    if (!protegeFrente(a.mv) || !cruza(a.faixa, b.faixa)) return false
    const frente = frenteDoMovel(a.p, a.mv)
    return cruzaPlanta(b.ocupa, frente) && !soNoCanto(a, b, frente)
  }
  const serve = (o, s, outros) => {
    const aqui = posto(o, s)
    return !outros.some((a) => (cruzaPlanta(a.ocupa, aqui.ocupa) && cruza(a.faixa, aqui.faixa)) || naFrente(a, aqui) || naFrente(aqui, a))
  }
  for (const o of lista) {
    const outros = ativos(o), aqui = posto(o)
    const tranca = outros.find((a) => naFrente(a, aqui))
    if (!tranca) continue
    const topo = (o.mv.altura_do_chao_mm || 0) + o.mv.altura_mm
    const trechos = vagas(pl, o.p, obs, { prof: o.mv.profundidade_mm, passagem: PASSAGEM, alto: topo > 1100, ate: topo })
    const candidatos = trechos.flatMap(([a, b]) => {
      const out = []
      for (let s = Math.ceil(a / 10) * 10; s + o.mv.largura_mm <= b; s += 10) out.push(s)
      return out
    }).sort((x, y) => Math.abs(x - o.mv.inicio_mm) - Math.abs(y - o.mv.inicio_mm))
    const s = candidatos.find((c) => serve(o, c, outros))
    if (s !== undefined) {
      inicios.set(o.i, s)
      avisos.push(`${o.mv.nome}: andei ${Math.abs(s - o.mv.inicio_mm)} mm na parede ${o.mv.parede} para não ficar na frente das portas de ${tranca.mv.nome}.`)
    } else if (ehCama(o.mv)) {
      avisos.push(`${o.mv.nome} fica na frente de ${tranca.mv.nome}: não achei outro lugar na parede ${o.mv.parede}.`)
    } else {
      fora.add(o.i)
      avisos.push(`${o.mv.nome} ficou de fora: bloquearia as portas de ${tranca.mv.nome} e não coube em outro lugar da parede ${o.mv.parede}.`)
    }
  }
  const moveis = arranjo.moveis.map((mv, i) => (inicios.has(i) ? { ...mv, inicio_mm: inicios.get(i) } : mv))
  return { arranjo: { ...arranjo, moveis }, fora, avisos }
}

/** Faixa de altura (do chão) que o móvel ocupa. */
const faixaDoMovel = (mv) => [mv.altura_do_chao_mm || 0, (mv.altura_do_chao_mm || 0) + mv.altura_mm]

/**
 * TV no eixo da cama sem depender da IA: com cama e TV em paredes de frente, desliza o móvel da TV
 * na parede até o centro da TV ficar no centro da cama. Fica na parede e não bate em outro móvel;
 * se não couber inteiro, chega o mais perto possível.
 */
export function alinharTvNaCama(ps, arranjo, moveis = []) {
  const lista = arranjo.moveis.map((mv, i) => ({ mv, i, p: ps.find((x) => x.letra === mv.parede) })).filter((o) => o.p?.esquadro)
  const cama = lista.find((o) => ehCama(o.mv)), tv = lista.find((o) => ehTv(o.mv))
  if (!cama || !tv) return arranjo
  const [a, b] = [paraDentro(cama.p), paraDentro(tv.p)]
  if (a[0] * b[0] + a[1] * b[1] >= -0.9) return arranjo
  const [p0, p1] = [cama.p.mundo(0, 0), cama.p.mundo(1, 0)], dir = [p1[0] - p0[0], p1[1] - p0[1]]
  const c = cama.p.mundo(centroDoAparelho(cama.mv, moveis[cama.i], 'cama'), 0)
  const t = tv.p.mundo(centroDoAparelho(tv.mv, moveis[tv.i], 'tv'), 0)
  const desvio = Math.round((t[0] - c[0]) * dir[0] + (t[1] - c[1]) * dir[1])
  if (Math.abs(desvio) < 5) return arranjo
  const faixa = (mv) => [mv.altura_do_chao_mm || 0, (mv.altura_do_chao_mm || 0) + mv.altura_mm]
  const outros = lista.filter((o) => o !== tv).map((o) => ({ ocupa: ocupaNaParede(o.p, o.mv, o.mv.inicio_mm), faixa: faixa(o.mv) }))
  const maximo = tv.p.comprimento - tv.mv.largura_mm
  for (let d = desvio; Math.abs(d) >= 5; d -= Math.sign(desvio) * 10) {
    const inicio = Math.round(Math.min(maximo, Math.max(0, tv.mv.inicio_mm + d)))
    const ocupa = ocupaNaParede(tv.p, tv.mv, inicio)
    if (outros.some((o) => cruzaPlanta(o.ocupa, ocupa) && cruza(o.faixa, faixa(tv.mv)))) continue
    const novos = arranjo.moveis.map((mv, i) => (i === tv.i ? { ...mv, inicio_mm: inicio } : mv))
    return { ...arranjo, moveis: novos }
  }
  return arranjo
}

const SOBRA_MINIMA = 450
const PROF_SOBRA = 350

/** Trecho da parede (s0, s1) que o retângulo visto de cima ocupa, se ele estiver a até 'alcance' mm dela. */
function sombraNaParede(p, r, alcance) {
  const o = p.mundo(0, 0), u = p.mundo(1, 0), n = p.mundo(0, 1)
  const dir = [u[0] - o[0], u[1] - o[1]], nrm = [n[0] - o[0], n[1] - o[1]]
  const cs = [[r.x0, r.z0], [r.x1, r.z0], [r.x0, r.z1], [r.x1, r.z1]].map(([x, z]) => [(x - o[0]) * dir[0] + (z - o[1]) * dir[1], (x - o[0]) * nrm[0] + (z - o[1]) * nrm[1]])
  if (Math.min(...cs.map((c) => c[1])) > alcance) return null
  return [Math.min(...cs.map((c) => c[0])), Math.max(...cs.map((c) => c[0]))]
}

/**
 * Trechos de parede que ficaram sem uso: livres na planta (fora portas, janelas baixas e pilares),
 * sem móvel encostado e sem a frente ou a passagem de outro móvel na faixa de 350 + 600 mm.
 * Devolve parede, início, fim e se o trecho aceita móvel alto (sem janela em cima).
 */
export function sobrasDoArranjo(pl, ps, postos) {
  const obs = obstaculosDaPlanta(pl, ps), sobras = []
  for (const p of ps.filter((x) => x.esquadro)) {
    const livres = vagas(pl, p, obs, { prof: PROF_SOBRA, passagem: PASSAGEM, alto: false })
    const altos = vagas(pl, p, obs, { prof: PROF_SOBRA, passagem: PASSAGEM, alto: true })
    const blocos = []
    for (const o of postos) {
      for (const r of [o.ocupa, o.frente].filter(Boolean)) {
        const b = sombraNaParede(p, r, PROF_SOBRA + PASSAGEM)
        if (b) blocos.push(b)
      }
    }
    for (const [a, b] of subtrair(livres, blocos)) {
      if (b - a < SOBRA_MINIMA) continue
      const alto = altos.some(([x, y]) => x <= a + 1 && y >= b - 1)
      sobras.push({ parede: p.letra, p, inicio: Math.round(a), fim: Math.round(b), alto })
    }
  }
  return sobras
}

/**
 * O que a IA deixou vazio o sistema completa pelas regras: estante de 350 mm de fundo até perto do
 * teto, ou balcão baixo onde há janela em cima. Entra no "Por que ficou assim".
 */
function completarSobras(pl, ps, est, postos, motivos) {
  const teto = Math.round(pl.pe_direito || 2700)
  for (const s of sobrasDoArranjo(pl, ps, postos)) {
    const altura = s.alto ? Math.min(2400, teto - 100) : 900
    const base = { nome: s.alto ? 'Estante' : 'Balcão baixo', intencao: 'aproveitar a parede livre', altura_mm: altura, profundidade_mm: PROF_SOBRA, altura_do_chao_mm: 0 }
    const posto = recortesDaSobra(s).map(([inicio, largura]) => {
      const mv = { ...base, inicio_mm: inicio, largura_mm: largura }
      const r = levarAoMundo(s.p, inicio, P.movelPorRegras(est, mv).map(({ cor, id, movel, ...el }) => ({ ...el, ...(PAPEL_DA_COR[cor] ? { papel: PAPEL_DA_COR[cor] } : {}) })))
      return { mv, r }
    }).find(({ r }) => !postos.some((o) => cruzaPlanta(o.ocupa, r.ocupa)))
    if (!posto) continue
    const { mv, r } = posto
    postos.push({ nome: `${mv.nome} (parede ${s.parede})`, elementos: r.elementos, ocupa: r.ocupa, faixa: [0, altura], frente: frenteDoMovel(s.p, mv) })
    motivos.push(`${mv.nome} na parede ${s.parede} (completado pelo sistema): aproveita ${mv.largura_mm} mm que tinham ficado livres.`)
  }
}

/** Início e largura (múltipla de 10 mm) para tentar a sobra: inteira, depois sem o canto de cada ponta. */
function recortesDaSobra(s) {
  const opcoes = [[s.inicio, s.fim], [s.inicio + PROF_SOBRA, s.fim], [s.inicio, s.fim - PROF_SOBRA], [s.inicio + PROF_SOBRA, s.fim - PROF_SOBRA]]
  return opcoes.map(([a, b]) => [a, Math.floor((b - a) / 10) * 10]).filter(([, l]) => l >= SOBRA_MINIMA)
}

/** Aviso para a IA sobre um trecho de parede sem uso. */
const avisoDaSobra = (s) => `Parede ${s.parede}: ${s.inicio} a ${s.fim} mm sem móvel. Estenda o vizinho ou ponha um de até ${PROF_SOBRA} mm de fundo (${s.alto ? 'estante ou armário até o teto' : 'balcão baixo sob a janela'}).`

/**
 * Regras gerais do arranjo que a conferência do back não vê (ela olha uma parede por vez): móvel
 * que bate em outro de outra parede no canto, móvel que bloqueia a frente de outro (700 mm livres
 * para abrir portas e gavetas) e TV que não fica de frente para a cama. Devolve um aviso por
 * problema, no formato que volta para a IA corrigir.
 */
export function conflitosDoArranjo({ planta, amb, arranjo, sobras = true }) {
  const pl = normalizar(planta || retangular(amb.L, amb.P, amb.A))
  const ps = paredesDoComodo(pl), postos = [], avisos = []
  for (const mv of arranjo.moveis) {
    const p = ps.find((x) => x.letra === mv.parede)
    if (!p?.esquadro) continue
    const chao = mv.altura_do_chao_mm || 0, faixa = [chao, chao + mv.altura_mm]
    const { ocupa } = levarAoMundo(p, mv.inicio_mm, [{ tipo: 'nicho', x: 0, y: chao, z: 0, L: mv.largura_mm, A: mv.altura_mm, P: mv.profundidade_mm }])
    const bate = postos.find((o) => o.parede !== mv.parede && cruzaPlanta(o.ocupa, ocupa) && cruza(o.faixa, faixa))
    if (bate) avisos.push(`${mv.nome} (parede ${mv.parede}) bate em ${bate.nome} (parede ${bate.parede}) no canto: comece depois da profundidade dele ou diminua a largura.`)
    else postos.push({ nome: mv.nome, parede: mv.parede, ocupa, faixa, mv, p, frente: ehCama(mv) ? null : frenteDoMovel(p, mv) })
  }
  for (const a of postos) {
    if (ehCama(a.mv) || a.mv.profundidade_mm < 300) continue
    const frente = frenteDoMovel(a.p, a.mv)
    const trancas = postos.filter((o) => o !== a && cruzaPlanta(o.ocupa, frente) && cruza(o.faixa, a.faixa) && !soNoCanto(a, o, frente))
    for (const tranca of trancas) avisos.push(`${tranca.nome} (parede ${tranca.parede}) bloqueia a frente de ${a.nome} (parede ${a.parede}): deixe ${FRENTE_LIVRE} mm livres na frente de armários, balcões e gaveteiros.`)
  }
  const baixos = postos.filter((o) => o.faixa[0] < 1200)
  return [...avisos, ...tvDeFrenteParaCama(ps, postos), ...(sobras ? sobrasDoArranjo(pl, ps, baixos).map(avisoDaSobra) : [])]
}

/** Origem, direção e lado de dentro da parede: o back confere vizinhos e frentes com isso (não vai para a IA). */
function geometriaDaParede(p) {
  const [o, u, n] = [p.mundo(0, 0), p.mundo(1, 0), p.mundo(0, 1)]
  const vetor = (q) => [q[0] - o[0], q[1] - o[1]].map((v) => Math.round(v * 10000) / 10000)
  return { origem: o.map((v) => Math.round(v * 10) / 10), direcao: vetor(u), para_dentro: vetor(n) }
}

/** O que a IA precisa saber da planta: cada parede com comprimento, aberturas, pontos e trechos livres. */
export function resumoParaIa({ planta, amb }) {
  const pl = normalizar(planta || retangular(amb.L, amb.P, amb.A))
  const ps = paredesDoComodo(pl), obs = obstaculosDaPlanta(pl, ps)
  const faixas = (p, alto) => vagas(pl, p, obs, { prof: 600, passagem: PASSAGEM, alto }).map(([a, b]) => [Math.round(a), Math.round(b)])
  return {
    pe_direito: Math.round(pl.pe_direito || amb.A || 2700),
    paredes: ps.map((p) => ({
      letra: p.letra,
      comprimento: Math.round(p.comprimento),
      diagonal: !p.esquadro,
      aberturas: (pl.aberturas || []).filter((o) => o.parede === p.i).map((o) => ({ tipo: o.tipo, inicio: Math.round(o.x), largura: Math.round(o.largura), ...(o.tipo === 'porta' ? { lado: o.lado || 'esq', abre: o.abre || 'dentro' } : {}) })),
      pontos: [...new Set((pl.pontos || []).filter((q) => q.parede === p.i && PONTOS[q.tipo]).map((q) => q.tipo))],
      livre_baixo: p.esquadro ? faixas(p, false) : [],
      livre_alto: p.esquadro ? faixas(p, true) : [],
      ...geometriaDaParede(p),
    })),
    colunas: (pl.colunas || []).length,
  }
}
