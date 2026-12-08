import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import JanelaConfirmar from './JanelaConfirmar.vue'
import { confirmar } from './confirmar'

enableAutoUnmount(afterEach)

const botao = (texto) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === texto)

describe('JanelaConfirmar', () => {
  it('resolve true ao confirmar e false ao cancelar', async () => {
    mount(JanelaConfirmar, { attachTo: document.body })
    const sim = confirmar({ titulo: 'Remover cliente?', botao: 'Remover', perigo: true })
    await flushPromises()
    expect(document.querySelector('[role=alertdialog]').textContent).toContain('Remover cliente?')
    botao('Remover').click()
    expect(await sim).toBe(true)
    const nao = confirmar({ titulo: 'Aprovar orçamento?' })
    await flushPromises()
    botao('Cancelar').click()
    expect(await nao).toBe(false)
  })
})
