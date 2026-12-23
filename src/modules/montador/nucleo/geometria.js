import { alturaPuxador, cantoCurvo, puxadorDeitado, envolvente, extZ, mapearSolidos, molduraSolidos, puxadorPecas, quadroMiolo, retArred } from './solidos.js'
import { CALCO, FUNDO_DOBRADICA, fundoDaGaveta, fundoDoElemento, itemDaColuna, ladoDaGaveta, pecasDoInterno } from './interno.js'
import { modeloPuxador, temMiolo } from './catalogo.js'
import { caixasAparelho, caixasPes } from './aparelhos.js'
import { dimsBarra, pegadaInclinada, rumoDaChapa } from './edicao.js'

// Geometria do montador para a prévia no navegador: elemento -> peças (caixas em mm).
// A fonte oficial é o back (app/modules/montador/services/geometria.py); os dois lados passam
// pelos mesmos casos de teste (casos/geometria.json). Código puro, sem Vue nem three.js.

/** Peças da lava-louças comprada pronta: aparecem no 3D, fora do corte, da montagem e da AR. */
export const PECAS_DA_MAQUINA = new Set(['ap-corpo', 'ap-porta', 'ap-cesto'])

/** Cria o acumulador de peças que numera cada grupo na ordem (lateral-1, lateral-2...). */
function acumulador() {
  const lista = []
  const contagem = {}
  const add = (g, x0, x1, y0, y1, z0, z1, meta) => {
    contagem[g] = (contagem[g] || 0) + 1
    lista.push({ id: `${g}-${contagem[g]}`, g, x0, x1, y0, y1, z0, z1, ...meta })
  }
  const solido = (g, solidos, meta) => add(g, ...envolvente(solidos), { ...meta, solidos })
  return { lista, add, solido }
}

/** Quanto as frentes saem na frente do corpo: porta de giro ou gaveta (e), porta de correr (trilho de 2e + 14). */
export function frenteDe(el) {
  if (el.tipo === 'gaveteiro') return el.e ?? 18
  if (el.tipo !== 'caixa' || !(el.n > 0)) return 0
  return el.abertura === 'correr' ? 2 * el.e + 14 : el.e
}

/** Profundidade do corpo: com medidaTotal, o P guardado é o do móvel inteiro (corpo, fundo e frentes). */
export const corpoDe = (el) => (el.medidaTotal ? el.P - frenteDe(el) : el.P)

/** O elemento com o P do corpo, para desenhar as peças atrás das frentes. */
const comCorpo = (el) => (el.medidaTotal && frenteDe(el) ? { ...el, P: corpoDe(el) } : el)

/**
 * Passa caixa, nicho e gaveteiro antigos (P = corpo, frentes somando na frente) para a medida total:
 * mesmas peças no mesmo lugar, com o P do móvel inteiro. Já convertidos ficam como estão.
 */
export function paraMedidaTotal(el) {
  if (!['caixa', 'nicho', 'gaveteiro'].includes(el.tipo) || el.medidaTotal) return el
  const f = frenteDe(el), rot = el.rot || 0
  // Girado a 180 ou 270, a pegada maior empurra as peças: o canto do elemento recua o mesmo tanto.
  const ajuste = rot === 180 ? { z: (el.z || 0) - f } : rot === 270 ? { x: (el.x || 0) - f } : {}
  return { ...el, ...ajuste, P: el.P + f, medidaTotal: true }
}

/** Devolve as peças do elemento sem giro. */
export function pecasDoElemento(el, catalogo) {
  if (el.tipo === 'caixa' || el.tipo === 'nicho' || el.tipo === 'gaveteiro') el = comCorpo(el)
  if (el.tipo === 'painel') return pecasPainel(el)
  if (el.tipo === 'caixa' || el.tipo === 'nicho') return pecasCaixa(el, el.tipo === 'nicho' ? SEM_PUX : modeloPuxador(el, catalogo))
  if (el.tipo === 'barra') return pecasBarra(el)
  if (el.tipo === 'cabideiro') return pecasCabideiro(el)
  if (el.tipo === 'metalon') return el.suspenso ? pecasMetalonSuspenso(el) : pecasMetalon(el)
  if (el.tipo === 'porta') return pecasPorta(el, modeloPuxador(el, catalogo))
  if (el.tipo === 'gaveteiro') return pecasGaveteiro(el, modeloPuxador(el, catalogo))
  if (el.tipo === 'gavetas') return pecasGavetas(el, modeloPuxador(el, catalogo))
  if (el.tipo === 'aparelho' || el.tipo === 'pes') {
    const caixas = el.tipo === 'aparelho' ? caixasAparelho(el) : caixasPes(el)
    // contorno opcional (8º item): peça de forma (espelho redondo, oval, em arco) extrudada em z
    return caixas.map(([g, x0, x1, y0, y1, z0, z1, pol], i) => ({ id: `ap${i + 1}`, g, x0, x1, y0, y1, z0, z1, aparelho: el.tipo === 'aparelho' ? el.ap : 'pes', ...(pol ? { solidos: pol.solidos || [extZ(pol, z0, z1)] } : {}) }))
  }
  throw new Error(`tipo de elemento sem geometria: ${el.tipo}`)
}

/** Devolve as peças já giradas em torno do eixo vertical (0, 90, 180 ou 270). */
export function pecasGiradas(el, catalogo) {
  const pecas = pecasDoElemento(el, catalogo)
  const rot = el.rot || 0
  if (!rot) return pecas
  const [largura, prof] = dimsBase(el)
  return pecas.map((p) => girar(p, rot, largura, prof))
}

/** Devolve as peças giradas e deslocadas para a posição do elemento no ambiente. */
export function pecasNoAmbiente(el, catalogo) {
  const { x = 0, y = 0, z = 0 } = el
  return pecasGiradas(el, catalogo).map((p) => deslocar(p, x, y, z))
}

/** Largura e profundidade da pegada do elemento antes do giro. */
function dimsBase(el) {
  if (el.tipo === 'painel' && el.orient === 'lateral') return [el.e, el.P]
  if (el.tipo === 'painel' && el.orient === 'vertical') return [el.L, el.e]
  if (el.tipo === 'painel' && el.orient === 'inclinada') return [pegadaInclinada(el)[0], el.P]
  if (el.tipo === 'porta') return [el.L, el.e ?? 18]
  if (el.tipo === 'gavetas') return [el.L, el.P + 18]
  if (el.tipo === 'barra') return [dimsBarra(el)[0], dimsBarra(el)[2]]
  return [el.L, el.P]
}

/** Gira um vetor (dx, dz) como o elemento (abertura de porta e gaveta). */
function girarVetor(dx, dz, rot) {
  if (rot === 90) return [dz, -dx]
  if (rot === 180) return [-dx, -dz]
  return [-dz, dx]
}

/** Gira os dados de abertura da peça junto com o elemento. */
function girarAbre(abre, rot, largura, prof) {
  if (!abre) return abre
  if (abre.tipo === 'desliza') {
    const [dx, dz] = girarVetor(abre.d[0], abre.d[2], rot)
    return { ...abre, d: [dx, abre.d[1], dz] }
  }
  const [px, pz] = girarPonto(abre.p[0], abre.p[2], rot, largura, prof)
  const [ax, az] = girarVetor(abre.eixo[0], abre.eixo[2], rot)
  return { ...abre, p: [px, abre.p[1], pz], eixo: [ax, abre.eixo[1], az] }
}

/** Soma o deslocamento nos dados de abertura. */
function moverAbre(abre, dx, dy, dz) {
  if (!abre || abre.tipo === 'desliza') return abre
  return { ...abre, p: [abre.p[0] + dx, abre.p[1] + dy, abre.p[2] + dz] }
}

