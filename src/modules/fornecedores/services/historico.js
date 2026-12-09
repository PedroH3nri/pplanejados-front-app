// Texto de cada evento do histórico do fornecedor (auditoria).
const ACOES = {
  criar: (e) => (e.depois?.rapido ? 'Cadastro rápido' : 'Cadastro do fornecedor'),
  alterar: (e) => `Alterou ${Object.keys(e.depois ?? {}).map((c) => CAMPOS[c] ?? c).join(', ')}`,
  vincular_produto: () => 'Vinculou um produto',
  desvincular_produto: () => 'Tirou um produto da lista',
}
const CAMPOS = {
  razao_social: 'razão social', nome_fantasia: 'nome', cnpj: 'CNPJ', inscricao_estadual: 'inscrição estadual',
  contato: 'contato', telefone: 'telefone', email: 'e-mail', endereco: 'endereço', prazo_entrega_dias: 'prazo',
  pagamento: 'pagamento', pedido_minimo: 'pedido mínimo', observacoes: 'observações', categorias: 'categorias',
  servico: 'tipo', ativo: 'situação',
}

export const textoDoEvento = (evento) => (ACOES[evento.acao] ?? (() => evento.acao))(evento)
