// Animação de porta e gaveta: arranca e para com suavidade e pode inverter no meio do caminho.

/** Duração (s) de uma porta ou gaveta indo de fechada a aberta. */
export const DURACAO_ABERTURA = 0.55

/**
 * Ordem entre a porta e as prateleiras deslizantes que mudaram no mesmo clique: abrindo, as prateleiras esperam a
 * porta sair da frente, de baixo para cima; fechando, a porta espera elas voltarem. mudou = [{ a, bandeja, k }].
 */
export function escalonar(mudou) {
  for (const m of mudou) m.a.espera = 0
  const portas = mudou.filter((m) => !m.bandeja), bandejas = mudou.filter((m) => m.bandeja)
  if (!portas.length || !bandejas.length) return
  for (const m of bandejas) if (m.a.alvo) m.a.espera = 0.3 + 0.06 * (m.k - 1)
  if (bandejas.some((m) => !m.a.alvo)) for (const m of portas) if (!m.a.alvo) m.a.espera = 0.32
}

/** Quanto um trecho da abertura já andou: de antes de `de` (0) a depois de `ate` (1), saindo e chegando macio. */
export function trechoDaAbertura(t, de = 0, ate = 1) {
  if (de === 0 && ate === 1) return t
  const u = Math.min(1, Math.max(0, (t - de) / (ate - de)))
  return u * u * (3 - 2 * u)
}

/**
 * Avança a abertura a = { t, v, alvo } por dt segundos (t de 0 fechada a 1 aberta);
 * a.dur alonga a abertura que tem mais de uma parte (porta e depois cestos).
 * A velocidade persegue um cruzeiro e cai perto do fim. Devolve true enquanto ainda se move.
 */
export function avancarAbertura(a, dt) {
  a.v ??= 0
  if (a.t === a.alvo && !a.v) return false
  if (a.espera > 0) {
    a.espera -= dt
    return true
  }
  let resta = a.dur ? (dt * DURACAO_ABERTURA) / a.dur : dt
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
