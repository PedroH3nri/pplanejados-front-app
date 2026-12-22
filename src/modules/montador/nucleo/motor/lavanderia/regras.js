// Regras da área de serviço (mm). Fonte: a pesquisa aprovada pelo Pedro em 13/12 (Claude Doc "Área de serviço útil
// e planejados de lavanderia") e as lições do designer (zonas mortas, nada de vão entre armários, até o teto com
// testeira de no máximo 150, gaveta só até 1.500, porta começando até 1.900, industrial sempre com metalon).
export const REGRAS = {
  passo: 50,
  porta: { batente: 150 },
  // linha de piso: todos os módulos com a mesma frente (a da máquina), rodapé de 100 por causa do chão molhado
  linha: { P: 650, Pescondida: 700, rodape: 100, pedra: 20, corpo: 900 },
  // máquina: 600 de aparelho + 50 de folga de cada lado; frente livre (zona morta) 600 de topo e 700 frontal
  maquina: { L: 600, bloco: 700, frenteTopo: 600, frenteFrontal: 700, altoTopo: 1450, A: { topo: 950, frontal: 850 }, folgaTampo: 20, torre: 1720 },
  // tanque: gabinete de 600 centrado na cuba, borda a 920 (pedra), 600 livres na frente
  tanque: { bloco: 600, frente: 600, fundoCuba: -300 },
  coluna: { L: [600, 500, 450, 400], vao: 1500 },
  dobrar: { min: 600 },
  // r5: bancada de dobrar na parede oposta quando sobra uma pessoa entre as frentes
  oposta: { P: 600, min: 1000, max: 2400, entre: 900, sobreHaste: 300 },
  modulo: { min: 250, max: 800, cesto: 400 },
  // aéreo mais estreito que isto é tira de fechamento: junta com o vizinho
  aereo: { P: 350, y0: 1450, porMax: 450, min: 150 },
  testeira: { max: 150, recuo: 80 },
  // aquecedor a gás: 150 livres de cada lado (manual Komeco), frente de 250, duto até o teto, nunca dentro de armário
  aquecedor: { L: 350, A: 600, P: 200, y0: 1250, lateral: 150, frente: 250 },
  // varal de teto: sob ele nada passa de 1.500 (ele desce até aí); 100 livres nas pontas
  varal: { L: [1400, 1200, 1000], P: 560, A: 300, desce: 1500, pontas: 100 },
  haste: { L: 600, y: 1800, P: 300, folgaLinha: 80 },
  ergonomia: { gavetaTopo: 1500, portaInicio: 1900 },
  // circulação: 800 para passar com o cesto (700 na compacta, abaixo de 3,5 m²)
  pessoa: 800, pessoaCompacta: 700, compacta: 3.5,
  vaoMorto: 450,
}
