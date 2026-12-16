# pplanejados-front-app: regras do projeto

## Projeto

SaaS interno para uma empresa de móveis planejados: orçamentos, negociações, pedidos, clientes e obras em aberto,
mais um site estático público com portfólio, serviços em 3D e avaliações de clientes. São quatro repositórios:

| Repositório | Conteúdo |
|---|---|
| `pplanejados-back` | API Python (FastAPI), estrutura MDSC por módulo |
| `pplanejados-front-app` | Sistema interno em Vue 3 (uso dos funcionários) |
| `pplanejados-front-site` | Site estático público: portfólio, serviços em 3D e avaliações |
| `pplanejados-infra` | Docker Compose, Nginx, CI/CD e documentação de infraestrutura |

Estas regras valem para qualquer pessoa ou agente que escreva código aqui. Na dúvida, pergunte antes.

## Regra 1: branches e entrega

| Branch | Ambiente | Entra como |
|---|---|---|
| `pre-develop` | Desenvolvimento | Todo código nasce aqui: branch de feature a partir de `pre-develop` e PR de volta para ela. |
| `develop` | Staging | Só via PR `pre-develop -> develop`, com CI e testes verdes. |
| `main` | Produção | Só via PR `develop -> main`, depois de validado em staging **e** de auditoria de segurança e de código. |

- Nunca commitar direto em `develop` ou `main`, nunca usar `--force` nelas.
- Nomes: `feat/<modulo>-<descricao>`, `fix/<modulo>-<descricao>`. Urgência em produção: `hotfix/<descricao>` a partir de `main`, que depois volta para `develop` e `pre-develop`.
- O job `Fluxo de branches` do CI barra PR que pule etapa.
- Auditoria antes de `main`: rodar `/security-review` e `/code-review` no diff `main...develop`, resolver os achados e marcar o checklist do PR.

## Regra 2: organização por módulo

Tudo é organizado **pelo nome do módulo de negócio** (`clientes`, `orcamentos`, `negociacoes`, `vendas`, `montagens`, `avaliacoes`, `portfolio`...), com as subpastas dentro dele. Módulo novo é pasta nova com a mesma estrutura, no back e nos fronts com o mesmo nome.

### Estrutura Vue deste repositório

```
src/
├── components/global/    padrão do projeto: cards/, tabelas/, sidebar/, navbar/, forms/
├── layouts/              layouts de página
├── modules/<modulo>/
│   ├── components/       componentes que só esse módulo usa
│   ├── views/            telas (só depois do protótipo aprovado)
│   ├── services/         chamadas à API do módulo
│   └── stores/           estado (Pinia)
├── router/  stores/  services/  styles/
```

- Componente de módulo só sobe para `components/global/` quando dois módulos passam a usá-lo.
- Cores, espaçamentos e raios só via tokens de `src/styles/tokens.css`. Nada de cor solta no componente.
- Tema claro/escuro via `data-theme` no `<html>`.
- Inputs e botões com estados de hover, foco e ativo com cor e animação; transições de 150 a 200 ms, respeitando `prefers-reduced-motion`.
- Nunca usar `v-html` com conteúdo vindo do usuário ou da API.
- Revisar toda tela com `/impeccable critique` e `/impeccable audit` antes do PR.

### Comandos

```bash
npm ci
npm run dev
npm test && npm run build
npm audit --audit-level=moderate
```

## Regra 3: infraestrutura

VPS na DigitalOcean (tamanho a confirmar), Docker, Nginx como proxy reverso (único serviço exposto) e PostgreSQL em rede interna.
Segredos só em variáveis de ambiente ou Docker secrets; `.env` nunca vai para o git (só `.env.example`). Detalhes em `pplanejados-infra`.

## Regra 4: UI e UX

Visual limpo e elegante, seletor de tema claro/escuro, cores e animações em inputs e botões, principalmente no hover. Detalhes em `pplanejados-front-app`.

## Regra 5: protótipo antes de tela

**Nenhuma tela é implementada sem protótipo aprovado.** Para feature com interface:

1. Plano de implementação da feature (`superpowers:brainstorming`, depois `superpowers:writing-plans`).
2. Protótipo das telas apresentado ao Pedro.
3. Aprovação explícita do Pedro.
4. Só então a implementação. O link do protótipo aprovado vai no PR.

## Regra 6: segurança

Toda mudança, de front, back ou infra, é verificada contra vazamento de dados, exploits, bypass e backdoor.

- **No código:** toda entrada validada; SQL só por ORM ou parâmetros; toda rota autenticada e com checagem de permissão; dados pessoais de clientes (nome, telefone, endereço, CPF/CNPJ) fora de logs; sem `eval`, código ofuscado ou chamada de rede sem explicação; nenhuma dependência nova sem justificativa.
- **No CI (`.github/workflows/security.yml`):** gitleaks (segredos), semgrep (SAST), trivy (vulnerabilidades e misconfig) e o auditor de dependências do repositório. Falha bloqueia o merge.
- **Dependabot (`.github/dependabot.yml`):** PRs semanais contra `pre-develop`.
- GitHub Actions sempre fixadas por SHA de commit, com a versão em comentário.
- Antes de `main`: `/security-review` obrigatório.