/** Leva o ponto (x, z) para a posição girada na pegada largura x profundidade. */
function girarPonto(x, z, rot, largura, prof) {
  if (rot === 90) return [z, largura - x]
  if (rot === 180) return [largura - x, prof - z]
  return [prof - z, x]
}

/** Gira uma peça mantendo o canto mínimo da pegada em zero. */
function girar(p, rot, largura, prof) {
  const a = girarPonto(p.x0, p.z0, rot, largura, prof)
  const b = girarPonto(p.x1, p.z1, rot, largura, prof)
  const o = { ...p, x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), z0: Math.min(a[1], b[1]), z1: Math.max(a[1], b[1]) }
  if (p.abre) o.abre = girarAbre(p.abre, rot, largura, prof)
  const gira = (q) => { const w = girarPonto(q[0], q[2], rot, largura, prof); return [w[0], q[1], w[1]] }
  if (p.solidos) o.solidos = mapearSolidos(p.solidos, gira)
  if (p.metal) o.metal = mapearSolidos(p.metal, gira)
  return o
}

/** Fundo da caixa num canal: recuo da parede (para a parede torta), espessura do HDF e fundo do canal. */
export const FUNDO = { recuo: 10, e: 3, canal: 8 }
const SEM_PUX = { forma: 'toque' }

/** Chapa lateral, deitada ou de frente; a de frente pode ser ripada; cantos podem ser curvos. */
function pecasPainel(el) {
  const { lista, add, solido } = acumulador()
  if (el.orient === 'inclinada') {
    const [c, s] = rumoDaChapa(el), x0 = s < 0 ? 0 : el.e * s, y0 = s < 0 ? -el.L * s : 0
    solido('painel', [extZ([[0, 0], [el.L, 0], [el.L, el.e], [0, el.e]].map(([u, v]) => [x0 + u * c - v * s, y0 + u * s + v * c]), 0, el.P)])
  } else if (el.orient === 'lateral') add('painel', 0, el.e, 0, el.A, 0, el.P)
  else if (el.orient === 'horizontal' && el.formaL) {
    // chapa em L (recorte de CNC): o retângulo L × P mais uma perna de largura w que vai da frente até a profundidade p.
    // A malha é um leque a partir do 1º ponto: ele precisa ser o canto externo oposto ao canto de dentro do L.
    const { lado, w, p } = el.formaL
    const pol = lado === 'fim'
      ? [[el.L, 0], [el.L, p], [el.L - w, p], [el.L - w, el.P], [0, el.P], [0, 0]]
      : [[0, 0], [el.L, 0], [el.L, el.P], [w, el.P], [w, p], [0, p]]
    solido('painel', [extZ(pol, 0, el.e).map((f) => f.map((q) => [q[0], q[2], q[1]]))])
  } else if (el.raio > 0) {
    const deitada = el.orient === 'horizontal'
    const r = Math.min(el.raio, Math.min(el.L, deitada ? el.P : el.A) / 2 - 1)
    const pol = retArred(0, el.L, 0, deitada ? el.P : el.A, r, 8, el.cantos === 'frente' ? ['tr', 'tl'] : null)
    const sol = extZ(pol, 0, el.e)
    solido('painel', [deitada ? sol.map((f) => f.map((q) => [q[0], q[2], q[1]])) : sol])
  } else if (el.orient === 'horizontal' && recortesTampo(el).length) tampoRecortado(el, add, solido, lista)
  else if (el.orient === 'horizontal') add('painel', 0, el.L, 0, el.e, 0, el.P)
  else if (el.ripado) {
    const rl = el.ripaL ?? 40, rv = el.ripaV ?? 20, rp = el.ripaP ?? 25
    const n = Math.max(1, Math.floor((el.L + rv) / (rl + rv)))
    const sobra = (el.L - (n * rl + (n - 1) * rv)) / 2
    add('painel', 0, el.L, 0, el.A, 0, 15)
    for (let i = 0; i < n; i++) {
      const x = sobra + i * (rl + rv)
      add('ripa', x, x + rl, 0, el.A, 15, 15 + rp)
    }
  } else add('painel', 0, el.L, 0, el.A, 0, el.e)
  if (el.mat === 'pedra' && el.orient === 'horizontal') {
    if (el.rodabanca > 0) lista.push({ id: 'rodabanca-1', g: 'rodabanca', x0: 0, x1: el.L, y0: el.e, y1: el.e + el.rodabanca, z0: 0, z1: el.e })
    if (el.borda === 'saia') lista.push({ id: 'saia-1', g: 'saia', x0: 0, x1: el.L, y0: -40, y1: 0, z0: el.P - el.e, z1: el.P })
  }
  return lista
}

const COOKTOPS = { 4: { w: 560, d: 490, aw: 580, ad: 510, nome: 'Cooktop 4 bocas' }, 5: { w: 730, d: 500, aw: 750, ad: 520, nome: 'Cooktop 5 bocas' } }
/** Folga mínima do recorte do cooktop até a borda do tampo, em cada lado. */
const FOLGA_COOKTOP = 40

/** Menor tampo (largura × profundidade) que leva o cooktop de n bocas. */
export const tampoMinimoDoCooktop = (n) => ({ L: COOKTOPS[n].w + 2 * FOLGA_COOKTOP, P: COOKTOPS[n].d + 2 * FOLGA_COOKTOP })

/** O cooktop de n bocas cabe no tampo (recorte com folga de 40 até as bordas)? */
export function cooktopCabe(el, n) {
  const m = COOKTOPS[n] && tampoMinimoDoCooktop(n)
  return !!m && el.L >= m.L && el.P >= m.P
}
const CUBAS = { simples: { w: 470, d: 370, nome: 'Cuba inox 50 × 40' }, dupla: { w: 780, d: 400, nome: 'Cuba dupla 80 × 43' }, banho: { w: 440, d: 320, nome: 'Cuba de embutir do banheiro', semCorpo: true }, tanque: { w: 500, d: 400, nome: 'Cuba de lavanderia inox 55 × 45' }, tanquep: { w: 360, d: 340, nome: 'Cuba de lavanderia inox 40 × 38' } }
const QUEIMADORES_5 = [[0.2, 0.3, 55], [0.2, 0.72, 45], [0.5, 0.5, 70], [0.8, 0.3, 45], [0.8, 0.72, 55]]
const QUEIMADORES_4 = [[0.27, 0.3, 50], [0.27, 0.72, 40], [0.73, 0.3, 40], [0.73, 0.72, 55]]

/** Recortes de cooktop e cuba no tampo; a medida final segue o manual do aparelho. */
export function recortesTampo(el) {
  const out = [], ck = COOKTOPS[el.cooktop], cb = CUBAS[el.cuba]
  const zc = (d) => Math.max(d / 2 + 50, Math.min(el.P - d / 2 - 60, el.P / 2 + 10))
  if (ck) out.push({ tipo: 'cooktop', cx: el.cooktopX ?? el.L / 2, cz: el.cooktopZ ?? zc(ck.d), ...ck })
  if (cb) out.push({ tipo: 'cuba', cx: el.cubaX ?? el.L / 4, cz: el.cubaZ ?? zc(cb.d), ...cb, ...(el.cubaW ? { w: el.cubaW } : {}), ...(el.cubaD ? { d: el.cubaD } : {}) })
  return out
}

