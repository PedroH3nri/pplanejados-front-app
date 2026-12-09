import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import CadastrosMontadorView from './CadastrosMontadorView.vue'

vi.mock('../services/cadastros', async (original) => ({
  ...(await original()),
  listarCadastro: vi.fn(),
  salvarCadastro: vi.fn(),
  trocarFotoCadastro: vi.fn(),
  fotoCadastro: vi.fn(),
  obterValores: vi.fn(),
  salvarValores: vi.fn(),
  listarRegras: vi.fn(),
  listarPermissoes: vi.fn(),
}))
import { listarCadastro, obterValores, salvarCadastro, salvarValores } from '../services/cadastros'

enableAutoUnmount(afterEach)

const TEXTURAS = [
  { id: 'freijo', nome: 'Freijó', grupo: 'Madeirado', tipo: 'madeira', base: '#b98a5a', veio: '#976a3e', metal: false, adicional: 25, espessuras: [15, 18], ativo: true, tem_foto: false },
  { id: 'nogueira', nome: 'Nogueira', grupo: 'Madeirado', tipo: 'madeira', base: '#7a5538', veio: '', metal: false, adicional: null, espessuras: [18], ativo: false, tem_foto: false },
]
const VAL = { hora_marcenaria: 65, hora_instalacao: 80, usinagem_recorte: 35, frete: 180, margem_padrao: 35, margem_minima: 25, desconto_maximo: 8 }

async function montar(acoes) {
  setActivePinia(createPinia())
  useSessaoStore().usuario = { nome: 'Jean', perfil: 'marceneiro', acoes }
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/cadastros-montador', component: CadastrosMontadorView }] })
  await router.push('/cadastros-montador')
  const tela = mount(CadastrosMontadorView, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return tela
}

describe('CadastrosMontadorView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    listarCadastro.mockResolvedValue(TEXTURAS)
    obterValores.mockResolvedValue(VAL)
    salvarCadastro.mockImplementation(async (_, item) => item)
    salvarValores.mockResolvedValue(VAL)
  })

  it('lista texturas com linha, espessuras, adicional e situação', async () => {
    const tela = await montar(['usar_montador', 'editar_cadastros', 'ver_custos'])
    const texto = tela.text()
    expect(texto).toContain('Madeirado · veio')
    expect(texto).toContain('15, 18 mm')
    expect(texto).toContain('+25%')
    expect(texto).toContain('Fora de linha')
    expect(tela.find('.cad-leitura').exists()).toBe(false)
  })

  it('vendas só lê e não vê mão de obra e margem', async () => {
    const tela = await montar(['usar_montador'])
    expect(tela.find('.cad-leitura').text()).toContain('Somente leitura')
    expect(tela.findAll('button').some((b) => b.text() === 'Editar')).toBe(false)
    expect(tela.findAll('.seg button').map((b) => b.text())).not.toContain('Mão de obra e margem')
  })

  it('nova textura gera o id pelo nome e manda as espessuras como números', async () => {
    const tela = await montar(['usar_montador', 'editar_cadastros'])
    await tela.findAll('button').find((b) => b.text() === 'Nova textura').trigger('click')
    await flushPromises()
    const nome = document.querySelector('.janela input.in')
    nome.value = 'Louro Freijó'
    nome.dispatchEvent(new Event('input'))
    await flushPromises()
    ;[...document.querySelectorAll('.janela button')].find((b) => b.textContent === 'Salvar').click()
    await flushPromises()
    expect(salvarCadastro).toHaveBeenCalledWith('texturas', expect.objectContaining({ id: 'louro-freijo', nome: 'Louro Freijó', espessuras: [15, 18], veio: '' }))
    expect(salvarCadastro.mock.calls[0][1]).not.toHaveProperty('tem_foto')
  })

  it('puxador vai com os nomes de medida do contrato', async () => {
    listarCadastro.mockResolvedValue([{ id: 'alca-128', nome: 'Alça 128', forma: 'sobreposto', contorno: 'barra', comprimento: 150, altura: 12, projecao: 30, entre_furos: 128, profundidade: 0, inteiro: false, onde: 'centro', recuo: 40, preco: 22, unidade: 'un', codigo: 'PX-128', ativo: true, tem_foto: false }])
    const tela = await montar(['usar_montador', 'editar_cadastros'])
    await tela.findAll('.seg button').find((b) => b.text() === 'Modelos de puxador').trigger('click')
    await flushPromises()
    expect(tela.text()).toContain('128 entre furos, projeção 30')
    await tela.findAll('button').find((b) => b.text() === 'Editar').trigger('click')
    await flushPromises()
    ;[...document.querySelectorAll('.janela button')].find((b) => b.textContent === 'Salvar').click()
    await flushPromises()
    const enviado = salvarCadastro.mock.calls[0][1]
    expect(enviado).toMatchObject({ id: 'alca-128', C: 150, H: 12, Pj: 30, furos: 128, prof: 0 })
    expect(enviado).not.toHaveProperty('comprimento')
  })

  it('gerente edita mão de obra e margem', async () => {
    const tela = await montar(['usar_montador', 'editar_cadastros', 'ver_custos', 'editar_custos'])
    await tela.findAll('.seg button').find((b) => b.text() === 'Mão de obra e margem').trigger('click')
    await flushPromises()
    expect(tela.text()).toContain('até 8%')
    await tela.findAll('button').find((b) => b.text() === 'Editar').trigger('click')
    await flushPromises()
    ;[...document.querySelectorAll('.janela button')].find((b) => b.textContent === 'Salvar').click()
    await flushPromises()
    expect(salvarValores).toHaveBeenCalledWith(VAL)
  })

  it('marceneiro vê mão de obra e margem só para ler', async () => {
    const tela = await montar(['usar_montador', 'editar_cadastros', 'ver_custos'])
    await tela.findAll('.seg button').find((b) => b.text() === 'Mão de obra e margem').trigger('click')
    await flushPromises()
    expect(tela.find('.cad-leitura').text()).toContain('só o gerente')
    expect(tela.findAll('button').some((b) => b.text() === 'Editar')).toBe(false)
  })
})
