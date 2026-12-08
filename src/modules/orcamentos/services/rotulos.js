// Situações do orçamento, partes dos materiais e conversão de medidas (o back guarda sempre em mm).
export const SITUACOES = [
  { valor: 'rascunho', rotulo: 'Rascunho', classe: 'tag' },
  { valor: 'enviado', rotulo: 'Enviado', classe: 'tag ac' },
  { valor: 'aprovado', rotulo: 'Aprovado', classe: 'tag ok' },
  { valor: 'recusado', rotulo: 'Recusado', classe: 'tag er' },
  { valor: 'cancelado', rotulo: 'Cancelado', classe: 'tag' },
]
export const SITUACAO = Object.fromEntries(SITUACOES.map((s) => [s.valor, s]))

export const PARTES = [
  { chave: 'caixa', rotulo: 'Caixas (corpo)' },
  { chave: 'portas', rotulo: 'Portas e frentes' },
  { chave: 'puxador', rotulo: 'Puxadores' },
  { chave: 'tampo', rotulo: 'Tampo e bancada' },
]

// Valor guardado (mm) → texto do campo na unidade escolhida.
export function mostrarMedida(mm, unidade = 'mm') {
  if (mm === null || mm === undefined || mm === '') return ''
  return unidade === 'cm' ? String(Number(mm) / 10).replace('.', ',') : String(mm)
}

// Texto digitado → mm inteiro, ou null quando vazio ou inválido.
export function guardarMedida(texto, unidade = 'mm') {
  const limpo = String(texto ?? '').trim().replace(',', '.')
  if (!limpo) return null
  const numero = Number(limpo)
  if (!Number.isFinite(numero) || numero <= 0) return null
  return Math.round(unidade === 'cm' ? numero * 10 : numero)
}

// Resumo dos materiais escolhidos de um cômodo.
export function resumoMateriais(materiais) {
  const escolhidos = PARTES.filter((p) => materiais?.[p.chave]).length
  if (escolhidos === PARTES.length) return { texto: 'Tudo escolhido', classe: 'tag ok' }
  if (escolhidos) return { texto: `${escolhidos} de ${PARTES.length} escolhidos`, classe: 'tag ac' }
  return { texto: 'Cliente ainda não escolheu', classe: 'tag wn' }
}

// O que ainda falta para seguir aos móveis (aviso do resumo).
export function falta(comodos) {
  if (!comodos.length) return 'Adicione pelo menos um cômodo.'
  if (comodos.some((c) => !c.tipo)) return 'Escolha o tipo de cada cômodo.'
  const semFoto = comodos.filter((c) => !c.fotos.length).length
  if (semFoto) return `${semFoto} ${semFoto > 1 ? 'cômodos sem foto' : 'cômodo sem foto'}.`
  return ''
}
