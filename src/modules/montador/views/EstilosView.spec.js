import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { ESTILOS_PADRAO } from '../nucleo/gerador/index.js'
import EstilosView from './EstilosView.vue'

vi.mock('../services/ambientes.js', async (original) => ({ ...(await original()), listarEstilos: vi.fn(), salvarEstilo: vi.fn() }))
vi.mock('../services/cadastros.js', async (original) => ({ ...(await original()), listarCadastro: vi.fn() }))
import { listarEstilos, salvarEstilo } from '../services/ambientes.js'
import { listarCadastro } from '../services/cadastros.js'

enableAutoUnmount(afterEach)

const botaoDaJanela = (t) => [...document.querySelectorAll('.janela button')].find((b) => b.textContent.trim() === t)

async function montar(acoes, url = '/estilos') {
  setActivePinia(createPinia())
  useSessaoStore().usuario = { nome: 'Ivo', perfil: 'marceneiro', acoes }
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/estilos', component: EstilosView }] })
  await router.push(url)
  const tela = mount(EstilosView, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return tela
}

describe('Estilos', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    listarEstilos.mockResolvedValue(ESTILOS_PADRAO)
    listarCadastro.mockRejectedValue(new Error('sem rede'))
  })

  it('mostra os estilos com texturas, puxador e personalidade; só leitura sem permissão', async () => {
    const tela = await montar(['usar_montador'])
    const cartoes = tela.findAll('.est-cartao')
    expect(cartoes).toHaveLength(ESTILOS_PADRAO.length)
    expect(cartoes[1].text()).toContain('Grafite')
    expect(cartoes[1].text()).toContain('Alça barra 160')
    expect(cartoes[1].text()).toContain('metalon aparente')
    expect(tela.text()).toContain('Somente leitura')
    expect(tela.findAll('button').some((b) => b.text() === 'Novo estilo')).toBe(false)
  })

  it('novo estilo pelo ?novo=1: id vem do nome, sem acento e único', async () => {
    salvarEstilo.mockImplementation(async (e) => e)
    const tela = await montar(['usar_montador', 'editar_cadastros'], '/estilos?novo=1')
    const nome = document.querySelector('#es-nome')
    nome.value = 'Rústico Palhinha'
    nome.dispatchEvent(new Event('input'))
    botaoDaJanela('Palhinha nas frentes').click()
    await flushPromises()
    botaoDaJanela('Salvar estilo').click()
    await flushPromises()
    expect(salvarEstilo).toHaveBeenCalledWith(expect.objectContaining({ id: 'rustico-palhinha', nome: 'Rústico Palhinha', personalidade: 'palhinha' }))
    expect(tela.text()).toContain('Rústico Palhinha salvo')
  })

  it('duplicar começa do estilo com "(cópia)" e id novo', async () => {
    salvarEstilo.mockImplementation(async (e) => e)
    const tela = await montar(['usar_montador', 'editar_cadastros'])
    await tela.findAll('button').filter((b) => b.text() === 'Duplicar')[0].trigger('click')
    await flushPromises()
    expect(document.querySelector('#es-nome').value).toBe('Claro monocromático (cópia)')
    botaoDaJanela('Salvar estilo').click()
    await flushPromises()
    expect(salvarEstilo.mock.calls[0][0]).toMatchObject({ id: 'claro-monocromatico-copia', frente: 'carvalho-claro' })
  })

  it('contexto para a IA: aparece no cartão, salva aparado e recusa < >', async () => {
    listarEstilos.mockResolvedValue([{ ...ESTILOS_PADRAO[0], contexto: 'Casa leve e clara.' }, ESTILOS_PADRAO[1]])
    salvarEstilo.mockImplementation(async (e) => e)
    const tela = await montar(['usar_montador', 'editar_cadastros'], '/estilos?novo=1')
    expect(tela.findAll('.est-contexto')[0].text()).toContain('Casa leve e clara.')
    expect(tela.findAll('.est-contexto')[1].text()).toContain('Sem contexto')
    const nome = document.querySelector('#es-nome')
    nome.value = 'Rústico'
    nome.dispatchEvent(new Event('input'))
    const contexto = document.querySelector('#es-contexto')
    contexto.value = '<b>freijó</b>'
    contexto.dispatchEvent(new Event('input'))
    botaoDaJanela('Salvar estilo').click()
    await flushPromises()
    expect(salvarEstilo).not.toHaveBeenCalled()
    expect(document.querySelector('.janela [role="alert"]').textContent).toContain('< ou >')
    botaoDaJanela('Usar texto de exemplo').click()
    await flushPromises()
    expect(document.querySelector('#es-contexto').value).toContain('Ponto de personalidade')
    contexto.value = '  Freijó e palhinha.\nSem metal.  '
    contexto.dispatchEvent(new Event('input'))
    botaoDaJanela('Salvar estilo').click()
    await flushPromises()
    expect(salvarEstilo).toHaveBeenCalledWith(expect.objectContaining({ contexto: 'Freijó e palhinha.\nSem metal.' }))
  })
})
