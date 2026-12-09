import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { useAmbientesStore } from '../stores/ambientes.js'
import { useProjetoStore } from '../stores/projeto.js'
import PainelIa from './PainelIa.vue'

vi.mock('@/components/global/feedback/confirmar.js', () => ({ confirmar: vi.fn(async () => true) }))

const RESP = { precisa: ['Guarda-roupa'], precisa_outros: '', prioridade: 'guardar', preferencias: '' }
const GERADO = { projeto: {}, origem: 'ia', resumoIa: 'Roupeiro na parede A e estante ao lado.', motivos: ['Roupeiro no maior trecho fechado.'], avisos: [], respostas: RESP }

/** Responde as perguntas: marca a primeira opção e a prioridade "Guardar o máximo". */
async function responder(w) {
  await w.find('.pg__chip').trigger('click')
  await w.find('input[value="guardar"]').setValue(true)
  await w.find('form.pg').trigger('submit')
}

describe('chat do gerar com IA', () => {
  let a, p
  beforeEach(() => {
    setActivePinia(createPinia())
    p = useProjetoStore()
    p.entrarAmbiente()
    p.atualizarAmbiente({ nome: 'Quarto', tipo: 'quarto_casal' })
    a = useAmbientesStore()
    a.ia.configurada = true
    a.ia.restantes = 10
  })

  it('começa pelas perguntas do cômodo e gera com as respostas', async () => {
    a.gerarIa = vi.fn(async () => { a.ia.rodada++; a.gerado = GERADO })
    const w = mount(PainelIa)
    expect(w.find('#ia-texto').exists()).toBe(false)
    expect(w.text()).toContain('O que precisa ter neste cômodo?')
    await responder(w)
    await vi.waitFor(() => expect(a.chat.mensagens.length).toBe(2))
    const [respostas] = a.gerarIa.mock.calls[0]
    expect(respostas.prioridade).toBe('guardar')
    expect(respostas.precisa).toHaveLength(1)
    expect(a.chat.mensagens[0].texto).toContain('Prioridade: Guardar o máximo.')
    expect(w.text()).toContain('Roupeiro na parede A')
  })

  it('sem o que precisa ter ou sem prioridade, não gera', async () => {
    a.gerarIa = vi.fn()
    const w = mount(PainelIa)
    await w.find('form.pg').trigger('submit')
    expect(a.gerarIa).not.toHaveBeenCalled()
  })

  it('depois de gerar, a caixa vira ajuste com as mesmas respostas', async () => {
    a.gerado = GERADO
    a.gerarIa = vi.fn(async () => { a.ia.rodada++; a.gerado = { ...GERADO, resumoIa: 'Portas de giro.' } })
    const w = mount(PainelIa)
    expect(w.find('form.pg').exists()).toBe(false)
    await w.find('#ia-texto').setValue('troca as portas para giro')
    await w.find('#ia-texto').trigger('keydown', { key: 'Enter' })
    await vi.waitFor(() => expect(a.chat.mensagens.length).toBe(2))
    expect(a.gerarIa).toHaveBeenCalledWith(RESP, 'troca as portas para giro')
    expect(a.chat.mensagens[1].texto).toBe('Portas de giro.')
  })

  it('"Refazer perguntas" volta às perguntas', async () => {
    a.gerado = GERADO
    const w = mount(PainelIa)
    await w.find('[aria-label="Refazer perguntas"]').trigger('click')
    expect(w.find('form.pg').exists()).toBe(true)
    expect(w.find('#ia-texto').exists()).toBe(false)
  })

  it('mostra o andamento de cada móvel enquanto monta', async () => {
    a.ia.etapa = 'Montando os móveis'
    a.ia.moveis = [{ nome: 'Roupeiro', estado: 'pronto', elementos: 4 }, { nome: 'Estante', estado: 'corrigindo', elementos: 0 }]
    const w = mount(PainelIa)
    expect(w.text()).toContain('Arranjo pronto: 2 móveis')
    expect(w.text()).toContain('Roupeiro: conferido (4 elementos)')
    expect(w.text()).toContain('Estante: corrigindo')
  })

  it('quando cai nas regras, a resposta avisa', async () => {
    a.gerarIa = vi.fn(async () => { a.ia.rodada++; a.gerado = { ...GERADO, origem: 'regras', falhaIa: 'A IA não conseguiu desta vez.' } })
    const w = mount(PainelIa)
    await responder(w)
    await vi.waitFor(() => expect(a.chat.mensagens.length).toBe(2))
    expect(a.chat.mensagens[1].erro).toBe(true)
    expect(a.chat.mensagens[1].texto).toContain('gerador por regras')
  })
})
