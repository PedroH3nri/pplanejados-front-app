import { expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import CASOS from './casos/cozinha.json'
import { projetoDoMotor } from './comum/projeto.js'
import * as motor from './cozinha/motor.js'
import { SOLICITACAO as sol } from './cozinha/solicitacao.js'
import { nomeElemento, useProjetoStore } from '../../stores/projeto.js'
import { pecasQueAparecem, sobreposicoes } from '../render/camadas.js'
const ESTILOS = ['claro', 'industrial', 'americano', 'japandi', 'organico', 'midcentury', 'rustico']
const comAltura = (p) => ({ ...p, pontos: (p.pontos || []).map((q) => ({ ...q, altura: q.y })) })
// (Pedro, 18/12) o render não abria na cozinha gerada: peças ocupando o mesmo espaço (cornija da coifa, armário em L)
it('nenhuma cozinha gerada tem peças ocupando o mesmo espaço (o render abre)', () => {
  const out = {}
  for (const [id, planta] of Object.entries(CASOS.plantas)) for (const estilo of ESTILOS) {
    setActivePinia(createPinia())
    const s = useProjetoStore()
    const pl = comAltura(planta), r = motor.gerar(pl, { ...sol, estilo }, estilo)
    s.abrir(projetoDoMotor(motor.montar({ ...r.melhores[0] }, r.L, estilo), pl))
    const ach = sobreposicoes(pecasQueAparecem(s.pecas, s.projeto.elementos))
    out[`${id}/${estilo}`] = ach.map((a) => `${nomeElemento(s.projeto, s.projeto.elementos.find((o) => o.id === a.a.el))} × ${nomeElemento(s.projeto, s.projeto.elementos.find((o) => o.id === a.b.el))}`)
  }
  expect(Object.fromEntries(Object.entries(out).filter(([, v]) => v.length))).toEqual({})
}, 300_000)

// (Pedro, 18/12) porta do aéreo encostada na caixa da coifa abria sem folga na caixa e nas molduras (que saem à frente)
it('a caixa da coifa tem régua de 50 mm até a porta do aéreo vizinho', () => {
  for (const [id, planta] of Object.entries(CASOS.plantas)) {
    const pl = comAltura(planta), r = motor.gerar(pl, { ...sol, estilo: 'americano' }, 'americano')
    const els = motor.montar({ ...r.melhores[0] }, r.L, 'americano').moveis.flat()
    const caixa = els.find((e) => /cfa$/.test(e.id)), lados = [caixa.x, caixa.x + caixa.L]
    const aereos = els.filter((e) => e.tipo === 'caixa' && e.y === 1500 && Math.abs(e.z) < 1)
    for (const a of aereos) for (const x of lados) expect(Math.abs(a.x + a.L - x) < 1 || Math.abs(a.x - x) < 1, `${id}: aéreo encostado na caixa`).toBe(false)
    const reguas = els.filter((e) => /rg\d[de]rg$/.test(e.id))
    expect(reguas.length, id).toBeGreaterThan(0)
    for (const g of reguas) expect([g.x, g.x + g.L].some((x) => lados.some((l) => Math.abs(x - l) < 1)), id).toBe(true)
    // (Pedro, 18/12 14:00) sem vão atrás da régua: o corpo do aéreo vai até a caixa (lateral encostada nela)
    const laterais = els.filter((e) => /rg\d[de]l[01]$/.test(e.id))
    for (const g of reguas) expect(laterais.some((l) => Math.abs(l.x - g.x) < 1 || Math.abs(l.x + l.L - (g.x + g.L)) < 1), id).toBe(true)
  }
})
