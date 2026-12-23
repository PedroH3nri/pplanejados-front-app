// Regras do motor do quarto de casal (medidas em mm), no estado das rodadas aprovadas.
export const REGRAS = {
  passo: 50,
  baixoAte: 1100,
  painelAte: 350, // painel de parede (até 350 de fundo) não é volume alto
  porta: { batente: 200, fundoBatente: 700, entrada: 1500, passagem: 600, ladoDaPorta: 600, fundoLado: 700 },
  janela: { fundo: 700 },
  frente: { armario: 700, mesa: 900, abrir: 450 },
  cama: { cabeceira: 30, altura: 1100, criados: [500, 450, 400, 350, 300], criadoBom: 400, folgaPeitoril: 50, eixoJanela: 100, profCriado: 450, alturaCriado: 550, criadoDoChao: 250, formatos: { painel: 30, ganhoParede: 400, comoda: [900, 1500], moduloComoda: 800, alturaComoda: 750, frenteComoda: 600, minTorre: 400, profPonte: 400, basePonte: 1650, guardaCurto: 2400, nicho: { P: 150, A: 950, lado: 250 } }, tapete: { L: 2600, P: 2000, minimo: 1400, folga: 30, folgaNicho: 80 }, banco: { folga: 60, P: 400, H: 450 }, lado: 600, pe: 600 },
  guarda: { prof: 600, folgaTeto: 50, maxLargura: 3600, colunaAlvo: 900, casalCom5: 3000, casalCom3: 2400, larguraExpositor: 600, regua: 45, minCedido: 1800,
    // formatos pela planta: folha de abrir de até 500 (uma só até 550), maior guarda-roupa reto, ganho mínimo para ir até a parede e para
    // mudar de forma, portas do L [mín, boa, máx] (todas iguais), a do canto quando o cliente pede maior e o máximo por braço, torres e nicho em volta da TV, e as larguras que pedem outro formato
    formatos: { folha: 500, umaFolha: 550, maxColunas: 4, portaL: [400, 480, 530], portaMaior: 600, maxPortas: 8, maxPerna: 2400, maxInteira: 4200, ganhoMin: 100, ganhoForma: 400, torreMin: 450, maxTorre: 2000, folgaTv: 100, baseSobreTv: 2050, curto: 2400, correrMin: 2000 } },
  mesa: { gavetaSuspensa: { L: 450, A: 220 }, pernasLivres: 800, topo: 750, maxLargura: 1800, boa: 1600, sobraArco: 100,
    // formatos pela planta: base do armário sobre a mesa junto do guarda-roupa, bancada corrida (de, até, chapa que faz o tampo inteiro, ganho mínimo, posto, gaveteiro e
    // armário baixo [mín, máx]), mesa curta que vira compacta (fundo e mão francesa) e altura da prateleira
    formatos: { baseAlto: 2050, minCorrida: 2000, maxCorrida: 3000, chapa: 2750, ganhoCorrida: 400, posto: 1300, gaveteiro: 450, armario: [400, 1000], curta: 1200, maxCompacta: 1500, profCompacta: 500, maoFrancesa: 250, prateleira: 1450, prateleiraJunto: 1400 } },
  tv: { prof: 350, tela: 80, painel: 30, sobraRack: 100, desvios: [0, -100, 100, -200, 200, -300, 300], topo: 2650, painelDe: 400, rackDe: 450, rackAltura: 300, rackMetalon: 550, tvDe: 950, sobraPainel: 200, distMin: 1800, distMax: 3000,
    // formatos pela planta: fundo do rack raso, ganho mínimo e largura máxima do painel inteiro, torre [mín, máx] e a largura
    // boa quando sobra mais, passagem ao pé da cama abaixo da qual o rack fica raso, guarda-roupa que pede mais armário,
    // parede longa com a TV de lado (a torre equilibra), folga da porta e do
    // puxador à frente do corpo
    formatos: { rasa: 230, ganhoMin: 200, maxParede: 4000, torre: [400, 800], torreBoa: 600, passagemBoa: 750, guardaCurto: 2400, paredeLonga: 3000, deLado: 600, chapa: 1830, modulo: 2000, gaveta: 850, porta: 25, puxador: 60 } },
  cortina: { sobra: 150, prof: 100 },
  vaoMorto: 450,
  pendente: { L: 300, baixa: 1250 },
  estilo: { pes: 200, rodape: 80, criadoChao: 600, rackChao: 620, rackPes: 450, portaRack: 500, perna: 60, lateral: 40, tabua: 200, sobraCab: 150 },
  luminaria: { L: 400, A: 1600, P: 350 },
  tomadaPerto: 300,
  complemento: { portaMax: 600, min: 450, max: 800, prof: 350, alturaMesa: 2000, alturaBaixa: 1100, pertoCama: 800,
    // formatos pela planta: banco baixo, régua no canto da parede e as prateleiras que correm por cima da mesa (fundo, alturas e, sobre o
    // armário baixo, 600 livres do tampo até a luz)
    formatos: { banco: 450, regua: 40, prateleira: 200, alturas: [1300, 1650], sobreArmario: [1360, 1700] } },
  circulacao: 600,
  pesos: { guarda: 2, mesa: 1, criados: 1, tvBoa: 2, tvRuim: 4, tvPerto: 2, eixoJanela: 3, morto: 8, cobreTomada: 6, recorte: 1, tomadaUtil: 2, centro: 1, cabeceiraBaixa: 1, desvio: 1, cede: 3, semMesa: 30 },
}