/** Caixa como sólido de seis faces. */
function caixaSolida(x0, x1, y0, y1, z0, z1) {
  return extZ([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1)
}

/**
 * Pedra inteira com os furos de cuba e cooktop: uma peça só, sem as emendas internas de vários blocos.
 * As faces seguem uma grade nas bordas dos furos (sem junção em T), então só o contorno e os furos ficam marcados.
 */
function pedraComFuros(L, e, P, furos) {
  const xs = [...new Set([0, L, ...furos.flatMap((f) => [f.x0, f.x1])])].sort((a, b) => a - b)
  const zs = [...new Set([0, P, ...furos.flatMap((f) => [f.z0, f.z1])])].sort((a, b) => a - b)
  const cheio = (i, j) => {
    if (i < 0 || j < 0 || i >= xs.length - 1 || j >= zs.length - 1) return false
    const cx = (xs[i] + xs[i + 1]) / 2, cz = (zs[j] + zs[j + 1]) / 2
    return !furos.some((f) => cx > f.x0 && cx < f.x1 && cz > f.z0 && cz < f.z1)
  }
  const faces = []
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
    if (!cheio(i, j)) continue
    const [x0, x1, z0, z1] = [xs[i], xs[i + 1], zs[j], zs[j + 1]]
    faces.push([[x0, e, z0], [x1, e, z0], [x1, e, z1], [x0, e, z1]], [[x0, 0, z0], [x0, 0, z1], [x1, 0, z1], [x1, 0, z0]])
    if (!cheio(i - 1, j)) faces.push([[x0, 0, z0], [x0, e, z0], [x0, e, z1], [x0, 0, z1]])
    if (!cheio(i + 1, j)) faces.push([[x1, 0, z0], [x1, 0, z1], [x1, e, z1], [x1, e, z0]])
    if (!cheio(i, j - 1)) faces.push([[x0, 0, z0], [x1, 0, z0], [x1, e, z0], [x0, e, z0]])
    if (!cheio(i, j + 1)) faces.push([[x0, 0, z1], [x0, e, z1], [x1, e, z1], [x1, 0, z1]])
  }
  return faces
}

/** Tampo com os furos, o cooktop com queimadores e a cuba pendurada por baixo. */
function tampoRecortado(el, add, solido, lista) {
  const { L, e, P } = el
  const furos = recortesTampo(el).map((r) => ({ ...r, x0: Math.max(1, r.cx - r.w / 2), x1: Math.min(L - 1, r.cx + r.w / 2), z0: Math.max(1, r.cz - r.d / 2), z1: Math.min(P - 1, r.cz + r.d / 2) })).sort((m, n) => m.x0 - n.x0)
  solido('painel', [pedraComFuros(L, e, P, furos)], { recortes: furos.map((f) => `${f.nome}: recorte ${f.w} × ${f.d} mm`) })
  Object.assign(lista[lista.length - 1], { x0: 0, x1: L, z0: 0, z1: P })
  for (const f of furos) {
    if (f.tipo === 'cooktop') {
      const m = (f.aw - f.w) / 2, n = (f.ad - f.d) / 2
      add('cooktop', f.x0 - m, f.x1 + m, e, e + 6, f.z0 - n, f.z1 + n)
      for (const [u, v, r] of f.w > 600 ? QUEIMADORES_5 : QUEIMADORES_4) {
        const cx = f.x0 - m + u * f.aw, cz = f.z0 - n + v * f.ad
        const pol = Array.from({ length: 12 }, (_, k) => [cx + r * Math.cos((k * Math.PI) / 6), cz + r * Math.sin((k * Math.PI) / 6)])
        const prisma = extZ(pol, e + 6, e + 9).map((face) => face.map((q) => [q[0], q[2], q[1]]))
        solido('queimador', [prisma])
      }
    } else if (!f.semCorpo) {
      const t = 2, X0 = f.x0 + 2, X1 = f.x1 - 2, Z0 = f.z0 + 2, Z1 = f.z1 - 2, Y0 = -180
      solido('cuba', [caixaSolida(X0, X1, Y0, Y0 + t, Z0, Z1), caixaSolida(X0, X0 + t, Y0, e, Z0, Z1), caixaSolida(X1 - t, X1, Y0, e, Z0, Z1), caixaSolida(X0, X1, Y0, e, Z0, Z0 + t), caixaSolida(X0, X1, Y0, e, Z1 - t, Z1)])
    }
  }
}

/** Raio dos cantos que cabe na caixa. */
const raioDe = (el) => Math.max(0, Math.min(el.raio || 0, (el.A - (el.R || 0)) / 2 - 1, el.L / 2 - 1))

/** Como a lava-louças abre: a porta desce na primeira metade e os cestos saem em seguida. */
const ABRE_LAVALOUCA = { dur: 1.25, porta: { de: 0, ate: 0.55 }, cestos: [{ de: 0.42, ate: 1 }, { de: 0.5, ate: 1 }] }

/** Cesto de arame: fios no fundo e nos lados, dentro da caixa informada. */
function cestoDeArame([x0, x1, y0, y1, z0, z1]) {
  const w = 3, fio = (a0, a1, b0, b1, c0, c1) => caixaSolida(a0, a1, b0, b1, c0, c1), fios = []
  const nx = Math.max(4, Math.round((x1 - x0) / 60)), nz = Math.max(4, Math.round((z1 - z0) / 60))
  for (let i = 0; i <= nx; i++) {
    const x = x0 + ((x1 - x0 - w) * i) / nx
    fios.push(fio(x, x + w, y0, y0 + w, z0, z1), fio(x, x + w, y0, y1, z0, z0 + w), fio(x, x + w, y0, y1, z1 - w, z1))
  }
  for (let i = 0; i <= nz; i++) {
    const z = z0 + ((z1 - z0 - w) * i) / nz
    fios.push(fio(x0, x1, y0, y0 + w, z, z + w), fio(x0, x0 + w, y0, y1, z, z + w), fio(x1 - w, x1, y0, y1, z, z + w))
  }
  for (const y of [(y0 + y1) / 2, y1 - w]) {
    fios.push(fio(x0, x1, y, y + w, z0, z0 + w), fio(x0, x1, y, y + w, z1 - w, z1), fio(x0, x0 + w, y, y + w, z0, z1), fio(x1 - w, x1, y, y + w, z0, z1))
  }
  return fios
}

/** Lava-louças de embutir: frente e rodapé de MDF, e a máquina com porta e dois cestos. */
function pecasLavaLoucas(el, pux) {
  const ac = acumulador(), { add, solido, lista } = ac, { L, A, P, e } = el, R = el.R || 0
  if (R > 0) add('rodape', 0, L, 0, R, P - 50 - e, P - 50)
  portasGiro(ac, { L, A, P, e, R, y: el.y || 0 }, configs(el.cfgPortas, 1, el), el, pux, 0)
  const x0 = 4, x1 = L - 4, y0 = R + 4, y1 = A - 6, z0 = 20, z1 = P - 24, t = 20
  const maquina = { aparelho: 'lavalouca' }
  add('ap-corpo', x0, x0 + t, y0, y1, z0, z1, maquina)
  add('ap-corpo', x1 - t, x1, y0, y1, z0, z1, maquina)
  add('ap-corpo', x0 + t, x1 - t, y0, y0 + 50, z0, z1, maquina)
  add('ap-corpo', x0 + t, x1 - t, y1 - t, y1, z0, z1, maquina)
  add('ap-corpo', x0 + t, x1 - t, y0 + 50, y1 - t, z0, z0 + 12, maquina)
  add('ap-porta', x0, x1, y0, y1, P - 22, P, { ...maquina, porta: 1, abre: lista.find((p) => p.g === 'porta').abre })
  const vao = y1 - t - (y0 + 50)
  ;[0.08, 0.54].forEach((base, i) => {
    const y = y0 + 50 + vao * base, caixa = [x0 + t + 16, x1 - t - 16, y, y + vao * 0.3, z0 + 30, z1 - 12]
    const abre = { tipo: 'desliza', d: [0, 0, (z1 - z0) * (i ? 0.62 : 0.8)], dur: ABRE_LAVALOUCA.dur, ...ABRE_LAVALOUCA.cestos[i] }
    solido('ap-cesto', cestoDeArame(caixa), { ...maquina, porta: 1, abre })
  })
  return lista
}

