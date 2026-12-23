import { pecasNoAmbiente } from '../geometria.js'
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import CASOS_BANHEIRO from './casos/banheiro.json'
import CASOS_COZINHA from './casos/cozinha.json'
import CASOS_HOME from './casos/home_office.json'
import CASOS_INFANTIL from './casos/infantil.json'
import CASOS_IRREGULARES from './casos/irregulares.json'
import CASOS_LAVANDERIA from './casos/lavanderia.json'
import CASOS_QUARTO from './casos/quarto.json'
import CASOS_SALA from './casos/sala.json'
import { hidraulicaDaPlanta } from './comum/hidraulica.js'
import { paraOContrato, projetoDoMotor } from './comum/projeto.js'
import * as banheiro from './banheiro/motor.js'
import { SOLICITACAO as SOL_BANHEIRO } from './banheiro/solicitacao.js'
import { familiaDoEstilo } from './comum/estilos.js'
import { atendeComMotor, gerarComMotor, plantaRetangular } from './index.js'
import { conferir } from '../conexoes.js'
import { acertarDobradicas, dobradicasSemEspaco } from '../dobradicas.js'
import { desmontarMetalon } from '../desmontarMetalon.js'
import { plantaDoPedido, solicitacaoDoPedido } from './pedido.js'
import * as cozinha from './cozinha/motor.js'
import { SOLICITACAO as SOL_COZINHA } from './cozinha/solicitacao.js'
import * as homeOffice from './home_office/motor.js'
import { SOLICITACAO as SOL_HOME } from './home_office/solicitacao.js'
import * as infantil from './infantil/motor.js'
import * as lavanderia from './lavanderia/motor.js'
import { SOLICITACAO as SOL_LAVANDERIA } from './lavanderia/solicitacao.js'
import { SOLICITACAO as SOL_INFANTIL } from './infantil/solicitacao.js'
import { fichasDaGuarda } from './quarto/fichaGuarda.js'
import * as quarto from './quarto/motor.js'
import * as sala from './sala/motor.js'
import { SOLICITACAO as SOL_SALA, SOLICITACAO_ESTAR as SOL_SALA_ESTAR } from './sala/solicitacao.js'
import { FORMATOS_ESTANTE_SALA } from './sala/formatosEstante.js'
import { FORMATOS_VINHOS_SALA } from './sala/vinhosSala.js'
import { pegadaInclinada } from '../edicao.js'
import { FORMATOS_TV_SALA } from './sala/formatosTv.js'
import { FORMATOS_BANCADA } from './sala/formatosBancada.js'
import { SOLICITACAO } from './quarto/solicitacao.js'
import { frentesBloqueadas } from './comum/frentes.js'

const ESTILOS = ['claro', 'industrial', 'americano', 'japandi', 'organico', 'midcentury', 'rustico']
const hash = (x) => createHash('sha1').update(JSON.stringify(x)).digest('hex')
/** Projeto sem o campo bloco das chapas, para comparar só o desenho com as rodadas aprovadas. */
const semBloco = (p) => ({ ...p, elementos: p.elementos.map(({ bloco: _, ...o }) => o) })
const comAltura = (p) => ({ ...p, pontos: (p.pontos || []).map((q) => ({ ...q, altura: q.y })) })

const COMODOS = [
  ['quarto de casal', CASOS_QUARTO, quarto, SOLICITACAO],
  ['cozinha', CASOS_COZINHA, cozinha, SOL_COZINHA],
  ['home office', CASOS_HOME, homeOffice, SOL_HOME],
  ['quarto infantil', CASOS_INFANTIL, infantil, SOL_INFANTIL],
  ['banheiro', CASOS_BANHEIRO, banheiro, SOL_BANHEIRO],
  ['lavanderia', CASOS_LAVANDERIA, lavanderia, SOL_LAVANDERIA],
  // a sala leva de 6 a 60 s por estilo: no teste vão só a planta mínima e a principal no claro
  ['sala', CASOS_SALA, sala, SOL_SALA, ['p1/claro', 'p1/industrial', 'principal/claro']],
]

for (const [nome, casos, motor, sol, so] of COMODOS) {
  describe(`motor da ${nome}: paridade com as rodadas aprovadas`, () => {
    for (const [id, planta] of Object.entries(casos.plantas)) {
      const estilos = ESTILOS.filter((e) => !so || so.includes(`${id}/${e}`))
      if (!estilos.length) continue
      it(`${id}: ${estilos.length === 7 ? 'os 7 estilos geram' : estilos.join(', ') + ' gera'} o mesmo projeto da última rodada`, () => {
        const pl = comAltura(planta)
        let r = null
        for (const estilo of estilos) {
          // o quarto de casal tem o mesmo arranjo nos 7 estilos; os outros cômodos, um arranjo por estilo
          if (!r || motor !== quarto) r = motor.gerar(pl, { ...sol, estilo }, estilo)
          expect(r.melhores.length, `${id}/${estilo}`).toBeGreaterThan(0)
          const c = { ...r.melhores[0] }
          for (const k of ['cama', 'tv', 'guarda', 'mesa']) if (c[k]) c[k] = { ...c[k] }
          const p = projetoDoMotor(motor.montar(c, r.L, estilo), pl), esperado = casos.esperado[`${id}/${estilo}`]
          expect(p.moveis.map((m) => m.nome), `${id}/${estilo}`).toEqual(esperado.moveis)
          expect(p.elementos.length, `${id}/${estilo}`).toBe(esperado.elementos)
          // O bloco (grupo das chapas no "Montar no vão") não muda o desenho: fica fora do hash e tem conferência própria.
          expect(p.elementos.filter((o) => o.tipo === 'painel' && !o.bloco).map((o) => o.id), `${id}/${estilo}`).toEqual([])
          expect(p.elementos.filter((o) => o.bloco && !/^[a-z][a-z0-9-]{0,39}$/.test(o.bloco)).map((o) => o.bloco), `${id}/${estilo}: bloco que a API recusa`).toEqual([])
          expect(hash(semBloco(p)), `${id}/${estilo}`).toBe(esperado.hash)
          // um móvel nunca bloqueia o outro (Pedro, 22/12); na cozinha o painel em L do canto é medido pela caixa e daria falso aviso
          if (nome !== 'cozinha') expect(frentesBloqueadas(p).map((b) => `${b.de} bate em ${b.em}`), `${id}/${estilo}`).toEqual([])
          // toda dobradiça tem lugar na lateral e nenhuma gaveta de dentro bate nela (Pedro, 23/12)
          expect(dobradicasSemEspaco(acertarDobradicas(desmontarMetalon(p))).map((d) => `${d.por} na porta ${d.porta} do ${d.el.id}`), `${id}/${estilo}`).toEqual([])
        }
      }, 90_000)
    }
  })
}

describe('hidráulica do banheiro e da lavanderia', () => {
  const { hidraulica, ...semHidraulica } = CASOS_BANHEIRO.plantas.principal
  const comPontos = {
    ...semHidraulica,
    pontos: [
      { tipo: 'vaso', parede: hidraulica.vaso.parede, x: hidraulica.vaso.x, y: 0 },
      { tipo: 'cuba', parede: hidraulica.cuba.parede, x: hidraulica.cuba.x, y: 850 },
      { tipo: 'box', parede: hidraulica.box.parede, x: hidraulica.box.x + hidraulica.box.largura / 2, y: 0, largura: hidraulica.box.largura, prof: hidraulica.box.prof },
    ],
  }

  it('lê vaso, cuba e box dos pontos da planta no formato do motor', () => {
    expect(hidraulicaDaPlanta(comPontos)).toEqual(hidraulica)
  })

  it('sem as peças marcadas o banheiro fica no gerador antigo; com elas, gera igual às rodadas', () => {
    expect(atendeComMotor('banheiro', semHidraulica)).toBe(false)
    expect(atendeComMotor('banheiro', comPontos)).toBe(true)
    const r = gerarComMotor({ planta: comPontos, tipo: 'banheiro', estilo: { id: 'claro', nome: 'Claro' } })
    const esperado = CASOS_BANHEIRO.esperado['principal/claro']
    expect(r.projeto.moveis.map((m) => m.nome)).toEqual(esperado.moveis)
    expect(r.projeto.elementos.length).toBe(esperado.elementos)
    expect(r.avisos.filter((a) => a.startsWith('Conferir'))).toEqual([])
  })
})

describe('gerarComMotor', () => {
  it('gera o quarto no formato do gerador antigo, com móveis numerados e cores', () => {
    const r = gerarComMotor({ planta: CASOS_QUARTO.plantas.principal, tipo: 'quarto_casal', estilo: { id: 'japandi', nome: 'Japandi' } })
    expect(r.opcoes).toBe(1)
    expect(r.projeto.moveis.at(-1).nome).toBe('Guarda-roupa do casal')
    expect(r.projeto.elementos.every((e) => /^e\d+$/.test(e.id) && /^m\d+$/.test(e.movel))).toBe(true)
    expect(Object.keys(r.projeto.ov).length).toBeGreaterThan(0)
    expect(r.motivos.join(' ')).toContain('japandi')
  }, 60_000)

  it('cai no gerador antigo só para cômodo sem motor ou desenho que não fecha', () => {
    const L = { cantos: [[0, 0], [4000, 0], [4000, 3000], [2000, 4000], [0, 3000]] }
    expect(gerarComMotor({ planta: CASOS_QUARTO.plantas.principal, tipo: 'closet', estilo: {} })).toBeNull()
    expect(atendeComMotor('cozinha', CASOS_COZINHA.plantas.principal)).toBe(true)
    expect(plantaRetangular(L)).toBe(false)
    expect(atendeComMotor('quarto_casal', L)).toBe(true)
    expect(atendeComMotor('quarto_casal', { cantos: [[0, 0], [4000, 0], [4000, 0]] })).toBe(false)
    expect(atendeComMotor('quarto_casal', CASOS_QUARTO.plantas.principal)).toBe(true)
  })
})

