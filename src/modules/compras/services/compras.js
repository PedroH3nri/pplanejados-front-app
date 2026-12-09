// Chamadas à API de compras: pedidos ao fornecedor e sugestões.
import { api } from '@/services/api'

export const listarPedidos = (filtro = {}) => api.get('/compras/pedidos', filtro)
export const obterPedido = (id) => api.get(`/compras/pedidos/${id}`)
export const criarPedido = (dados) => api.post('/compras/pedidos', dados)
export const mudarEntrega = (id, dados) => api.post(`/compras/pedidos/${id}/entrega`, dados)
export const encerrarPedido = (id, motivo) => api.post(`/compras/pedidos/${id}/encerramento`, { motivo })
export const resumoCompras = () => api.get('/compras/resumo')
export const sugestoesDeCompra = () => api.get('/compras/sugestoes')
export const comprasPorFornecedor = () => api.get('/compras/fornecedores')

export const SITUACOES = {
  aguardando: { rotulo: 'Aguardando', classe: 'tag ac' },
  atrasado: { rotulo: 'Atrasado', classe: 'tag er' },
  parcial: { rotulo: 'Parcial', classe: 'tag wn' },
  recebido: { rotulo: 'Recebido', classe: 'tag ok' },
  cancelado: { rotulo: 'Cancelado', classe: 'tag' },
}
export const pedidoAberto = (p) => ['aguardando', 'atrasado', 'parcial'].includes(p.situacao)

// Dias de atraso em relação a hoje (AAAA-MM-DD).
export const diasDeAtraso = (prevista, hoje) =>
  Math.max(0, Math.round((Date.parse(`${hoje}T12:00:00Z`) - Date.parse(`${prevista}T12:00:00Z`)) / 864e5))

// Soma dias a uma data AAAA-MM-DD.
export function somarDias(iso, dias) {
  const d = new Date(`${iso}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + Number(dias || 0))
  return d.toISOString().slice(0, 10)
}

// "8 MDF 18 mm Branco TX · 2 HDF 3 mm" (até 2 itens e "+N").
export function resumoItens(itens, quantidade) {
  const textos = itens.map((i) => `${quantidade(i.quantidade, i.produto.unidade)} ${i.produto.nome}`)
  return textos.length > 2 ? `${textos.slice(0, 2).join(' · ')} · +${textos.length - 2}` : textos.join(' · ')
}