/** Corpo da caixa, as portas de giro ou de correr e o LED. */
function pecasCaixa(el, pux) {
  if (el.embutido) return pecasLavaLoucas(el, pux)
  const ac = acumulador()
  corpoCaixa(ac, el, el.D || 0, el.N || 0)
  const n = el.tipo === 'caixa' ? el.n || 0 : 0
  if (n > 0 && el.abertura === 'correr') portasCorrer(ac, el, pux)
  else if (n > 0) portasGiro(ac, { L: el.L, A: el.A, P: el.P, e: el.e, R: el.R || 0, y: el.y || 0 }, configs(el.cfgPortas, n, el), el, pux, raioDe(el))
  led(ac, el, el.D || 0)
  return ac.lista
}

/** Laterais, base, tampo (ou cantos curvos), divisórias, prateleiras, rodapé e fundo. */
function corpoCaixa({ add, solido }, el, D, N) {
  const { L, A, P, e } = el
  const R = el.R || 0, r = raioDe(el)
  const lv = (L - 2 * e - D * e) / (D + 1)
  const zi = (el.fundo ?? true) ? FUNDO.recuo + FUNDO.e : 0
  if (r > 0) {
    add('lateral', 0, e, R + r, A - r, 0, P)
    add('lateral', L - e, L, R + r, A - r, 0, P)
    add('basetampo', r, L - r, R, R + e, 0, P)
    add('basetampo', r, L - r, A - e, A, 0, P)
    for (const [cx, cy, a0] of [[r, R + r, 180], [L - r, R + r, 270], [L - r, A - r, 0], [r, A - r, 90]]) solido('canto', cantoCurvo(cx, cy, a0, r, e, P))
  } else {
    add('lateral', 0, e, 0, A, 0, P)
    add('lateral', L - e, L, 0, A, 0, P)
    add('basetampo', e, L - e, R, R + e, 0, P)
    // caixa da pia: no lugar do tampo, duas travessas de 100 (a cuba desce entre elas)
    if (el.travessas) for (const [z0, z1] of [[0, 100], [P - 100, P]]) add('basetampo', e, L - e, A - e, A, z0, z1)
    else add('basetampo', e, L - e, A - e, A, 0, P)
  }
  for (let i = 0; i < D; i++) {
    const x = e + (i + 1) * lv + i * e
    add('divisoria', x, x + e, R + e, A - e, zi, P)
  }
  const gap = (A - R - 2 * e - N * e) / (N + 1)
  let gavetasInternas = 0
  for (let v = 0; v <= D; v++) {
    const x = e + v * (lv + e)
    if (el.interno?.length) {
      gavetasInternas += pecasDoInterno(add, { x0: x, x1: x + lv, y0: R + e, y1: A - e, P, z0: zi }, itemDaColuna(el, v), e, gavetasInternas)
      continue
    }
    for (let k = 0; k < N; k++) {
      const y = R + e + (k + 1) * gap + k * e
      add('prateleira', x + 1, x + lv - 1, y, y + e, zi, P - 20)
    }
  }
  if (R > 0) add('rodape', e, L - e, 0, R, P - 50 - e, P - 50)
  const meios = Array.from({ length: D }, (_, i) => e + (i + 1) * lv + i * e + e / 2)
  if (el.fundo ?? true) fundoNoCanal({ add, solido }, L, A, R, e, r, meios)
}

/** Área útil da chapa de HDF (2750 × 1850, padrão da marcenaria, menos o refilo de 10 mm em cada borda). */
const HDF_UTIL = [2730, 1830]

/** O fundo da caixa cabe numa chapa só? Regra do dono: móvel pequeno tem um fundo só, o grande vai em módulos. */
export function fundoCabeNumaChapa(el) {
  const [g, p] = HDF_UTIL
  const c = (el.e || 18) - Math.min(FUNDO.canal, (el.e || 18) / 2)
  const w = el.L - 2 * c, h = el.A - (el.R || 0) - 2 * c
  return (w <= g && h <= p) || (w <= p && h <= g)
}

/** Em quantas partes o fundo da caixa sai (1 quando cabe numa chapa; senão emendado atrás das divisórias). */
export function partesDoFundo(el) {
  const e = el.e || 18, R = el.R || 0, D = el.D || 0
  const c = e - Math.min(FUNDO.canal, e / 2), lv = (el.L - 2 * e - D * e) / (D + 1)
  const meios = Array.from({ length: D }, (_, i) => e + (i + 1) * lv + i * e + e / 2)
  return faixasDoFundo(c, el.L - c, el.A - R - 2 * c, meios).length
}

/**
 * Faixas de largura do fundo: inteiro quando cabe numa chapa; senão emendado sempre atrás de uma
 * divisória (o meio dela), na mais distante que ainda cabe. Sem divisória que sirva, corta no limite.
 */
export function faixasDoFundo(x0, x1, altura, meios = []) {
  const [g, p] = HDF_UTIL
  const cabe = (w) => (w <= g && altura <= p) || (w <= p && altura <= g)
  if (cabe(x1 - x0) || altura > g) return [[x0, x1]]
  const max = altura <= p ? g : p
  const faixas = []
  let ini = x0
  while (x1 - ini > max) {
    const fim = meios.filter((m) => m > ini + 1 && m - ini <= max).pop() ?? ini + max
    faixas.push([ini, fim])
    ini = fim
  }
  faixas.push([ini, x1])
  return faixas
}

/** Fundo de 3 mm encaixado no canal das laterais, da base e do tampo, recuado da parede. */
function fundoNoCanal({ add, solido }, L, A, R, e, r, meios) {
  const c = e - Math.min(FUNDO.canal, e / 2), z0 = FUNDO.recuo, z1 = FUNDO.recuo + FUNDO.e
  if (r > 0) solido('fundo', [extZ(retArred(c, L - c, R + c, A - c, Math.max(1, r - c), 6), z0, z1)])
  else for (const [a, b] of faixasDoFundo(c, L - c, A - R - 2 * c, meios)) add('fundo', a, b, R + c, A - c, z0, z1)
}

/** Fita de LED 12 V em perfil: embaixo do móvel, sob as prateleiras ou nas laterais; a luz leva cor, alcance e acionamento. */
function led({ add, lista }, el, D) {
  if (!el.led || el.led === 'nenhum') return
  const { L, A, P, e } = el, R = el.R || 0, lv = (L - 2 * e - D * e) / (D + 1)
  const luz = { luz: el.ledCor || 'quente', sensor: el.ledAcion === 'sensor' }
  for (let v = 0; v <= D; v++) {
    const xv = e + v * (lv + e)
    const prats = lista.filter((q) => q.g === 'prateleira' && q.x0 >= xv - 1 && q.x1 <= xv + lv + 1)
    const chao = (y) => Math.max(R + e, ...prats.filter((q) => q.y1 <= y).map((q) => q.y1))
    if (el.led === 'embaixo') add('led', xv + 10, xv + lv - 10, -8, 0, P - 60, P - 42, { ...luz, alcance: 450 })
    else if (el.led === 'prateleiras') {
      add('led', xv + 10, xv + lv - 10, A - e - 7, A - e, P - 45, P - 28, { ...luz, alcance: A - e - 7 - chao(A - e) })
      for (const p of prats) add('led', p.x0 + 10, p.x1 - 10, p.y0 - 7, p.y0, p.z1 - 45, p.z1 - 28, { ...luz, alcance: p.y0 - 7 - chao(p.y0) })
    } else {
      for (const [x, ponta, lado] of [[xv, v === 0, 1], [xv + lv - 7, v === D, -1]]) {
        const rec = ponta && el.raio > 0 ? el.raio : 0
        add('led', x, x + 7, R + e + 10 + rec, A - e - 10 - rec, P - 45, P - 28, { ...luz, lado, alcance: lv / 2 })
      }
    }
  }
}

