import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { usePlantaStore } from './planta.js'
import { anguloInterno, paredes } from '../nucleo/planta.js'

const AMB = { L: 3600, P: 2800, A: 2700 }

describe('editor da planta do cômodo', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('abre com o retângulo das medidas do ambiente', () => {
    const pl = usePlantaStore()
    pl.abrir(null, AMB)
    expect(pl.planta.cantos).toEqual([[0, 0], [3600, 0], [3600, 2800], [0, 2800]])
    expect(pl.planta.pe_direito).toBe(2700)
    expect(pl.erro).toBeNull()
  })

  it('muda comprimento e ângulo, e desfaz e refaz', () => {
    const pl = usePlantaStore()
    pl.abrir(null, AMB)
    pl.comprimento(0, 4000)
    expect(paredes(pl.planta.cantos)[2].comprimento).toBe(4000)
    pl.angulo(1, 100)
    expect(Math.round(anguloInterno(pl.planta.cantos, 1))).toBe(100)
    pl.angulo(3, 100)
    expect(pl.passado).toHaveLength(2)
    pl.desfazer()
    expect(Math.round(anguloInterno(pl.planta.cantos, 1))).toBe(90)
    pl.refazer()
    expect(Math.round(anguloInterno(pl.planta.cantos, 1))).toBe(100)
  })

  it('ignora comprimento zerado e ângulo fora de 10° a 350°', () => {
    const pl = usePlantaStore()
    pl.abrir(null, AMB)
    const antes = pl.planta.cantos
    pl.comprimento(0, 0)
    pl.angulo(1, 5)
    expect(pl.planta.cantos).toEqual(antes)
    expect(pl.passado).toHaveLength(0)
  })

  it('desenho à mão fecha no primeiro ponto, no sentido horário', () => {
    const pl = usePlantaStore()
    pl.abrir(null, AMB)
    pl.redesenhar()
    for (const p of [[0, 0], [0, 3010], [4020, 3000], [4000, 0], [60, 40]]) pl.cliqueDesenho(p)
    expect(pl.desenhando).toBe(false)
    expect(pl.planta.cantos).toEqual([[4000, 0], [4000, 3000], [0, 3000], [0, 0]])
    expect(pl.erro).toBeNull()
  })

  it('põe porta, pilar, ponto e viga e tira o item selecionado', () => {
    const pl = usePlantaStore()
    pl.abrir(null, AMB)
    pl.adicionarNaParede('porta', 2)
    expect(pl.item).toMatchObject({ tipo: 'porta', parede: 2, largura: 800, x: 1400 })
    pl.mudarItem({ lado: 'dir' })
    expect(pl.item.lado).toBe('dir')
    pl.adicionarNaParede('pilar', 0)
    expect(pl.planta.pilares[0]).toMatchObject({ x: 3300, largura: 300 })
    pl.irPara('paredes')
    pl.escolherPonto('tomada')
    pl.colocarPonto(704, 297)
    expect(pl.planta.pontos[0]).toMatchObject({ tipo: 'tomada', parede: 0, x: 700, y: 300 })
    pl.adicionarDetalhe('viga')
    expect(pl.item).toMatchObject({ tipo: 'viga', altura: 250, largura: 1000 })
    pl.removerItem()
    expect(pl.planta.detalhes).toEqual([])
    expect(pl.erro).toBeNull()
  })

  it('aponta item que passou do fim da parede e altura de teto por canto', () => {
    const pl = usePlantaStore()
    pl.abrir(null, AMB)
    pl.adicionarNaParede('janela', 0)
    pl.mudarItem({ x: 3000 })
    expect(pl.erro).toMatch('passa do fim')
    pl.mudarItem({ x: 1000 })
    pl.alturaCanto(1, 2400)
    expect(pl.planta.alturas).toEqual({ 1: 2400 })
  })

  it('Esc cancela só a parede em andamento: a parede feita fica e o desenho continua do último ponto', () => {
    const pl = usePlantaStore()
    pl.abrir(null, AMB)
    pl.cliqueDesenho([0, 0])
    pl.cliqueDesenho([12000, 0])
    pl.cancelarParede()
    expect(pl.pausado).toBe(true)
    expect(pl.rascunho).toEqual([[0, 0], [12000, 0]])
    pl.cliqueDesenho([5000, 5000])
    expect(pl.rascunho).toEqual([[0, 0], [12000, 0]])
    pl.cliqueDesenho([12020, 30])
    expect(pl.pausado).toBe(false)
    for (const p of [[12000, 9000], [0, 9000]]) pl.cliqueDesenho(p)
    pl.cancelarParede()
    pl.cliqueDesenho([10, 10])
    expect(pl.desenhando).toBe(false)
    expect(pl.planta.cantos).toEqual([[0, 0], [12000, 0], [12000, 9000], [0, 9000]])
  })

  it('clicar seguindo a mesma direção estica a parede em vez de criar outra', () => {
    const pl = usePlantaStore()
    pl.abrir(null, AMB)
    for (const p of [[0, 0], [7000, 0], [13000, 0], [20000, 0], [20000, 9000]]) pl.cliqueDesenho(p)
    expect(pl.rascunho).toEqual([[0, 0], [20000, 0], [20000, 9000]])
  })

  it('Esc com um só ponto apaga o ponto', () => {
    const pl = usePlantaStore()
    pl.abrir(null, AMB)
    pl.cliqueDesenho([0, 0])
    pl.cancelarParede()
    expect(pl.rascunho).toEqual([])
    expect(pl.pausado).toBe(false)
  })

  it('planta nova começa no desenho à mão; Ctrl+Z tira o último ponto e não dá para desistir', () => {
    const pl = usePlantaStore()
    pl.abrir(null, AMB)
    expect(pl.desenhando).toBe(true)
    expect(pl.nova).toBe(true)
    pl.cliqueDesenho([0, 0])
    pl.cliqueDesenho([3000, 20])
    pl.cliqueDesenho([3000, 2000])
    expect(pl.rascunho).toEqual([[0, 0], [3000, 0], [3000, 2000]])
    pl.voltarPonto()
    expect(pl.rascunho).toEqual([[0, 0], [3000, 0]])
    pl.pararDesenho()
    expect(pl.desenhando).toBe(true)
    for (const p of [[3000, 2500], [0, 2500], [0, 0]]) pl.cliqueDesenho(p)
    expect(pl.desenhando).toBe(false)
    expect(pl.nova).toBe(false)
    expect(pl.planta.cantos).toEqual([[0, 0], [3000, 0], [3000, 2500], [0, 2500]])
  })

  it('redesenhar uma planta que já existe pode ser desistido e mantém a planta', () => {
    const pl = usePlantaStore()
    pl.abrir({ cantos: [[0, 0], [3600, 0], [3600, 2800], [0, 2800]] }, AMB)
    expect(pl.desenhando).toBe(false)
    pl.redesenhar()
    pl.cliqueDesenho([0, 0])
    pl.pararDesenho()
    expect(pl.desenhando).toBe(false)
    expect(pl.planta.cantos).toHaveLength(4)
  })

  it('arrastar a alça do canto gira a parede seguinte, com ímã em 45° e um passo só para desfazer', () => {
    const pl = usePlantaStore()
    pl.abrir(null, AMB)
    pl.comecarArraste()
    pl.arrastarAngulo(1, [3600 + 1000, 2800])
    expect(Math.round(anguloInterno(pl.planta.cantos, 1))).toBe(110)
    pl.arrastarAngulo(1, [3600 + 1150, 2800])
    expect(Math.round(anguloInterno(pl.planta.cantos, 1))).toBe(112)
    pl.arrastarAngulo(1, [3600 + 50, 2800])
    expect(Math.round(anguloInterno(pl.planta.cantos, 1))).toBe(90)
    pl.arrastarAngulo(1, [3600 + 50, 2800], false)
    expect(Math.round(anguloInterno(pl.planta.cantos, 1))).toBe(91)
    expect(pl.passado).toHaveLength(1)
    pl.desfazer()
    expect(pl.planta.cantos).toEqual([[0, 0], [3600, 0], [3600, 2800], [0, 2800]])
  })

  it('pilar solto da paleta vai para a parede mais perto; arrastar muda de parede', () => {
    const pl = usePlantaStore()
    pl.abrir(null, AMB)
    expect(pl.soltarNovo('pilar', [2000, 5000])).toBe(false)
    expect(pl.soltarNovo('pilar', [2000, 120])).toBe(true)
    expect(pl.planta.pilares[0]).toMatchObject({ parede: 0, x: 1850, largura: 300 })
    expect(pl.passado).toHaveLength(1)
    pl.comecarArraste()
    pl.arrastarItem('pilar', pl.planta.pilares[0].id, [3500, 1000])
    expect(pl.planta.pilares[0]).toMatchObject({ parede: 1, x: 850 })
    pl.arrastarItem('pilar', pl.planta.pilares[0].id, [3590, 2700])
    expect(pl.planta.pilares[0]).toMatchObject({ parede: 1, x: 2500 })
    expect(pl.erro).toBeNull()
  })
})

