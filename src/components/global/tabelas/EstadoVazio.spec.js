import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import EstadoVazio from './EstadoVazio.vue'
import LinhaVazia from './LinhaVazia.vue'

enableAutoUnmount(afterEach)

describe('EstadoVazio', () => {
  it('mostra ícone, título, texto e ações', () => {
    const w = mount(EstadoVazio, {
      props: { titulo: 'Ainda não há clientes', texto: 'Cadastre o primeiro.', icone: 'clientes' },
      slots: { acoes: '<button>Novo cliente</button>' },
    })
    expect(w.find('.ev-icone svg').exists()).toBe(true)
    expect(w.find('.ev-titulo').text()).toBe('Ainda não há clientes')
    expect(w.find('.ev-texto').text()).toBe('Cadastre o primeiro.')
    expect(w.find('.ev-acoes button').text()).toBe('Novo cliente')
    expect(w.findAll('.ev-sat').length).toBeGreaterThan(0)
  })

  it('versão compacta sem anéis e sem texto vazio', () => {
    const w = mount(EstadoVazio, { props: { titulo: 'Nada no período', compacto: true } })
    expect(w.classes()).toContain('ev-compacto')
    expect(w.find('.ev-anel').exists()).toBe(false)
    expect(w.find('.ev-texto').exists()).toBe(false)
    expect(w.find('.ev-acoes').exists()).toBe(false)
  })
})

describe('LinhaVazia', () => {
  it('ocupa todas as colunas da tabela e repassa título e ações', () => {
    const w = mount(
      { components: { LinhaVazia }, template: '<table><tbody><LinhaVazia :colunas="7" titulo="Nenhum pedido encontrado" compacto><template #acoes><button>Limpar busca</button></template></LinhaVazia></tbody></table>' },
    )
    const td = w.find('tr.linha-vazia td')
    expect(td.attributes('colspan')).toBe('7')
    expect(td.find('.ev-titulo').text()).toBe('Nenhum pedido encontrado')
    expect(td.find('.ev').classes()).toContain('ev-compacto')
    expect(td.find('.ev-acoes button').text()).toBe('Limpar busca')
  })
})