/**
 * Configuração de cada porta; o lado padrão abre para fora a partir do meio. Sem número de dobradiças
 * escolhido, a porta leva as recomendadas pela altura (pela largura no basculante): porta nunca nasce sem.
 */
export function configs(cfgs = [], n, el = null) {
  // lava-louças embutida: a frente vai presa na porta da máquina, que desce, sem dobradiça da marcenaria
  if (el?.embutido) return [{ lado: 'baixo', dob: 0, tipoDob: 'reta', angulo: 110, amort: true, folha: 'chapa', pistao: false }]
  return Array.from({ length: n }, (_, i) => {
    const c = cfgs[i] || {}
    const lado = c.lado || (i < n / 2 ? 'esquerda' : 'direita')
    return { lado, dob: c.dob ?? dobPadrao(el, n, lado), tipoDob: c.tipoDob || 'reta', angulo: c.angulo || 110, amort: c.amort ?? true, folha: c.folha || 'chapa', pistao: c.pistao ?? true, ...(c.alturasDob ? { alturasDob: c.alturasDob } : {}) }
  })
}

/** Dobradiças que a porta leva quando ninguém escolheu (0 só para quem pediu 0). */
function dobPadrao(el, n, lado) {
  if (!el) return 2
  if (lado === 'cima') return 2
  return dobRecomendadas(el.tipo === 'porta' ? el.A : el.A - (el.R || 0))
}

/** Dobradiças recomendadas pela altura da porta (ou largura, no basculante). */
export const dobRecomendadas = (alt) => (alt <= 900 ? 2 : alt <= 1600 ? 3 : alt <= 2200 ? 4 : 5)

/** Como a porta gira ao abrir: pivô na quina da frente da lateral e o ângulo da dobradiça (110° ou 165°). */
function giroPorta(c, x, wd, py0, py1, P) {
  if (c.lado === 'baixo') return { tipo: 'giro', eixo: [1, 0, 0], p: [0, py0 + 4, P], ang: 90, dur: ABRE_LAVALOUCA.dur, ...ABRE_LAVALOUCA.porta }
  const ang = c.angulo === 165 ? 165 : 110
  if (c.lado === 'cima') return { tipo: 'giro', eixo: [1, 0, 0], p: [0, py1 + 2, P], ang: -100 }
  if (c.lado === 'esquerda') return { tipo: 'giro', eixo: [0, 1, 0], p: [x - 2, 0, P], ang: -ang }
  return { tipo: 'giro', eixo: [0, 1, 0], p: [x + wd + 2, 0, P], ang }
}

/** Comprimento do puxador ao longo da porta, para a posição automática. */
const compPux = (m) => (m.forma === 'sobreposto' && m.furos > 0 ? m.C : m.H)

/** Portas sobrepostas (folga 2, 3 mm entre elas): folha, moldura, dobradiças e puxador. */
function portasGiro({ add, solido, lista }, c0, cfgs, ac, pux, r) {
  const { L, A, P, e, R } = c0, n = cfgs.length
  const wd = (L - 4 - 3 * (n - 1)) / n, py0 = R + 2, py1 = A - 2, hD = py1 - py0
  const ext = (pol, t0, t1) => extZ(pol, P + t0, P + t1)
  cfgs.forEach((c, i) => {
    const x = 2 + i * (wd + 3)
    const meta = { porta: i + 1, semDob: c.dob === 0 && c.lado !== 'baixo', abre: giroPorta(c, x, wd, py0, py1, P) }
    const ponta = r > 0 && (i === 0 || i === n - 1)
    const naCurva = r > 0 && (c.lado === 'cima' || (i === 0 && c.lado === 'esquerda') || (i === n - 1 && c.lado === 'direita'))
    const margem = naCurva ? Math.max(c.lado === 'cima' ? 80 : 100, r + 50) : c.lado === 'cima' ? 80 : 100
    const antes = lista.length
    const cantos = n === 1 ? null : i === 0 ? ['tl', 'bl'] : i === n - 1 ? ['tr', 'br'] : []
    if ((c.folha === 'vidro' || c.folha === 'espelho') && !ponta) {
      const f = 22
      add('porta', x + f, x + wd - f, py0 + f, py1 - f, P + e / 2 - 2, P + e / 2 + 2, { ...meta, folha: c.folha })
      const q = (a0, a1, b0, b1) => ext([[a0, b0], [a1, b0], [a1, b1], [a0, b1]], 0, e)
      solido('perfil-porta', [q(x, x + f, py0, py1), q(x + wd - f, x + wd, py0, py1), q(x + f, x + wd - f, py0, py0 + f), q(x + f, x + wd - f, py1 - f, py1)], meta)
    } else if (r > 0 && (cantos === null || cantos.length)) solido('porta', [ext(retArred(x, x + wd, py0, py1, Math.max(1, r - 2), 8, cantos), 0, e)], { ...meta, folha: c.folha })
    else if (c.folha === 'chapa' && temMiolo(ac)) {
      const q = quadroMiolo(x, x + wd, py0, py1, e, ac, ext)
      solido('porta', q.miolo, { ...meta, miolo: ac.molMiolo })
      for (const rg of q.reguas) solido('quadro-porta', rg.solidos, { ...meta, regua: rg.regua })
    } else if (ac.frente === 'shaker' && c.folha === 'chapa') solido('porta', molduraSolidos(x, x + wd, py0, py1, e, ac, ext), { ...meta, moldura: true })
    else add('porta', x, x + wd, py0, py1, P, P + e, meta)
    const folha = lista.slice(antes).reverse().find((p) => p.g === 'porta' || p.g === 'perfil-porta')
    for (let k = 0; k < c.dob; k++) {
      const caixa = dobradica(c, k, x, wd, py0, py1, P, e, margem)
      add('dobradica', ...caixa, { porta: i + 1, solidos: detalheDobradica(c, caixa, x, wd, P, e) })
      colocarCaneco(folha, c, caixa, x, wd, P)
    }
    if (pux.forma === 'toque') return
    const cima = c.lado === 'cima', deitado = !cima && (c.lado === 'baixo' || puxadorDeitado(hD, compPux(pux)))
    const borda = cima ? 'baixo' : deitado ? 'cima' : c.lado === 'esquerda' ? 'dir' : 'esq'
    const sc = cima || deitado ? wd / 2 : alturaPuxador(c0.y, A, py0, hD, compPux(pux))
    for (const pc of puxadorPecas(pux, wd, hD, borda, sc, false)) solido(pc.g, mapearSolidos(pc.solidos, (q) => [x + q[0], py0 + q[1], P + e + q[2]]), meta)
  })
}

/** Caixa da dobradiça de caneco 35 mm fechada, nas coordenadas da dobradiça. */
function caixaDobradica(ov) {
  const xs = [0, 9, 4, 13, 5, ov + 2, -ov + 30, -ov + 14, -ov + 16, -ov + 29, -ov + 5, -ov + 40]
  return [Math.min(...xs), Math.max(...xs), -26, 26, -60, 0]
}

