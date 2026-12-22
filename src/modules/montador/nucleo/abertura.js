// Animação de porta e gaveta: arranca e para com suavidade e pode inverter no meio do caminho.

/** Duração (s) de uma porta ou gaveta indo de fechada a aberta. */
export const DURACAO_ABERTURA = 0.55

/**
 * Avança a abertura a = { t, v, alvo } por dt segundos (t de 0 fechada a 1 aberta).
 * A velocidade persegue um cruzeiro e cai perto do fim. Devolve true enquanto ainda se move.
 */
export function avancarAbertura(a, dt) {
  a.v ??= 0
  if (a.t === a.alvo && !a.v) return false
  let resta = dt
  while (resta > 0) {
    // passos curtos: com quadro lento o movimento segue estável; 9 e 0,027 dão a parada mais rápida sem passar do ponto
    const h = Math.min(resta, 1 / 120), falta = a.alvo - a.t
    const quer = Math.sign(falta) * Math.min(1.3 / DURACAO_ABERTURA, Math.abs(falta) * 9)
    a.v += (quer - a.v) * (1 - Math.exp(-h / 0.027))
    a.t += a.v * h
    resta -= h
    if (Math.abs(a.alvo - a.t) < 0.0015 && Math.abs(a.v) < 0.05) {
      a.t = a.alvo
      a.v = 0
      return false
    }
  }
  return true
}
