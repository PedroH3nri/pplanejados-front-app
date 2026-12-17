import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import MenuContexto from './MenuContexto.vue'

const montar = (fazer = vi.fn()) => mount(MenuContexto, { props: { x: 10, y: 10, acoes: [{ rotulo: 'Duplicar', atalho: 'Ctrl+D', fazer }] }, attachTo: document.body })

describe('menu do botão direito', () => {
  let w
  afterEach(() => w?.unmount())

  it('Esc fecha o menu e não chega ao montador', () => {
    w = montar()
    const depois = vi.fn()
    window.addEventListener('keydown', depois)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    window.removeEventListener('keydown', depois)
    expect(w.emitted('fechar')).toHaveLength(1)
    expect(depois).not.toHaveBeenCalled()
  })

  it('clique fora fecha sem fundo por cima; clique dentro executa a ação', async () => {
    const fazer = vi.fn()
    w = montar(fazer)
    expect(document.querySelector('.menu-fundo')).toBeNull()
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    expect(w.emitted('fechar')).toHaveLength(1)
    await w.find('[role="menuitem"]').trigger('click')
    expect(fazer).toHaveBeenCalled()
  })
})
