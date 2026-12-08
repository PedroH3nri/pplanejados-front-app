// Rótulos e cores do funil, na ordem do protótipo aprovado.
export const ETAPAS = [
  { valor: 'possivel_cliente', rotulo: 'Possível cliente', cor: '--etapa-possivel' },
  { valor: 'medicao', rotulo: 'Medição', cor: '--etapa-medicao' },
  { valor: 'projeto_3d', rotulo: 'Projeto 3D', cor: '--etapa-projeto' },
  { valor: 'proposta_enviada', rotulo: 'Proposta enviada', cor: '--etapa-proposta' },
  { valor: 'ganho', rotulo: 'Ganho', cor: '--etapa-ganho' },
  { valor: 'perdido', rotulo: 'Perdido', cor: '--etapa-perdido' },
]
export const ETAPA = Object.fromEntries(ETAPAS.map((e, i) => [e.valor, { ...e, indice: i }]))
export const ABERTAS = ETAPAS.slice(0, 4).map((e) => e.valor)

export const MOTIVOS_PERDA = [
  { valor: 'preco', rotulo: 'Preço' },
  { valor: 'concorrente', rotulo: 'Fechou com outra empresa' },
  { valor: 'prazo', rotulo: 'Prazo de entrega' },
  { valor: 'desistiu', rotulo: 'Desistiu da obra' },
  { valor: 'sem_resposta', rotulo: 'Sem resposta do cliente' },
]
export const MOTIVO = Object.fromEntries(MOTIVOS_PERDA.map((m) => [m.valor, m.rotulo]))

export const TIPOS_CONTATO = [
  { valor: 'whatsapp', rotulo: 'WhatsApp' },
  { valor: 'ligacao', rotulo: 'Ligação' },
  { valor: 'visita', rotulo: 'Visita' },
  { valor: 'email', rotulo: 'E-mail' },
]

const ETIQUETAS = {
  retorno_atrasado: { texto: 'Retorno atrasado', classe: 'tag wn' },
  retorno_hoje: { texto: 'Retorno hoje', classe: 'tag ac' },
}

// Etiqueta do card: o back decide (dia de Brasília); perdido mostra o motivo.
export function etiqueta(cartao) {
  if (cartao.etapa === 'perdido' && cartao.motivo_perda) return { texto: MOTIVO[cartao.motivo_perda], classe: 'tag' }
  return ETIQUETAS[cartao.etiqueta] ?? null
}

// Próxima etapa aberta (botão "Avançar para ...").
export function proxima(etapa) {
  const i = ABERTAS.indexOf(etapa)
  return i >= 0 && i < ABERTAS.length - 1 ? ETAPA[ABERTAS[i + 1]] : null
}
