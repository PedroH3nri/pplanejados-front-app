// Origem do cliente: como ele chegou até a empresa.
export const ORIGENS = [
  { valor: 'configurador', rotulo: 'Configurador 3D' },
  { valor: 'indicacao', rotulo: 'Indicação' },
  { valor: 'instagram', rotulo: 'Instagram' },
  { valor: 'google', rotulo: 'Google' },
  { valor: 'whatsapp', rotulo: 'WhatsApp' },
  { valor: 'loja', rotulo: 'Loja' },
  { valor: 'outro', rotulo: 'Outro' },
]
export const ORIGEM = Object.fromEntries(ORIGENS.map((o) => [o.valor, o.rotulo]))

// Cor da situação na lista de clientes (protótipo: em negociação em azul, concluída em verde).
export const CLASSE_SITUACAO = {
  'Em negociação': 'tag ac',
  'Venda fechada': 'tag ok',
  'Negociação perdida': 'tag',
  'Sem negociação': 'tag',
}

// Filtro de situação da lista (mesma regra da coluna Situação, calculada no back).
export const SITUACOES = [
  { valor: 'sem_negociacao', rotulo: 'Sem negociação' },
  { valor: 'em_negociacao', rotulo: 'Em negociação' },
  { valor: 'venda_fechada', rotulo: 'Venda fechada' },
  { valor: 'negociacao_perdida', rotulo: 'Negociação perdida' },
]

export const TIPOS = [
  { valor: '', rotulo: 'Todos' },
  { valor: 'PF', rotulo: 'Pessoa física' },
  { valor: 'PJ', rotulo: 'Empresa' },
]

const UM_DIA = { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Sao_Paulo' }

// Instante da API → 02/12/2026 no horário de Brasília.
export const dataCompleta = (instante) => (instante ? new Date(instante).toLocaleDateString('pt-BR', UM_DIA) : '')

// Rua Almirante Barroso, 120 · Ap. 802 · Jardim Central · Foz do Iguaçu/PR · 85851-000
export function enderecoEmLinha(e) {
  const cep = e.cep?.length === 8 ? `${e.cep.slice(0, 5)}-${e.cep.slice(5)}` : e.cep
  return [`${e.logradouro}, ${e.numero}`, e.complemento, e.bairro, `${e.cidade}/${e.uf}`, cep].filter(Boolean).join(' · ')
}