describe('planta fora do retângulo (parede em diagonal, canto recortado)', () => {
  // a planta real do quarto do Pedro (14/12) caía no gerador antigo; agora gera pelo motor das rodadas
  it('quarto de solteiro na planta real do Pedro: motor das rodadas, peças no piso e passagem livre', () => {
    const r = gerarComMotor({ planta: CASOS_IRREGULARES.plantas.pedro, tipo: 'quarto_solteiro', estilo: { id: 'industrial', nome: 'Industrial' } })
    const nomes = r.projeto.moveis.map((m) => m.nome)
    for (const n of ['Cama com bicama', 'Guarda-roupa de correr', 'Mesa de estudo', 'Estante de brinquedos com banco', 'Área de brincar']) expect(nomes).toContain(n)
    expect(r.motivos.join(' ')).toContain('rodadas aprovadas')
    expect(r.avisos.filter((a) => a.startsWith('Conferir'))).toEqual([])
  }, 60_000)

  it('no motor do infantil nenhuma peça sai do polígono e a porta chega a todas as frentes', () => {
    const pl = comAltura(CASOS_IRREGULARES.plantas.pedro)
    for (const estilo of ['industrial', 'claro']) {
      const r = infantil.gerar(pl, { ...SOL_INFANTIL, estilo }, estilo), c = r.melhores[0], m = infantil.montar(c, r.L, estilo)
      expect(infantil.falhas(c, r.L, m).falhas, estilo).toEqual([])
      expect(m.circulacao.ok, estilo).toBe(true)
    }
  }, 60_000)

  it('casal, home office e infantil geram nas plantas irregulares sem falha do verificador', () => {
    for (const [id, planta] of Object.entries(CASOS_IRREGULARES.plantas)) for (const tipo of ['quarto_casal', 'home_office', 'quarto_solteiro']) {
      const r = gerarComMotor({ planta, tipo, estilo: { id: 'claro', nome: 'Claro' } })
      expect(r.projeto, `${id}/${tipo}`).toBeTruthy()
      expect(r.avisos.filter((a) => a.startsWith('Conferir')), `${id}/${tipo}`).toEqual([])
    }
  }, 120_000)

  it('sala gera pelo Gerar ambiente sem quebrar nos extras do próprio motor', () => {
    const r = gerarComMotor({ planta: CASOS_SALA.plantas.p1, tipo: 'sala', estilo: { id: 'claro', nome: 'Claro' } })
    expect(r.projeto.moveis.length).toBeGreaterThan(0)
    expect(r.motivos.every((m) => typeof m === 'string' && !m.includes('undefined'))).toBe(true)
  }, 60_000)
})

describe('peças do motor no contrato', () => {
  it('tira os campos de outro tipo e as configurações de porta a mais', () => {
    expect(paraOContrato({ tipo: 'gaveteiro', n: 2, matPortas: 'mdf', G: 3 })).toEqual({ tipo: 'gaveteiro', G: 3 })
    expect(paraOContrato({ tipo: 'nicho', frente: 'lisa', molModelo: 'x', L: 1 })).toEqual({ tipo: 'nicho', L: 1 })
    expect(paraOContrato({ tipo: 'caixa', n: 1, cfgPortas: [{}, {}] }).cfgPortas).toHaveLength(1)
  })

  it('escolhe a família do motor pelo estilo do cadastro', () => {
    expect(familiaDoEstilo({ id: 'industrial' })).toBe('industrial')
    expect(familiaDoEstilo({ id: 'meu', familia: 'rustico' })).toBe('rustico')
    expect(familiaDoEstilo({ id: 'meu' })).toBe('claro')
  })
})

// (Pedro, 18/12) o tijolinho da cozinha industrial cobria a janela
describe('revestimento de parede nunca cobre a janela', () => {
  it('cozinha industrial: tijolinho em volta da janela, nunca na frente dela', () => {
    let revs = 0
    for (const planta of Object.values(CASOS_COZINHA.plantas)) {
      const pl = comAltura(planta)
      const r = cozinha.gerar(pl, { ...SOL_COZINHA, estilo: 'industrial' }, 'industrial')
      const m = cozinha.montar({ ...r.melhores[0] }, r.L, 'industrial')
      m.arranjo.moveis.forEach((mv, i) => {
        const p = r.L.ps.find((q) => q.letra === mv.parede)
        const jans = planta.aberturas.filter((o) => o.tipo === 'janela' && r.L.ps[o.parede] === p)
        for (const el of m.moveis[i].filter((o) => o.ap === 'parede')) {
          revs++
          const s0 = mv.inicio_mm + el.x, s1 = s0 + el.L
          for (const j of jans) expect(s0 < j.x + j.largura - 1 && s1 > j.x + 1 && el.y < j.peitoril + j.altura - 1 && el.y + el.A > j.peitoril + 1, `${mv.nome} ${el.id}`).toBe(false)
        }
      })
    }
    expect(revs).toBeGreaterThan(0)
  }, 90_000)
})

// (Pedro, 21/12) a escada de cessões acumulava: ele abria mão da torre quente e não devolvia quando não fazia falta
describe('cozinha: o motor devolve as cessões que não fizeram falta', () => {
  // (22/12) a janela de peitoril 1.000 não deixa a torneira passar: a cuba sai de baixo dela, e o L com torre quente
  // (que só cabia com a cuba sob a janela) dá lugar à paralela
  it('planta do Pedro em diagonal: cuba nunca sob a janela baixa, e a torre quente só sai como cessão', () => {
    for (const estilo of ['industrial', 'claro']) {
      const r = cozinha.gerar(CASOS_IRREGULARES.plantas.pedro, { ...SOL_COZINHA, estilo }, estilo)
      const c = r.melhores[0], j = CASOS_IRREGULARES.plantas.pedro.aberturas[0]
      expect(c.mods.filter((m) => m.t === 'cuba' && m.f.b.w.i === j.parede && m.s1 > j.x && m.s0 < j.x + j.largura), estilo).toEqual([])
      expect(c.cols.some((x) => x.t === 'torre'), estilo).toBe(!r.cessoes.some((n) => n.startsWith('sem torre')))
    }
  }, 90_000)

  it('a cozinha só fica sem torre quente quando essa cessão ficou na lista', () => {
    for (const planta of Object.values(CASOS_COZINHA.plantas)) {
      const r = cozinha.gerar(comAltura(planta), { ...SOL_COZINHA, estilo: 'industrial' }, 'industrial')
      if (!r.cessoes.length) continue
      expect(r.melhores[0].cols.some((x) => x.t === 'torre')).toBe(!r.cessoes.some((n) => n.startsWith('sem torre')))
    }
  }, 90_000)
})

// (rodada da planta do Pedro em todos os cômodos, 22/12) o verificador apontava erro em sala, banheiro e lavanderia
describe('planta atual do Pedro: sala, banheiro e lavanderia sem erro do verificador', () => {
  const P = (tipo, parede, x, extra = {}) => ({ id: `h${tipo}`, tipo, parede, x, y: 600, altura: 600, ...extra })
  const base = { cantos: [[3250, 0], [3250, 3300], [2100, 3300], [0, 4450], [0, 0]], pe_direito: 2700, pilares: [], detalhes: [], aberturas: [{ id: 'j', tipo: 'janela', parede: 0, x: 1440, largura: 1200, altura: 1200, peitoril: 1000 }, { id: 'p', tipo: 'porta', parede: 3, x: 100, largura: 800, altura: 2100, lado: 'esq', abre: 'dentro' }] }
  const pontos = { sala: [], banheiro: [P('vaso', 4, 2300), P('cuba', 4, 1300), P('box', 1, 575, { largura: 1100, prof: 900 })], lavanderia: [P('maquina', 4, 800), P('tanque', 4, 1500)] }
  for (const tipo of Object.keys(pontos)) {
    it(`${tipo}: tapete, revestimento, haste e aéreos não batem nem passam das paredes`, () => {
      const planta = { ...base, pontos: pontos[tipo] }
      const { projeto } = gerarComMotor({ planta, tipo, estilo: { id: 'industrial', nome: 'Industrial' } })
      expect(projeto).toBeTruthy()
      const erros = conferir({ ...projeto, amb: { ...(projeto.amb || {}), planta: projeto.amb?.planta || planta } }).conexoes.filter((x) => x.tipo === 'erro')
      expect(erros.map((x) => `${x.titulo}: ${x.detalhe}`)).toEqual([])
    }, 120_000)
  }
})

// (Pedro, 21/12) TV fora do eixo da cama: o motor aceitava até 300 mm de desvio para ganhar nota
describe('quarto: TV sempre no eixo da cama', () => {
  it('em todas as plantas de teste em que o painel cabe centrado, o desvio é zero', () => {
    for (const planta of [...Object.values(CASOS_QUARTO.plantas), CASOS_IRREGULARES.plantas.pedro]) {
      const r = quarto.gerar(comAltura(planta), { ...SOLICITACAO, estilo: 'industrial' }, 'industrial')
      const c = r.melhores[0]
      if (c.tv?.ausente || c.cama?.ausente) continue
      expect(c.tv.desvio).toBe(0)
    }
  }, 90_000)
})

