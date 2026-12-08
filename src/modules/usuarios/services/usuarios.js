import { api } from '@/services/api'

export const PERFIS = {
  gerente: 'Gerente',
  marceneiro: 'Marceneiro',
  vendas: 'Vendas',
}

export const entrar = (email, senha) => api.post('/auth/login', { email, senha })
export const sair = () => api.post('/auth/logout')
export const trocarSenha = (senhaAtual, novaSenha) =>
  api.post('/auth/senha', { senha_atual: senhaAtual, nova_senha: novaSenha })

export const listarUsuarios = () => api.get('/usuarios')

// Quem pode atender negociações (a mesma ação que o back confere).
export const vendedoresAtivos = async () => (await listarUsuarios()).filter((u) => u.ativo && u.acoes.includes('negociar'))
