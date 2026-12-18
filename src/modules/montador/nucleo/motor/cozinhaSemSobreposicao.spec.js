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