// (Pedro, 21/12) o tijolinho aparecia em todo projeto industrial: agora o estilo usa cimento queimado e o tijolinho só vem do pedido
describe('tijolinho só quando o cliente pede', () => {
  const revs = (r) => r.projeto.elementos.filter((o) => o.ap === 'parede').map((o) => o.rev)
  const casos = [['quarto_casal', CASOS_QUARTO.plantas.principal], ['cozinha', CASOS_COZINHA.plantas.principal]]
  it('industrial sem pedido: cimento queimado, nenhum tijolinho', () => {
    for (const [tipo, planta] of casos) {
      const r = gerarComMotor({ planta, tipo, estilo: { id: 'industrial', nome: 'Industrial' } })
      expect(revs(r), tipo).toContain('cimento')
      expect(revs(r), tipo).not.toContain('tijolo')
    }
  }, 90_000)
  it('com o item no pedido: tijolinho no industrial e em outro estilo, e o motivo diz que o cliente pediu', () => {
    for (const [tipo, planta] of casos) for (const id of ['industrial', 'claro']) {
      const r = gerarComMotor({ planta, tipo, estilo: { id, nome: id }, pedido: { itens: { tijolinho: 'obrigatoria' } } })
      expect(revs(r), `${tipo}/${id}`).toContain('tijolo')
      expect(r.motivos.some((m) => m.startsWith('Tijolinho')), `${tipo}/${id}`).toBe(true)
    }
  }, 90_000)
})

// (Pedro, 21/12) com 2 crianças o gerador entregava 1 cama: a segunda só podia ir em outro canto
describe('bicama de marcenaria', () => {
  it('a cama de cima é caixa de MDF com estrado e a bicama é caixa sobre rodízios com o colchão auxiliar', () => {
    const r = gerarComMotor({ planta: CASOS_INFANTIL.plantas.principal, tipo: 'quarto_infantil', estilo: { id: 'claro', nome: 'Claro' } })
    const m = r.projeto.moveis.find((x) => x.nome === 'Cama com bicama'), els = r.projeto.elementos.filter((e) => e.movel === m.id)
    const colchoes = els.filter((e) => e.ap === 'cama').sort((a, b) => a.y - b.y)
    expect(colchoes).toHaveLength(2)
    // o colchão auxiliar fica embaixo do estrado da cama de cima
    expect(colchoes[0].y + colchoes[0].A).toBeLessThan(colchoes[1].y - 15)
    expect(els.some((e) => e.tipo === 'pes')).toBe(true)
    expect(els.filter((e) => e.tipo === 'painel' && e.y < colchoes[1].y).length).toBeGreaterThanOrEqual(10)
  })
  it('cama com bicama não tem criado nem abajur: quem deita na bicama aberta bateria a cabeça', () => {
    for (const pessoas of [1, 2]) {
      const r = gerarComMotor({ planta: CASOS_INFANTIL.plantas.principal, tipo: 'quarto_infantil', estilo: { id: 'claro', nome: 'Claro' }, pedido: { pessoas } })
      const m = r.projeto.moveis.find((x) => x.nome === 'Cama com bicama'), els = r.projeto.elementos.filter((e) => e.movel === m.id)
      expect(els.some((e) => e.tipo === 'gaveteiro' || e.ap === 'abajur')).toBe(false)
      expect(r.motivos.join(' ')).not.toMatch(/cama sem criado/)
    }
  })
  it('com bicama, a cabeceira sai 150 da parede e o vão vira criado estreito com tampo reto a 900, LED e tomada USB', () => {
    const r = gerarComMotor({ planta: CASOS_INFANTIL.plantas.principal, tipo: 'quarto_infantil', estilo: { id: 'claro', nome: 'Claro' } })
    const m = r.projeto.moveis.find((x) => x.nome === 'Cama com bicama'), els = r.projeto.elementos.filter((e) => e.movel === m.id)
    const tampo = els.find((e) => e.orient === 'horizontal' && e.y + e.A === 900)
    expect(tampo.P).toBe(150)
    // a frente do tampo encosta na cabeceira: quina reta, sem fresta
    expect(tampo.raio).toBe(0)
    const cabeceira = els.find((e) => e.orient === 'vertical' && e.A === 900)
    expect(cabeceira.z - tampo.z).toBe(150)
    // a cama e a bicama começam depois da cabeceira
    expect(Math.min(...els.filter((e) => e.ap === 'cama').map((e) => e.z))).toBeGreaterThan(cabeceira.z + cabeceira.P)
    expect(els.some((e) => e.ap === 'ledbarra' && e.y === 900)).toBe(true)
    const pl = comAltura(CASOS_INFANTIL.plantas.principal), g = infantil.gerar(pl, { ...SOL_INFANTIL, estilo: 'claro' }, 'claro'), c = { ...g.melhores[0] }
    infantil.montar(c, g.L, 'claro')
    expect(c.eletrica.novos.some((p) => /USB no tampo atrás da cabeceira/.test(p.para))).toBe(true)
  })
})

