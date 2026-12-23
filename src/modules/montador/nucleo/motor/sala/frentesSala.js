// Frentes da sala que não abririam: a porta perto do canto (ou da mesa) sai mais estreita até abrir; se nem assim abre, vira nicho.
import { frentesBloqueadas } from '../comum/frentes.js'
import { projetoDoMotor } from '../comum/projeto.js'

const PORTA_MINIMA = 250, PORTAS_POR_CAIXA = 8, TENTATIVAS = 8

/** Muda a frente de um elemento para ela abrir: mais portas e mais estreitas, depois nicho aberto; gaveta vira porta. */
function abrirDeOutroJeito(el) {
  if (el.tipo === 'gaveteiro') return Object.assign(el, { tipo: 'caixa', n: Math.max(2, Math.ceil(el.L / 400)), N: 0, D: 0, puxModelo: el.puxModelo }) && delete el.G
  const n = (el.n || 1) + 1
  if (n <= PORTAS_POR_CAIXA && el.L / n >= PORTA_MINIMA) el.n = n
  else el.n = 0
}

/** Ajusta as frentes do resultado montado até nenhuma bater em outro móvel (a regra do Pedro: um armário nunca bloqueia o outro). */
export function liberarFrentes(resultado, planta) {
  for (let i = 0; i < TENTATIVAS; i++) {
    // cada elemento leva a posição dele no lugar do id, para achar de volta quem ficou bloqueado
    const moveis = resultado.moveis.map((els, m) => els.map((el, k) => ({ ...el, grupo: `${m}:${k}` })))
    const presos = new Set(frentesBloqueadas(projetoDoMotor({ ...resultado, moveis }, planta)).map((b) => b.ids[0].grupo))
    if (!presos.size) return resultado
    for (const g of presos) { const [m, k] = g.split(':').map(Number); abrirDeOutroJeito(resultado.moveis[m][k]) }
  }
  return resultado
}
