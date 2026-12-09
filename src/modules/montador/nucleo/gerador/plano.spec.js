import { describe, expect, it } from 'vitest'
import { caixaDe } from '../edicao.js'
import { dentro, normalizar } from '../planta.js'
import { ESTILOS_PADRAO, montarPlano, PECAS_IA, resumoParaIa } from './index.js'

const [CLARO] = ESTILOS_PADRAO
const PORTA = { id: 'a1', tipo: 'porta', parede: 2, x: 300, largura: 800, altura: 2100 }
const JANELA = { id: 'a2', tipo: 'janela', parede: 1, x: 800, largura: 1200, altura: 1200, peitoril: 1000 }
const ret = (L, P) => normalizar({ cantos: [[0, 0], [L, 0], [L, P], [0, P]], pe_direito: 2700, aberturas: [PORTA, JANELA] })
const EM_L = normalizar({ cantos: [[0, 0], [4200, 0], [4200, 2900], [3300, 2900], [1550, 4650], [0, 4650]], pe_direito: 2700, aberturas: [], colunas: [{ id: 'c1', x: 2300, z: 2300, largura: 300, prof: 300, formato: 'ret' }] })
const peca = (p) => ({ opcoes: {}, porque: 'teste', ...p })

/** Nada sai do cômodo e móveis diferentes não se cruzam. */
function conferir(planta, projeto) {
  const ps = projeto.elementos.map((el) => ({ movel: el.movel, ...caixaDe(el) }))
  for (const p of ps) for (const [x, z] of [[p.x0, p.z0], [p.x1, p.z1]]) expect(dentro(planta, x, z, 2)).toBe(true)
  const cruzam = (a, b) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 1 && Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0) > 1 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 1
  for (const a of ps) for (const b of ps) if (a.movel !== b.movel) expect(cruzam(a, b)).toBe(false)
}

describe('montar a partir do plano da IA', () => {
  it('põe cada peça na parede e no trecho pedidos, com o porquê da IA', () => {
    const planta = ret(4000, 3500)
    const plano = { resumo: 'r', pecas: [
      peca({ peca: 'guarda_roupa', parede: 'A', inicio_mm: 0, largura_mm: 2400, opcoes: { correr: true }, porque: 'maior trecho fechado' }),
      peca({ peca: 'cama_casal', parede: 'D', inicio_mm: 300, largura_mm: 1800, porque: 'longe da porta' }),
    ] }
    const r = montarPlano({ planta, estilo: CLARO, plano })
    expect(r.avisos).toEqual([])
    expect(r.projeto.moveis.map((m) => m.nome)).toEqual(['Guarda-roupa', 'Cama e criados'])
    expect(r.projeto.elementos.some((el) => el.abertura === 'correr')).toBe(true)
    expect(r.motivos[0]).toBe('Guarda-roupa na parede A: maior trecho fechado')
    conferir(planta, r.projeto)
  })

  it('recusa trecho ocupado, parede que não existe e parede diagonal, com um aviso cada', () => {
    const r = montarPlano({ planta: EM_L, estilo: CLARO, plano: { pecas: [
      peca({ peca: 'guarda_roupa', parede: 'Z', inicio_mm: 0, largura_mm: 1500 }),
      peca({ peca: 'estante', parede: 'D', inicio_mm: 0, largura_mm: 800 }),
      peca({ peca: 'cama_casal', parede: 'A', inicio_mm: 0, largura_mm: 1800 }),
      peca({ peca: 'escrivaninha', parede: 'A', inicio_mm: 1000, largura_mm: 1200 }),
    ] } })
    expect(r.avisos).toHaveLength(3)
    expect(r.avisos[0]).toContain('parede Z não existe')
    expect(r.avisos[1]).toContain('diagonal')
    expect(r.avisos[2]).toContain('não está livre')
    expect(r.projeto.moveis.map((m) => m.nome)).toEqual(['Cama e criados'])
    conferir(EM_L, r.projeto)
  })

  it('a opção da peça troca o ponto de personalidade só nela', () => {
    const planta = ret(4000, 3500)
    const r = montarPlano({ planta, estilo: CLARO, plano: { pecas: [peca({ peca: 'guarda_roupa', parede: 'A', inicio_mm: 0, largura_mm: 2400, opcoes: { vidro: false } })] } })
    expect(r.projeto.elementos.flatMap((el) => el.cfgPortas || []).some((p) => p.folha === 'vidro')).toBe(false)
  })

  it('resume a planta para a IA: paredes, aberturas e trechos livres', () => {
    const s = resumoParaIa({ planta: ret(4000, 3500) })
    expect(s.paredes.map((p) => p.letra)).toEqual(['A', 'B', 'C', 'D'])
    expect(s.paredes[1].aberturas).toEqual([{ tipo: 'janela', inicio: 800, largura: 1200 }])
    expect(s.paredes[0].livre_alto[0][0]).toBe(0)
    expect(s.paredes[2].livre_baixo.every(([a, b]) => b <= 300 || a >= 1100)).toBe(true)
    expect(Object.keys(PECAS_IA)).toContain('guarda_roupa')
  })
})
