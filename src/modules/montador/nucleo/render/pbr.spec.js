import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { CONJUNTOS, conjuntoDaTextura, corTingida, uvEmMm } from './pbr.js'

const LISTA = [
  { id: 'padrao', tipo: 'liso', metal: false },
  { id: 'freijo', tipo: 'madeira', metal: false, lamina: 'fina' },
  { id: 'nogueira', tipo: 'madeira', metal: false, lamina: 'marcada' },
  { id: 'teca', tipo: 'madeira', metal: false },
  { id: 'concreto', tipo: 'concreto', metal: false },
  { id: 'aco-preto', tipo: 'liso', metal: true },
]

describe('render com mapas PBR', () => {
  it('cada madeira usa a lâmina do cadastro (fina por padrão); lisa só ganha relevo; metal e outros ficam como estão', () => {
    expect(conjuntoDaTextura('freijo', LISTA)).toBe('fina')
    expect(conjuntoDaTextura('nogueira', LISTA)).toBe('marcada')
    expect(conjuntoDaTextura('teca', LISTA)).toBe('fina')
    expect(conjuntoDaTextura(undefined, LISTA)).toBe('liso')
    expect(conjuntoDaTextura('concreto', LISTA)).toBeNull()
    expect(conjuntoDaTextura('aco-preto', LISTA)).toBeNull()
  })

  it('a cor do catálogo tinge o mapa: cor = catálogo / média do mapa', () => {
    const media = CONJUNTOS.fina.media
    const c = corTingida('#b98a5a', media)
    const alvo = new THREE.Color('#b98a5a'), m = new THREE.Color().setRGB(...media, THREE.SRGBColorSpace)
    expect(c.r * m.r).toBeCloseTo(alvo.r, 5)
    expect(c.b * m.b).toBeCloseTo(alvo.b, 5)
  })

  it('o UV fica em milímetros reais, com o veio subindo na porta em pé', () => {
    const porta = uvEmMm(new THREE.BoxGeometry(600, 2000, 18), 1000, 'u')
    const uv = porta.attributes.uv, nor = porta.attributes.normal
    const frente = [...Array(uv.count).keys()].filter((i) => nor.getZ(i) > 0.9)
    const us = frente.map((i) => uv.getX(i)), vs = frente.map((i) => uv.getY(i))
    // grão no eixo u do mapa: na frente da porta, u percorre a altura (2 m = 2 repetições) e v a largura (0,6)
    expect(Math.max(...us) - Math.min(...us)).toBeCloseTo(2, 5)
    expect(Math.max(...vs) - Math.min(...vs)).toBeCloseTo(0.6, 5)
  })
})
