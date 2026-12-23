// Frentes da sala que não abririam: a porta perto do canto (ou da mesa) sai mais estreita até abrir; se nem assim abre, vira nicho.
import { frentesBloqueadas } from '../comum/frentes.js'
import { projetoDoMotor } from '../comum/projeto.js'

const PORTA_MINIMA = 190, PORTAS_POR_CAIXA = 8, TENTATIVAS = 8

/** Muda a frente de um elemento para ela abrir: mais portas e mais estreitas, depois nicho aberto; gaveta vira porta. A largura é a menor do par. */
function abrirDeOutroJeito(el, largura) {
  if (el.tipo === 'gaveteiro') {
    Object.assign(el, { tipo: 'caixa', n: Math.max(2, Math.ceil(largura / 400)), N: 0, D: 0 })
    delete el.G
    delete el.trilho
    return
  }
  const n = (el.n || 1) + 1
  if (n <= PORTAS_POR_CAIXA && largura / n >= PORTA_MINIMA) el.n = n
  else el.n = 0
}

/** O módulo do outro lado da TV ou do nicho de leitura (os ids do par só mudam no lado). */
function gemeo(els, el) {
  const id = String(el.id).replace(/^(es|em|rkl)(esq|dir)/, (_, a, lado) => a + (lado === 'esq' ? 'dir' : 'esq')).replace(/^n([ed])c/, (_, lado) => `n${lado === 'e' ? 'd' : 'e'}c`)
  return id === el.id ? null : els.find((o) => o.id === id && o.tipo === el.tipo)
}

/** Ajusta as frentes do resultado montado até nenhuma bater em outro móvel (a regra do Pedro: um armário nunca bloqueia o outro). */
export function liberarFrentes(resultado, planta) {
  for (let i = 0; i < TENTATIVAS; i++) {
    // cada elemento leva a posição dele no lugar do id, para achar de volta quem ficou bloqueado
    const moveis = resultado.moveis.map((els, m) => els.map((el, k) => ({ ...el, grupo: `${m}:${k}` })))
    const presos = new Set(frentesBloqueadas(projetoDoMotor({ ...resultado, moveis }, planta)).map((b) => b.ids[0].grupo))
    if (!presos.size) return resultado
    // os dois lados da TV continuam iguais: o que muda num módulo muda no par dele
    const mudar = new Map()
    for (const g of presos) {
      const [m, k] = g.split(':').map(Number), el = resultado.moveis[m][k], par = gemeo(resultado.moveis[m], el)
      const largura = Math.min(el.L, par?.L ?? el.L)
      for (const x of [el, par]) if (x) mudar.set(x, largura)
    }
    mudar.forEach((largura, el) => abrirDeOutroJeito(el, largura))
  }
  return resultado
}
