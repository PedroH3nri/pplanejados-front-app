// Regras da sala de estar e TV (mm). Cada rodada de auto ajuste mexe aqui e no motor.
// Fontes: lições do Pedro (designer-licoes), distância de TV pelo ângulo de visão (SMPTE 30° a THX 40°),
// ergonomia pela estatura média (1,70 m) e as medidas de circulação de sala (passagem 800, entre sofá e mesa 400).
export const REGRAS = {
  passo: 50,
  pe: 2700,
  // zonas da planta (lidas por lerPlanta do quarto): giro, batente, entrada só para móvel baixo, frente da janela
  porta: { batente: 200, fundoBatente: 700, entrada: 1200, passagem: 800, ladoDaPorta: 400, fundoLado: 600 },
  janela: { fundo: 700 },
  cortina: { folgaPuxador: 60, sobra: 150, P: 120 }, // a cortina ocupa a frente da janela: nada encosta nela
  baixoAte: 1100,
  painelAte: 350,
  // TV: centro da tela na altura dos olhos de quem está sentado; distância do olho à tela pelo ângulo de visão
  tv: { tela: 80, painel: 30, centro: 1050, distMin: 2000, distBoa: [2300, 3000], distMax: 3600, sobraPainel: 300, rackP: 400, rackDe: 300, rackA: 380, eixoTomada: 300,
    // formatos pela planta: rack ao lado do painel (fundo e topo), maior rack ao lado da estante e maior rack corrido, largura até
    // onde a estante é estreita (as duas se ligam por cima da TV), parede que pede rack corrido, base da ponte e prateleiras
    formatos: { prof: 430, topo: 700, maxLado: 2400, maxRack: 4200, estreita: 750, paredeRack: 4500, basePonte: 1950, prateleiras: [1450, 1850] } },
  // sofá: o olho fica ~550 atrás da frente do assento
  sofa: { P: 950, A: 850, olho: 550, larguras: [3000, 2800, 2600, 2400, 2200, 2000, 1800], lugar: 700, chaise: { P: 1600, L: 950 } },
  mesaCentro: { vao: 400, P: 600, fracao: 0.55, Lmin: 800, Lmax: 1400, A: 400, ateRack: 600,
    // formatos pela planta: fundos da grande; par a partir de que largura, a maior, a menor, o vão entre elas e a altura da menor
    formatos: { fundos: [900, 800], parDe: 1200, maior: 800, menor: 500, entre: 40, alturaMenor: 330 } },
  lateral: { L: 450, P: 450, A: 550, vao: 50, estreitas: [350, 300] },
  poltrona: { L: 800, P: 800, A: 850, vao: 350 },
  tapete: { sobra: 300, entraSofa: 300, minimo: 1000, folga: 80 },
  aparador: { P: 350, A: 750 }, // atrás do sofá, encostado no encosto (nunca vão)
  // bancada comprida e baixa (banco/apoio) ao lado do sofá; lugares: quantos a sala não pode perder ao trocar o formato
  bancada: { P: 420, A: 450, Lmin: 1600, lugares: 6,
    // formatos pela planta: maior corrida e o que ela precisa ganhar; largura e comprimento da perna do L e o menor módulo ao
    // lado dela; menor banco, banco que já leva gavetas nas duas pontas e altura da almofada
    formatos: { maxCorrida: 4200, ganho: 400, perna: 420, pernaMin: 800, pernaMax: 1400, moduloMin: 500, bancoMin: 1100, duasPontas: 1500, almofada: 60 } },
  estante: { P: 350, Lmin: 900, Lmax: 2400, baseA: 700, topoFolga: 150, curva: 1100, nicho: 380, vaoLeve: 640,
    // formatos pela planta: maior estante corrida e o que ela precisa ganhar; coluna do canto e perna do L;
    // nicho de leitura: menor assento, fundos dele, altura, almofada, coluna ao lado e de onde começa o armário de cima
    formatos: { maxInteira: 3600, ganho: 400, canto: 800, pernaMin: 700, pernaMax: 1400, nichoMin: 1250, assentoMin: 800, assentoP: [500, 420], assentoA: 450, almofada: 60, coluna: [450, 900], altoDe: 1750 } },
  bar: { L: 1000, P: 450, A: 950 },
  // móvel dos vinhos: largura e fundo; no armário, bancada, vão de servir, colmeia e casa da garrafa; na estante, vão do X,
  // armário de baixo e menor nicho de taças
  vinhos: { Lmin: 600, Lmax: 1200, P: 350, bancada: 910, servir: 420, colmeia: 460, casa: 125, xis: 400, baseXis: 700, tacas: 300 },
  leitura: { luminaria: 400, ateJanela: 2200 },
  // zona morta na frente de cada abertura de móvel (portas e gavetas) e passagem
  abertura: { estante: 450, rack: 500, bar: 600, bancada: 450, aparador: 400 },
  circulacao: { principal: 800, secundaria: 600 },
  vaoMorto: 450,
  pesos: { tvBoa: 10, tvForaBoa: 3, tvReflexo: 40, tvPorta: 8, tvPontoNovo: 3, sofa: 1.5, chaise: 4, lugares: 4, conversa: 6, estante: 2, bancada: 6, leitura: 5, bar: 5, livros: 4, tipologia: 30, cede: 10, semMesa: 15, centro: 1, ladosDaTv: 15, janelaAtras: 4 },
}
