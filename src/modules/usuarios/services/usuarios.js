import { api } from '@/services/api'

export const PERFIS = {
  gerente: 'Gerente',
  marceneiro: 'Marceneiro',
  vendas: 'Vendas',
}

export const entrar = (email, senha) => api.post('/auth/login', { email, senha })
export const sair = () => api.post('/auth/logout')
