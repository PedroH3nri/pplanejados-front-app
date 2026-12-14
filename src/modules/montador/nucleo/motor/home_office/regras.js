// Regras do home office (mm). Fonte: a pesquisa aprovada pelo Pedro em 14/12 (Claude Doc "Home office útil e
// planejados de escritório em casa") e as Regras firmes de designer-licoes.md, conferidas antes da rodada 1.
export const REGRAS = {
  passo: 50,
  porta: { batente: 150 },
  // cortina de tecido: 120 de fundo e 150 de cada lado da janela, do teto ao chão (zona de piso e de alto)
  cortina: { sobra: 150, P: 120 },
  // mesa: 1.200 por pessoa, boa de 1.800 × 700 para uma; nunca de frente nem de costas para a janela
  mesa: { topo: 750, tampo: 30, P: [700, 600], uma: [1800, 1600, 1400, 1200], duas: [3000, 2800, 2600, 2400], cede: [1000], pernas: 800, gaveta: { L: 450, A: 220 } },
  cadeira: 900,
  // sobre a mesa: nada abaixo de 1.450 (topo do monitor ~1.300 e a cabeça ao levantar), fundo até 300
  sobre: { y0: 1450, P: 300, nicho: 350 },
  // altos na parede da mesa e estante de fundo
  coluna: { P: 450, min: 250, max: 900, impressora: 500 },
  estante: { P: 350, Pmin: 300, base: 750, cima: 1800, min: 800, max: 900 },
  impressora: { L: 420, A: 250, P: 360, nichoA: 380 },
  testeira: { max: 150, recuo: 80, A: 120 },
  ergonomia: { gavetaTopo: 1500, portaInicio: 1900 },
  porMax: 450, // até 450 uma porta, acima duas (no máximo 2 por coluna)
  frente: 550, // zona morta na frente de portas e gavetas
  pessoa: 600,
  vaoMorto: 450,
  // mesa em L (r3): só para 1 pessoa em cômodo de 12 m² ou mais; o braço principal é dono do canto
  retorno: { L: 1200, P: 600, areaMin: 12, giro: 900 },
  monitor: { olho: 150, min: 500, max: 750 },
}
