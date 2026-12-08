import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { formatarReais, lerPercentual, valorDosDigitos } from './dinheiro'
import CampoDinheiro from './CampoDinheiro.vue'
import CampoPercentual from './CampoPercentual.vue'

describe('dinheiro', () => {
  it('digita da direita: cada número entra pelos centavos', () => {
    expect(valorDosDigitos('1500000')).toBe(15000)
    expect(formatarReais(valorDosDigitos('R$ 13.500,005'))).toBe('135.000,05')
    expect(valorDosDigitos('')).toBe(0)
  })

  it('percentual livre com teto e uma casa', () => {
    expect(lerPercentual('7,25', 10)).toEqual({ valor: 7.3, passou: false })
    expect(lerPercentual('12', 10)).toEqual({ valor: 10, passou: true })
    expect(lerPercentual('abc')).toEqual({ valor: 0, passou: false })
  })

  it('CampoDinheiro devolve o número e mostra formatado', async () => {
    const w = mount(CampoDinheiro, { props: { modelValue: 0, 'onUpdate:modelValue': (v) => w.setProps({ modelValue: v }) } })
    await w.find('input').setValue('1500000')
    expect(w.props('modelValue')).toBe(15000)
    expect(w.find('input').element.value).toBe('15.000,00')
  })

  it('CampoPercentual avisa quando passa do teto', async () => {
    const w = mount(CampoPercentual, {
      props: { modelValue: 0, maximo: 10, avisoTeto: 'A indicação vai até 10%.', 'onUpdate:modelValue': (v) => w.setProps({ modelValue: v }) },
    })
    await w.find('input').setValue('15')
    expect(w.props('modelValue')).toBe(10)
    expect(w.text()).toContain('A indicação vai até 10%.')
  })
})
