import { describe, expect, it } from 'vitest'
import { aplicarCadastros, emLinha, modeloPuxador, PEDRAS, PUXADORES_PADRAO, TEXTURAS_PADRAO } from './catalogo.js'
import { calcular, precoChapa } from './custo.js'

describe('catálogo vindo dos Cadastros do montador', () => {
  it('troca no lugar, mantém a textura padrão e guarda os fora de linha', () => {
    aplicarCadastros({
      texturas: [{ id: 'louro', nome: 'Louro', grupo: 'Madeirado', tipo: 'madeira', base: '#b98a5a', veio: '', metal: false, lamina: 'marcada', adicional: 50, ativo: true, espessuras: [18], tem_foto: false },
        { id: 'velha', nome: 'Velha', grupo: 'Unicolor', tipo: 'liso', base: '#eeeeee', veio: '', metal: false, adicional: null, ativo: false }],
      puxadores: [{ id: 'px', nome: 'Alça nova', forma: 'sobreposto', contorno: 'barra', C: 200, H: 12, Pj: 30, furos: 192, prof: 0, inteiro: false, onde: 'centro', recuo: 40, preco: 30, unidade: 'un', codigo: 'PX', ativo: true, tem_foto: true }],
      pedras: [{ id: 'carrara', nome: 'Mármore Carrara', espessuras: [20], preco_m2: 1500, recorte: 140, fornecedor: 'X', ativo: true }],
    })
    expect(TEXTURAS_PADRAO.map((t) => t.id)).toEqual(['padrao', 'louro', 'velha'])
    expect(emLinha(TEXTURAS_PADRAO).map((t) => t.id)).toEqual(['padrao', 'louro'])
    expect(TEXTURAS_PADRAO.map((t) => t.lamina)).toEqual([undefined, 'marcada', 'fina'])
    expect(modeloPuxador({ puxModelo: 'px' }).C).toBe(200)
    expect(PUXADORES_PADRAO[0]).not.toHaveProperty('tem_foto')
    expect(PEDRAS).toEqual([{ id: 'carrara', nome: 'Mármore Carrara', base: '#eeeeec', m2: 1500, recorte: 140, ativo: true }])
    expect(precoChapa({ mat: 'mdf', esp: 18, tex: 'louro' })).toBe(289 * 1.5)
    expect(precoChapa({ mat: 'mdf', esp: 18, tex: 'velha' })).toBeCloseTo(289 * 1.1)
  })

  it('lista vazia não apaga o catálogo', () => {
    const antes = TEXTURAS_PADRAO.length
    aplicarCadastros({ texturas: [], puxadores: undefined })
    expect(TEXTURAS_PADRAO.length).toBe(antes)
  })

  it('hora de instalação e recorte da empresa entram no custo', () => {
    const projeto = { versao_esquema: 1, nome: 'x', elementos: [] }
    const { linhas } = calcular(projeto, { parametros: { horaInstalacao: 99, valorHora: 10, instalacaoH: 2 } })
    expect(linhas.find((l) => l.nome === 'Instalação na obra')).toMatchObject({ qtd: 2, unit: 99 })
  })
})
