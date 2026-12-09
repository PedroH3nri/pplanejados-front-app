import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import FormasPagamentoCartao from './FormasPagamentoCartao.vue'

vi.mock('../services/formasPagamento', () => ({ listarFormas: vi.fn(), atualizarForma: vi.fn(), criarForma: vi.fn(), removerForma: vi.fn() }))
vi.mock('@/components/global/feedback/confirmar', () => ({ confirmar: vi.fn() }))
import { confirmar } from '@/components/global/feedback/confirmar'
import { atualizarForma, criarForma, listarFormas, removerForma } from '../services/formasPagamento'

const pix = { id: 'p', nome: 'Pix', frase: 'no Pix', ativa: true, parcelas_max: 1, taxa: 0, dias: 0 }
const cheque = { id: 'ch', nome: 'Cheque', frase: 'em cheque', ativa: false, parcelas_max: 6, taxa: 0, dias: 0 }

beforeEach(() => {
  vi.clearAllMocks()
  setActivePinia(createPinia())
  listarFormas.mockResolvedValue([pix, cheque])
})

describe('FormasPagamentoCartao', () => {
  it('lista todas as formas e grava ligar, nome e dias', async () => {
    atualizarForma.mockImplementation(async (id, campos) => ({ ...(id === 'p' ? pix : cheque), ...campos }))
    const w = mount(FormasPagamentoCartao)
    await flushPromises()
    expect(listarFormas).toHaveBeenCalledWith(true)
    const linhas = w.findAll('tbody tr')
    expect(linhas).toHaveLength(2)
    await linhas[1].find('input[type="checkbox"]').setValue(true)
    await flushPromises()
    expect(atualizarForma).toHaveBeenCalledWith('ch', { ativa: true })
    expect(linhas[1].text()).toContain('Sim')
    await linhas[0].find('input[aria-label="Nome da forma"]').setValue('Pix (QR)')
    expect(atualizarForma).toHaveBeenCalledWith('p', { nome: 'Pix (QR)' })
    await linhas[0].find('input[aria-label="Dias até cair na conta"]').setValue('2')
    expect(atualizarForma).toHaveBeenCalledWith('p', { dias: 2 })
  })

  it('erro do back recarrega a lista; nova forma entra no fim', async () => {
    atualizarForma.mockRejectedValue(new Error('Deixe pelo menos uma forma ativa.'))
    criarForma.mockResolvedValue({ ...cheque, id: 'n', nome: 'Nova forma 1' })
    const w = mount(FormasPagamentoCartao)
    await flushPromises()
    await w.findAll('tbody tr')[0].find('input[type="checkbox"]').setValue(false)
    await flushPromises()
    expect(listarFormas).toHaveBeenCalledTimes(2)
    await w.find('button.btn.bg').trigger('click')
    await flushPromises()
    expect(criarForma).toHaveBeenCalledWith({ nome: 'Nova forma 1' })
    expect(w.findAll('tbody tr')).toHaveLength(3)
  })
  it('remove a forma só depois de confirmar', async () => {
    removerForma.mockResolvedValue(null)
    const w = mount(FormasPagamentoCartao)
    await flushPromises()
    confirmar.mockResolvedValue(false)
    await w.find('button[aria-label="Remover Cheque"]').trigger('click')
    await flushPromises()
    expect(removerForma).not.toHaveBeenCalled()
    confirmar.mockResolvedValue(true)
    await w.find('button[aria-label="Remover Cheque"]').trigger('click')
    await flushPromises()
    expect(confirmar).toHaveBeenLastCalledWith(expect.objectContaining({ titulo: 'Remover Cheque?', perigo: true }))
    expect(removerForma).toHaveBeenCalledWith('ch')
    expect(w.findAll('tbody tr')).toHaveLength(1)
  })
})
