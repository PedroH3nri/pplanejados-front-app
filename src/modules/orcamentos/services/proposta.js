// Regras de tela da proposta (as contas oficiais são do back; aqui só o que ajuda a digitar).

const REAIS = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
export const reais = (valor) => REAIS.format(Number(valor || 0)).replace(/\s/g, ' ')

const centavos = (valor) => Math.round(Number(valor || 0) * 100)
const deCentavos = (c) => c / 100

// Linha inicial: a primeira forma ativa com o total.
export const linhaPadrao = (formas, total) => (formas.length ? [{ forma_id: formas[0].id, valor: total, parcelas: 1 }] : [])

// Total menos as outras linhas (botão Restante).
export function restante(linhas, indice, total) {
  const outras = linhas.reduce((s, l, i) => s + (i === indice ? 0 : centavos(l.valor)), 0)
  return deCentavos(Math.max(0, centavos(total) - outras))
}

// Quanto falta (positivo) ou passou (negativo) do total.
export const diferenca = (linhas, total) => deCentavos(centavos(total) - linhas.reduce((s, l) => s + centavos(l.valor), 0))

export function textoDaSoma(linhas, total) {
  const dif = diferenca(linhas, total)
  if (dif === 0) return ''
  return dif > 0 ? `Falta distribuir ${reais(dif)}` : `Passou ${reais(-dif)} do total`
}

// Ajustar na última: a última linha absorve a diferença.
export function ajustarUltima(linhas, total) {
  if (!linhas.length) return linhas
  const ultima = linhas.at(-1)
  const valor = deCentavos(Math.max(0, centavos(ultima.valor) + centavos(diferenca(linhas, total))))
  return [...linhas.slice(0, -1), { ...ultima, valor }]
}

// Nova linha com a próxima forma ativa ainda não usada e o que falta.
export function novaLinha(linhas, formas, total) {
  const usadas = new Set(linhas.map((l) => l.forma_id))
  const forma = formas.find((f) => !usadas.has(f.id)) ?? formas[0]
  return [...linhas, { forma_id: forma.id, valor: Math.max(0, diferenca(linhas, total)), parcelas: 1 }]
}

// Troca a forma e prende as parcelas ao limite da nova forma.
export function trocarForma(linha, forma) {
  return { ...linha, forma_id: forma.id, parcelas: Math.min(linha.parcelas, forma.parcelas_max) }
}

// "R$ 10.000,00 no Pix + R$ 5.000,00 em 5x de R$ 1.000,00 no cartão de crédito".
export function condicao(linhas, formas) {
  const frase = (id) => formas.find((f) => f.id === id)?.frase ?? ''
  const partes = linhas.map((l) => {
    const valor = l.parcelas > 1 ? `${reais(l.valor)} em ${l.parcelas}x de ${reais(l.valor / l.parcelas)}` : reais(l.valor)
    return `${valor} ${frase(l.forma_id)}`.trim()
  })
  const texto = partes.join(' + ')
  return texto ? texto[0].toUpperCase() + texto.slice(1) : ''
}

// Opções de parcelas da forma: À vista, 2x de R$ ..., até o limite.
export function opcoesDeParcelas(forma, valor) {
  return Array.from({ length: forma?.parcelas_max ?? 1 }, (_, i) => ({
    valor: i + 1,
    rotulo: i === 0 ? 'À vista' : `${i + 1}x de ${reais(valor / (i + 1))}`,
  }))
}

// Texto da taxa e do prazo da forma: "Taxa de 4,5%: R$ 45,00 · cai na conta em 30 dias".
export function textoDaTaxa(forma, valor) {
  if (!forma || (!Number(forma.taxa) && !forma.dias)) return ''
  const taxa = Number(forma.taxa) ? `Taxa de ${String(forma.taxa).replace('.', ',')}%: ${reais((valor * forma.taxa) / 100)} · ` : ''
  const prazo = forma.dias ? `cai na conta em ${forma.dias} ${forma.dias === 1 ? 'dia' : 'dias'}` : 'cai na hora'
  return taxa + prazo
}

// Mensagem do WhatsApp com o resumo da proposta (sem custo nem margem).
export function mensagemWhatsApp({ cliente, codigo, versao, total, condicaoTexto, validade, prazo }) {
  const primeiro = String(cliente ?? '').trim().split(/\s+/)[0] || ''
  return [
    `Olá${primeiro ? `, ${primeiro}` : ''}! Segue a proposta ${codigo} (versão ${versao}).`,
    `Total: ${reais(total)}.`,
    condicaoTexto ? `Pagamento: ${condicaoTexto}.` : '',
    `Prazo: ${prazo} dias úteis após aprovar o projeto executivo.`,
    `Proposta válida até ${validade}.`,
  ]
    .filter(Boolean)
    .join('\n')
}
