import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { useProjetoStore } from '../stores/projeto.js'
import PedidoMotor from './PedidoMotor.vue'

describe('pedido livre do quarto de casal', () => {
  let p
  beforeEach(() => {
    setActivePinia(createPinia())
    p = useProjetoStore()
    p.atualizarAmbiente({ tipo: 'quarto_casal' })
  })

  it('lê o texto, mostra os itens e o que não entendeu', async () => {
    const w = mount(PedidoMotor)
    await w.find('textarea').setValue('Cama king, poltrona perto da janela e um suporte para a bicicleta')
    await w.findAll('button').find((b) => b.text() === 'Entender o pedido').trigger('click')
    expect(p.ambiente.pedido.itens).toEqual({ cama: 'obrigatoria', poltrona: 'obrigatoria' })
    expect(p.ambiente.pedido.cama).toBe('king')
    expect(w.text()).toContain('Poltrona de leitura')
    expect(w.text()).toContain('Novo no motor')
    expect(w.find('.ped__duvida').text()).toContain('um suporte para a bicicleta')
  })

  it('muda a prioridade e tira o item', async () => {
    p.atualizarAmbiente({ pedido: { texto: 'poltrona', itens: { poltrona: 'obrigatoria' } } })
    const w = mount(PedidoMotor)
    await w.findAll('button').find((b) => b.text() === 'Se couber').trigger('click')
    expect(p.ambiente.pedido.itens.poltrona).toBe('se_couber')
    await w.find('button[aria-label="Tirar Poltrona de leitura do pedido"]').trigger('click')
    expect(p.ambiente.pedido.itens).toEqual({})
  })
})