## Skills

| Skill | Para que | Quando usar |
|---|---|---|
| superpowers | Metodologia: brainstorming, plano, TDD, revisão | Toda feature nova. |
| impeccable | Vocabulário e revisão de design, detector de "cara de IA" | Toda tela no `pplanejados-front-app`, depois do protótipo aprovado. |
| graphify | Grafo de conhecimento do código | Antes de mexer em módulo que você não conhece. |
| unslop | Revisão e polimento visual de uma tela que já existe | Sempre que for revisar ou polir uma tela. Já está em `.claude/skills/unslop`. |

Instalação e cuidados: `docs/skills.md` em `pplanejados-infra`.

## Polimento com unslop

A skill `unslop` (heydamir, CC BY 4.0, copiada e auditada em `.claude/skills/unslop`, ver `ORIGEM.md`) é a skill padrão para revisar e polir o front. Como usar aqui:

1. **Uma tela por vez.** Cada rodada pega uma tela (ou um componente global) e termina num PR só dela. Nunca redesenhar o sistema todo de uma vez.
2. **Sempre em modo polimento.** Mesmo que a auditoria ache muita coisa, vale o modo "Light slop" da skill: corrigir o que a auditoria achou, manter a marca, a paleta, a tipografia, o layout e a ordem das seções. Ideias maiores (outra fonte, outro layout, imagem gerada, outro acento) vão para o relatório como sugestão, para o Pedro decidir.
3. **Auditoria e direção antes de editar.** Mostrar ao Pedro a lista do que foi achado e as correções propostas e esperar o ok, como manda o passo 4 da skill. Mudança visível grande segue a regra 5 (protótipo aprovado).
4. **As regras de UI do Pedro vencem a skill.** Onde a skill disser outra coisa, vale a lista abaixo.
5. Depois do polimento, `/impeccable critique` e `/impeccable audit` continuam antes do PR. Sem vídeo de antes e depois, a não ser que o Pedro peça.

### Regras de UI do Pedro que vêm antes da skill

- Cores, espaçamentos e raios só pelos tokens de `src/styles/tokens.css`; a skill sugere valores, mas eles entram como token.
- Tema claro e escuro via `data-theme`; o escuro é cinza neutro (como no Decor), nunca azul.
- O acento é o azul da empresa. **Todos os botões de ação são azuis**, inclusive os do montador (ex.: "Abrir o mapa dos vãos"). Não trocar o botão principal por branco no tema escuro, como a skill sugere.
- Botão secundário é azul com contorno (`.bg`: texto e borda azuis, fundo do cartão); o principal é azul cheio (`.bp`). Decisão do Pedro em 16/12.
- Campo selecionado tem borda azul. Campos com fundo no hover e anel suave no foco (`--anel-foco`).
- Botões sobem 1px com sombra no hover (`--sombra-botao`) e afundam no clique. Transições de 150 a 200 ms, respeitando `prefers-reduced-motion`.
- Linha azul na base que cresce no hover só nos cards de métrica (`.kpi`, `.pn-kpi`), e em nenhum outro card. Ela fica, mesmo a skill pedindo card de número sem enfeite.
- Navbar herdada do Decor: não redesenhar. Trilho do desktop com o logo na altura da barra do topo (`--altura-topo` 56px) e ícones um pouco acima do meio; no celular, a `BarraCelular` com 3 atalhos por perfil e "Mais". Todo item de menu tem ícone no `IconeMenu.vue` (é o conjunto de ícones do projeto; não trocar por lucide).
- Todo select usa o select2 do app (`components/global/forms/SelectBusca.vue`). Lista longa tem busca e rolagem. Abrir um dropdown fecha o outro (no montador, `store.menuAberto`/`alternarMenu`).
- Ações importantes (deletar, aprovar orçamento etc.) confirmam no estilo SweetAlert2 (`components/global/feedback/JanelaConfirmar.vue` e `confirmar.js`).
- Campo de R$ é digitado da direita para a esquerda em todo o sistema (`CampoDinheiro.vue`). CPF sem máscara. Unidade cm/mm vem dos Ajustes.
- Tabela vazia mantém cabeçalho, filtros e paginação e mostra o aviso dentro dela (`EstadoVazio.vue`, `LinhaVazia.vue`), com o ícone central em cinza e altura mínima de 460px. Paginação vazia diz "0 registros".
- Troca de tela com transição suave (classe `tela` no `RouterView`); toda view tem um único elemento raiz.
- Botão de ação da página fica em `.cab-acoes`, à direita do título. "Novo móvel" só existe dentro do orçamento.
- Desconto e indicação são campo % livre (indicação até 10%); pagamentos têm o botão "Restante".
- Não mudar textos de negócio, nomes de módulo ou funcionalidades. A skill mexe em espaçamento, alinhamento, cor dentro dos tokens, ícones, tipo, detalhes e movimento.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
