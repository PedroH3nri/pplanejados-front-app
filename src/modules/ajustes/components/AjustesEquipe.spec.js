import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { unidade } from '@/services/medidas'
import { useAjustesStore } from '@/stores/ajustes'
import AjustesEquipe from './AjustesEquipe.vue'

const resposta = (corpo) => ({ ok: true, status: 200, headers: new Headers({ 'content-type': 'application/json' }), json: async () => corpo, text: async () => JSON.stringify(corpo) })

describe('AjustesEquipe', () => {
  beforeEach(() => setActivePinia(createPinia()))
  afterEach(() => {
    vi.unstubAllGlobals()
    unidade.value = 'mm'
  })

  it('troca a unidade para cm e salva', async () => {
    const fetch = vi.fn(async (_, pedido) => resposta(JSON.parse(pedido.body)))
    vi.stubGlobal('fetch', fetch)
    const w = mount(AjustesEquipe, { attachTo: document.body })
    const cm = w.findAll('.seg button')[1]
    await cm.trigger('click')
    await flushPromises()
    const [url, pedido] = fetch.mock.calls[0]
    expect(String(url)).toContain('/api/empresa/ajustes')
    expect(JSON.parse(pedido.body)).toMatchObject({ unidade_medida: 'cm', lembrete_agenda_min: 60 })
    expect(useAjustesStore().dados.unidade_medida).toBe('cm')
    expect(unidade.value).toBe('cm')
    w.unmount()
  })

  it('salva o canal da gaveta dentro da faixa', async () => {
    const fetch = vi.fn(async (_, pedido) => resposta(JSON.parse(pedido.body)))
    vi.stubGlobal('fetch', fetch)
    const w = mount(AjustesEquipe, { attachTo: document.body })
    const [fundo, altura] = w.findAll('.linha-canal input')
    await fundo.setValue('15')
    await fundo.trigger('change')
    await flushPromises()
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toMatchObject({ canal_gaveta_prof: 10, canal_gaveta_alt: 10 })
    await altura.setValue('12')
    await altura.trigger('change')
    await flushPromises()
    expect(useAjustesStore().dados).toMatchObject({ canal_gaveta_prof: 10, canal_gaveta_alt: 12 })
    w.unmount()
  })
})
