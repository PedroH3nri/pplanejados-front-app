# Origem da skill unslop

- Autor: Damir Sokolovsky ([@heydamir](https://x.com/heydamir)), licença CC BY 4.0 (texto em `LICENSE`).
- Fonte: https://github.com/heydamir/unslop, pasta `skills/unslop`, commit `896748a3220f50b16070b065941d9abba9e9b4f3` (11/12/2026).
- Copiada para o repositório (e não instalada como plugin) para que o código que roda seja exatamente o que foi auditado.

## O que mudou em relação ao original

- `SKILL.md`: um bloco "PPlanejados (adaptação local)" logo abaixo do crédito, apontando para a seção "Polimento com unslop" do `CLAUDE.md`. O resto do arquivo está igual ao original.
- `agents/openai.yaml` foi removido (só serve para o Codex).
- `scripts/story.mjs`: as duas expressões regulares do leitor de `<meta>` viraram literais (`metaAttrs`), no lugar de `new RegExp` com o nome do atributo. O comportamento é o mesmo; a troca só tira o alerta do semgrep (`detect-non-literal-regexp`), que era falso positivo porque o nome só podia ser `name` ou `content`.
- `LICENSE` copiado da raiz do repositório original.

## Auditoria (16/12/2026)

- Os arquivos `.md` são só orientação de design: sem comandos de instalação, sem pedido de chave ou segredo, sem texto oculto ou caracteres invisíveis. Os únicos links são do autor.
- `scripts/snapshot.mjs`: abre uma URL ou arquivo local num Chromium (Playwright), copia o HTML com CSS e imagens embutidos e grava um `.html` e um `.png` no caminho pedido. A rede só é usada para buscar a própria página e seus estilos e imagens.
- `scripts/story.mjs` e `story-path.mjs`: servidor HTTP local em `127.0.0.1` (porta aleatória) que só entrega arquivos de dentro da pasta da história, com proteção contra `..` e symlink; grava quadros JPEG numa pasta temporária e chama `ffmpeg` com argumentos fixos (`execFileSync`, sem shell).
- Nenhum script lê variáveis de ambiente além de `CHROME_PATH`, nenhum envia dados para fora e não há `eval` nem código ofuscado. Nenhuma dependência nova no `package.json`: os scripts usam o Playwright e o ffmpeg só se já estiverem instalados, e neste projeto quase nunca são necessários (servem para página sem código e para o vídeo de antes e depois).

## Atualizar

Ler o diff do upstream desde o commit acima, repetir a auditoria, copiar `skills/unslop` por cima, reaplicar o bloco do `SKILL.md` e a troca do `story.mjs`, remover `agents/` e atualizar o commit aqui.
