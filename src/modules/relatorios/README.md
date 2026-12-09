# Módulo relatorios

**Para que serve:** a tela Relatórios. Cada relatório tem sua rota (`/relatorios/<chave>`) e seu item no grupo Relatórios da barra, separado por seção (Comercial, Montagens, Produção, Inventário e margem). `/relatorios` abre o primeiro liberado.

**Milestone:** App interno, fase 8. Protótipo aprovado: Main.dc.html, tela Relatórios.

## Telas

- `RelatoriosView`: grupo e título, período (30 dias, 90 dias, no ano), vendedor (só nos relatórios que usam), resumo (indicadores), blocos e nota. No celular, um seletor de relatório no topo dos filtros.
- `BlocoRelatorio`: barras deitadas, colunas (mês atual mais claro) ou tabela na largura toda.
- Exportar CSV: separado por `;` com BOM (abre no Excel), feito no navegador a partir do relatório; célula que começa com `=`, `+`, `-` ou `@` ganha apóstrofo. Exportar PDF: impressão do navegador sem barra e topo.

## Regras

- A lista `RELATORIOS` (services/relatorios.js) diz as ações de cada um; o menu e o guarda da rota exigem todas (`acoes`). O back confere de novo e responde 404.
- Números chegam formatados do back; a tela só desenha.
- Montagens e Produção pedem também `ver_montagens` ou `editar_producao`; Estoque e Compras, `editar_inventario`. O marceneiro vê só esses (sem Comercial).

## Dependências

`usuarios` (sessão e lista de vendedores).
