// Solicitação padrão: a mesma das rodadas aprovadas.
export const SOLICITACAO = {
 "comodo": "homeoffice",
 "briefing": "Home office de uma pessoa que trabalha o dia todo em casa, com reuniões por vídeo: mesa grande com monitor, teclado e caderno, luz natural de lado, cadeira com espaço para afastar e levantar, papel do dia à mão sob o tampo, arquivo e impressora perto da mesa, livros e objetos à mostra atrás de quem senta (o cenário da câmera), o resto guardado atrás de porta e até o teto, e um ponto de personalidade do estilo.",
 "funcoes": [
  { "id": "trabalhar", "peso": "obrigatoria", "mesa": { "largura_min": 1200, "profundidade_min": 600, "boa": [1800, 700] }, "cadeira_livre": 900, "pernas_min": 800 },
  { "id": "luz", "peso": "obrigatoria", "janela": "de lado, nunca na frente nem atrás da tela" },
  { "id": "papel_do_dia", "peso": "obrigatoria", "gaveteiro": "sob o tampo" },
  { "id": "arquivo", "peso": "obrigatoria", "gaveta_pasta_suspensa": true },
  { "id": "impressora", "peso": "obrigatoria", "nicho": [500, 450, 350] },
  { "id": "livros", "peso": "obrigatoria", "nichos_abertos": true },
  { "id": "videochamada", "peso": "desejavel", "fundo": "estante atrás de quem senta" },
  { "id": "guardar", "peso": "obrigatoria", "ate_o_teto": true },
  { "id": "personalidade", "peso": "desejavel" }
 ]
}
