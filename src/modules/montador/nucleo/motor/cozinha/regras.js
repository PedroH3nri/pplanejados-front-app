// Regras da cozinha (mm). Cada rodada de auto ajuste mexe aqui e no motor.
// Fontes: lições do Pedro (designer-licoes), NKBA (triângulo e bancadas de apoio) e ergonomia pela estatura média (1,70 m).
export const REGRAS = {
  passo: 50,
  pe: 2700,
  base: { prof: 600, corpo: 870, tampo: 30, rodape: 100, pes: 150 }, // bancada pronta a 900
  aereo: { de: 1500, prof: 350, testeira: 150, recuoTesteira: 80 },
  canto: { quadrado: 600, folga: 100 },
  modulo: { cuba: { simples: 900, dupla: 1000 }, cooktop: { 4: 800, 5: 900 }, lava: 600, temperos: 200, minimo: 150, gavMin: 300, gavMax: 900 },
  alta: { geladeira: 800, torre: 650, despensa: 600, prof: 620, topo: 2550 }, // geladeira 700 + 2 × 30 de folga + 2 tampões
  geladeira: { L: 700, A: 1850, P: 700, folga: 30, respiro: 50 },
  torre: { gavetas: 850, forno: { A: 580, de: 870 }, micro: { A: 380, de: 1470 } }, // micro até 1.500 de base
  calor: { ladoCooktop: 300, bomLadoCooktop: 400, geladeiraFogo: 150, geladeiraFogoBom: 600 },
  cuba: { lavaJunto: 600, apoio: 450 },
  geladeiraApoio: 400,
  triangulo: { lado: [1200, 2700], soma: 7900 },
  // torneira sob a janela: 30 abaixo do peitoril e no mínimo 150 acima do tampo (a mais baixa que existe)
  janela: { folgaCooktop: 150, folgaTorneira: 30, torneiraMin: 150 },
  ilha: { P: 950, base: 600, Lmin: 1800, Lmax: 2700, corredor: [1000, 1100, 1200], atras: 900, lado: 900, banqueta: 600 },
  mesa: { L: 1300, P: 850, cadeira: 600, folga: 700 },
  circulacao: 700,
  // zona morta na frente de cada abertura (nada pode ficar nela) e zona de uso de quem trabalha
  abertura: { geladeira: 750, despensa: 600, torre: 600, lava: 600, temperos: 500, gaveta: 550, uso: { cuba: 1000, cooktop: 1000 } },
  hidraulica: { tolera: 300 },
  pesos: { preparo: 1, preparoCurto: 6, triangulo: 3, trianguloFora: 5, fluxo: 6, agua: 4, aguaOutraParede: 25, gas: 1, gasOutraParede: 6, janelaCuba: 6, ladoCooktop: 2, geladeiraFogo: 3, apoioGeladeira: 3, apoioCuba: 2, lugares: 6, tipologia: 30, aereoLivre: 1, colunas: 2 },
}