describe('quarto de duas crianças', () => {
  const camas = (r) => r.projeto.moveis.filter((m) => m.nome.startsWith('Cama')).length
  it('planta do Pedro: duas camas, a segunda com a cabeceira na parede e o lado longo solto', () => {
    const r = gerarComMotor({ planta: CASOS_IRREGULARES.plantas.pedro, tipo: 'quarto_infantil', estilo: { id: 'americano', nome: 'Americano' }, pedido: { pessoas: 2 } })
    expect(camas(r)).toBe(2)
    expect(r.motivos.join(' ')).not.toMatch(/padrão do cômodo|uma cama/)
  }, 90_000)
  it('planta pequena onde as duas camas tiram a mesa: uma cama com bicama e a mesa de estudo', () => {
    const r = gerarComMotor({ planta: CASOS_INFANTIL.plantas.principal, tipo: 'quarto_infantil', estilo: { id: 'claro', nome: 'Claro' }, pedido: { pessoas: 2 } })
    const nomes = r.projeto.moveis.map((m) => m.nome)
    expect(nomes).toContain('Cama com bicama')
    expect(nomes.some((n) => n.startsWith('Mesa de estudo'))).toBe(true)
    expect(r.motivos[0]).toMatch(/uma cama com bicama no lugar de duas camas/)
  }, 90_000)
  it('com beliche as duas crianças dormem na mesma cama e a mesa é para dois', () => {
    const r = gerarComMotor({ planta: CASOS_INFANTIL.plantas.principal, tipo: 'quarto_infantil', estilo: { id: 'claro', nome: 'Claro' }, pedido: { pessoas: 2, beliche: true } })
    const nomes = r.projeto.moveis.map((m) => m.nome)
    expect(nomes.filter((n) => /^(Cama|Beliche)/.test(n))).toEqual(['Beliche'])
    expect(nomes).toContain('Mesa de estudo para dois')
    expect(nomes).not.toContain('Painel e prateleira de livros ao longo da cama')
    expect(r.projeto.elementos.some((e) => e.ap === 'beliche')).toBe(true)
  }, 90_000)
  it('quarto do Pedro com parede em diagonal: bicama e mesa em vez de duas camas sem mesa', () => {
    const planta = { cantos: [[3250, 0], [3250, 3300], [2100, 3300], [0, 4450], [0, 0]], pe_direito: 2700, pilares: [], pontos: [], detalhes: [], aberturas: [{ tipo: 'janela', parede: 0, x: 1440, largura: 1200, altura: 1200, peitoril: 1000 }, { tipo: 'porta', parede: 3, x: 100, largura: 800, altura: 2100, lado: 'esq', abre: 'dentro' }] }
    const r = gerarComMotor({ planta, tipo: 'quarto_infantil', estilo: { id: 'industrial', nome: 'Industrial' }, pedido: { pessoas: 2 } })
    const nomes = r.projeto.moveis.map((m) => m.nome)
    // vão de 1,50 m: portas de abrir (formato aprovado pelo Pedro em 22/12)
    expect(nomes).toEqual(expect.arrayContaining(['Cama com bicama', 'Guarda-roupa de abrir']))
    expect(nomes.some((n) => n.startsWith('Mesa de estudo'))).toBe(true)
    expect(r.motivos.join(' ')).not.toMatch(/sem mesa de estudo/)
    // mesa de um lugar: a segunda criança ganha a dela na parede curta, ao lado da janela (Pedro, 21/12)
    const mesas = r.projeto.moveis.filter((m) => m.nome === 'Mesa de estudo')
    expect(mesas).toHaveLength(2)
    expect(r.motivos.join(' ')).not.toMatch(/mesa de 1\d00 \(pedido|tela/)
  }, 90_000)
})

// (Pedro, 22/12) a mesa do solteiro era sempre a mesma: agora a planta escolhe o formato (piloto aprovado)
describe('quarto infantil: formato da mesa pela planta', () => {
  const gerarCom = (planta, extra = {}) => {
    const r = infantil.gerar(comAltura({ ...planta, ...extra }), { ...SOL_INFANTIL, estilo: 'industrial' }, 'industrial')
    return { r, c: r.melhores[0] }
  }
  it('quarto estreito ganha a mesa em L; quarto mínimo, a compacta com o guarda-roupa inteiro', () => {
    const p3 = gerarCom(CASOS_INFANTIL.plantas.p3).c, p1 = gerarCom(CASOS_INFANTIL.plantas.p1).c
    expect(p3.mesa.formato).toBe('L')
    expect(p3.mesa.braco.L).toBeGreaterThanOrEqual(700)
    expect(p1.mesa.formato).toBe('compacta')
    expect(p1.mesa.P).toBe(450)
    expect(p1.guarda.w).toBeGreaterThanOrEqual(1500)
  })
  it('cada formato pedido sai sem falha do verificador, ou volta para o da planta com o motivo', () => {
    for (const id of ['principal', 'p1', 'p3']) for (const f of infantil.FORMATOS_MESA) {
      const { r, c } = gerarCom(CASOS_INFANTIL.plantas[id], { mesaFormato: f })
      const { falhas } = infantil.falhas(c, r.L, infantil.montar(c, r.L, 'industrial'))
      expect(falhas, `${id}/${f}`).toEqual([])
      if (c.mesa.formato !== f) expect(r.cessoes.some((t) => t.includes('não coube nesta planta')), `${id}/${f}`).toBe(true)
    }
  }, 180_000)
  it('mesa em L tem o braço apoiado na ponta e a cadeira fora dele', () => {
    const { r, c } = gerarCom(CASOS_INFANTIL.plantas.p3)
    const m = infantil.montar(c, r.L, 'industrial'), k = m.arranjo.moveis.findIndex((x) => x.nome.startsWith('Mesa de estudo em L'))
    const els = m.moveis[k]
    expect(els.some((e) => e.id === 'tb')).toBe(true)
    expect(els.some((e) => e.id.startsWith('bq') || e.id === 'bpc' || e.id === 'bpe')).toBe(true)
    const cad = els.find((e) => e.ap === 'cadeirahome'), b = c.mesa.braco, x0 = b.s0 - c.mesa.s0, x1 = b.s1 - c.mesa.s0
    expect(cad.x >= x1 - 1 || cad.x + cad.L <= x0 + 1).toBe(true)
  })
})

describe('pedido: formato da mesa', () => {
  it('"Pela planta" não fixa nada; um formato vai para a planta do motor', async () => {
    expect(plantaDoPedido('quarto_solteiro', {}, { mesaFormato: 'auto' }).mesaFormato).toBeUndefined()
    expect(plantaDoPedido('quarto_solteiro', {}, { mesaFormato: 'L' }).mesaFormato).toBe('L')
    expect(plantaDoPedido('quarto_solteiro', {}, { mesaFormato: 'redonda' }).mesaFormato).toBeUndefined()
  })
})

describe('quarto de casal: painel da TV pela planta', () => {
  const ESTREITO = {
    cantos: [[0, 0], [3000, 0], [3000, 5200], [0, 5200]], pe_direito: 2700, pontos: [],
    aberturas: [
      { id: 'porta', tipo: 'porta', parede: 0, x: 2150, largura: 800, altura: 2100, peitoril: 0, lado: 'esq', abre: 'dentro' },
      { id: 'janela', tipo: 'janela', parede: 2, x: 900, largura: 1200, altura: 1200, peitoril: 1000 },
    ],
  }
  // o arranjo não depende do formato da TV nem do estilo: gera uma vez por planta
  const arranjos = new Map()
  const montado = (planta, tvFormato = null, estilo = 'industrial') => {
    const pl = comAltura(planta)
    if (!arranjos.has(planta)) arranjos.set(planta, quarto.gerar(pl, SOLICITACAO))
    const r0 = arranjos.get(planta), r = { ...r0, L: { ...r0.L, tvFormato } }, c = { ...r.melhores[0] }
    for (const k of ['cama', 'tv', 'guarda', 'mesa']) c[k] = { ...c[k] }
    const m = quarto.montar(c, r.L, estilo)
    return { r, c, m, pl, els: m.moveis[m.arranjo.moveis.findIndex((x) => x.nome === 'Painel da TV')] }
  }
  it('cada planta ganha um formato: parede inteira, torre com guarda-roupa curto e rack raso no quarto estreito', () => {
    expect(montado(CASOS_QUARTO.plantas.principal).c.tv.formato).toBe('parede')
    expect(montado(CASOS_QUARTO.plantas.p2).c.tv.formato).toBe('torre')
    const e = montado(ESTREITO)
    expect(e.c.tv.formato).toBe('rasa')
    expect(e.c.tv.prof).toBeLessThan(300)
  }, 60_000)
  it('todo formato sai sem colisão, com a tela no eixo da cama e sem passar do teto', () => {
    for (const id of ['principal', 'p1', 'p2', 'p3']) for (const f of ['compacta', 'parede', 'torre', 'rasa']) for (const estilo of ['claro', 'industrial', 'americano']) {
      const { r, c, m, pl, els } = montado(CASOS_QUARTO.plantas[id], f, estilo), nome = `${id}/${f}/${estilo}`
      const p = projetoDoMotor(m, pl), amb = { ...(p.amb || {}), L: r.L.caixa.x1, P: r.L.caixa.z1, A: r.L.pe, planta: pl }
      expect(conferir({ ...p, amb }).conexoes.filter((x) => x.tipo === 'erro').map((x) => x.detalhe), nome).toEqual([])
      const tv = els.find((e) => e.id === 'tv'), eixo = c.tv.p.local(c.cama.p.mundo(c.cama.s, 0))[0]
      if (!c.tv.desvio) expect(Math.abs(c.tv.s0 + tv.x + tv.L / 2 - eixo), nome).toBeLessThan(1)
      expect(Math.max(...els.map((e) => e.y + (e.A || 0))), nome).toBeLessThanOrEqual(r.L.pe)
      if (c.tv.formato !== f) expect(c.formatoNaoCoube, nome).toContain('não coube nesta planta')
    }
  }, 60_000)
  it('rack comprido sai em módulos e painel de marcenaria em chapas que cabem no MDF', () => {
    const { els, c } = montado(CASOS_QUARTO.plantas.p2, 'parede', 'americano')
    expect(c.tv.rack).toBeGreaterThan(2000)
    expect(els.filter((e) => e.tipo === 'caixa').every((e) => e.L <= 2000)).toBe(true)
    expect(els.filter((e) => e.id === 'pn' || /^pn\d+$/.test(e.id)).every((e) => e.L <= 1830)).toBe(true)
  })
  it('o pedido fixa o formato; "Pela planta" e valor desconhecido não fixam nada', () => {
    expect(plantaDoPedido('quarto_casal', {}, { tvFormato: 'torre' }).tvFormato).toBe('torre')
    expect(plantaDoPedido('quarto_casal', {}, { tvFormato: 'auto' }).tvFormato).toBeUndefined()
    expect(plantaDoPedido('quarto_casal', {}, { tvFormato: 'redonda' }).tvFormato).toBeUndefined()
  })
})

describe('sala: parede da TV pela planta', () => {
  const arranjos = new Map()
  const montado = (id, estilo, tvFormato = null) => {
    const pl = comAltura(CASOS_SALA.plantas[id]), k = `${id}/${estilo}`
    if (!arranjos.has(k)) arranjos.set(k, sala.gerar(pl, { ...SOL_SALA, estilo }, estilo))
    const r = arranjos.get(k), c = { ...r.melhores[0], tv: { ...r.melhores[0].tv } }, L = { ...r.L, tvFormato }, m = sala.montar(c, L, estilo)
    const p = projetoDoMotor(m, pl), amb = { ...(p.amb || {}), L: L.caixa.x1, P: L.caixa.z1, A: L.pe, planta: pl }
    return { c, p, tv: m.moveis[0], erros: conferir({ ...p, amb }).conexoes.filter((x) => x.tipo === 'erro').map((x) => x.detalhe) }
  }
  /** Módulos de um lado da TV, sem a posição: o que os dois lados têm de ter igual. */
  const lado = (tv, qual) => tv.filter((e) => ['es', 'em', 'rkl'].some((p) => String(e.id).startsWith(p + qual)))
    .map((e) => [e.id.replace(qual, ''), e.tipo, Math.round(e.L), e.y, e.A, e.n || 0, e.N || 0, e.G || 0, !!e.cfgPortas].join()).sort()

  it('todo formato sai sem colisão, sem bloquear frente e com os dois lados da TV iguais em módulos e largura', () => {
    for (const [id, estilo] of [['p3', 'industrial'], ['principal', 'claro']]) for (const f of [null, ...FORMATOS_TV_SALA]) {
      const { c, p, tv, erros } = montado(id, estilo, f), nome = `${id}/${estilo}/${f}`
      expect(erros, nome).toEqual([])
      expect(frentesBloqueadas(p).map((b) => `${b.de} bate em ${b.em}`), nome).toEqual([])
      if (c.tv.formato !== 'lado') expect(lado(tv, 'esq'), nome).toEqual(lado(tv, 'dir'))
      if (c.tv.formato === 'parede') expect(lado(tv, 'esq').length, nome).toBeGreaterThan(0)
      if (f && c.tv.formato !== f) expect(c.formatoNaoCoube, nome).toContain('não coube nesta planta')
    }
  }, 90_000)
  it('a estante vai só até onde o estilo pede: o industrial não enche a parede', () => {
    const larguras = (id, estilo) => { const { c } = montado(id, estilo, 'parede'); return c.extras.filter((x) => x.tipo === 'estante' && x.p === c.T && x.lado).map((x) => x.L) }
    expect(larguras('p3', 'industrial')).toHaveLength(2)
    expect(Math.max(...larguras('p3', 'industrial'))).toBeLessThanOrEqual(900)
    expect(Math.max(...larguras('principal', 'claro'))).toBeLessThanOrEqual(1400)
  }, 90_000)
  it('estante de um lado só entra apenas pelo pedido', () => {
    expect(montado('principal', 'claro').c.tv.formato).toBe('parede')
    expect(plantaDoPedido('sala', {}, { tvFormato: 'lado' }).tvFormato).toBe('lado')
    expect(plantaDoPedido('sala', {}, { tvFormato: 'torre' }).tvFormato).toBeUndefined()
  }, 90_000)
})

describe('sala: estante solta e vinhos pela planta', () => {
  const arranjos = new Map()
  const montado = (id, estilo, pedido = {}, sol = SOL_SALA_ESTAR) => {
    const pl = comAltura(CASOS_SALA.plantas[id]), k = `${id}/${estilo}/${sol === SOL_SALA}`
    if (!arranjos.has(k)) arranjos.set(k, sala.gerar(pl, { ...sol, estilo }, estilo))
    const r = arranjos.get(k), c = { ...r.melhores[0], tv: { ...r.melhores[0].tv } }, L = { ...r.L, estanteFormato: null, vinhosFormato: null, ...pedido }
    const p = projetoDoMotor(sala.montar(c, L, estilo), pl), amb = { ...(p.amb || {}), L: L.caixa.x1, P: L.caixa.z1, A: L.pe, planta: pl }
    return { c, p, erros: conferir({ ...p, amb }).conexoes.filter((x) => x.tipo === 'erro').map((x) => x.detalhe) }
  }

  it('todo formato sai sem colisão e sem bloquear frente', () => {
    const pedidos = [{}, ...FORMATOS_ESTANTE_SALA.map((f) => ({ estanteFormato: f })), ...FORMATOS_VINHOS_SALA.map((f) => ({ vinhosFormato: f }))]
    for (const estilo of ['industrial', 'midcentury']) for (const pedido of pedidos) {
      const { c, p, erros } = montado('p2', estilo, pedido), nome = `${estilo}/${JSON.stringify(pedido)}`
      expect(erros, nome).toEqual([])
      expect(frentesBloqueadas(p).map((b) => `${b.de} bate em ${b.em}`), nome).toEqual([])
      if (pedido.estanteFormato && c.estanteFormato !== pedido.estanteFormato) expect(c.estanteNaoCoube, nome).toContain('não coube nesta planta')
      if (pedido.vinhosFormato && !c.vinhosFormato) expect(c.vinhosNaoCoube, nome).toContain('não coube')
    }
  }, 120_000)
  it('vinho só sai em móvel próprio: X no industrial, armário no mid-century, e nenhum sozinho na sala de TV', () => {
    const vinhos = (p) => p.elementos.filter((e) => e.ap === 'vinhos')
    expect(montado('p2', 'industrial').c.vinhosFormato).toBe('xis')
    expect(montado('p2', 'midcentury').c.vinhosFormato).toBe('armario')
    for (const estilo of ['industrial', 'midcentury']) for (const v of vinhos(montado('p2', estilo).p)) expect(v.xis || v.colmeia === false, estilo).toBe(true)
    expect(montado('p2', 'midcentury', {}, SOL_SALA).c.vinhosFormato).toBeUndefined()
  }, 120_000)
  it('cada vão do X leva duas chapas soltas, cruzadas e com a pegada do vão', () => {
    const { p } = montado('p2', 'industrial', { vinhosFormato: 'xis' }), xs = p.elementos.filter((e) => e.tipo === 'painel' && e.xis), vaos = p.elementos.filter((e) => e.ap === 'vinhos' && e.xis)
    expect(vaos.length).toBeGreaterThan(0)
    expect(xs).toHaveLength(2 * vaos.length)
    for (const e of xs) { const [w, h] = pegadaInclinada(e); expect(Math.max(Math.abs(w - vaos[0].L), Math.abs(h - vaos[0].A))).toBeLessThan(2) }
  }, 60_000)
  it('o pedido passa os formatos e recusa o que não vale no cômodo', () => {
    expect(plantaDoPedido('sala_estar', {}, { estanteFormato: 'nicho', vinhosFormato: 'xis' })).toMatchObject({ estanteFormato: 'nicho', vinhosFormato: 'xis' })
    expect(plantaDoPedido('sala', {}, { estanteFormato: 'nicho' }).estanteFormato).toBeUndefined()
    expect(plantaDoPedido('sala', {}, { vinhosFormato: 'auto' }).vinhosFormato).toBeUndefined()
  })
})

describe('sala: bancada baixa pela planta', () => {
  const arranjos = new Map()
  const montado = (id, estilo, bancadaFormato = null) => {
    const pl = comAltura(CASOS_SALA.plantas[id]), k = `${id}/${estilo}`
    if (!arranjos.has(k)) arranjos.set(k, sala.gerar(pl, { ...SOL_SALA, estilo }, estilo))
    const r = arranjos.get(k), c = { ...r.melhores[0], tv: { ...r.melhores[0].tv } }, L = { ...r.L, bancadaFormato }
    const p = projetoDoMotor(sala.montar(c, L, estilo), pl), amb = { ...(p.amb || {}), L: L.caixa.x1, P: L.caixa.z1, A: L.pe, planta: pl }
    return { c, p, erros: conferir({ ...p, amb }).conexoes.filter((x) => x.tipo === 'erro').map((x) => x.detalhe) }
  }

  it('todo formato sai sem colisão, sem bloquear frente e fora da parede da TV', () => {
    for (const [id, estilo] of [['p3', 'industrial'], ['p2', 'industrial']]) for (const f of [null, ...FORMATOS_BANCADA]) {
      const { c, p, erros } = montado(id, estilo, f), nome = `${id}/${estilo}/${f}`
      expect(erros, nome).toEqual([])
      expect(frentesBloqueadas(p).map((b) => `${b.de} bate em ${b.em}`), nome).toEqual([])
      expect(c.extras.filter((x) => x.tipo === 'bancada' && x.formato && x.p === c.T), nome).toEqual([])
      if (f && c.bancadaFormato !== f) expect(c.bancadaNaoCoube, nome).toContain('não coube nesta planta')
    }
  }, 90_000)
  it('a planta escolhe: L no canto atrás do sofá solto e aparador ao lado dele', () => {
    expect(montado('p3', 'industrial').c.bancadaFormato).toBe('canto')
    expect(montado('p2', 'industrial').c.bancadaFormato).toBe('aparador')
  }, 90_000)
  it('o pedido passa o formato e recusa um que não existe', () => {
    for (const tipo of ['sala', 'sala_estar']) {
      expect(plantaDoPedido(tipo, {}, { bancadaFormato: 'janela' }).bancadaFormato).toBe('janela')
      expect(plantaDoPedido(tipo, {}, { bancadaFormato: 'auto' }).bancadaFormato).toBeUndefined()
      expect(plantaDoPedido(tipo, {}, { bancadaFormato: 'redonda' }).bancadaFormato).toBeUndefined()
    }
  })
})

describe('quarto de casal: guarda-roupa pela planta', () => {
  // suíte de 4,2 × 5,6: a parede do guarda-roupa tem os 4,2 m livres
  const SUITE = {
    cantos: [[0, 0], [4200, 0], [4200, 5600], [0, 5600]], pe_direito: 2700, pontos: [],
    aberturas: [
      { id: 'janela', tipo: 'janela', parede: 1, x: 2200, largura: 1200, altura: 1200, peitoril: 1000 },
      { id: 'porta', tipo: 'porta', parede: 2, x: 200, largura: 800, altura: 2100, peitoril: 0, lado: 'esq', abre: 'dentro' },
    ],
  }
  const SEM_MESA = solicitacaoDoPedido('quarto_casal', SOLICITACAO, { mesa: false })
  const arranjos = new Map()
  const montado = (planta, guardaFormato = null, { estilo = 'industrial', sol = SOLICITACAO, ...mais } = {}) => {
    const pl = comAltura(planta)
    if (!arranjos.has(planta)) arranjos.set(planta, new Map())
    if (!arranjos.get(planta).has(sol)) arranjos.get(planta).set(sol, quarto.gerar(pl, sol))
    const r = arranjos.get(planta).get(sol), L = { ...r.L, guardaFormato, ...mais }, c = { ...r.melhores[0] }
    for (const k of ['cama', 'tv', 'guarda', 'mesa']) c[k] = { ...c[k] }
    const m = quarto.montar(c, L, estilo)
    const p = projetoDoMotor(m, pl), amb = { ...(p.amb || {}), L: L.caixa.x1, P: L.caixa.z1, A: L.pe, planta: pl }
    return { c, m, erros: conferir({ ...p, amb }).conexoes.filter((x) => x.tipo === 'erro').map((x) => x.detalhe) }
  }
  const P = CASOS_QUARTO.plantas

  it('cada planta ganha um formato: portas de abrir no vão curto, até a parede e reto', () => {
    expect(montado(P.p1).c.guarda.formato).toBe('reta')
    expect(montado(P.p2).c.guarda.formato).toBe('abrir')
    expect(montado(P.principal).c.guarda.formato).toBe('reta')
    const s = montado(SUITE, null, { sol: SEM_MESA }).c.guarda
    expect([s.formato, s.s0, s.s1]).toEqual(['inteira', 0, 4200])
  }, 60_000)

  it('todo formato sai sem colisão e sem passar do teto; o que não cabe avisa', () => {
    for (const id of ['principal', 'p1', 'p2', 'p3']) for (const f of ['reta', 'inteira', 'abrir', 'tv']) for (const estilo of ['claro', 'industrial', 'americano']) {
      const { c, m, erros } = montado(P[id], f, { estilo, sol: SEM_MESA }), nome = `${id}/${f}/${estilo}`
      expect(erros, nome).toEqual([])
      const topo = m.arranjo.moveis.flatMap((mv, i) => (/uarda-roupa/.test(mv.nome) ? m.moveis[i].map((e) => (mv.altura_do_chao_mm || 0) + e.y + (e.orient === 'horizontal' ? e.e : e.A || 0)) : []))
      expect(Math.max(...topo), nome).toBeLessThanOrEqual(P[id].pe_direito)
      if (c.guarda.formato !== f) expect(c.guardaNaoCoube, nome).toContain('não coube nesta planta')
    }
  }, 60_000)

  it('de abrir leva a configuração de cada porta e nenhuma folha de correr (o contrato aceita até 4)', () => {
    const larga = montado(SUITE, 'abrir', { sol: SEM_MESA }).m.moveis.flat().find((e) => e.tipo === 'caixa' && e.cfgPortas?.length)
    expect(larga.n).toBe(8)
    const { m } = montado(P.principal, 'abrir', { sol: SEM_MESA }), caixa = m.moveis[m.arranjo.moveis.findIndex((x) => x.nome === 'Guarda-roupa do casal')].find((e) => e.tipo === 'caixa')
    expect(caixa.n).toBe(8)
    expect(caixa.cfgPortas).toHaveLength(8)
    expect(caixa.folhasCorrer).toBeUndefined()
  }, 60_000)

  it('com a TV no meio, a tela segue no eixo da cama e entre as duas torres', () => {
    const { c } = montado(P.principal, 'tv', { sol: SEM_MESA })
    expect(c.guarda.formato).toBe('tv')
    expect(c.tv.formato).toBe('nicho')
    expect(Math.abs(c.tv.eixo - c.tv.p.local(c.cama.p.mundo(c.cama.s, 0))[0])).toBeLessThan(1)
    expect([c.tv.s0, c.tv.s1]).toEqual([c.guarda.nicho.x0, c.guarda.nicho.x1])
  }, 60_000)

  // o que tem em cada coluna, da esquerda para a direita (gaveteiro, cabideiro e chapas), com a altura de cada peça
  const colunasPorDentro = (ficha) => ficha.vao.filhos.map((c) => JSON.stringify(c.filhos.map((f) => [f.altura, f.conteudo])))

  it('com seis portas ou mais, as duas pontas são iguais por dentro e o centro é do casal; com quatro, não muda', () => {
    const ficha = (formato, L) => fichasDaGuarda({ formato, parede: 'A', p: { comprimento: L }, s0: 0, s1: L, L, prof: 600, topo: 2650 }, { puxGuarda: 'alca' })[0]
    for (const [formato, L, colunas] of [['abrir', 2900, 3], ['abrir', 3900, 4], ['reta', 2600, 3], ['reta', 3400, 5]]) {
      const cs = colunasPorDentro(ficha(formato, L)), nome = `${formato}/${L}`
      expect(cs, nome).toHaveLength(colunas)
      expect(cs[0], nome).toBe(cs.at(-1))
      expect(cs[1], nome).not.toBe(cs[0])
    }
    const quatro = colunasPorDentro(ficha('abrir', 1900))
    expect(quatro).toHaveLength(2)
    expect(quatro[0]).not.toBe(quatro[1])
  })

  it('no L e nas torres da TV, as pontas de fora têm as gavetas pessoais', () => {
    const { c } = montado(SUITE, 'L', { sol: SEM_MESA }), [f] = fichasDaGuarda(c.guarda, { puxGuarda: 'alca' })
    const pontas = f.pernas.map((p) => (p.lugar.parede === f.canto.lugar.canto.split('-')[0] ? colunasPorDentro(p)[0] : colunasPorDentro(p).at(-1)))
    expect(pontas).toHaveLength(2)
    expect(pontas[0]).toBe(pontas[1])
    const torres = fichasDaGuarda({ formato: 'tv', parede: 'A', p: { comprimento: 4200 }, s0: 0, s1: 4200, L: 4200, prof: 600, topo: 2650, nicho: { x0: 1300, x1: 3300, base: 2050 } }, { puxGuarda: 'alca' })
    expect(colunasPorDentro(torres[0])[0]).toBe(colunasPorDentro(torres[1]).at(-1))
  }, 60_000)

  const portasDoL = (m) => m.moveis.flatMap((els, i) => (/em L/.test(m.arranjo.moveis[i].nome) ? els : [])).filter((e) => ['caixa', 'porta'].includes(e.tipo) && e.n > 0)
  const larguras = (e) => (e.tipo === 'porta' ? [e.L] : Array.from({ length: e.n }, () => (e.L - 4 - 3 * (e.n - 1)) / e.n))

  it('em L só pelo pedido, com todas as portas da mesma largura; a do canto só cresce se o cliente pedir', () => {
    expect(montado(SUITE, null, { sol: SEM_MESA }).c.guarda.formato).not.toBe('L')
    for (const estilo of ['claro', 'industrial', 'americano', 'organico']) {
      const { c, m, erros } = montado(SUITE, 'L', { estilo, sol: SEM_MESA }), ls = portasDoL(m).flatMap(larguras)
      expect([c.guarda.formato, erros], estilo).toEqual(['L', []])
      expect(portasDoL(m).filter((e) => e.tipo === 'porta'), estilo).toHaveLength(2)
      expect(Math.max(...ls) - Math.min(...ls), estilo).toBeLessThan(1.5)
      const maior = montado(SUITE, 'L', { estilo, sol: SEM_MESA, portaCantoMaior: true }).m, canto = portasDoL(maior).filter((e) => e.tipo === 'porta')
      expect(canto.every((e) => e.L > 590), estilo).toBe(true)
    }
    expect(plantaDoPedido('quarto_casal', {}, { guardaFormato: 'L', portaCanto: 'maior' })).toEqual({ guardaFormato: 'L', portaCantoMaior: true })
    expect(plantaDoPedido('quarto_casal', {}, { guardaFormato: 'reta', portaCanto: 'maior' })).toEqual({ guardaFormato: 'reta' })
  }, 60_000)

  it('sem espaço para dois braços de verdade, o L não entra e o motor avisa', () => {
    const { c } = montado(P.principal, 'L', { sol: SEM_MESA })
    expect(c.guarda.formato).not.toBe('L')
    expect(c.guardaNaoCoube).toContain('em L no canto: não coube')
  }, 60_000)

  it('guarda-roupa compacto não cresce sozinho; o pedido fixa o formato', () => {
    expect(montado(SUITE, null, { sol: SEM_MESA, guardaCompacta: true }).c.guarda.formato).toBe('reta')
    expect(plantaDoPedido('quarto_casal', {}, { guardaFormato: 'abrir', guarda_roupa: 'compacto' })).toEqual({ guardaFormato: 'abrir', guardaCompacta: true })
    expect(plantaDoPedido('quarto_casal', {}, { guardaFormato: 'auto' })).toEqual({})
    expect(plantaDoPedido('quarto_casal', {}, { guardaFormato: 'redondo' })).toEqual({})
  }, 60_000)
})

describe('quarto de casal: toda porta e gaveta abre', () => {
  const montado = (r, pl, estilo, pedido) => {
    const c = { ...r.melhores[0] }
    for (const k of ['cama', 'tv', 'guarda', 'mesa']) c[k] = { ...c[k] }
    return projetoDoMotor(quarto.montar(c, { ...r.L, ...pedido }, estilo), pl)
  }
  const nomes = (p) => frentesBloqueadas(p).map((b) => `${b.de} bate em ${b.em}`)
  for (const [id, planta] of Object.entries(CASOS_QUARTO.plantas)) it(`${id}: nenhum armário fica na frente do outro, nos 7 estilos e nos formatos do pedido`, () => {
    const pl = comAltura(planta), r = quarto.gerar(pl, SOLICITACAO)
    for (const estilo of ESTILOS) for (const pedido of [{}, { tvFormato: 'parede' }, { tvFormato: 'torre' }, { guardaFormato: 'tv' }, { mesaFormato: 'reta' }]) {
      expect(nomes(montado(r, pl, estilo, pedido)), `${id}/${estilo}/${JSON.stringify(pedido)}`).toEqual([])
    }
  }, 60_000)
  it('acusa a torre na frente da estante do canto', () => {
    const caixa = (id, movel, x, z, rot) => ({ id, movel, tipo: 'caixa', x, y: 0, z, L: 500, A: 700, P: 350, e: 18, R: 0, D: 0, N: 0, n: 1, fundo: true, frente: 'lisa', rot })
    const p = { moveis: [{ id: 'm1', nome: 'Estante' }, { id: 'm2', nome: 'Torre' }], elementos: [caixa('a', 'm1', 0, 0, 0), caixa('b', 'm2', 0, 400, 90)] }
    expect(nomes(p)).toContain('Estante bate em Torre')
    expect(nomes({ ...p, elementos: [p.elementos[0], caixa('b', 'm2', 0, 1000, 90)] })).toEqual([])
  })
})

describe('quarto de casal: escrivaninha pela planta', () => {
  const arranjos = new Map()
  const montado = (id, mesaFormato = null, estilo = 'industrial') => {
    const pl = comAltura(CASOS_QUARTO.plantas[id])
    if (!arranjos.has(id)) arranjos.set(id, quarto.gerar(pl, SOLICITACAO))
    const r = arranjos.get(id), c = { ...r.melhores[0] }
    for (const k of ['cama', 'tv', 'guarda', 'mesa']) c[k] = { ...c[k] }
    const m = quarto.montar(c, { ...r.L, mesaFormato }, estilo)
    return { r, c, m, pl }
  }
  it('cada planta ganha um formato: junto do guarda-roupa, compacta na parede curta e reta', () => {
    expect(montado('p2').c.mesa.formato).toBe('integrada')
    expect(montado('p1').c.mesa.formato).toBe('compacta')
    expect(montado('principal').c.mesa.formato).toBe('reta')
  }, 60_000)
  it('todo formato sai sem erro do verificador; o que não cabe avisa', () => {
    for (const id of Object.keys(CASOS_QUARTO.plantas)) for (const f of ['reta', 'integrada', 'corrida', 'compacta', 'penteadeira']) for (const estilo of ['claro', 'industrial', 'organico']) {
      const { r, c, m, pl } = montado(id, f, estilo), nome = `${id}/${f}/${estilo}`, p = projetoDoMotor(m, pl)
      const amb = { ...(p.amb || {}), L: r.L.caixa.x1, P: r.L.caixa.z1, A: r.L.pe, planta: pl }
      expect(conferir({ ...p, amb }).conexoes.filter((x) => x.tipo === 'erro').map((x) => x.detalhe), nome).toEqual([])
      if (c.mesa.formato !== f) expect(c.mesaNaoCoube, nome).toContain('não coube nesta planta')
    }
  }, 60_000)
  it('penteadeira troca o monitor pelo espelho', () => {
    const { m } = montado('principal', 'penteadeira'), els = m.moveis[m.arranjo.moveis.findIndex((x) => x.nome === 'Penteadeira')]
    expect(els.some((e) => e.ap === 'espelhobanho')).toBe(true)
    expect(els.some((e) => e.ap === 'monitor')).toBe(false)
  }, 60_000)
  it('o pedido fixa o formato; "Pela planta" não fixa', () => {
    expect(plantaDoPedido('quarto_casal', {}, { mesaFormato: 'integrada' }).mesaFormato).toBe('integrada')
    expect(plantaDoPedido('quarto_casal', {}, { mesaFormato: 'auto' }).mesaFormato).toBeUndefined()
  })
})

describe('quarto de casal: estante ao lado da escrivaninha pela planta', () => {
  const arranjos = new Map()
  const montado = (id, estanteFormato = null, estilo = 'industrial') => {
    const pl = comAltura(CASOS_QUARTO.plantas[id])
    if (!arranjos.has(id)) arranjos.set(id, quarto.gerar(pl, SOLICITACAO))
    const r = arranjos.get(id), c = { ...r.melhores[0] }
    for (const k of ['cama', 'tv', 'guarda', 'mesa']) c[k] = { ...c[k] }
    return { r, c, m: quarto.montar(c, { ...r.L, estanteFormato }, estilo), pl }
  }
  const daMesa = (c) => c.complementos.find((x) => x.formato)
  const pecas = (m, re) => m.moveis[m.arranjo.moveis.findIndex((x) => re.test(x.nome))]
  it('cada planta ganha um formato: até o teto, junto do guarda-roupa ou prateleiras sobre a mesa', () => {
    expect(daMesa(montado('principal').c).formato).toBe('torre')
    expect(daMesa(montado('p2').c).formato).toBe('torre')
    expect(daMesa(montado('p3').c).formato).toBe('prateleiras')
    expect(daMesa(montado('p1').c)).toBeUndefined()
  }, 60_000)
  it('junto do guarda-roupa, a estante tem o fundo dele e o armário de cima na mesma altura', () => {
    const { c, m } = montado('p2'), mv = m.arranjo.moveis.find((x) => x.nome === 'Estante até o teto ao lado da mesa')
    expect(mv.profundidade_mm).toBe(c.guarda.prof)
    expect(mv.altura_mm).toBe(c.guarda.topo)
    expect(pecas(m, /^Estante até o teto/).find((e) => e.id === 'ea').y).toBe(c.mesa.integrada.base)
  }, 60_000)
  it('as prateleiras da mesa correm por cima do armário baixo', () => {
    const { c, m } = montado('p3'), pa = pecas(m, /^Escrivaninha/).find((e) => e.id === 'pa')
    expect(pa.L).toBe(c.mesa.L + daMesa(c).largura)
  }, 60_000)
  it('todo formato abre as portas e sai sem erro do verificador; o que não cabe avisa', () => {
    for (const id of Object.keys(CASOS_QUARTO.plantas)) for (const f of ['reta', 'torre', 'prateleiras', 'baixa']) for (const estilo of ['claro', 'industrial', 'organico', 'americano']) {
      const { r, c, m, pl } = montado(id, f, estilo), nome = `${id}/${f}/${estilo}`, p = projetoDoMotor(m, pl)
      const amb = { ...(p.amb || {}), L: r.L.caixa.x1, P: r.L.caixa.z1, A: r.L.pe, planta: pl }
      expect(conferir({ ...p, amb }).conexoes.filter((x) => x.tipo === 'erro').map((x) => x.detalhe), nome).toEqual([])
      expect(frentesBloqueadas(p).map((b) => `${b.de} > ${b.em}`), nome).toEqual([])
      if (daMesa(c)?.formato !== f) expect(c.estanteNaoCoube, nome).toContain('não coube nesta planta')
    }
  }, 60_000)
  it('o pedido fixa o formato; "Pela planta" não fixa', () => {
    expect(plantaDoPedido('quarto_casal', {}, { estanteFormato: 'prateleiras' }).estanteFormato).toBe('prateleiras')
    expect(plantaDoPedido('quarto_casal', {}, { estanteFormato: 'auto' }).estanteFormato).toBeUndefined()
  })
})

describe('quarto de casal: cabeceira e criados pela planta', () => {
  const arranjos = new Map()
  const montado = (id, camaFormato = null, estilo = 'industrial') => {
    const pl = comAltura(CASOS_QUARTO.plantas[id])
    if (!arranjos.has(id)) arranjos.set(id, quarto.gerar(pl, SOLICITACAO))
    const r = arranjos.get(id), c = { ...r.melhores[0] }
    for (const k of ['cama', 'tv', 'guarda', 'mesa']) c[k] = { ...c[k] }
    const m = quarto.montar(c, { ...r.L, camaFormato }, estilo)
    return { r, c, m, pl }
  }
  it('cada planta ganha um formato: parede inteira com folga, cômoda onde falta armário', () => {
    expect(montado('principal').c.cama.formato).toBe('inteira')
    expect(montado('p1').c.cama.formato).toBe('comoda')
  }, 60_000)
  it('todo formato sai sem erro do verificador e sem porta ou gaveta bloqueada; o que não cabe avisa', () => {
    for (const id of Object.keys(CASOS_QUARTO.plantas)) for (const f of ['reta', 'inteira', 'comoda', 'ponte', 'nicho']) for (const estilo of ['claro', 'industrial', 'organico']) {
      const { r, c, m, pl } = montado(id, f, estilo), nome = `${id}/${f}/${estilo}`, p = projetoDoMotor(m, pl)
      const amb = { ...(p.amb || {}), L: r.L.caixa.x1, P: r.L.caixa.z1, A: r.L.pe, planta: pl }
      expect(conferir({ ...p, amb }).conexoes.filter((x) => x.tipo === 'erro').map((x) => x.detalhe), nome).toEqual([])
      expect(frentesBloqueadas(p), nome).toEqual([])
      if (c.cama.formato !== f) expect(c.camaNaoCoube, nome).toContain('não coube nesta planta')
    }
  }, 60_000)
  it('com pouco armário e sem janela na parede da cama, sai a ponte', () => {
    const pl = comAltura(CASOS_QUARTO.plantas.p1), r = quarto.gerar(pl, solicitacaoDoPedido('quarto_casal', SOLICITACAO, { mesa: false })), c = { ...r.melhores[0] }
    quarto.montar(c, r.L, 'claro')
    expect(c.cama.formato).toBe('ponte')
    expect(pl.aberturas.some((a) => a.tipo === 'janela' && 'ABCD'[a.parede] === c.cama.p.letra)).toBe(false)
  }, 60_000)
  it('o pedido fixa o formato; "Pela planta" não fixa', () => {
    expect(plantaDoPedido('quarto_casal', {}, { camaFormato: 'ponte' }).camaFormato).toBe('ponte')
    expect(plantaDoPedido('quarto_casal', {}, { camaFormato: 'auto' }).camaFormato).toBeUndefined()
  })
})

describe('quarto de solteiro: parede da cama pela planta', () => {
  const montado = (id, extra = {}, estilo = 'industrial') => {
    const pl = comAltura({ ...CASOS_INFANTIL.plantas[id], ...extra }), r = infantil.gerar(pl, { ...SOL_INFANTIL, estilo }, estilo), c = r.melhores[0], m = infantil.montar(c, r.L, estilo)
    return { r, c, m, p: projetoDoMotor(m, pl) }
  }
  it('sem estante de brinquedos saem os nichos; no quarto pequeno, a prateleira em L no canto', () => {
    expect(montado('p1').c.camas[0].formato).toBe('nichos')
    expect(montado('p3').c.camas[0].formato).toBe('canto')
    expect(montado('principal').c.camas[0].formato).toBe('reta')
  }, 60_000)
  it('no industrial os nichos de metalon ficam presos na parede sem pés, com a prateleira do meio no mesmo nível', () => {
    const { p } = montado('p1'), quadros = p.elementos.filter((e) => e.tipo === 'metalon' && e.y > 0 && !e.suspenso)
    expect(quadros).toHaveLength(2)
    const [alto, baixo] = quadros.map((e) => pecasNoAmbiente(e)), pes = (ps) => Math.min(...ps.map((q) => q.y0)), prats = (ps) => ps.filter((q) => q.g === 'prat-met').map((q) => q.y1)
    for (const ps of [alto, baixo]) expect(Math.min(...ps.filter((q) => q.g === 'travessa-fr').map((q) => q.y0))).toBe(pes(ps))
    expect(prats(baixo)).toEqual(prats(alto).slice(0, 2))
  }, 60_000)
  it('com beliche nada fica na altura da cama de cima, e o painel segue até o móvel vizinho', () => {
    const { c, m } = montado('p2', { beliche: true, camaFormato: 'nichos' }, 'claro'), k = m.arranjo.moveis.findIndex((x) => x.nome === 'Painel ao longo do beliche')
    expect(c.camas[0].formato).toBe('inteira')
    expect(c.camaNaoCoube).toContain('não coube nesta planta')
    expect(m.arranjo.moveis[k].largura_mm).toBeGreaterThan(c.camas[0].pS1 - c.camas[0].pS0 + 400)
    expect(m.moveis[k].every((e) => (e.y || 0) + e.A <= 900)).toBe(true)
  }, 60_000)
  it('cada formato sai sem falha do verificador e sem porta ou gaveta bloqueada', () => {
    for (const id of ['p1', 'p3']) for (const camaFormato of ['reta', 'canto', 'nichos']) for (const estilo of ['claro', 'industrial']) {
      const { r, c, m, p } = montado(id, { camaFormato }, estilo), nome = `${id}/${camaFormato}/${estilo}`
      expect(infantil.falhas(c, r.L, m).falhas, nome).toEqual([])
      expect(frentesBloqueadas(p), nome).toEqual([])
    }
  }, 90_000)
})

describe('quarto de solteiro: guarda-roupa pela planta', () => {
  const montado = (id, extra = {}, estilo = 'industrial') => {
    const pl = comAltura({ ...CASOS_INFANTIL.plantas[id], ...extra }), r = infantil.gerar(pl, { ...SOL_INFANTIL, estilo }, estilo), c = r.melhores[0], m = infantil.montar(c, r.L, estilo)
    return { r, c, m, p: projetoDoMotor(m, pl) }
  }
  it('mesa encostada vira conjunto com o guarda-roupa; parede sobrando, vai até ela', () => {
    const { c, m } = montado('principal'), k = m.arranjo.moveis.findIndex((x) => x.nome === 'Guarda-roupa: armário sobre a mesa')
    expect(c.guarda.formato).toBe('mesa')
    expect(m.arranjo.moveis[k]).toMatchObject({ largura_mm: c.mesa.w, profundidade_mm: 600 })
    expect(Math.min(...m.moveis[k].map((e) => e.y))).toBe(1900)
    expect(c.sobre.y1).toBe(1900)
    const p1 = montado('p1').c.guarda
    expect(p1.formato).toBe('inteira')
    expect(p1.w).toBeGreaterThan(1900)
  }, 60_000)
  it('no quarto estreito nenhum alto entra na frente da janela da parede vizinha', () => {
    const { r, c } = montado('p3'), frente = r.L.zonas.find((q) => q.tipo === 'degrau').frente
    expect(infantil.cruza(c.guarda.F, frente)).toBe(false)
    expect(c.cols.some((x) => infantil.cruza(infantil.ret(x.p, x.s0, x.s1, 0, x.P, 'coluna'), frente))).toBe(false)
  }, 60_000)
  it('cada formato sai sem falha do verificador, sem porta bloqueada, e o que não couber avisa', () => {
    for (const id of ['principal', 'p1']) for (const guardaFormato of ['reta', 'inteira', 'mesa', 'abrir']) for (const estilo of ['claro', 'industrial']) {
      const { r, c, m, p } = montado(id, { guardaFormato }, estilo), nome = `${id}/${guardaFormato}/${estilo}`
      expect(infantil.falhas(c, r.L, m).falhas, nome).toEqual([])
      expect(frentesBloqueadas(p), nome).toEqual([])
      if (c.guarda.formato !== guardaFormato) expect(c.guardaNaoCoube, nome).toContain('não coube nesta planta')
    }
  }, 90_000)
})

// (Pedro, 22/12) móvel nº 8 da lista: a estante de brinquedos escolhe o formato pela planta
describe('quarto de solteiro: estante de brinquedos pela planta', () => {
  const comAltura = (pl) => ({ ...pl, pontos: (pl.pontos || []).map((q) => ({ ...q, altura: q.y })) })
  const QUARTO_PEDRO = { cantos: [[3250, 0], [3250, 3300], [2100, 3300], [0, 4450], [0, 0]], pe_direito: 2700, pilares: [], pontos: [], detalhes: [], aberturas: [{ tipo: 'janela', parede: 0, x: 1440, largura: 1200, altura: 1200, peitoril: 1000 }, { tipo: 'porta', parede: 3, x: 100, largura: 800, altura: 2100, lado: 'esq', abre: 'dentro' }] }
  const montado = (planta, extra = {}, estilo = 'industrial') => {
    const pl = comAltura({ ...planta, ...extra }), r = infantil.gerar(pl, { ...SOL_INFANTIL, estilo }, estilo), c = r.melhores[0], m = infantil.montar(c, r.L, estilo)
    return { r, c, m, p: projetoDoMotor(m, pl), els: m.moveis[m.arranjo.moveis.findIndex((x) => /^(Estante|Torre) de brinquedos/.test(x.nome))] }
  }
  it('com largura ganha o banco de leitura, encostado no canto e com gavetão', () => {
    const { c, els } = montado(CASOS_INFANTIL.plantas.principal), assento = els.find((e) => e.id === 'ea')
    expect(c.estante).toMatchObject({ formato: 'banco', banco: 'fim' })
    expect(assento.y + assento.A).toBe(420)
    expect(Math.round(assento.x + assento.L)).toBe(Math.round(c.estante.w))
    expect(els.find((e) => e.tipo === 'gaveteiro')).toMatchObject({ G: 1, y: 0 })
  }, 60_000)
  it('sem parede de 800 livre, a torre estreita entra no canto que sobrou', () => {
    const { r, c, m } = montado(QUARTO_PEDRO)
    expect(c.estante.formato).toBe('torre')
    expect(c.estante.w).toBeLessThan(800)
    expect(infantil.falhas(c, r.L, m).limites.join(' ')).not.toContain('sem estante de brinquedos')
  }, 60_000)
  it('só a parte baixa, pelo pedido, fica sem nada acima de 900', () => {
    const { els } = montado(CASOS_INFANTIL.plantas.principal, { estanteFormato: 'baixa' })
    expect(Math.max(...els.map((e) => e.y + e.A))).toBeLessThanOrEqual(900)
  }, 60_000)
  it('cada formato sai sem falha do verificador, sem porta bloqueada, e o que não couber avisa', () => {
    for (const id of ['principal', 'p1']) for (const estanteFormato of ['reta', 'banco', 'torre', 'baixa']) for (const estilo of ['claro', 'industrial']) {
      const { r, c, m, p } = montado(CASOS_INFANTIL.plantas[id], { estanteFormato }, estilo), nome = `${id}/${estanteFormato}/${estilo}`
      expect(infantil.falhas(c, r.L, m).falhas, nome).toEqual([])
      expect(frentesBloqueadas(p), nome).toEqual([])
      if (c.estante?.formato !== estanteFormato) expect(c.estanteNaoCoube, nome).toContain('não coube nesta planta')
    }
  }, 90_000)
})

// (Pedro, 22/12) móvel nº 9 da lista: os armários altos do quarto de solteiro se ligam pela planta
describe('quarto de solteiro: armários altos pela planta', () => {
  const comAltura = (pl) => ({ ...pl, pontos: (pl.pontos || []).map((q) => ({ ...q, altura: q.y })) })
  const QUARTO_PEDRO = { cantos: [[3250, 0], [3250, 3300], [2100, 3300], [0, 4450], [0, 0]], pe_direito: 2700, pilares: [], pontos: [], detalhes: [], aberturas: [{ tipo: 'janela', parede: 0, x: 1440, largura: 1200, altura: 1200, peitoril: 1000 }, { tipo: 'porta', parede: 3, x: 100, largura: 800, altura: 2100, lado: 'esq', abre: 'dentro' }] }
  const PLANTAS = { p3: CASOS_INFANTIL.plantas.p3, atual: QUARTO_PEDRO, antiga: CASOS_IRREGULARES.plantas.pedro, p1: CASOS_INFANTIL.plantas.p1 }
  const montado = (id, extra = {}, estilo = 'industrial') => {
    const pl = comAltura({ ...PLANTAS[id], ...extra }), r = infantil.gerar(pl, { ...SOL_INFANTIL, estilo }, estilo), c = r.melhores[0], m = infantil.montar(c, r.L, estilo)
    return { r, c, m, p: projetoDoMotor(m, pl), nomes: m.arranjo.moveis.map((x) => x.nome) }
  }
  it('sobre a bicama, ao lado do guarda-roupa, o armário fica no mesmo fundo dele', () => {
    const { c, nomes } = montado('atual')
    expect(nomes).toContain('Armário em ponte sobre a bicama')
    expect(c.aereos.find((a) => a.ponte === 'guarda').P).toBe(c.guarda.P)
  }, 60_000)
  it('com a mesa ao lado da bicama, o armário passa por cima dela e a peça do estilo para embaixo', () => {
    const { c, nomes } = montado('antiga'), a = c.aereos.find((x) => x.ponte === 'mesa')
    expect(nomes).toContain('Armário em ponte sobre a bicama e a mesa')
    expect(a.s0).toBeLessThanOrEqual(c.mesa.s0)
    expect(a.s1).toBeGreaterThanOrEqual(c.mesa.s1)
    expect(c.sobre.y1).toBe(a.y0)
  }, 60_000)
  it('com a mesa em L, as prateleiras dobram o canto; o pedido por separados tira', () => {
    expect(montado('p3').nomes).toContain('Prateleiras no canto da mesa')
    const { c, nomes } = montado('p3', { altosFormato: 'reta' })
    expect(nomes).not.toContain('Prateleiras no canto da mesa')
    expect(c.altosNaoCouberam).toBeUndefined()
  }, 60_000)
  it('cada pedido sai sem falha do verificador, sem porta bloqueada, e o que não couber avisa', () => {
    for (const id of Object.keys(PLANTAS)) for (const altosFormato of ['reta', 'ponte', 'canto']) {
      const { r, c, m, p } = montado(id, { altosFormato }), nome = `${id}/${altosFormato}`
      expect(infantil.falhas(c, r.L, m).falhas, nome).toEqual([])
      expect(frentesBloqueadas(p), nome).toEqual([])
      if (altosFormato !== 'reta' && !c.altosFormatos.includes(altosFormato)) expect(c.altosNaoCouberam, nome).toContain('não coube nesta planta')
    }
  }, 90_000)
})
