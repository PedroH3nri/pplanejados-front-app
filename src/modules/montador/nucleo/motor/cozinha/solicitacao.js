// Solicitação padrão da cozinha: a mesma das rodadas aprovadas.
export const SOLICITACAO = {
  "comodo": "cozinha",
  "briefing": "Casal com dois filhos que cozinha todo dia. Querem cozinhar e lavar com espaço de preparo entre os dois, forno e micro na altura dos olhos, geladeira duplex à mostra, despensa, lugar para 4 pessoas comerem e um canto com personalidade (vinhos ou café).",
  "funcoes": [
    { "id": "conservar", "peso": "obrigatoria", "geladeira": { "tipo": "duplex", "largura": 700, "altura": 1850, "profundidade": 700 } },
    { "id": "lavar", "peso": "obrigatoria", "cuba": "simples", "lava_loucas": 600 },
    { "id": "preparar", "peso": "obrigatoria", "bancada_livre_min": 600, "bancada_livre_boa": 900 },
    { "id": "cozinhar", "peso": "obrigatoria", "cooktop": 5, "forno": "embutir", "micro": "embutir", "coifa": true },
    { "id": "guardar", "peso": "obrigatoria", "despenseiro": 600 },
    { "id": "comer", "peso": "obrigatoria", "lugares": 4 },
    { "id": "personalidade", "peso": "desejavel", "opcoes": ["vinhos", "cafe"] }
  ]
}
