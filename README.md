# Frontend (Vue 3 · Vite)

```
src/
├── components/global/   # componentes padrão do projeto, usados por todos os módulos
│   ├── cards/  tabelas/  sidebar/  navbar/  forms/
├── layouts/             # layouts de página (com sidebar + navbar)
├── modules/<modulo>/    # um diretório por módulo de negócio
│   ├── components/      # componentes que só esse módulo usa
│   ├── views/           # telas do módulo (só após protótipo aprovado)
│   ├── services/        # chamadas à API do módulo
│   └── stores/          # estado (Pinia) do módulo
├── router/  stores/  services/  styles/
```

Um componente sobe para `components/global/` quando dois módulos passam a usá-lo.
Tema claro/escuro via `data-theme` no `<html>` e tokens em `styles/tokens.css`.

```bash
npm ci
npm run dev
npm test && npm run build
```
