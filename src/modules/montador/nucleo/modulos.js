// Móvel em módulos: a caixa com várias colunas e interno (guarda-roupa) vira um módulo por coluna,
// lado a lado, cada um com o seu interno, as suas portas e as suas dobradiças. Assim o móvel que vem
// da IA, das regras ou do "Montar móvel" tem os mesmos elementos que se montaria à mão.
import { corpoDe, fundoCabeNumaChapa } from './geometria.js'
import { girarNoGrupo } from './edicao.js'

/** Campos da caixa que cada módulo herda (acabamento, frente, puxador, base, LED). */
const HERDA = ['e', 'R', 'fundo', 'matCaixa', 'matPortas', 'puxModelo', 'frente', 'molModelo', 'molLarg', 'molMiolo', 'furoD', 'furoPasso', 'raio', 'cor', 'papel', 'led', 'ledCor', 'ledAcion', 'nichoEscuro', 'uso', 'medidaTotal']

/** A caixa deve virar módulos? Só caixa de giro com mais de uma coluna e interno (em qualquer giro). */
export const viraModulos = (el) => el?.tipo === 'caixa' && (el.D || 0) > 0 && (el.interno?.length || 0) > 0 && el.abertura !== 'correr'

/** Portas de cada módulo: as da caixa divididas por coluna; sem conta exata, 2 acima de 600 mm de vão. */
function portasDoModulo(el, colunas, largura) {
  const n = el.n || 0
  if (!n) return 0
  if (n % colunas === 0) return n / colunas
  return largura - 2 * (el.e || 18) > 600 ? 2 : 1
}

/** Larguras dos módulos somando a largura da caixa (o último absorve o arredondamento). */
function larguras(L, colunas) {
  const w = Math.floor(L / colunas)
  return Array.from({ length: colunas }, (_, i) => (i === colunas - 1 ? L - w * (colunas - 1) : w))
}

/**
 * Divide a caixa em módulos (um por coluna). novoId() dá o id de cada módulo; o primeiro mantém o id
 * da caixa. Devolve a lista de elementos que substitui a caixa.
 */
export function emModulos(el, novoId = () => undefined, { sempre = false } = {}) {
  if (!(sempre ? el?.tipo === 'caixa' && (el.D || 0) > 0 : viraModulos(el))) return [el]
  // girada: divide com a caixa a 0° e gira os módulos de volta, lado a lado na largura do próprio móvel
  if (el.rot) return emModulosAZero(girarNoGrupo(el, -el.rot), novoId).map((m) => girarNoGrupo(m, el.rot))
  return emModulosAZero(el, novoId)
}

/** Divide a caixa a 0° em módulos. */
function emModulosAZero(el, novoId) {
  const colunas = (el.D || 0) + 1
  const base = Object.fromEntries(HERDA.filter((k) => el[k] !== undefined).map((k) => [k, el[k]]))
  let x = el.x || 0, porta = 0
  return larguras(el.L, colunas).map((L, i) => {
    const n = portasDoModulo(el, colunas, L)
    const cfgPortas = el.cfgPortas?.length === (el.n || 0) ? el.cfgPortas.slice(porta, porta + n) : undefined
    porta += n
    const mod = {
      ...base, id: i === 0 ? el.id : novoId(), tipo: 'caixa', movel: el.movel, nome: `Módulo ${i + 1}`,
      x, y: el.y || 0, z: el.z || 0, rot: 0, L, A: el.A, P: n > 0 ? el.P : corpoDe(el), D: 0, N: el.N || 0, n,
      interno: [{ ...(el.interno?.[i] || { tipo: 'prateleiras', n: el.N || 0 }) }],
      ...(cfgPortas?.length ? { cfgPortas } : {}),
    }
    if (mod.id === undefined) delete mod.id
    x += L
    return mod
  })
}

/** Aplica emModulos em toda caixa da lista que pede (sem ids: quem chama numera depois). */
export const listaEmModulos = (els) => els.flatMap((el) => emModulos(el))

/** Padrão ao montar: corpo único quando o fundo cabe numa chapa; senão, um módulo por coluna. O vendedor troca depois. */
export const emModulosPeloTamanho = (el, novoId) => (fundoCabeNumaChapa(el) ? [el] : emModulos(el, novoId))
