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
    await w.find('input').setValue('mar')
    expect(w.findAll('[role=option]').map((o) => o.text())).toEqual(['Marcos'])
    await w.find('.sel-lista').trigger('keydown', { key: 'Enter' })
    expect(w.props('modelValue')).toBe('m')
    expect(w.find('#vend').text()).toBe('Marcos')
  })
})
