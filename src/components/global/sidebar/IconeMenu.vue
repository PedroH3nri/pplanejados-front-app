<script setup>
// Ícones da barra lateral (traço 1.6, caixa 20x20), um por módulo, e os de apoio ("adicionar", "confere").
defineProps({ nome: { type: String, required: true } })
</script>

<template>
  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
    <template v-if="nome === 'painel'">
      <rect x="3" y="3" width="5.5" height="5.5" rx="1.2" /><rect x="11.5" y="3" width="5.5" height="5.5" rx="1.2" />
      <rect x="3" y="11.5" width="5.5" height="5.5" rx="1.2" /><rect x="11.5" y="11.5" width="5.5" height="5.5" rx="1.2" />
    </template>
    <template v-else-if="nome === 'clientes'">
      <circle cx="8" cy="7" r="3" /><path d="M2.5 16.5c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5" /><path d="M13 4.2a3 3 0 0 1 0 5.6M15.5 12.5c1 .7 1.7 2 2 4" />
    </template>
    <template v-else-if="nome === 'agenda'"><path d="M4 5.5h12v11H4zM4 8.5h12M7.5 3.5v3M12.5 3.5v3M7 11.5h2M11 11.5h2M7 14h2" /></template>
    <template v-else-if="nome === 'vendas'"><path d="M4.5 7h11l-1 10h-9z" /><path d="M7.5 7V5.5a2.5 2.5 0 0 1 5 0V7" /></template>
    <template v-else-if="nome === 'orcamentos'"><path d="M5 2.5h7l3.5 3.5v11.5H5z" /><path d="M12 2.5V6h3.5M8 10h5M8 13.5h5" /></template>
    <template v-else-if="nome === 'negociacoes'">
      <rect x="3" y="3.5" width="3.5" height="13" rx="1" /><rect x="8.25" y="3.5" width="3.5" height="9" rx="1" /><rect x="13.5" y="3.5" width="3.5" height="6" rx="1" />
    </template>
    <template v-else-if="nome === 'obras' || nome === 'montagens'"><path d="M3 17V8.5L10 3.5l7 5V17z" /><path d="M8 17v-4.5h4V17" /></template>
    <template v-else-if="nome === 'fabrica' || nome === 'producao'"><path d="M2.5 17h15M3.5 17V9l4 2.5V9l4 2.5V9l4 2.5V17M14.5 5v3.5" /></template>
    <template v-else-if="nome === 'moveis'"><path d="M4 3.5h12v13H4zM10 3.5v13M4 10h12M8 7h.01M12 7h.01" /></template>
    <template v-else-if="nome === 'ambientes'"><path d="M3 4h14v12H3zM3 11h7V4M10 8h7" /></template>
    <template v-else-if="nome === 'estilos'"><circle cx="7" cy="7.5" r="3.5" /><circle cx="13" cy="7.5" r="3.5" /><circle cx="10" cy="12.5" r="3.5" /></template>
    <template v-else-if="nome === 'cadastros'"><path d="M4 6h12M4 10h12M4 14h7M15 14a1.5 1.5 0 1 0 0 .1" /></template>
    <template v-else-if="nome === 'estoque' || nome === 'inventario'"><path d="M3 6.5L10 3l7 3.5-7 3.5z" /><path d="M3 6.5v7L10 17l7-3.5v-7M10 10v7" /></template>
    <template v-else-if="nome === 'avaliacoes'"><path d="M10 2.8l2.2 4.6 5 .6-3.7 3.4 1 5-4.5-2.5-4.5 2.5 1-5L2.8 8l5-.6z" /></template>
    <template v-else-if="nome === 'portfolio'"><rect x="2.5" y="4" width="15" height="12" rx="1.5" /><path d="M2.5 13l4-3.5 3 2.5 3-2.5 5 4" /><circle cx="13" cy="7.5" r="1.2" /></template>
    <template v-else-if="nome === 'catalogo'"><rect x="3" y="3" width="14" height="14" rx="2" /><path d="M3 12.5l4-3.5 3.5 3 2.5-2 4 3.5" /></template>
    <template v-else-if="nome === 'servicos'"><path d="M12.5 3.5a3.5 3.5 0 0 0-3.3 4.6L3.5 13.8a1.5 1.5 0 0 0 2.1 2.1l5.7-5.7a3.5 3.5 0 0 0 4.6-3.3l-2 2-2.1-.6-.6-2.1z" /></template>
    <template v-else-if="nome === 'categorias'"><path d="M3 3.5h5.5l8.5 8.5-5 5L3.5 8.5z" /><circle cx="7" cy="7" r="1.2" /></template>
    <template v-else-if="nome === 'fornecedores'"><path d="M2.5 6h9v8h-9zM11.5 9h3.5l2.5 2.5V14h-6" /><circle cx="6" cy="15" r="1.5" /><circle cx="14.5" cy="15" r="1.5" /></template>
    <template v-else-if="nome === 'compras'"><path d="M5 2.5h10v15l-2.5-1.5-2.5 1.5-2.5-1.5L5 17.5z" /><path d="M8 7h4M8 10.5h4" /></template>
    <template v-else-if="nome === 'relatorios'"><path d="M3 17h14" /><path d="M5.5 14V9M10 14V4.5M14.5 14v-7" /></template>
    <template v-else-if="nome === 'ajustes'">
      <circle cx="10" cy="10" r="2.5" /><path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4" />
    </template>
    <template v-else-if="nome === 'funcionarios'"><circle cx="10" cy="7" r="3" /><path d="M4 17c.8-3.2 3.1-5 6-5s5.2 1.8 6 5" /></template>
    <template v-else-if="nome === 'equipe' || nome === 'equipes'">
      <circle cx="7" cy="6.5" r="2.5" /><circle cx="13.5" cy="7.5" r="2" /><path d="M2.5 16c.6-2.7 2.3-4 4.5-4s3.9 1.3 4.5 4" /><path d="M12 12.3c.5-.2 1-.3 1.5-.3 1.8 0 3.2 1.1 3.7 3.5" />
    </template>
    <template v-else-if="nome === 'pagamentos'"><rect x="2.5" y="5" width="15" height="10.5" rx="1.5" /><path d="M2.5 8.5h15M5.5 12.5h3" /></template>
    <template v-else-if="nome === 'produtos'"><rect x="3" y="3" width="14" height="14" rx="2" /><path d="M3 12.5l4-3.5 3.5 3 2.5-2 4 3.5" /></template>
    <template v-else-if="nome === 'sugestoes'"><path d="M10 2.5a5 5 0 0 0-3 9v2h6v-2a5 5 0 0 0-3-9zM7.5 16.5h5" /></template>
    <template v-else-if="nome === 'adicionar'"><path d="M10 4v12M4 10h12" /></template>
    <template v-else-if="nome === 'confere'"><path d="M4.5 10.5l3.5 3.5 7.5-8" /></template>
    <template v-else-if="nome === 'mais'"><circle cx="4.5" cy="10" r="1.3" /><circle cx="10" cy="10" r="1.3" /><circle cx="15.5" cy="10" r="1.3" /></template>
    <template v-else-if="nome === 'sair'"><path d="M8 3.5H4.5v13H8" /><path d="M12 6.5L15.5 10 12 13.5M15.5 10H8" /></template>
    <template v-else-if="nome.startsWith('rel-')"><path d="M3 17h14" /><path d="M5.5 14V9M10 14V4.5M14.5 14v-7" /></template>
  </svg>
</template>
