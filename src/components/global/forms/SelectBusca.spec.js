import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import SelectBusca from './SelectBusca.vue'

enableAutoUnmount(afterEach)

const OPCOES = [
  { valor: 'a', rotulo: 'Airton' },
  { valor: 'm', rotulo: 'Marcos' },
  { valor: 'j', rotulo: 'Juliana' },
]

describe('SelectBusca', () => {
  it('filtra pelo texto e escolhe com Enter', async () => {
    const w = mount(SelectBusca, {
      props: { id: 'vend', opcoes: OPCOES, modelValue: null, 'onUpdate:modelValue': (v) => w.setProps({ modelValue: v }) },
      attachTo: document.body,
    })
    await w.find('#vend').trigger('click')
    const lista = document.body.querySelector('.sel-lista')
    expect(lista.parentElement).toBe(document.body)
    const campo = lista.querySelector('input')
    campo.value = 'mar'
    campo.dispatchEvent(new Event('input'))
    await w.vm.$nextTick()
    expect([...lista.querySelectorAll('[role=option]')].map((o) => o.textContent.trim())).toEqual(['Marcos'])
    lista.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    await w.vm.$nextTick()
    expect(w.props('modelValue')).toBe('m')
    expect(w.find('#vend').text()).toBe('Marcos')
  })

  it('lista solta no body, colada embaixo do botão e acima de tudo', async () => {
    const w = mount(SelectBusca, { props: { id: 'pos', opcoes: OPCOES, modelValue: null }, attachTo: document.body })
    await w.find('#pos').trigger('click')
    const lista = document.body.querySelector('.sel-lista')
    expect(lista.classList.contains('sel-lista--solta')).toBe(true)
    expect(lista.style.top).not.toBe('')
  })

  it('clique dentro da lista solta não fecha; fora fecha', async () => {
    const w = mount(SelectBusca, { props: { id: 'fora', opcoes: OPCOES, modelValue: null }, attachTo: document.body })
    await w.find('#fora').trigger('click')
    document.body.querySelector('.sel-lista input').dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    await w.vm.$nextTick()
    expect(document.body.querySelector('.sel-lista')).not.toBeNull()
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    await w.vm.$nextTick()
    expect(document.body.querySelector('.sel-lista')).toBeNull()
  })
})
