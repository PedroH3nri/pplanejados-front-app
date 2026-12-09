import { describe, expect, it } from 'vitest'
import { ajustarUltima, mensagemWhatsApp, condicao, diferenca, novaLinha, opcoesDeParcelas, restante, textoDaSoma, textoDaTaxa, trocarForma } from './proposta'

const pix = { id: 'p', nome: 'Pix', frase: 'no Pix', parcelas_max: 1, taxa: 0, dias: 0 }
const cartao = { id: 'c', nome: 'Cartão de crédito', frase: 'no cartão de crédito', parcelas_max: 12, taxa: 4.5, dias: 30 }

describe('proposta', () => {
  it('restante e ajuste na última fecham o total sem erro de centavos', () => {
    const linhas = [{ forma_id: 'p', valor: 1000.1, parcelas: 1 }, { forma_id: 'c', valor: 0, parcelas: 1 }]
    expect(restante(linhas, 1, 3000.3)).toBe(2000.2)
    expect(diferenca(linhas, 3000.3)).toBe(2000.2)
    expect(textoDaSoma(linhas, 3000.3)).toContain('Falta distribuir')
    expect(diferenca(ajustarUltima(linhas, 3000.3), 3000.3)).toBe(0)
    expect(textoDaSoma([{ valor: 10 }], 5)).toContain('Passou')
  })

  it('nova linha usa a próxima forma e o que falta; trocar forma prende as parcelas', () => {
    const linhas = novaLinha([{ forma_id: 'p', valor: 100, parcelas: 1 }], [pix, cartao], 300)
    expect(linhas[1]).toEqual({ forma_id: 'c', valor: 200, parcelas: 1 })
    expect(trocarForma({ forma_id: 'c', valor: 10, parcelas: 6 }, pix).parcelas).toBe(1)
  })

  it('condição, parcelas e taxa em texto', () => {
    const texto = condicao([{ forma_id: 'p', valor: 1000, parcelas: 1 }, { forma_id: 'c', valor: 500, parcelas: 5 }], [pix, cartao])
    expect(texto).toMatch(/^R\$ 1\.000,00 no Pix \+ R\$ 500,00 em 5x de R\$ 100,00 no cartão de crédito$/)
    expect(opcoesDeParcelas(cartao, 1200)[2].rotulo).toBe('3x de R$ 400,00')
    expect(textoDaTaxa(cartao, 1000)).toBe('Taxa de 4,5%: R$ 45,00 · cai na conta em 30 dias')
    expect(textoDaTaxa(pix, 1000)).toBe('')
  })

  it('mensagem do WhatsApp sem custo e com o primeiro nome', () => {
    const texto = mensagemWhatsApp({ cliente: 'Ana Paula Ribeiro', codigo: 'ORC-2026-001', versao: 2, total: 1500, condicaoTexto: 'R$ 1.500,00 no Pix', validade: '17/12', prazo: 35 })
    expect(texto).toContain('Olá, Ana!')
    expect(texto).toContain('ORC-2026-001 (versão 2)')
    expect(texto).toContain('Total: R$ 1.500,00.')
  })
})
