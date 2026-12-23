import { describe, expect, it } from 'vitest'
import { caixaDe } from '../edicao.js'
import { dentro, normalizar } from '../planta.js'
import { ESTILOS_PADRAO, gerarAmbiente, modulosDaCozinha, pintar } from './index.js'

const [CLARO, INDUSTRIAL] = ESTILOS_PADRAO
const PORTA = { id: 'a1', tipo: 'porta', parede: 2, x: 300, largura: 800, altura: 2100 }
const JANELA = { id: 'a2', tipo: 'janela', parede: 1, x: 800, largura: 1200, altura: 1200, peitoril: 1000 }
const ret = (L, P, extra = {}) => normalizar({ cantos: [[0, 0], [L, 0], [L, P], [0, P]], pe_direito: 2700, aberturas: [PORTA, JANELA], ...extra })

/** Pegadas vistas de cima, por móvel. */
const pegadas = (projeto) => projeto.elementos.map((el) => ({ movel: el.movel, ...caixaDe(el) }))
const cruzam = (a, b) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 1 && Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0) > 1 && (a.y1 === undefined || b.y1 === undefined || Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 1)

/** Confere que nada sai do cômodo e que móveis diferentes não se cruzam. */
function conferir(planta, projeto) {
  const ps = pegadas(projeto)
  for (const p of ps) for (const [x, z] of [[p.x0, p.z0], [p.x1, p.z0], [p.x1, p.z1], [p.x0, p.z1]]) expect(dentro(planta, x, z, 2), `${x},${z}`).toBe(true)
  for (const a of ps) for (const b of ps) if (a.movel !== b.movel) expect(cruzam(a, b)).toBe(false)
}

