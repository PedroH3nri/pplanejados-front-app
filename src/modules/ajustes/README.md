# Módulo ajustes

**Para que serve:** a tela Ajustes (só gerente): unidade de medida, lembrete padrão da agenda, meta de vendas do mês, dados fiscais (módulo `empresa`) e formas de pagamento (módulo `vendas`).

**Milestone:** App interno, fase 8. Protótipo aprovado: Main.dc.html, tela Ajustes.

## Telas

- `AjustesView`: junta os cartões; cada um aparece só com a ação que o back exige.
- `AjustesEquipe`: unidade (mm ou cm), lembrete padrão (30 min, 1 h, 1h30 ou sem) e meta do mês; salva na hora em `PUT /empresa/ajustes` (`editar_ajustes`).

## Regras

- Os ajustes são lidos ao abrir o sistema (`stores/ajustes.js`, `GET /empresa/ajustes`) e ficam valendo para todas as telas.
- Medidas são guardadas sempre em mm. `services/medidas.js` converte para a tela: campos do montador (`CampoMedida`), medidas dos cômodos do orçamento, plano de corte, impressão da produção e etiquetas. Espessuras, raios e medidas de ferragem continuam em mm (são especificação do material).
- "Agendar visita" já abre com o lembrete padrão.

## Pendências

Google Agenda (credenciais OAuth), Google Analytics 4, mapa de calor e aviso de cookies do site.

## Dependências

`empresa`, `vendas`, `agenda` (lista de lembretes), `usuarios` (sessão).
