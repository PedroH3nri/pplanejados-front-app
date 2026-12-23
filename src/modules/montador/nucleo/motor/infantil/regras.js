// Regras do quarto de solteiro/infantil (mm). Fonte: o plano de 14/12 (Claude Doc "Quarto infantil e de solteiro
// útil: pesquisa e plano do motor sem IA") e as Regras firmes de designer-licoes.md, conferidas antes da rodada 1.
export const REGRAS = {
  passo: 50,
  porta: { batente: 150 },
  cortina: { sobra: 150, P: 120 },
  // janela: nada com topo entre 300 e o peitoril a menos de 600 dela e 400 de cada lado (vira degrau)
  degrau: { P: 600, lado: 400, de: 300 },
  // cama de solteiro: caixa 940 × 1.940, painel de 30 na parede do lado e na cabeceira, colchão a ~480
  cama: { L: 940, C: 1940, painel: 30, topo: 480, cabeceira: 1100, lateral: 900, bicama: 900, lado: 600 ,
    // cama com bicama de marcenaria: caixa de 330 (travessa de 80 no lado livre, estrado de 15) e a auxiliar sobre rodízios
    estrutura: { A: 330, travessa: 80, estrado: 15 }, auxiliar: { rodizio: 40, colchao: 120 },
    // com bicama não tem criado: a cabeceira sai 150 da parede e o vão vira um criado estreito com tampo a 900 (Pedro, 21/12)
    nicho: { P: 150, A: 900, tampo: 25 },
    // formatos (22/12): painel cresce quando ganha 400; quarto de até 9,5 m² usa o canto; nichos em duas fileiras de 320
    formatos: { ganhoParede: 400, areaPequena: 9.5, nichos: { y0: 1500, A: 320, colunas: 3 }, chapa: 2750 } },
  criado: { L: 400, P: 300, base: 450, A: 200, chao: { gav: 420, topo: 650 } },
  // beliche comprado pronto (madeira ou metal): altura até a grade de cima
  beliche: { A: 1650 },
  // sobre a cama: só prateleira rasa, a partir de 1.400
  sobreCama: { y0: 1450, canto: 1520, P: 200, Pmax: 250, min: 1400 },
  guarda: { P: 600, uma: [1800, 1700, 1600, 1500], duas: [2400, 2300, 2200, 2100, 2000], cede: [1400, 1300, 1200], cedeDuas: [1900, 1800, 1700, 1600], frente: 600, max: 2500,
    // formatos pela planta: folha de abrir, largura até a qual abre em vez de correr, quanto precisa ganhar para ir até a parede e a base do armário sobre a mesa embutida
    formatos: { folha: 500, correrMin: 1600, ganhoMin: 100, maxInteira: 3600, baseSobreMesa: 1900 } },
  mesa: { topo: 750, tampo: 30, P: [600, 550], uma: [1200, 1100, 1000], duas: [2400, 2200, 2000], cede: [900], cedeDuas: [1800, 1600], pernas: 700, gaveta: { L: 400, A: 180 }, raio: 25, apoio: 1000,
    // formatos (piloto de 22/12: a planta escolhe o formato, não só a largura)
    // L: braço de 500 de fundo na parede do canto, para quem estuda e usa o computador; corrida: tampo que ocupa a parede livre;
    // compacta: 450 de fundo, suspensa em mão francesa, para o quarto pequeno não perder a área de brincar
    formatos: { L: { P: 500, braco: [900, 700], nota: 6 }, corrida: { uma: [2000, 1800, 1600], duas: [3000, 2800, 2600], nota: -1 }, compacta: { P: 450, L: [1000], nota: -4, maoFrancesa: 250 } } },
  cadeira: 800,
  // sobre a mesa: mural da criança de 900 a 1.400; prateleira e armário a partir de 1.450
  mural: { y0: 900, y1: 1400 },
  sobre: { y0: 1450, P: 300, nicho: 350,
    // mesa em L: prateleiras de livro sobre o braço, abaixo de onde começam as portas (1.800)
    canto: { P: 250, A: 30, alturas: [1450, 1740] } },
  coluna: { P: 450, min: 250, max: 900 },
  // estante de brinquedos: baixa (até 900) com nichos e cestos, armário de 1.500 ao teto em cima
  estante: { P: 350, A: 900, alto: 1500, L: [1200, 1100, 1000, 900, 800], max: 1800, modulo: 600,
    // formatos pela planta: largura que já comporta o banco e larguras da torre estreita
    formatos: { bancoMin: 1150, banco: { A: 420, assento: 25, min: 650, parte: 0.55 }, torre: [750, 700, 650, 600, 550, 500, 450, 400] } },
  aereo: { y0: 1900, P: 350, min: 400 },
  brincar: { L: 1200 },
  testeira: { max: 150, recuo: 80, A: 120 },
  ergonomia: { gavetaTopo: 1500, portaInicio: 1900 },
  seguranca: { quina: 1200, vidro: 1500, alca: 1300, raio: 25 },
  porMax: 450,
  frente: 550,
  pessoa: 600,
  vaoMorto: 450,
}