/** Caixa da k-ésima dobradiça, distribuída a 100 mm das pontas (80 no basculante) ou nas alturas escolhidas (da base da porta); no canto curvo, depois da curva. */
function dobradica(c, k, x, wd, py0, py1, P, e, margem) {
  const [hx0, hx1, hy0, hy1, hz0, hz1] = caixaDobradica(e - 2)
  const { dob } = c, alt = py1 - py0
  if (c.lado === 'cima') {
    const m = Math.min(margem, wd / 2 - 1)
    const xx = dob === 1 ? x + wd / 2 : x + m + ((wd - 2 * m) * k) / (dob - 1), by = py1 - (e - 2)
    return [xx + hy0, xx + hy1, by - hx1, by - hx0, P + hz0, P + hz1]
  }
  const m = Math.min(margem, alt / 2 - 1)
  const yy = c.alturasDob?.length === dob ? py0 + c.alturasDob[k] : dob === 1 ? py0 + alt / 2 : py0 + m + ((alt - 2 * m) * k) / (dob - 1)
  if (c.lado === 'esquerda') {
    const bx = x + e - 2
    return [bx + hx0, bx + hx1, yy + hy0, yy + hy1, P + hz0, P + hz1]
  }
  const bx = x + wd - (e - 2)
  return [bx - hx1, bx - hx0, yy + hy0, yy + hy1, P + hz0, P + hz1]
}

const CANECO = 35 / 2
const RECUO_CANECO = 22.5
const CURVA_BRACO = { reta: 0, curva: 9, supercurva: 16 }

/** Polígono redondo (centro, raio, lados) no plano. */
const circulo = (cu, cv, raio, n = 16) => Array.from({ length: n }, (_, k) => [cu + raio * Math.cos((2 * Math.PI * k) / n), cv + raio * Math.sin((2 * Math.PI * k) / n)])

/** Troca os eixos de um sólido feito no plano (u, v) com espessura em z para o eixo pedido. */
const reorientar = (sol, f) => sol.map((face) => face.map(f))

/**
 * Parte fixa da dobradiça de caneco, desenhada dentro da caixa oficial: calço parafusado na lateral,
 * braço com a curva do tipo (reta, curva, supercurva) e o cotovelo que encaixa no caneco.
 */
function detalheDobradica(c, [x0, x1, y0, y1, z0, z1], x, wd, P, e) {
  const curva = CURVA_BRACO[c.tipoDob] || 0
  if (c.lado === 'cima') {
    const xc = (x0 + x1) / 2, top = y1 - 11
    return [
      caixaSolida(xc - 18, xc + 18, top - 11, top, z0 + 4, z0 + 44),
      caixaSolida(xc - 8, xc + 8, top - 24, top - 11, z0 + 4, z1 - 14),
      caixaSolida(xc - 8, xc + 8, top - 24 + curva * 0.4, top - 14, z1 - 14, z1 - 2),
    ]
  }
  const yc = (y0 + y1) / 2, esq = c.lado === 'esquerda'
  const face = esq ? x - 2 + e : x + wd + 2 - e
  const s = esq ? 1 : -1
  const X = (a, b) => [Math.min(face + s * a, face + s * b), Math.max(face + s * a, face + s * b)]
  const calco = caixaSolida(...X(0, 11), yc - 18, yc + 18, z0 + 4, z0 + 44)
  const parafusos = [-11, 11].map((dy) => reorientar(extZ(circulo(z0 + 24, yc + dy, 3.5, 8), ...X(11, 12.5)), ([u, v, w]) => [w, v, u]))
  const braco = caixaSolida(...X(11, 24), yc - 8, yc + 8, z0 + 4, z1 - 14)
  const cotovelo = caixaSolida(...X(14 + curva * 0.5, 24 + curva * 0.5), yc - 8, yc + 8, z1 - 14, z1 - 2)
  const regulagem = reorientar(extZ(circulo(z0 + 30, yc, 4, 8), ...X(24, 25.5)), ([u, v, w]) => [w, v, u])
  return [calco, ...parafusos, braco, cotovelo, regulagem]
}

/** Caneco de 35 mm e aba com dois parafusos na face de dentro da porta (gira junto com ela). */
function colocarCaneco(folha, c, [x0, x1, y0, y1], x, wd, P) {
  if (!folha) return
  folha.metal ||= []
  let cu, cv
  if (c.lado === 'cima') [cu, cv] = [(x0 + x1) / 2, folha.y1 - RECUO_CANECO]
  else [cu, cv] = [c.lado === 'esquerda' ? x + RECUO_CANECO : x + wd - RECUO_CANECO, (y0 + y1) / 2]
  folha.metal.push(extZ(circulo(cu, cv, CANECO + 2.5, 20), P - 1.2, P))
  const aba = c.lado === 'cima' ? [cu - 26, cu + 26, cv - 5, cv + 5] : [cu - 5, cu + 5, cv - 26, cv + 26]
  folha.metal.push(caixaSolida(aba[0], aba[1], aba[2], aba[3], P - 1.6, P))
}

/** Cabideiro solto num módulo: tubo oval 30 × 15 mm e um suporte em cada ponta; y é a base do suporte. */
function pecasCabideiro(el) {
  const { lista, add } = acumulador()
  const zc = Math.min((el.P || 560) / 2, 300)
  add('tubo-cabide', 3, el.L - 3, 6, 36, zc - 7.5, zc + 7.5)
  for (const x of [0, el.L - 3]) add('suporte-cabide', x, x + 3, 0, 42, zc - 20, zc + 20)
  return lista
}

/** Barra de metalon avulsa: tubo quadrado oco (parede 1,5 mm) no comprimento e na posição pedidos. */
function pecasBarra(el) {
  const { lista, solido } = acumulador()
  const [X, Y, Z] = dimsBarra(el), t = el.tubo || 30, w = 1.5
  const ao = { horizontal: 'x', vertical: 'y', profundidade: 'z' }[el.orient] || 'x'
  const parede = (a0, a1, b0, b1) => {
    const r = { x: [0, X], y: [0, Y], z: [0, Z] }
    const [p, q] = ['x', 'y', 'z'].filter((k) => k !== ao)
    r[p] = [a0, a1]
    r[q] = [b0, b1]
    return caixaSolida(r.x[0], r.x[1], r.y[0], r.y[1], r.z[0], r.z[1])
  }
  solido('barra-met', [parede(0, t, 0, w), parede(0, t, t - w, t), parede(0, w, w, t - w), parede(t - w, t, w, t - w)])
  return lista
}

/** Trilhos de alumínio em cima e embaixo e folhas alternando trilho de trás e da frente. */
function portasCorrer({ add, solido }, el, pux) {
  const { L, A, P, e, n } = el, R = el.R || 0, ov = 40
  const wd = (L - 4 + (n - 1) * ov) / n, py0 = R + 14, py1 = A - 24, prof = 2 * e + 14
  add('trilho-correr', 0, L, A - 22, A, P, P + prof)
  add('trilho-correr', 0, L, R, R + 12, P, P + prof)
  for (let i = 0; i < n; i++) {
    const z0 = P + 3 + (i % 2 === 1 ? e + 5 : 0), x = 2 + i * (wd - ov)
    const meta = { porta: i + 1, correr: i % 2 === 1 ? 'frente' : 'tras', abre: { tipo: 'desliza', d: [(i < n - 1 ? 1 : -1) * (wd - ov), 0, 0] }, ...(el.folhasCorrer?.[i] === 'vidro' ? { folha: 'vidro' } : {}) }
    const ext = (pol, t0, t1) => extZ(pol, z0 + t0, z0 + t1)
    if (!meta.folha && temMiolo(el)) {
      const q = quadroMiolo(x, x + wd, py0, py1, e, el, ext)
      solido('porta', q.miolo, { ...meta, miolo: el.molMiolo })
      for (const rg of q.reguas) solido('quadro-porta', rg.solidos, { ...meta, regua: rg.regua })
    } else if (!meta.folha && el.frente === 'shaker') solido('porta', molduraSolidos(x, x + wd, py0, py1, e, el, ext), { ...meta, moldura: true })
    else add('porta', x, x + wd, py0, py1, z0, z0 + e, meta)
    if (pux.forma === 'toque') continue
    const sc = alturaPuxador(el.y || 0, A, py0, py1 - py0, compPux(pux))
    for (const pc of puxadorPecas(pux, wd, py1 - py0, i === n - 1 && n > 1 ? 'dir' : 'esq', sc, false)) solido(pc.g, mapearSolidos(pc.solidos, (q) => [x + q[0], py0 + q[1], z0 + e + q[2]]), meta)
  }
}

