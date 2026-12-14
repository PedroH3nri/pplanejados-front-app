// Regras do banheiro (mm). Fontes: a pesquisa aprovada pelo Pedro em 12/12 (Claude Doc "Banheiro útil e móveis
// planejados de banheiro") e as lições do designer (zonas mortas, nada de vão entre armários, até o teto com
// testeira de no máximo 150, gaveta só até 1.500, porta começando até 1.900).
export const REGRAS = {
  passo: 50,
  porta: { batente: 150 },
  // vaso: eixo a 400 de qualquer móvel de piso ao lado, 600 livres na frente
  vaso: { L: 380, P: 650, A: 780, lateral: 400, frente: 600, usoL: 600, aoBox: 400 },
  // cuba: 600 livres na frente; borda da cuba a 900; pedra de 20; semiencaixe quando a frente não fecha
  cuba: { frente: 600, borda: 900, L: 500, Pbacia: 380, dupla: 700, eixoTol: 30 },
  bancada: { P: 480, Psemi: 380, pedra: 20, Lmin: 600, Lmax: 2000, sobraCuba: 150, folgaVaso: 0 },
  gabinete: { A: 500, Amin: 400, chaoMin: 200, modMax: 800, gavetas: 550 },
  espelho: { acimaDaPedra: 250, faixa: [200, 320], topoMax: 2000 },
  espelheira: { P: 140 },
  torre: { L: [400, 450, 500], P: 350, abertura: 600 },
  aereoVaso: { y0: 1150, P: 220, L: [900, 800, 700, 600], aoBox: 100 },
  testeira: { max: 150, recuo: 80 },
  box: { umido: 300, entrada: 600, nicho: { L: 600, A: 300, y: 1200 } },
  toalheiro: { L: 600, y: 1200, ateBox: 900 },
  tomada: { y: 1200, aoBox: 600 },
  ergonomia: { gavetaTopo: 1500, portaInicio: 1900 },
  vaoMorto: 450,
  pessoa: 600,
  pesos: { semi: 8, cede: 15, centro: 6, canto: 4, guardar: 12, ordem: 20, preferencia: 10, assinatura: 10, curta: 3 },
}
