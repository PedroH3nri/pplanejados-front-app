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