/** Move a peça (e o pivô da abertura e os sólidos). */
function deslocar(p, dx, dy, dz) {
  const o = { ...p, x0: p.x0 + dx, x1: p.x1 + dx, y0: p.y0 + dy, y1: p.y1 + dy, z0: p.z0 + dz, z1: p.z1 + dz }
  if (p.abre) o.abre = moverAbre(p.abre, dx, dy, dz)
  const move = (q) => [q[0] + dx, q[1] + dy, q[2] + dz]
  if (p.solidos) o.solidos = mapearSolidos(p.solidos, move)
  if (p.metal) o.metal = mapearSolidos(p.metal, move)
  return o
}

/** Porta avulsa: a mesma porta sobreposta de uma caixa, sem a caixa. */
function pecasPorta(el, pux) {
  const ac = acumulador()
  portasGiro(ac, { L: el.L + 4, A: el.A + 4, P: 0, e: el.e ?? 18, R: 0, y: el.y || 0 }, configs(el.cfgPortas, 1, el), el, pux, 0)
  return ac.lista.map((p) => deslocar(p, -2, -2, 0))
}

/** Caixa sem divisórias nem prateleiras, o LED e as gavetas no padrão de mercado. */
function pecasGaveteiro(el, pux) {
  const ac = acumulador()
  corpoCaixa(ac, el, 0, 0)
  led(ac, el, 0)
  gavetas(ac, el, el.L, el.A, el.e, el.R || 0, pux)
  return ac.lista
}

/** Medidas de cada gaveta: frente, trilho (250 a 550 que caiba) e folga do trilho. */
export function medidasGavetas(A, P, R, G, trilho) {
  const hf = (A - R - 4 - 3 * (G - 1)) / G
  const tl = [250, 300, 350, 400, 450, 500, 550].filter((t) => t <= P - 10).pop() || 0
  const folga = trilho === 'oculto' ? 21 : 12.5
  return Array.from({ length: G }, (_, k) => ({ k: k + 1, y0: R + 2 + k * (hf + 3), hf, trilhoY: R + 2 + k * (hf + 3) + 37, tl, folga }))
}

/** Frentes com 3 mm entre si, caixa da gaveta em 15 mm e trilho a 37 mm da base da frente. */
function gavetas({ add, solido }, el, L, A, e, R, pux) {
  const { P, G, trilho } = el
  const ext = (pol, t0, t1) => extZ(pol, P + t0, P + t1)
  for (const gv of medidasGavetas(A, P, R, G, trilho)) {
    const sai = { gaveta: gv.k, abre: { tipo: 'desliza', d: [0, 0, Math.max(0, gv.tl - 30)] } }
    const y1f = gv.y0 + gv.hf
    if (temMiolo(el)) {
      const q = quadroMiolo(2, L - 2, gv.y0, y1f, e, el, ext)
      solido('frente', q.miolo, { ...sai, miolo: el.molMiolo })
      for (const rg of q.reguas) solido('quadro-frente', rg.solidos, { ...sai, regua: rg.regua })
    } else if (el.frente === 'shaker') solido('frente', molduraSolidos(2, L - 2, gv.y0, y1f, e, el, ext), { ...sai, moldura: true })
    else add('frente', 2, L - 2, gv.y0, y1f, P, P + e, sai)
    if (pux.forma !== 'toque') for (const pc of puxadorPecas(pux, L - 4, gv.hf, 'cima', (L - 4) / 2, pux.onde === 'centro')) solido(pc.g, mapearSolidos(pc.solidos, (q) => [2 + q[0], gv.y0 + q[1], P + e + q[2]]), sai)
    if (gv.tl <= 0) continue
    const xb0 = e + gv.folga, xb1 = L - e - gv.folga, yb = gv.y0 + 12, z0 = P - 2 - gv.tl, t = 15
    let y1 = yb + Math.max(60, gv.hf - 40)
    const zf = P - 2
    // gaveta em U (sifao): a gaveta de cima passa abaixo da bacia (170 livres) e abre um recorte atrás, no meio, para o sifão
    const emU = el.sifao && gv.k === G
    if (emU) y1 = Math.max(yb + 80, Math.min(y1, A - e - 170))
    const f = fundoDoElemento(el), lado = (g, caixa, dentro) => ladoDaGaveta(add, g, caixa, dentro, f, yb, sai)
    lado('gav-lateral', [xb0, xb0 + t, yb, y1, z0, zf], '+x')
    lado('gav-lateral', [xb1 - t, xb1, yb, y1, z0, zf], '-x')
    if (!emU) lado('gav-traseira', [xb0 + t, xb1 - t, yb, y1, z0, z0 + t], '+z')
    lado('gav-traseira', [xb0 + t, xb1 - t, yb, y1, zf - t, zf], '-z')
    if (emU) {
      const cx = (xb0 + xb1) / 2, wn = Math.min(220, (xb1 - xb0) / 3), dn = Math.min(220, (zf - z0) / 2), a = cx - wn / 2, b = cx + wn / 2, zn = z0 + dn
      lado('gav-traseira', [xb0 + t, a - t, yb, y1, z0, z0 + t], '+z')
      lado('gav-traseira', [b + t, xb1 - t, yb, y1, z0, z0 + t], '+z')
      lado('gav-lateral', [a - t, a, yb, y1, z0, zn + t], null)
      lado('gav-lateral', [b, b + t, yb, y1, z0, zn + t], null)
      lado('gav-traseira', [a, b, yb, y1, zn, zn + t], '+z')
      fundoDaGaveta(add, f, xb0 + t, a - t, z0 + t, zf - t, yb, sai, [1, 0, 1, 1])
      fundoDaGaveta(add, f, b + t, xb1 - t, z0 + t, zf - t, yb, sai, [0, 1, 1, 1])
      fundoDaGaveta(add, f, a - t, b + t, zn + t, zf - t, yb, sai, [0, 0, 1, 1])
    } else fundoDaGaveta(add, f, xb0 + t, xb1 - t, z0 + t, zf - t, yb, sai)
    if (trilho === 'oculto') for (const x of [xb0 + 4, xb1 - 30]) add('trilho', x, x + 26, yb - 10, yb, z0, zf, { gaveta: gv.k })
    else for (const [a0, a1] of [[e, e + gv.folga], [L - e - gv.folga, L - e]]) add('trilho', a0, a1, gv.trilhoY - 22.5, gv.trilhoY + 22.5, z0, zf, { gaveta: gv.k })
  }
}

/** Fundo em que termina o calço das gavetas de dentro: elas ficam 38 mm atrás da porta e o calço para antes da dobradiça. */
const fimDoCalco = (P) => P + 38 - FUNDO_DOBRADICA

