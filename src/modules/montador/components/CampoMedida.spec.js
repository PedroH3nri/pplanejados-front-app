import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { definirUnidade } from '@/services/medidas'
import CampoMedida from './CampoMedida.vue'

describe('CampoMedida', () => {
  afterEach(() => definirUnidade('mm'))

  it('em cm mostra dividido por 10 e devolve mm', async () => {
    definirUnidade('cm')
    const w = mount(CampoMedida, { props: { rotulo: 'Largura', modelValue: 1205 } })
    const input = w.find('input')
    expect(input.element.value).toBe('120.5')
    expect(w.text()).toContain('cm')
    await input.setValue('90')
    await input.trigger('change')
    expect(w.emitted('update:modelValue')[0]).toEqual([900])
  })
})
