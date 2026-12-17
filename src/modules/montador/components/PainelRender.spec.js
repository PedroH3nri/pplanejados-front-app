import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import PainelRender from './PainelRender.vue'

vi.mock('@/modules/orcamentos/services/orcamentos', () => ({ salvarMovel: vi.fn(), guardarFotoDaObra: vi.fn(), salvarPlantaDoComodo: vi.fn(), guardarRender: vi.fn(), removerRender: vi.fn(), rendersDoMovel: vi.fn() }))

globalThis.ResizeObserver ??= class { observe() {} disconnect() {} unobserve() {} }

/** Painel do render com um estúdio de mentira na fase dada. */
function montar(fase) {
  setActivePinia(createPinia())
  const estudio = { parar: vi.fn(), renderizar: vi.fn(), irPara: vi.fn(), definirLuz: vi.fn(), alturaDosOlhos: vi.fn(), vistaAtual: () => ({ pos: [0, 0, 0], alvo: [0, 0, 1] }), miniDaVista: () => '' }
  const w = mount(PainelRender, { global: { provide: { estudio: ref(estudio), estadoRender: ref({ fase, amostras: 0, alvo: 48, ms: 0 }) } } })
  return { w, estudio }
}

describe('painel do render', () => {
  it('durante o render só o Parar (vermelho) interrompe: vistas e luz ficam travadas', async () => {
    const { w, estudio } = montar('renderizando')
    const parar = w.find('.rd__parar')
    expect(parar.text()).toBe('Parar')
    expect(w.findAll('fieldset').every((f) => f.attributes('disabled') !== undefined)).toBe(true)
    await parar.trigger('click')
    expect(estudio.parar).toHaveBeenCalledTimes(1)
  })

  it('fora do render o botão é o azul de Renderizar e tudo fica liberado', () => {
    const { w } = montar('previa')
    expect(w.find('.rd__parar').exists()).toBe(false)
    expect(w.findAll('fieldset').every((f) => f.attributes('disabled') === undefined)).toBe(true)
  })
})
