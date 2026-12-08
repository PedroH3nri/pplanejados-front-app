import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { guardaDeRota, paginaInicial } from './index'

function entrarComo(acoes) {
  const sessao = useSessaoStore()
  sessao.usuario = acoes ? { id: '1', nome: 'Teste', perfil: 'vendas', acoes } : null
  sessao.verificada = true
}

describe('guarda de rota', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('manda quem não entrou para o login, guardando o destino', async () => {
    entrarComo(null)
    expect(await guardaDeRota({ meta: {}, fullPath: '/clientes' })).toEqual({ name: 'entrar', query: { voltar: '/clientes' } })
  })

  it('não abre tela cuja ação o perfil não tem', async () => {
    entrarComo(['listar_usuarios'])
    expect(await guardaDeRota({ meta: { acao: 'ver_auditoria' }, fullPath: '/auditoria' })).toBe('/inicio')
    expect(await guardaDeRota({ meta: { acao: 'listar_usuarios' }, fullPath: '/x' })).toBe(true)
  })

  it('quem já entrou não volta para o login', async () => {
    entrarComo(['listar_usuarios'])
    expect(await guardaDeRota({ meta: { publica: true }, name: 'entrar', fullPath: '/entrar' })).toBe(paginaInicial())
  })

  it('com senha dada pelo gerente, só abre o login até criar a sua', async () => {
    entrarComo(['ver_clientes'])
    useSessaoStore().usuario.deve_trocar_senha = true
    expect(await guardaDeRota({ meta: {}, fullPath: '/clientes' })).toEqual({ name: 'entrar', query: { voltar: '/clientes' } })
    expect(await guardaDeRota({ meta: { publica: true }, name: 'entrar', fullPath: '/entrar' })).toBe(true)
  })
})
