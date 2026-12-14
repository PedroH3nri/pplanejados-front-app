// Solicitação padrão: a mesma das rodadas aprovadas.
export const SOLICITACAO = {
  "comodo": "quarto_infantil",
  "briefing": "Quarto de uma criança de 7 anos que deve servir até a adolescência: dormir, receber um amigo para dormir, guardar a roupa e os brinquedos sozinha, estudar e brincar no chão. Segurança em primeiro lugar.",
  "funcoes": [
    { "id": "dormir", "peso": "obrigatoria", "cama": { "tipo": "solteiro", "largura": 880, "comprimento": 1880 }, "bicama": true, "criado": true },
    { "id": "guardar_roupa", "peso": "obrigatoria", "largura_min": 1500, "largura_desejada": 1800, "portas": "correr", "cabideiro": [1000, 1900] },
    { "id": "estudar", "peso": "obrigatoria", "mesa": { "largura_min": 1000, "profundidade": 600 }, "mural": true, "cadeira": "regulável" },
    { "id": "brinquedos", "peso": "obrigatoria", "estante": { "largura_min": 800, "largura_desejada": 1200, "altura": 900 } },
    { "id": "brincar", "peso": "desejavel", "area": [1200, 1200] }
  ]
}
