// Formato do painel da TV pela planta: depois do arranjo escolhido (e dos extras do pedido), olha o que
// sobrou livre na parede da TV e decide entre painel compacto, parede inteira, com torre ou rack raso.
import { acessivel, compativeis, corpo, cortina, falhaNaPlanta, ret } from './motor.js'
import { REGRAS } from './regras.js'

export const FORMATOS_TV = ['compacta', 'parede', 'torre', 'rasa']
export const NOME_FORMATO_TV = { compacta: 'painel compacto', parede: 'painel na parede inteira', torre: 'painel com torre', rasa: 'rack raso' }

/** O que não segura uma porta aberta: a cortina cede e o arco é a própria parede. */
const MOLES = ['cortina', 'arco']
const PRINCIPAIS = ['cama', 'guarda', 'mesa']

/** Peça que fecha a sobra de um móvel, com a folga do puxador e o espaço para usar na frente. */
export const daSobra = (L) => ({ mv }) => {
  const p = L.ps.find((x) => x.letra === mv.parede), s0 = mv.inicio_mm, s1 = s0 + mv.largura_mm, P = mv.profundidade_mm
  return { tipo: 'complemento', usos: [ret(p, s0, s1, P, P + REGRAS.frente.abrir, mv.nome)], pe: [ret(p, s0, s1, 0, P + REGRAS.tv.formatos.puxador, mv.nome)] }
}

/** O que já ocupa o quarto além da TV: móveis do arranjo, extras do pedido, as peças que fecham sobras, o arco da mesa (orgânico) e a cortina. */
function vizinhosDaTv(c, L, estilo, sobras) {
  const m = c.mesa, itens = [...PRINCIPAIS.map((k) => c[k]).filter((o) => !o.ausente), ...(c.extras || []), ...sobras.map(daSobra(L))]
  if (estilo.arcoMesa && !m.ausente) itens.push({ tipo: 'arco', pe: [ret(m.p, m.s0 - (m.arco || 0), m.s1 + (m.arco || 0), 0, 30, 'arco da mesa')], usos: [] })
  const ct = cortina(L, c.cama.ausente ? null : c.cama)
  if (!ct) return itens
  const p = L.ps.find((x) => x.letra === ct.mv.parede), r = ret(p, ct.mv.inicio_mm, ct.mv.inicio_mm + ct.mv.largura_mm, 0, ct.mv.profundidade_mm, 'cortina')
  return [...itens, { tipo: 'cortina', pe: [r], usos: [] }]
}

/**
 * Trecho [a, b] da parede da TV com este fundo e topo respeita a planta, os vizinhos e os interruptores?
 * O painel fino pode entrar na área de uso do vizinho; rack e torre, não, e as portas deles precisam abrir.
 */
function trechoLivre(L, t, vizinhos, a, b, prof, topo) {
  if (a < 0 || b > t.p.comprimento) return false
  if (L.pontos.some((o) => o.letra === t.parede && o.tipo !== 'tomada' && o.x > a - 100 && o.x < b + 100)) return false
  const it = { tipo: 'tv', topo, prof: Math.min(prof, REGRAS.tv.prof), pe: [ret(t.p, a, b, 0, prof, 'TV')], usos: [] }
  if (falhaNaPlanta(L, it)) return false
  if (prof <= REGRAS.tv.painel) return vizinhos.every((o) => compativeis({ ...o, usos: [] }, it))
  const abre = { ...it, usos: [ret(t.p, a, b, prof, prof + REGRAS.frente.abrir, 'frente do rack')] }
  return vizinhos.every((o) => compativeis(o, MOLES.includes(o.tipo) ? it : abre))
}

/** Até onde o trecho [a, b] cresce para os dois lados: de 10 em 10 mm e, na ponta, de 1 em 1 para encostar. */
function crescer(livre, a, b, limite) {
  for (const G of [10, 1]) {
    while (b - a + G <= limite && livre(a - G, a)) a -= G
    while (b - a + G <= limite && livre(b, b + G)) b += G
  }
  return [a, b]
}

/** TV com o rack e o painel nos trechos dados (na parede), sempre com a tela no eixo de antes. */
function montarTrechos(t, formato, painel, rack, prof, torre = null) {
  const s0 = Math.min(painel[0], torre?.[0] ?? Infinity), s1 = Math.max(painel[1], torre?.[1] ?? -Infinity)
  return {
    ...t, formato, s0, s1, L: s1 - s0, prof, eixo: t.eixo ?? (t.s0 + t.s1) / 2,
    painel: { x: painel[0] - s0, L: painel[1] - painel[0] }, rackX: rack[0] - s0, rack: rack[1] - rack[0],
    torre: torre ? { x: torre[0] - s0, L: torre[1] - torre[0] } : null,
    pe: [ret(t.p, rack[0], rack[1], 0, prof, 'rack da TV'), ...(torre ? [ret(t.p, torre[0], torre[1], 0, REGRAS.tv.prof, 'torre da TV')] : [])],
    fino: [ret(t.p, painel[0], painel[1], 0, REGRAS.tv.painel, 'painel da TV')],
  }
}