describe('gerador de ambiente', () => {
  it('quarto de casal: guarda-roupa e cama sem cruzar, dentro do cômodo e longe da porta', () => {
    const planta = ret(4000, 3500)
    const r = gerarAmbiente({ planta, tipo: 'quarto_casal', estilo: CLARO })
    expect(r.projeto.moveis.map((m) => m.nome)).toEqual(['Guarda-roupa', 'Cama e criados'])
    conferir(planta, r.projeto)
    const giroDaPorta = { x0: 2900, x1: 3700, z0: 2700, z1: 3500 }
    for (const p of pegadas(r.projeto)) expect(cruzam(p, giroDaPorta)).toBe(false)
    expect(r.motivos.some((t) => t.includes('Guarda-roupa') && t.includes('parede A'))).toBe(true)
  })

  it('quarto pequeno: portas de correr quando não sobra 1 m na frente', () => {
    const r = gerarAmbiente({ planta: ret(2800, 1500, { aberturas: [] }), tipo: 'quarto_casal', estilo: CLARO })
    const gr = r.projeto.elementos.filter((el) => el.movel === 'm1' && el.tipo === 'caixa')
    expect(gr.some((el) => el.abertura === 'correr')).toBe(true)
    expect(r.motivos.some((t) => t.startsWith('Portas de correr'))).toBe(true)
  })

  it('outra opção troca a parede da peça principal', () => {
    const planta = ret(4000, 3500)
    const a = gerarAmbiente({ planta, tipo: 'quarto_casal', estilo: CLARO, variante: 0 })
    const b = gerarAmbiente({ planta, tipo: 'quarto_casal', estilo: CLARO, variante: 1 })
    expect(a.opcoes).toBeGreaterThan(1)
    expect(a.motivos[0]).not.toEqual(b.motivos[0])
    conferir(planta, b.projeto)
  })

  it('parede diagonal fica sem móvel e a coluna no meio é respeitada', () => {
    const planta = normalizar({ cantos: [[0, 0], [4000, 0], [4000, 2500], [3000, 3500], [0, 3500]], colunas: [{ id: 'c1', x: 2000, z: 1700, largura: 300, prof: 300 }] })
    const r = gerarAmbiente({ planta, tipo: 'closet', estilo: INDUSTRIAL })
    expect(r.motivos.some((t) => t.includes('C em diagonal'))).toBe(true)
    conferir(planta, r.projeto)
    const coluna = { x0: 1850, x1: 2150, z0: 1550, z1: 1850 }
    for (const p of pegadas(r.projeto)) expect(cruzam(p, coluna)).toBe(false)
  })

  it('cozinha: módulos somam a parede, geladeira numa ponta e torre na outra', () => {
    const mods = modulosDaCozinha(4500)
    expect(mods.reduce((t, m) => t + m.L, 0)).toBe(4500)
    expect(mods[0].tipo).toBe('geladeira')
    expect(mods.at(-1).tipo).toBe('torre')
    expect(mods.findIndex((m) => m.tipo === 'fogao') - mods.findIndex((m) => m.tipo === 'pia')).toBeGreaterThan(1)
  })

  it('cozinha vai para a parede com ponto de água', () => {
    const planta = ret(4000, 3500, { aberturas: [], pontos: [{ id: 'p1', parede: 1, tipo: 'agua', x: 1500, y: 600 }] })
    const r = gerarAmbiente({ planta, tipo: 'cozinha', estilo: CLARO })
    expect(r.motivos[0]).toContain('parede B, onde estão os pontos de água')
    conferir(planta, r.projeto)
  })

  it('pinta frentes e interno com o estilo e põe metalon no industrial', () => {
    const r = gerarAmbiente({ planta: ret(4000, 3500), tipo: 'quarto_solteiro', estilo: INDUSTRIAL })
    const caixa = r.projeto.elementos.find((el) => el.tipo === 'caixa' && el.n)
    expect(r.projeto.ov[`${caixa.id}/porta-1`].tex).toBe('grafite')
    expect(r.projeto.ov[`${caixa.id}/lateral-1`].tex).toBe('freijo')
    // a estante de metalon sai em peças soltas, nunca como um elemento único
    expect(r.projeto.elementos.some((el) => el.tipo === 'barra')).toBe(true)
    expect(r.projeto.elementos.some((el) => el.tipo === 'metalon')).toBe(false)
    expect(r.projeto.elementos.every((el) => !['frente', 'preto', 'interno'].includes(el.papel) && !('movelNome' in el))).toBe(true)
  })

  it('sem tipo, explica; sem espaço, avisa', () => {
    expect(gerarAmbiente({ planta: ret(3000, 3000), tipo: '', estilo: CLARO }).avisos).toEqual(['Escolha o tipo do cômodo.'])
    const r = gerarAmbiente({ planta: ret(900, 900, { aberturas: [] }), tipo: 'sala', estilo: CLARO })
    expect(r.projeto).toBeNull()
    expect(r.avisos[0]).toContain('Não coube')
  })

  it('nas regras de reserva, traz a TV e a estante que o vendedor marcou e tira a escrivaninha não pedida', () => {
    const planta = ret(4000, 3600)
    const precisa = ['Guarda-roupa', 'Cama com cabeceira', 'Estante', 'Painel de TV']
    const r = gerarAmbiente({ planta, tipo: 'quarto_solteiro', estilo: CLARO, precisa })
    const nomes = r.projeto.moveis.map((m) => m.nome)
    expect(nomes).toContain('Painel de TV')
    expect(nomes.some((n) => /Estante|Cristaleira/.test(n))).toBe(true)
    expect(nomes).not.toContain('Escrivaninha')
    expect(r.motivos.some((t) => t.includes('Painel de TV') && t.includes('como foi pedido'))).toBe(true)
    conferir(planta, r.projeto)
    const sem = gerarAmbiente({ planta, tipo: 'quarto_solteiro', estilo: CLARO })
    expect(sem.projeto.moveis.map((m) => m.nome)).toContain('Escrivaninha')
  })
})

describe('pintura do metalon', () => {
  const estante = { id: 'e1', tipo: 'metalon', x: 0, y: 0, z: 0, L: 900, A: 1800, P: 350, e: 18, tubo: 30, matPrat: 'mdf', N: 4 }
  const barra = { id: 'e2', tipo: 'barra', x: 0, y: 0, z: 0, L: 1000, orient: 'h', tubo: 30 }
  const texturas = (ov, id) => [...new Set(Object.entries(ov).filter(([k]) => k.startsWith(`${id}/`)).map(([, v]) => v.tex))].sort()

  it('industrial: tubos em aço preto e prateleiras na madeira do interno', () => {
    const industrial = ESTILOS_PADRAO.find((e) => e.id === 'industrial')
    const ov = pintar([estante, barra], industrial)
    expect(texturas(ov, 'e1')).toEqual(['aco-preto', industrial.interno].sort())
    expect(texturas(ov, 'e2')).toEqual(['aco-preto'])
  })

  it('estilo sem metalon: tubos na pintura padrão, prateleiras em madeira', () => {
    const claro = ESTILOS_PADRAO.find((e) => e.id === 'claro')
    expect(texturas(pintar([estante, barra], claro), 'e1')).toEqual([claro.interno])
    expect(texturas(pintar([estante, barra], claro), 'e2')).toEqual([])
  })
})
