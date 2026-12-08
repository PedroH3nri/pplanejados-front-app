import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import Paginacao from './Paginacao.vue'

enableAutoUnmount(afterEach)

describe('Paginacao', () => {
  it('pagina de 10 em 10', async () => {
    const w = mount(Paginacao, { props: { total: 237, pagina: 0 } })
    expect(w.text()).toContain('1–10 de 237')
    expect(w.text()).toContain('Página 1 de 24')
    await w.findAll('button')[1].trigger('click')
    expect(w.emitted('update:pagina').at(-1)).toEqual([1])
  })

  it('trava os botões nas pontas', () => {
    const w = mount(Paginacao, { props: { total: 5, pagina: 0 } })
    expect(w.findAll('button').every((b) => b.attributes('disabled') !== undefined)).toBe(true)
  })
})
