import { describe, expect, it } from 'vitest'
import { caixasAparelho, NOMES_APARELHOS } from '../aparelhos.js'
import { MODELOS } from './modelos.js'
import { buscarItens, elDaVariante, itemDoElemento, ITENS, posicaoNoApoio, Y_PAREDE } from './catalogo.js'

/** Campos aceitos pelo contrato do item da casa no back (Aparelho em dtos/projeto.py, pelos apelidos). */
const CAMPOS_DO_BACK = new Set(['A', 'L', 'P', 'acab', 'acessorios', 'ap', 'bloco', 'bocas', 'chaise', 'chaiseL', 'chamine', 'chuveiroX', 'cols', 'comp', 'cone', 'couro', 'cupula', 'div', 'domo', 'duto', 'escuro', 'formato', 'fundo', 'gourmet', 'grupo', 'id', 'juntas', 'ladoVidro', 'lanterna', 'led', 'metal', 'modelo', 'modo', 'moldura', 'movel', 'nicho', 'nome', 'pedra', 'pedraP', 'porta', 'profAss', 'raio', 'redonda', 'rev', 'ripaL', 'ripaV', 'rot', 'rows', 'tipo', 'torneiraParede', 'vazias', 'x', 'y', 'z'])
const soltos = ITENS.filter((it) => it.apoio !== 'tampo')

describe('catálogo da biblioteca de itens', () => {
  it('cada item do sistema tem lugar na biblioteca', () => {
    const noCatalogo = new Set(ITENS.flatMap((it) => it.variantes.map((v) => v.el.ap)))
    expect(Object.keys(NOMES_APARELHOS).filter((ap) => !noCatalogo.has(ap))).toEqual([])
  })

  it.each(soltos.flatMap((it) => it.variantes.map((v) => [it.id, v.id, it, v])))('%s / %s tem modelo, caixa oficial e só campos do contrato', (_, __, it, v) => {
    const el = elDaVariante(it, v.id)
    expect(MODELOS[el.ap], el.ap).toBeTruthy()
    expect(caixasAparelho({ tipo: 'aparelho', ...el }).length).toBeGreaterThan(0)
    expect(Object.keys(el).filter((k) => !CAMPOS_DO_BACK.has(k))).toEqual([])
    expect(['piso', 'bancada', 'parede', 'teto']).toContain(it.apoio)
  })

  it('cooktop vem com o recorte do tampo, não como item solto', () => {
    const ck = ITENS.find((it) => it.id === 'cooktop')
    expect(ck.apoio).toBe('tampo')
    expect(ck.variantes.map((v) => v.tampo)).toEqual([{ cooktop: 4, inducao: false }, { cooktop: 5, inducao: false }, { cooktop: 4, inducao: true }])
  })

  it('busca ignora acento e maiúscula, e filtra por categoria', () => {
    expect(buscarItens('FOGAO').map((i) => i.id)).toEqual(expect.arrayContaining(['fogao', 'cooktop']))
    expect(buscarItens('indução').map((i) => i.id)).toEqual(['cooktop'])
    expect(buscarItens('', 'luz').every((i) => i.cat === 'luz')).toBe(true)
    expect(buscarItens('xyzw')).toEqual([])
  })

  it('acabamento padrão: inox nos eletros, branco na lavadora, preto fosco no metal', () => {
    const por = (id) => ITENS.find((i) => i.id === id)
    expect(elDaVariante(por('geladeira')).acab).toBe('inox')
    expect(elDaVariante(por('lavadora')).acab).toBe('branco')
    expect(elDaVariante(por('pendente'), 'globo').acab).toBe('preto-fosco')
    expect(elDaVariante(por('tv')).acab).toBeUndefined()
  })

  it('posição pelo apoio: piso, parede, teto e em cima do tampo', () => {
    const it = (apoio) => ({ apoio })
    const el = { ap: 'forno', L: 600, A: 600, P: 560 }
    expect(posicaoNoApoio(it('piso'), el, { ponto: [1300, 0, 900] })).toEqual({ x: 1000, y: 0, z: 620 })
    expect(posicaoNoApoio(it('parede'), el, { xLivre: 50 })).toEqual({ x: 50, y: Y_PAREDE.forno, z: 0 })
    expect(posicaoNoApoio(it('teto'), { ap: 'pendente', L: 300, A: 900, P: 300 }, { peDireito: 2600, ponto: [1000, 0, 1000] })).toEqual({ x: 850, y: 1700, z: 850 })
    const tampo = { x: 1000, y: 880, z: 0, L: 1800, P: 600, e: 20 }
    expect(posicaoNoApoio(it('bancada'), { ap: 'cafeteira', L: 300, A: 400, P: 400 }, { tampo })).toEqual({ x: 1750, y: 900, z: 100 })
    expect(posicaoNoApoio(it('bancada'), { ap: 'cafeteira', L: 300, A: 400, P: 400 }, { tampo, ponto: [5000, 900, 0] }).x).toBe(2500)
  })

  it('acha o item e a variante de um elemento salvo', () => {
    expect(itemDoElemento({ tipo: 'aparelho', ap: 'pendente', cupula: 'globo', L: 250, A: 900, P: 250 }).variante.id).toBe('globo')
    expect(itemDoElemento({ tipo: 'aparelho', ap: 'geladeira', modelo: 'sidebyside' }).variante.id).toBe('sidebyside')
    expect(itemDoElemento({ tipo: 'aparelho', ap: 'cubadupla' }).item.id).toBe('cuba')
    expect(itemDoElemento({ tipo: 'painel' })).toBeNull()
  })
})