/** As versões do painel que cabem nesta parede com o resto do quarto no lugar, por formato. */
export function versoesDaTv(c, L, estilo = {}, sobras = []) {
  const t = c.tv, R = REGRAS.tv, F = R.formatos, viz = vizinhosDaTv(c, L, estilo, sobras), topo = Math.min(R.topo, L.pe - REGRAS.guarda.folgaTeto)
  const r0 = t.s0 + (t.L - t.rack) / 2, rack = [r0, r0 + t.rack], base = [t.s0, t.s1]
  const fino = (a, b) => trechoLivre(L, t, viz, a, b, R.painel, topo)
  const baixo = (a, b) => trechoLivre(L, t, viz, a, b, R.prof + F.porta, REGRAS.estilo.rackChao)
  const alto = (a, b) => trechoLivre(L, t, viz, a, b, R.prof + F.porta, topo) && !L.zonas.soBaixo.some((z) => corpo({ pe: [ret(t.p, a, b, 0, R.prof)] }).some((r) => r.x0 < z.x1 - 1 && z.x0 < r.x1 - 1 && r.z0 < z.z1 - 1 && z.z0 < r.z1 - 1))
  const versoes = { compacta: t, rasa: montarTrechos(t, 'rasa', base, rack, F.rasa) }
  const inteiro = crescer(fino, ...base, F.maxParede)
  if (inteiro[1] - inteiro[0] >= t.L + F.ganhoMin) {
    const r = crescer(baixo, ...rack, F.maxParede)
    versoes.parede = montarTrechos(t, 'parede', inteiro, [Math.max(r[0], inteiro[0]), Math.min(r[1], inteiro[1])], R.prof)
  }
  // torre: na sobra maior ao lado do painel; ocupa a sobra toda quando ela é pequena, para não deixar vão morto
  const livreAlto = [crescer(alto, t.s0, t.s0, F.maxParede)[0], crescer(alto, t.s1, t.s1, F.maxParede)[1]]
  const folgas = [t.s0 - livreAlto[0], livreAlto[1] - t.s1]
  const lado = folgas[0] > folgas[1] ? 0 : 1, w = folgas[lado] <= F.torre[1] ? folgas[lado] : F.torreBoa
  if (w >= F.torre[0]) {
    const torre = lado ? [t.s1, t.s1 + w] : [t.s0 - w, t.s0]
    // o outro lado do painel vai até a parede ou o vizinho quando a sobra é curta
    const outro = lado ? inteiro[0] : inteiro[1], curta = Math.abs(outro - base[lado ? 0 : 1]) < REGRAS.vaoMorto
    const painel = !curta ? base : lado ? [Math.min(outro, t.s0), t.s1] : [t.s0, Math.max(outro, t.s1)]
    versoes.torre = montarTrechos(t, 'torre', painel, lado ? [rack[0], t.s1] : [t.s0, rack[1]], R.prof, torre)
  }
  return Object.fromEntries(Object.entries(versoes).filter(([k, v]) => k === 'compacta' || acessivel({ ...c, tv: v }, L).ok))
}

/** Formato que a planta pede: raso no quarto apertado, torre quando falta armário ou a TV fica de lado numa parede longa, parede inteira no resto. */
function formatoDaPlanta(c, versoes, sobras) {
  // a coluna que já fecha a sobra do guarda-roupa conta como armário
  const armario = c.guarda.L + sobras.filter((x) => x.mv.nome.includes('guarda-roupa')).reduce((n, x) => n + x.mv.largura_mm, 0)
  const F = REGRAS.tv.formatos, passagem = c.tv.distancia == null ? Infinity : c.tv.distancia + REGRAS.tv.tela - REGRAS.tv.prof
  if (passagem < F.passagemBoa && versoes.rasa) return 'rasa'
  if (versoes.torre && (c.guarda.ausente ? !c.guarda.naoPedida : armario < F.guardaCurto)) return 'torre'
  const p = versoes.parede, deLado = p && Math.abs(p.s0 + p.s1 - 2 * p.eixo)
  if (versoes.torre && p && p.L >= F.paredeLonga && deLado >= F.deLado) return 'torre'
  return versoes.parede ? 'parede' : versoes.torre ? 'torre' : 'compacta'
}

/** Troca a TV da combinação pela versão pedida (ou a que a planta escolhe) e diz quando a pedida não coube. */
export function formatarTv(c, L, estilo, sobras = []) {
  if (c.tv.ausente || c.tv.formato) return
  const versoes = versoesDaTv(c, L, estilo, sobras), pedido = L.tvFormato, formato = versoes[pedido] ? pedido : formatoDaPlanta(c, versoes, sobras)
  if (pedido && !versoes[pedido]) c.formatoNaoCoube = `${NOME_FORMATO_TV[pedido]}: não coube nesta planta (ficou o que a planta escolheu)`
  c.tv = { ...versoes[formato], formato }
}