/** Prateleiras deslizantes: calço que passa da dobradiça, corrediça e bandeja de borda baixa, uma por nível. */
function pecasBandejas(el) {
  const { add, lista } = acumulador(), { L, P, G } = el, t = 15, x0 = CALCO, x1 = L - CALCO
  const tl = Math.max(0, ...[250, 300, 350, 400, 450, 500, 550].filter((c) => c <= P - 10)), z0 = P - tl, passo = (el.A + 3) / G
  const xb0 = x0 + 12.5, xb1 = x1 - 12.5, f = fundoDoElemento(el)
  for (let k = 0; k < G; k++) {
    const y0 = k * passo, yb = y0 + 12, ya = y0 + 72, fixo = { gaveta: k + 1, bandeja: true }
    const sai = { ...fixo, abre: { tipo: 'desliza', d: [0, 0, Math.max(0, tl - 30)] } }
    for (const [a0, a1] of [[0, x0], [x1, L]]) add('calco', a0, a1, yb, ya, z0, fimDoCalco(P), fixo)
    ladoDaGaveta(add, 'gav-frente', [x0 + 2, x1 - 2, yb, yb + 90, P, P + 18], '-z', f, yb, sai)
    ladoDaGaveta(add, 'gav-lateral', [xb0, xb0 + t, yb, ya, z0, P], '+x', f, yb, sai)
    ladoDaGaveta(add, 'gav-lateral', [xb1 - t, xb1, yb, ya, z0, P], '-x', f, yb, sai)
    ladoDaGaveta(add, 'gav-traseira', [xb0 + t, xb1 - t, yb, ya, z0, z0 + t], '+z', f, yb, sai)
    fundoDaGaveta(add, f, xb0 + t, xb1 - t, z0 + t, P, yb, sai)
    for (const [a0, a1] of [[x0, xb0], [xb1, x1]]) add('trilho', a0, a1, y0 + 14.5, y0 + 59.5, z0, P, fixo)
  }
  return lista
}

/** Gavetas atrás da porta: um calço de cada lado, para a gaveta sair sem bater na dobradiça. */
function pecasGavetasInternas(el, pux) {
  const ac = acumulador(), { L, P } = el, A = el.fy1 - el.fy0, c = CALCO
  gavetas(ac, el, L - 2 * c + 36, A + 4, 18, 0, pux)
  const x0 = Math.max(el.fx0, c + 2), x1 = Math.min(el.fx1, L - c - 2), z0 = Math.min(...ac.lista.map((p) => p.z0))
  const lista = ac.lista.map((p) => deslocar(p, c - 18, el.fy0 - 2, 0)).map((p) => (p.g === 'frente' && !p.solidos ? { ...p, x0, x1 } : p))
  const calcos = acumulador()
  for (const [a0, a1] of [[0, c], [L - c, L]]) calcos.add('calco', a0, a1, el.fy0, el.fy1, Math.min(z0, fimDoCalco(P) - 100), fimDoCalco(P))
  return [...calcos.lista, ...lista]
}

/** Gavetas num vão de chapas: as do gaveteiro sem a caixa, com a frente lisa sobreposta ao vão. */
function pecasGavetas(el, pux) {
  if (el.bandeja) return pecasBandejas(el)
  if (el.interna) return pecasGavetasInternas(el, pux)
  const ac = acumulador()
  gavetas(ac, el, el.L + 36, el.fy1 - el.fy0 + 4, 18, 0, pux)
  return ac.lista.map((p) => deslocar(p, -18, el.fy0 - 2, 0)).map((p) => (p.g === 'frente' && !p.solidos ? { ...p, x0: el.fx0, x1: el.fx1 } : p))
}

/** Altura dos pés da estrutura de metalon apoiada no chão. */
const PE_METALON = 100

/** Estrutura de metalon presa na parede (fora do chão): começa na prateleira de baixo, sem pés nem sapatas. */
export const metalonNaParede = (el) => !!el.pendurado || (el.y || 0) > PE_METALON

/** Alturas das travessas (da base da peça) e espessura da prateleira da estrutura de piso ou de parede. */
export function niveisMetalon(el) {
  const e = el.matPrat === 'vidro' ? 8 : el.e
  const base = metalonNaParede(el) ? 0 : PE_METALON, topo = el.A - e - el.tubo, N = el.N || 0
  const ys = [base]
  for (let k = 1; k <= N; k++) ys.push(base + (topo - base) * k / (N + 1))
  ys.push(topo)
  return { ys, e }
}

/** Estrutura de metalon de piso ou de parede com prateleiras, fundo opcional e portas de quadro. */
function pecasMetalon(el) {
  const { L, A, P } = el, t = el.tubo
  const { ys, e } = niveisMetalon(el)
  const { lista, add } = acumulador()
  for (const [x0, z0] of [[0, 0], [L - t, 0], [0, P - t], [L - t, P - t]]) add('montante', x0, x0 + t, 0, A, z0, z0 + t)
  for (const y of ys) {
    add('travessa-fr', t, L - t, y, y + t, 0, t)
    add('travessa-fr', t, L - t, y, y + t, P - t, P)
    add('travessa-lat', 0, t, y, y + t, t, P - t)
    add('travessa-lat', L - t, L, y, y + t, t, P - t)
    add('prat-met', t, L - t, y + t, y + t + e, el.fundoMet ? t + 15 : t, P - t)
  }
  if (el.fundoMet) add('fundo-met', t, L - t, 0, A, t, t + 15)
  portasMetalon(el, add)
  return lista
}

/** Portas com quadro de tubo de 20 mm, folha de vidro ou chapa, e puxador vertical. */
function portasMetalon(el, add) {
  const n = el.portasMet || 0, q = 20, fg = 3, A = el.A
  if (!n) return
  const wd = (el.L - fg * (n + 1)) / n, z0 = el.P + 2, z1 = z0 + q
  for (let i = 0; i < n; i++) {
    const x0 = fg + i * (wd + fg), x1 = x0 + wd
    add('quadro-met', x0, x0 + q, 0, A, z0, z1)
    add('quadro-met', x1 - q, x1, 0, A, z0, z1)
    add('quadro-met', x0 + q, x1 - q, 0, q, z0, z1)
    add('quadro-met', x0 + q, x1 - q, A - q, A, z0, z1)
    if (el.folhaMet === 'chapa') add('miolo-met', x0 + q, x1 - q, q, A - q, z0 + 3, z0 + 18)
    else add('vidro-met', x0 + q, x1 - q, q, A - q, z0 + 8, z0 + 12)
    const esquerda = n > 1 && i < n / 2
    const hx = esquerda ? x1 - q - 30 : x0 + q + 18, hy = A > 900 ? 950 : A / 2
    add('puxador', hx, hx + 12, Math.max(q, hy - 110), Math.min(A - q, hy + 110), z1, z1 + 30)
  }
}

/** Prateleira pendurada no teto: quadros de montantes com travessas e prateleiras de madeira. */
function pecasMetalonSuspenso(el) {
  const { L, A, P } = el, t = el.tubo, te = el.e || 18
  const n = Math.max(1, el.prats || 3), vao = el.vaoPrat || 350
  const ys = Array.from({ length: n }, (_, i) => i * vao)
  const k = Math.max(2, Math.ceil(L / 900) + 1)
  const { lista, add } = acumulador()
  for (let i = 0; i < k; i++) {
    const xq = i * (L - t) / (k - 1)
    add('montante', xq, xq + t, 0, A, 0, t)
    add('montante', xq, xq + t, 0, A, P - t, P)
    for (const y of ys) add('travessa-lat', xq, xq + t, y, y + t, t, P - t)
  }
  for (const y of ys) {
    add('travessa-fr', t, L - t, y, y + t, P - t, P)
    add('prat-met', 0, L, y + t, y + t + te, t, P - t)
  }
  return lista
}
