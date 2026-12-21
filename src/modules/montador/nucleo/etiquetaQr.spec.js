import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import EtiquetaPeca from '../components/EtiquetaPeca.vue'
import { linkDaPeca } from '@/modules/producao/services/producao'
import { encaixes, vistaDaPeca } from './desenhos.js'
import { pecasNoAmbiente } from './geometria.js'
import { qrDoTexto } from './qr.js'

// (Pedro, 21/12) etiqueta de cada peça com QR que abre a peça no móvel
const caixa = { id: 'e1', tipo: 'caixa', L: 600, A: 700, P: 350, e: 18, N: 1, n: 0 }
const pecas = pecasNoAmbiente(caixa).map((p) => ({ ...p, el: 'e1' }))

describe('QR da etiqueta de produção', () => {
  it('link leva só ordem, móvel e peça', () => {
    expect(linkDaPeca('abc-1', 2, 7, 'https://app.exemplo.com')).toBe('https://app.exemplo.com/producao/peca/abc-1/2/7')
  })

  it('QR sai como caminho SVG de módulos 1 × 1', () => {
    const q = qrDoTexto('https://app.exemplo.com/producao/peca/abc-1/0/7')
    expect(q.tam).toBeGreaterThanOrEqual(21)
    expect(q.d).toMatch(/^M\d+ \d+h1v1h-1z/)
  })

  it('com link a etiqueta troca a miniatura pelo QR; sem link fica como antes', () => {
    const etiqueta = { n: 1, cod: 'P01', nome: 'Lateral', el_nome: 'Caixa', el: 'e1', id: pecas[0].id, medidas: '700 × 350 × 18', material: 'MDF', fita: '1 lado', lados_fita: [] }
    const com = mount(EtiquetaPeca, { props: { etiqueta, pecas, link: 'https://x/producao/peca/o/0/1' } })
    expect(com.find('[aria-label="QR code da peça P01"]').exists()).toBe(true)
    expect(com.find('.mini').exists()).toBe(false)
    const sem = mount(EtiquetaPeca, { props: { etiqueta, pecas } })
    expect(sem.find('.et__qr').exists()).toBe(false)
  })
})

describe('vista da peça que o QR abre', () => {
  it('lateral encaixa na base e no topo, nunca nela mesma', () => {
    const lat = pecas.find((p) => p.id.startsWith('lateral'))
    const viz = encaixes(pecas, 'e1', lat.id)
    expect(viz.length).toBeGreaterThan(0)
    expect(viz).not.toContain(lat)
  })

  it('desenha 6 faces por peça, a pedida como alvo, e explodido muda o desenho', () => {
    const lat = pecas.find((p) => p.id.startsWith('lateral'))
    const v = vistaDaPeca(pecas, 'e1', lat.id)
    expect(v.polys.filter((p) => p.tipo === 'alvo')).toHaveLength(6)
    expect(v.polys.some((p) => p.tipo === 'perto')).toBe(true)
    const e = vistaDaPeca(pecas, 'e1', lat.id, { explodido: true })
    expect(e.polys.map((p) => p.pontos)).not.toEqual(v.polys.map((p) => p.pontos))
    expect(vistaDaPeca([], 'e1', 'x')).toBeNull()
  })
})
