// Campo de dinheiro que digita da direita: cada número entra pelos centavos (1500000 → 15.000,00).
const MAXIMO_DE_DIGITOS = 11

export const formatarReais = (valor) =>
  Number(valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

// Lê o texto digitado e devolve o valor em reais (só os dígitos contam).
export function valorDosDigitos(texto) {
  const digitos = String(texto ?? '').replace(/\D/g, '').replace(/^0+/, '').slice(0, MAXIMO_DE_DIGITOS)
  return Number(digitos || '0') / 100
}

// Lê um percentual digitado com vírgula ou ponto, preso entre 0 e o máximo, com 1 casa.
export function lerPercentual(texto, maximo = 100) {
  const limpo = String(texto ?? '').replace(',', '.').replace(/[^\d.]/g, '')
  const numero = Number.parseFloat(limpo)
  if (!Number.isFinite(numero)) return { valor: 0, passou: false }
  const valor = Math.round(Math.min(Math.max(numero, 0), maximo) * 10) / 10
  return { valor, passou: numero > maximo }
}
