// Estado do projeto em edição no montador: seleção, desfazer/refazer e as ações de edição.
import { defineStore } from 'pinia'
import { toRaw } from 'vue'
import { cooktopCabe, paraMedidaTotal, partesDoFundo, pecasNoAmbiente, tampoMinimoDoCooktop } from '../nucleo/geometria.js'
import * as ed from '../nucleo/edicao.js'
import { acertarDobradicas } from '../nucleo/dobradicas.js'
import { desmontarMetalon } from '../nucleo/desmontarMetalon.js'
import { montarVao } from '../nucleo/vaos.js'
import { AMBIENTE_PADRAO, aplicarCorrecao, conferir } from '../nucleo/conexoes.js'
import { NOMES_APARELHOS } from '../nucleo/aparelhos.js'
import { cubaNoTampo, ehCuba, FURO_DA_CUBA, ligarCubas, migrarCubas } from '../nucleo/cubas.js'
import { aplicarCadastros, ehPintura, materialDaPeca, materialDaTextura, SEM_TEXTURA, TEXTURAS_PADRAO } from '../nucleo/catalogo.js'
import { ESTOQUE_EXEMPLO } from '../nucleo/corte.js'
import { calcular, PARAMETROS_PADRAO } from '../nucleo/custo.js'
import { pecasDoProjeto } from '../nucleo/pecasDoProjeto.js'
import { producao } from '../nucleo/producao.js'
import { pecasQueAparecem, sobreposicoes } from '../nucleo/render/camadas.js'
import { guardarFotoDaObra, guardarRender, removerRender, rendersDoMovel, salvarMovel, salvarPlantaDoComodo } from '@/modules/orcamentos/services/orcamentos'
import { caixa as caixaDaPlanta, dentro, distanciaParede, normalizar as normalizarPlanta, paredes as paredesDaPlanta } from '../nucleo/planta.js'
import { moveisNaPlanta } from '../nucleo/desenhoPlanta.js'
import { caixaDasPecas } from '../nucleo/orcamento.js'
import { chapasDoEstoque } from '@/modules/estoque/services/estoque'
import { salvarMovelSalvo, usarMovelSalvo } from '../services/moveisSalvos.js'
import { listarCadastro, obterValores, parametrosDaEmpresa } from '../services/cadastros.js'
import { CONTRASTE_PADRAO, distribuir } from '../nucleo/contraste.js'
import { separarCaixa } from '../nucleo/montarMovel.js'
import { conferirBatidas } from '../nucleo/batidas.js'
import { estadoDaMontagem, juntarModulos, motivoNaoJunta, podeSeparar, separarParaOSeletor, vizinhosLadoALado } from '../nucleo/montagem.js'
import { meioDentro, trazerParaDentro } from '../nucleo/lugarLivre.js'
import { limitarMedidas, uniao } from '../nucleo/encosto.js'
import { criarModelo, inserirModelo } from '../nucleo/modelos.js'
import { comCanalDaEmpresa } from '../nucleo/interno.js'
import { useAjustesStore } from '@/stores/ajustes'
import * as apiModelos from '../services/modelos.js'
import { agrupar, desagrupar, grupoDe, idsDoGrupo, travadoEntre } from '../nucleo/grupos.js'
import { comBandejas } from '../nucleo/bandejas.js'
import { embutirLavaLoucas, desembutirLavaLoucas } from '../nucleo/embutir.js'
import { elDaVariante, itemDoElemento, ITENS, posicaoNoApoio, varianteDe } from '../nucleo/biblioteca/catalogo.js'

const CHAVE_CONTRASTE = 'montador.contraste'
/** Última combinação de contraste usada neste navegador (ou a padrão). */
function lerContraste() {
  try {
    return { ...CONTRASTE_PADRAO, ...JSON.parse(localStorage.getItem(CHAVE_CONTRASTE) || '{}') }
  } catch {
    return { ...CONTRASTE_PADRAO }
  }
}

const CHAVE_RECENTES = 'montador.itensRecentes'
/** As variantes do item têm todas as mesmas medidas (a troca entre elas não muda o tamanho)? */
const mesmoTamanho = (it) => new Set(it.variantes.map((v) => { const e = elDaVariante(it, v.id); return `${e.L}|${e.A}|${e.P}` })).size === 1

/** Itens da biblioteca usados por último neste navegador ([item, variante], até 6). */
function lerRecentes() {
  try {
    const lista = JSON.parse(localStorage.getItem(CHAVE_RECENTES) || '[]')
    return Array.isArray(lista) ? lista.filter((r) => Array.isArray(r) && ITENS.some((it) => it.id === r[0])).slice(0, 6) : []
  } catch {
    return []
  }
}

/** Tampo deitado que recebe item de bancada ou cooktop. */
const ehTampoDeitado = (el) => el?.tipo === 'painel' && el.orient === 'horizontal'


const LIMITE_HISTORICO = 100
const BORDAS = { y: ['a base', 'o topo'], x: ['o lado esquerdo', 'o lado direito'], z: ['o fundo', 'a frente'] }
const PAREDES = { y: 'Encostou no chão', x: 'Alinhou com a parede da esquerda (0 mm)', z: 'Encostou na parede do fundo (0 mm)' }

/** Copia o projeto sem proxies reativos, em qualquer nível (o projeto é JSON puro). */
const copia = (p) => JSON.parse(JSON.stringify(toRaw(p)))

/** Projeto pronto para a tela: medidas totais em caixas antigas, metalon em peças soltas, cubas ligadas aos tampos e dobradiças onde há lugar. */
const pronto = (p) => acertarDobradicas(ligarCubas(desmontarMetalon({ ...p, elementos: p.elementos.map(paraMedidaTotal) })))

/** Quanto a bicama sai quando aberta (o colchão auxiliar fica 100 embaixo da cama de cima). */
const BICAMA_SAI = 800
/** Eixo x do elemento no mundo, pelo giro (o mesmo de girarPonto na geometria). */
const EIXO_X = { 0: [1, 0], 90: [0, -1], 180: [-1, 0], 270: [0, 1] }

/** Projeto vazio: o montador começa sem modelo (decisão do Pedro). */
export function projetoVazio() {
  return { versao_esquema: 1, nome: 'Novo móvel', moveis: [], elementos: [], ov: {}, ocultas: {} }
}

/** Nome do elemento para avisos e menus (Chapa 2, Caixa em chapa...). */
export function nomeElemento(projeto, el) {
  if (el.nome) return el.nome
  const nome = ed.nomeDoTipo(el), mesmos = projeto.elementos.filter((o) => ed.nomeDoTipo(o) === nome)
  return mesmos.length > 1 ? `${nome} ${mesmos.indexOf(el) + 1}` : nome
}

/**
 * Peças novas do "Montar no vão" herdam a textura do móvel: porta pega a de outra porta do mesmo móvel
 * (senão a da chapa de onde saiu), chapa pega a da chapa de onde saiu. Assim nada nasce em cinza padrão.
 */
function herdarTexturas(antes, depois, origem) {
  const velhos = new Set(antes.elementos.map((o) => o.id))
  const ov = { ...(depois.ov || {}) }
  const texDe = (id, peca) => ov[`${id}/${peca}`]
  const daChapa = texDe(origem.id, 'painel-1')
  const portaIrma = depois.elementos.find((o) => velhos.has(o.id) && o.tipo === 'porta' && o.movel === origem.movel && texDe(o.id, 'porta-1'))
  const daPorta = portaIrma ? texDe(portaIrma.id, 'porta-1') : daChapa
  for (const o of depois.elementos) {
    if (velhos.has(o.id)) continue
    if (o.tipo === 'porta' || o.tipo === 'gavetas') {
      const tex = daPorta || ov[`${o.id}/painel-1`]
      delete ov[`${o.id}/painel-1`]
      if (tex && o.tipo === 'porta') ov[`${o.id}/porta-1`] ||= tex
      if (tex && o.tipo === 'gavetas') for (let k = 1; k <= (o.G || 1); k++) ov[`${o.id}/${o.bandeja ? 'gav-frente' : 'frente'}-${k}`] ||= tex
      continue
    }
    if (Object.keys(ov).some((k) => k.startsWith(`${o.id}/`))) continue
    if (o.tipo === 'painel' && daChapa) ov[`${o.id}/painel-1`] = daChapa
  }
  return { ...depois, ov }
}

const FRONTAIS = new Set(['porta', 'frente', 'quadro-porta'])

/**
 * Elementos novos sem textura (Montar móvel, chapa adicionada) nascem com as texturas que o projeto
 * já usa: frentes com a frente mais usada, o resto com a da caixa mais usada (nada de cinza padrão).
 */
function texturaPadrao(projeto, ids) {
  const conta = { frente: {}, caixa: {} }
  for (const [k, v] of Object.entries(projeto.ov || {})) {
    if (ids.includes(k.split('/')[0]) || !v?.tex) continue
    const papel = FRONTAIS.has(k.split('/')[1].replace(/-\d+$/, '')) ? 'frente' : 'caixa'
    conta[papel][v.tex] = (conta[papel][v.tex] || 0) + 1
  }
  const mais = (c) => Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0]
  const tex = { frente: mais(conta.frente) || mais(conta.caixa), caixa: mais(conta.caixa) || mais(conta.frente) }
  if (!tex.caixa) return projeto
  const ov = { ...(projeto.ov || {}) }
  for (const el of projeto.elementos.filter((o) => ids.includes(o.id) && !['aparelho', 'pes', 'barra', 'metalon'].includes(o.tipo))) {
    if (Object.keys(ov).some((k) => k.startsWith(`${el.id}/`))) continue
    for (const p of pecasNoAmbiente(el)) {
      if (SEM_TEXTURA.has(p.g) || p.g.startsWith('gav-') || p.g === 'perfil-porta') continue
      ov[`${el.id}/${p.id}`] = { tex: FRONTAIS.has(p.g) || el.tipo === 'porta' ? tex.frente : tex.caixa }
    }
  }
  return { ...projeto, ov }
}

export const useProjetoStore = defineStore('montador-projeto', {
  state: () => ({ projeto: projetoVazio(), passado: [], futuro: [], selecao: [], dentroGrupo: null, modelos: [], janelaModelo: false, aviso: '', guia: null, trava: null, clip: null, eixoTeclado: null, abertas: {}, modoAmbiente: false, movelSel: null, voltaAmbiente: null, antesDoExemplo: null, producao: { aberta: false, aba: 'corte', usarEstoque: true, parametros: { ...PARAMETROS_PADRAO } }, estoque: ESTOQUE_EXEMPLO, montagem: { aberta: false, passo: 0, foco: null }, impressao: null, salvar: { aberta: false, retrato: null, foto: null, erro: '' }, vinculo: null, destino: null, menuAberto: '', itens: { aberta: false, trocar: null, recentes: lerRecentes() }, render: { aberto: false, luz: 'dia', piso: 'porcelanato', qualidade: 'boa', naProposta: [] }, ar: { aberta: false, foto: null }, catalogo: 0, montarMovel: { aberto: false, chapa: null }, sessaoContraste: null, contraste: lerContraste(), pedidoContraste: 0, previaTextura: false, novos: null }),
  getters: {
    /** A lista de móveis salvos está aberta. */
    bibliotecaAberta: (s) => s.menuAberto === 'biblioteca',
    /** Todas as peças do projeto, já posicionadas no ambiente e marcadas com o elemento. */
    pecas: (s) => s.catalogo >= 0 && pecasDoProjeto(s.projeto),
    selecionados: (s) => s.projeto.elementos.filter((el) => s.selecao.includes(el.id)),
    /** Materiais que levam textura nas peças selecionadas ('chapa', 'metalon'). */
    materiaisDaSelecao(s) {
      const els = new Map(s.projeto.elementos.map((el) => [el.id, el]))
      return new Set(this.pecas.filter((p) => s.selecao.includes(p.el)).map((p) => materialDaPeca(p, els.get(p.el))).filter(Boolean))
    },
    ativo() {
      return this.selecionados.length === 1 ? this.selecionados[0] : null
    },
    /** Ids das peças da estrutura de metalon da última peça selecionada (as do mesmo bloco); vazio fora de uma. */
    estruturaDoAtivo(s) {
      const els = s.projeto.elementos, a = els.find((o) => o.id === s.selecao[s.selecao.length - 1])
      const doBloco = a?.bloco ? els.filter((o) => o.bloco === a.bloco) : []
      return doBloco.some((o) => o.tipo === 'barra') ? doBloco.map((o) => o.id) : []
    },
    /** Grupo inteiro selecionado (nível Grupo), ou null quando se está dentro dele ou fora de grupo. */
    grupoSel(s) {
      if (!s.selecao.length) return null
      const g = grupoDe(s.projeto, s.selecao[0])
      if (!g || s.dentroGrupo === g.id) return null
      const ids = idsDoGrupo(s.projeto, g.id)
      return ids.length === s.selecao.length && ids.every((id) => s.selecao.includes(id)) ? g : null
    },
    /** Móveis que batem nas portas, janelas e vãos da planta (no Ambiente e ao editar móvel com paredes). */
    batidas(s) {
      const planta = s.projeto.amb?.planta
      if (!planta) return []
      const nomes = Object.fromEntries(this.moveis.map((m) => [m.id, m.nome]))
      const porEl = {}
      // a cortina fica na frente da janela por definição e a cadeira da mesa anda: nenhuma é móvel que passa do peitoril
      const soltos = new Set((s.projeto.elementos || []).filter((e) => ['cortina', 'cadeiraescritorio'].includes(e.ap)).map((e) => e.id))
      for (const p of this.pecas) {
        if (soltos.has(p.el)) continue
        const b = (porEl[p.el] ||= { nome: nomes[p.movel] || 'Móvel', x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, z0: Infinity, z1: -Infinity })
        b.x0 = Math.min(b.x0, p.x0); b.x1 = Math.max(b.x1, p.x1); b.y0 = Math.min(b.y0, p.y0); b.y1 = Math.max(b.y1, p.y1); b.z0 = Math.min(b.z0, p.z0); b.z1 = Math.max(b.z1, p.z1)
      }
      return conferirBatidas(normalizarPlanta(planta), Object.values(porEl))
    },
    podeDesfazer: (s) => s.passado.length > 0,
    podeRefazer: (s) => s.futuro.length > 0,
    /** Paredes medidas e vãos do projeto (padrão quando o projeto ainda não tem ambiente). */
    ambiente: (s) => ({ ...AMBIENTE_PADRAO, ...(s.projeto.amb || {}) }),
    /** Paredes do cômodo ficam na cena também ao editar um móvel do ambiente. */
    comParedes: (s) => !!s.projeto.amb,
    /** Móveis do projeto; sem lista, tudo é um móvel só. */
    moveis: (s) => (s.projeto.moveis?.length ? s.projeto.moveis : [{ id: 'm1', nome: s.projeto.nome }]),
    /** Conferência do ambiente (só no modo Ambiente). */
    conferencia(s) {
      return s.modoAmbiente ? conferir({ ...s.projeto, amb: this.ambiente, moveis: this.moveis }) : null
    },
    /** Plano de corte, ferragens, custo e preço (só com a janela Produção e montagem aberta). */
    calculo: (s) => (s.producao.aberta || s.montagem.aberta || s.salvar.aberta ? calcular(s.projeto, { estoque: s.estoque, usarEstoque: s.producao.usarEstoque, parametros: s.producao.parametros }) : null),
    /** Ordem de produção, etiquetas, marmoraria e passos de montagem (só quando alguém usa). */
    saida() {
      return this.calculo ? producao(this.projeto, this.calculo) : null
    },
    /** Passo atual do plano de montagem (limitado aos passos que existem). */
    passoAtual() {
      const passos = this.saida?.montagem || []
      return passos.length ? Math.min(this.montagem.passo, passos.length - 1) : -1
    },
    /** Peças que o 3D mostra no plano de montagem (até o passo atual) e as destacadas (o passo atual). */
    vistaMontagem() {
      if (!this.montagem.aberta || this.passoAtual < 0) return null
      const passos = this.saida.montagem, visiveis = new Set(), destaque = new Set()
      passos.forEach((ps, i) => {
        if (i > this.passoAtual) return
        for (const id of ps.ids) visiveis.add(`${ps.el}/${id}`)
        if (i === this.passoAtual) for (const id of ps.ids) if (!this.montagem.foco || this.montagem.foco === id) destaque.add(`${ps.el}/${id}`)
      })
      const ultimo = this.passoAtual === passos.length - 1
      return { visivel: (p) => visiveis.has(`${p.el}/${p.id}`) || (ultimo && !passos.some((ps) => ps.el === p.el)), destaque: (p) => destaque.has(`${p.el}/${p.id}`) }
    },
  },
  actions: {
    // Chapas livres do estoque real (Inventário); sem acesso ou sem rede, segue com o exemplo.
    async carregarEstoque() {
      try {
        this.estoque = await chapasDoEstoque()
      } catch {
        this.estoque = ESTOQUE_EXEMPLO
      }
    },
    /** Troca o catálogo pelo dos Cadastros do montador e, para quem vê custos, os valores da empresa. */
    async carregarCadastros(veCustos = false) {
      try {
        const [texturas, puxadores, pedras, molduras, valores] = await Promise.all([
          listarCadastro('texturas'),
          listarCadastro('puxadores'),
          listarCadastro('pedras'),
          listarCadastro('molduras').catch(() => null),
          veCustos ? obterValores() : null,
        ])
        aplicarCadastros({ texturas, puxadores, pedras, molduras })
        if (valores) Object.assign(this.producao.parametros, parametrosDaEmpresa(valores))
        this.catalogo++
      } catch {
        // sem rede ou sem acesso: segue com o catálogo do protótipo
      }
    },
    /** Abre um projeto, limpando o histórico e a seleção. */
    abrir(projeto) {
      this.projeto = pronto(migrarCubas(copia(projeto)))
      this.passado = []
      this.futuro = []
      this.selecao = []
      this.vinculo = null
    },
    /** Guarda o estado atual para desfazer (uma vez por gesto). */
    guardar() {
      this.sessaoContraste = null
      this.passado.push(copia(this.projeto))
      if (this.passado.length > LIMITE_HISTORICO) this.passado.shift()
      this.futuro = []
    },
    /** Aplica uma mudança guardando o estado anterior para desfazer. */
    mudar(fn) {
      this.guardar()
      this.aplicar(fn)
    },
    /** Aplica uma mudança sem guardar histórico (meio de um arraste). */
    aplicar(fn) {
      const novo = copia(this.projeto)
      const r = fn(novo)
      this.projeto = pronto(r && r.elementos ? r : novo)
    },
    /** Volta à versão anterior do projeto. */
    desfazer() {
      if (!this.passado.length) return
      this.futuro.push(this.projeto)
      this.projeto = this.passado.pop()
      this.selecao = this.selecao.filter((id) => this.projeto.elementos.some((el) => el.id === id))
    },
    /** Refaz a mudança desfeita. */
    refazer() {
      if (!this.futuro.length) return
      this.passado.push(this.projeto)
      this.projeto = this.futuro.pop()
    },
    /**
     * Elementos que acabaram de entrar: os que caíram fora do cômodo vêm para dentro, perto de 'junto' (a caixa da
     * seleção de antes), e a vista vai até eles. Devolve o texto de onde ficaram ('' quando não precisou mexer).
     */
    acomodarNovos(ids, { junto = null, naParede = false } = {}) {
      const r = trazerParaDentro(this.projeto, ids, { junto, naParede })
      if (r.entrou) this.projeto = pronto(r.projeto)
      this.novos = { ids: [...ids] }
      if (!r.cabe) return 'não cabe entre as paredes do cômodo e ficou do lado de fora'
      if (!r.entrou) return ''
      return r.livre ? 'no espaço livre do cômodo' : 'dentro do cômodo, mas em cima de outro móvel, porque não há espaço livre'
    },
    /** Caixa que envolve a seleção atual (null sem seleção). */
    caixaDaSelecao() {
      return this.selecionados.length ? uniao(this.selecionados.map(ed.caixaDe)) : null
    },
    /** Mostra um aviso curto no rodapé. */
    avisar(texto) {
      this.aviso = texto
    },
    /** Seleciona um elemento; com somar, alterna na seleção. */
    /** Escolhe o eixo das setas do teclado pela seta da guia (null volta ao normal). */
    escolherEixo(eixo) {
      this.eixoTeclado = eixo
      if (eixo) this.avisar(`Teclado: ${{ x: 'largura', y: 'altura', z: 'profundidade' }[eixo]}. Setas movem só nesse eixo; Esc volta ao normal.`)
    },
    /**
     * Seleciona um elemento; com somar, alterna na seleção. Elemento de grupo seleciona o grupo inteiro
     * (nível Grupo), a não ser que se tenha entrado no grupo com duplo clique.
     */
    selecionar(id, somar = false) {
      if (!id || !this.selecao.includes(id)) this.eixoTeclado = null
      if (!id) {
        this.selecao = []
        this.dentroGrupo = null
        return
      }
      const g = grupoDe(this.projeto, id)
      if (!g || this.dentroGrupo !== g.id) this.dentroGrupo = null
      const ids = g && this.dentroGrupo !== g.id ? idsDoGrupo(this.projeto, g.id) : [id]
      if (somar) this.selecao = this.selecao.includes(id) ? this.selecao.filter((x) => !ids.includes(x)) : [...new Set([...this.selecao, ...ids])]
      else this.selecao = ids
    },
    /** Seleciona todas as peças da estrutura de metalon da peça ativa. */
    selecionarEstrutura() {
      this.selecao = this.estruturaDoAtivo
    },
    /** Duplo clique num elemento de grupo: entra no grupo e seleciona só o elemento (grupo travado não abre). */
    entrarNoGrupo(id) {
      const g = grupoDe(this.projeto, id)
      if (!g || this.dentroGrupo === g.id) return false
      if (g.travado) {
        this.avisar(`${g.nome} está travado: destrave no painel para editar por dentro`)
        return true
      }
      this.dentroGrupo = g.id
      this.selecao = [id]
      this.avisar(`Dentro de ${g.nome}: clique escolhe cada elemento; Esc volta ao grupo`)
      return true
    },
    /** Esc: de dentro do grupo volta ao grupo inteiro; senão tira a seleção. */
    subirNivel() {
      if (!this.dentroGrupo && this.voltaAmbiente && !this.modoAmbiente) return this.voltarAoAmbiente()
      if (this.dentroGrupo) {
        const gid = this.dentroGrupo
        this.dentroGrupo = null
        this.selecao = idsDoGrupo(this.projeto, gid)
        return
      }
      this.selecionar(null)
    },
    /** Junta a seleção num grupo novo. */
    agruparSelecao() {
      const ids = [...this.selecao]
      if (ids.length < 2) return this.avisar('Selecione 2 ou mais elementos para agrupar (Shift + clique)')
      let gid = null
      this.mudar((p) => { gid = agrupar(p, ids) })
      this.dentroGrupo = null
      this.selecao = ids
      this.avisar(`Grupo criado com ${ids.length} elementos. Duplo clique entra no grupo; Esc volta.`)
      return gid
    },
    /** Desfaz o grupo selecionado. */
    desagruparSelecao() {
      const g = this.grupoSel
      if (!g) return
      this.mudar((p) => desagrupar(p, g.id))
      this.avisar(`${g.nome} desfeito: os elementos ficaram soltos`)
    },
    /** Trava ou destrava o grupo (travado: move inteiro, não edita por dentro). */
    travarGrupo(gid, travado) {
      this.mudar((p) => { p.grupos = p.grupos.map((g) => (g.id === gid ? { ...g, travado } : g)) })
      if (travado && this.dentroGrupo === gid) this.subirNivel()
      this.avisar(travado ? 'Grupo travado: move inteiro, mas nada dentro muda' : 'Grupo destravado')
    },
    /** Puxa a bicama do móvel para fora (ou guarda de volta): as peças marcadas andam 800 para o lado livre. */
    alternarBicama(movelId) {
      const pecas = this.projeto.elementos.filter((e) => (e.movel || 'm1') === movelId && e.bicama)
      if (!pecas.length) return
      const abrir = !pecas[0].aberta, d = (abrir ? 1 : -1) * BICAMA_SAI
      this.mudar((p) => {
        p.elementos = p.elementos.map((e) => {
          if ((e.movel || 'm1') !== movelId || !e.bicama) return e
          const [ux, uz] = EIXO_X[e.rot || 0]
          return { ...e, x: e.x + e.bicama * d * ux, z: e.z + e.bicama * d * uz, aberta: abrir }
        })
      })
    },
    /**
     * Duplo clique numa peça de cama com bicama abre ou fecha a bicama, como as portas: na própria
     * bicama em qualquer modo; no modo Móvel, em qualquer peça da cama que não seja porta ou gaveta.
     */
    duploCliqueBicama(peca) {
      const el = this.projeto.elementos.find((e) => e.id === peca.el)
      if (!el) return false
      const mid = el.movel || 'm1'
      const naCama = !this.modoAmbiente && !peca.porta && !peca.gaveta
      if (!el.bicama && !naCama) return false
      if (!this.projeto.elementos.some((e) => (e.movel || 'm1') === mid && e.bicama)) return false
      this.alternarBicama(mid)
      const aberta = this.projeto.elementos.some((e) => (e.movel || 'm1') === mid && e.bicama && e.aberta)
      this.avisar(aberta ? 'Abriu: bicama' : 'Fechou: bicama')
      return true
    },
    /** Renomeia o grupo. */
    renomearGrupo(gid, nome) {
      if (!nome.trim()) return
      this.mudar((p) => { p.grupos = p.grupos.map((g) => (g.id === gid ? { ...g, nome: nome.trim().slice(0, 60) } : g)) })
    },
    /** A mudança bate num grupo travado? Avisa e devolve true. */
    bloqueado(ids = this.selecao) {
      const g = travadoEntre(this.projeto, ids)
      if (g) this.avisar(`${g.nome} está travado: destrave no painel para mudar`)
      return !!g
    },
    /** Salva a seleção como modelo paramétrico da empresa (reescala ao inserir com outras medidas). */
    async salvarModelo(nome) {
      if (!this.selecao.length) return
      const { id, ...m } = criarModelo(this.projeto, this.selecao, nome)
      try {
        const salvo = await apiModelos.salvarModelo(m)
        this.modelos = [...this.modelos.filter((o) => o.id !== salvo.id), salvo]
        this.avisar(`Modelo "${salvo.nome}" salvo (${salvo.L} × ${salvo.A} × ${salvo.P} mm). Use em Adicionar > Inserir modelo.`)
      } catch (e) {
        this.avisar(`Não deu para salvar o modelo: ${e.message}`)
      }
    },
    /** Abre a janela "Inserir modelo" com a lista de modelos da empresa. */
    async abrirModelos() {
      this.janelaModelo = true
      try {
        this.modelos = await apiModelos.listarModelos()
      } catch (e) {
        this.avisar(`Não deu para carregar os modelos: ${e.message}`)
      }
    },
    /** Insere um modelo com as medidas pedidas, num móvel novo, e seleciona as peças. */
    inserirModelo(id, medidas) {
      const m = this.modelos.find((o) => o.id === id)
      if (!m) return null
      const r = inserirModelo(this.projeto, m, medidas), junto = this.caixaDaSelecao()
      this.guardar()
      this.projeto = pronto(r.projeto)
      this.dentroGrupo = null
      this.selecao = r.ids
      const onde = `${this.acomodarNovos(r.ids, { junto }) || 'à direita do que existe'}; arraste para o lugar`
      this.avisar(r.avisos.length ? `Modelo inserido ${onde}, com avisos: ${r.avisos.join('; ')}` : `Modelo "${m.nome}" inserido com ${medidas?.L || m.L} × ${medidas?.A || m.A} mm, ${onde}`)
      return r
    },
    /** Tira um modelo da lista da empresa (gerente e marceneiro). */
    async apagarModelo(id) {
      try {
        await apiModelos.apagarModelo(id)
        this.modelos = this.modelos.filter((o) => o.id !== id)
      } catch (e) {
        this.avisar(e.status === 403 ? 'Só gerente e marceneiro apagam modelos.' : `Não deu para apagar o modelo: ${e.message}`)
      }
    },
    /** Cria um móvel novo com os elementos selecionados (saem do móvel onde estavam). */
    criarMovelComSelecao(nome) {
      const ids = [...this.selecao]
      if (!ids.length) return
      let mid = null
      this.mudar((p) => {
        if (!p.moveis?.length) p.moveis = [{ id: 'm1', nome: p.nome }]
        for (const el of p.elementos) el.movel ||= p.moveis[0].id
        const n = p.moveis.reduce((m, o) => Math.max(m, Number(/^m(\d+)$/.exec(o.id)?.[1] || 0)), 0) + 1
        mid = `m${n}`
        p.moveis.push({ id: mid, nome: (nome || `Móvel ${n}`).slice(0, 80) })
        for (const el of p.elementos) if (ids.includes(el.id)) el.movel = mid
        const usados = new Set(p.elementos.map((el) => el.movel))
        p.moveis = p.moveis.filter((m) => usados.has(m.id))
      })
      this.avisar(`Móvel "${this.moveis.find((m) => m.id === mid)?.nome}" criado com ${ids.length} ${ids.length > 1 ? 'elementos' : 'elemento'}`)
    },
    /** Gaveta nova com o canal da base dos Ajustes da empresa. */
    comCanalDaEmpresa(el) {
      const a = useAjustesStore().dados
      return comCanalDaEmpresa(el, a.canal_gaveta_prof ?? 8, a.canal_gaveta_alt ?? 10)
    },
    /** Adiciona um elemento novo e o seleciona; no Ambiente ele vira um móvel novo. */
    adicionar(tipo, extra = {}) {
      const el = this.comCanalDaEmpresa(ed.novoElemento(this.projeto, tipo, extra))
      const junto = this.caixaDaSelecao(), semLugar = extra.x === undefined
      const naPia = ehCuba(el) ? cubaNoTampo(this.projeto.elementos, el.ap, this.ativo) : null
      if (naPia) Object.assign(el, naPia)
      this.mudar((p) => {
        // num cômodo com vários móveis e nada selecionado, a peça solta não pode entrar no primeiro móvel da lista
        if (!naPia?.movel && (this.modoAmbiente || (p.moveis?.length > 1 && !this.selecao.length))) {
          const n = p.moveis.reduce((m, o) => Math.max(m, Number(/^m(\d+)$/.exec(o.id)?.[1] || 0)), 0) + 1
          el.movel = `m${n}`
          p.moveis.push({ id: el.movel, nome: tipo === 'aparelho' ? NOMES_APARELHOS[el.ap] : ed.TIPOS[tipo].nome })
          if (this.modoAmbiente) this.movelSel = el.movel
        }
        else if (!el.movel && this.ativo?.movel) el.movel = this.ativo.movel
        p.elementos.push(el)
        return texturaPadrao(p, [el.id])
      })
      this.selecao = [el.id]
      this.eixoTeclado = null
      const onde = semLugar && !naPia ? this.acomodarNovos([el.id], { junto }) : ''
      if (!semLugar || naPia) this.novos = { ids: [el.id] }
      const nome = tipo === 'aparelho' ? NOMES_APARELHOS[el.ap] : ed.TIPOS[tipo].nome
      if (ehCuba(el)) this.avisar(naPia ? `${nome} apoiada no tampo: o recorte ${FURO_DA_CUBA[el.ap]} entrou no tampo.` : `${nome} adicionada. Apoie em cima de um tampo deitado para ele ganhar o recorte.`)
      else this.avisar(`${nome} ${onde || 'adicionado'}. Arraste para posicionar ou use as setas da guia.`)
    },
    /** Muda campos de um elemento; num componente, as medidas e a construção mudam em todas as cópias. */
    atualizar(id, patch) {
      if (this.bloqueado([id])) return
      const atual = this.projeto.elementos.find((o) => o.id === id)
      if (patch.cooktop && atual && !cooktopCabe({ ...atual, ...patch }, patch.cooktop)) {
        const m = tampoMinimoDoCooktop(patch.cooktop)
        return this.avisar(`Este tampo é pequeno para o cooktop de ${patch.cooktop} bocas: precisa de ${m.L} × ${m.P} mm.`)
      }
      this.mudar((p) => {
        const el = p.elementos.find((o) => o.id === id)
        Object.assign(el, patch)
        const comum = Object.fromEntries(Object.entries(patch).filter(([k]) => !ed.CAMPOS_DA_COPIA.includes(k)))
        if (el.comp && Object.keys(comum).length) for (const o of p.elementos) if (o.comp === el.comp && o.id !== id) Object.assign(o, comum)
      })
    },
    /** Muda uma medida pelo painel; o que passaria por dentro de um vizinho ou da parede para na face dele. */
    medir(id, campo, valor) {
      const el = this.projeto.elementos.find((o) => o.id === id)
      if (!el || !(valor > 0)) return
      const { patch, parou } = limitarMedidas(el, { [campo]: valor }, this.projeto.elementos, this.paredesQueBarram(ed.caixaDe(el)), (o) => nomeElemento(this.projeto, o))
      if (patch[campo] !== el[campo]) this.atualizar(id, patch)
      if (parou) this.avisar(`Parou em ${parou}: a peça não entra em outra. Para crescer mais, mova o que está no caminho.`)
    },
    /** A caixa está do lado de fora do cômodo (no modo com paredes). */
    foraDoComodo(caixa) {
      return this.comParedes && !meioDentro(this.ambiente, caixa)
    },
    /** Faces das paredes que barram a caixa; nenhuma sem cômodo ou quando ela está do lado de fora. */
    paredesQueBarram(caixa) {
      return this.comParedes && !this.foraDoComodo(caixa) ? ed.facesDeEncosto(this.projeto.amb?.planta, this.ambiente) : []
    },
    /** Abre a janela Montar móvel (tecla A), a partir da chapa selecionada quando houver. */
    abrirMontarMovel() {
      const chapa = this.ativo?.tipo === 'painel' ? this.ativo.id : null
      this.montarMovel = { aberto: true, chapa }
    },
    /** Fecha a janela Montar móvel sem mudar nada. */
    fecharMontarMovel() {
      this.montarMovel = { aberto: false, chapa: null }
    },
    /** Coloca no projeto o móvel montado pela janela e deixa todas as peças dele selecionadas. */
    aplicarMontagemDoMovel(r) {
      const junto = this.caixaDaSelecao(), daChapa = !!this.montarMovel.chapa
      this.guardar()
      this.projeto = pronto(texturaPadrao(r.projeto, r.ids))
      this.selecao = r.ids
      this.fecharMontarMovel()
      const onde = daChapa ? '' : this.acomodarNovos(r.ids, { junto })
      this.avisar(`${r.msg}${onde && `, ${onde}`}. Ctrl+Z desfaz.`)
    },
    /** Separa a caixa pronta em chapas para configurar cada coluna e módulo; seleciona a lateral esquerda. */
    separarCaixa(id) {
      if (this.bloqueado([id])) return false
      const r = separarCaixa(this.projeto, id)
      if (r.erro) {
        this.avisar(r.erro)
        return false
      }
      this.guardar()
      this.projeto = pronto(r.projeto)
      this.selecao = [r.lateral]
      this.avisar(`${r.msg}. Ctrl+Z desfaz.`)
      return true
    },
    /** Seletor "Em módulos": a caixa vira um módulo por coluna (mesmo sem interno), com as texturas da caixa. */
    montarEmModulos(id) {
      if (this.bloqueado([id])) return
      const el = this.projeto.elementos.find((o) => o.id === id)
      if (!podeSeparar(el)) return
      let ids = []
      this.mudar((p) => {
        let n = Number(ed.proximoId(p).slice(1))
        const mods = separarParaOSeletor(el, () => `e${n++}`)
        const tex = Object.entries(p.ov || {}).filter(([k]) => k.startsWith(`${id}/`))
        p.elementos = p.elementos.flatMap((o) => (o.id === id ? mods : [o]))
        p.ov = { ...(p.ov || {}) }
        for (const m of mods) for (const [k, v] of tex) p.ov[`${m.id}/${k.split('/')[1]}`] = v
        ids = mods.map((m) => m.id)
      })
      this.selecao = ids
      this.avisar(`Montado em ${ids.length} módulos, cada um com o seu fundo. Ctrl+Z desfaz.`)
    },
    /** Seletor "Corpo único": junta os módulos encostados numa caixa só, uma coluna por módulo. */
    juntarEmCorpoUnico(id) {
      const mods = vizinhosLadoALado(this.projeto.elementos, id)
      const motivo = motivoNaoJunta(mods)
      if (motivo) return this.avisar(motivo)
      const ids = mods.map((o) => o.id)
      if (this.bloqueado(ids)) return
      const caixa = juntarModulos(mods)
      delete caixa.comp
      this.mudar((p) => {
        p.elementos = p.elementos.filter((o) => o.id === caixa.id || !ids.includes(o.id)).map((o) => (o.id === caixa.id ? caixa : o))
        p.ov = Object.fromEntries(Object.entries(p.ov || {}).filter(([k]) => !ids.slice(1).some((i) => k.startsWith(`${i}/`))))
      })
      this.selecao = [caixa.id]
      const partes = partesDoFundo(caixa)
      this.avisar(`Montado em corpo único${partes > 1 ? `, com o fundo em ${partes} partes atrás das divisórias` : ''}. Ctrl+Z desfaz.`)
    },
    /** Volta ao padrão pelo tamanho: corpo único se o fundo cabe numa chapa; senão, em módulos. */
    voltarAoAutomatico(id) {
      const est = estadoDaMontagem(this.projeto.elementos, id)
      if (!est || est.auto) return
      if (est.modo === 'unico') this.montarEmModulos(id)
      else this.juntarEmCorpoUnico(id)
    },
    /** Cópias ligadas do elemento (ele incluído); vazio quando não é componente. */
    copiasDe(id) {
      const el = this.projeto.elementos.find((o) => o.id === id)
      return el?.comp ? this.projeto.elementos.filter((o) => o.comp === el.comp) : []
    },
    /** Cria um componente com a seleção (tecla G): as cópias passam a mudar juntas. */
    criarComponente() {
      const sel = this.selecionados
      if (!sel.length) return this.avisar('Selecione um ou mais elementos do mesmo tipo')
      if (new Set(sel.map((el) => el.tipo)).size > 1) return this.avisar('Um componente junta elementos do mesmo tipo')
      const modelo = sel[0]
      const n = this.projeto.elementos.reduce((m, o) => Math.max(m, Number(/^c(\d+)$/.exec(o.comp || '')?.[1] || 0)), 0) + 1
      const ids = sel.map((el) => el.id)
      this.mudar((p) => {
        const base = Object.fromEntries(Object.entries(p.elementos.find((o) => o.id === modelo.id)).filter(([k]) => !ed.CAMPOS_DA_COPIA.includes(k)))
        for (const o of p.elementos) if (ids.includes(o.id)) Object.assign(o, base, { comp: `c${n}` })
      })
      this.avisar(ids.length > 1 ? `Componente criado: ${ids.length} cópias ligadas (todas com as medidas de ${nomeElemento(this.projeto, modelo)})` : 'Componente criado. Copie com Ctrl+C, Ctrl+D ou Mover com Ctrl: as cópias ficam ligadas.')
    },
    /** Desliga a seleção do componente (Tornar único): passa a mudar sozinha. */
    tornarUnico() {
      const ids = this.selecionados.filter((el) => el.comp).map((el) => el.id)
      if (!ids.length) return
      this.mudar((p) => { for (const o of p.elementos) if (ids.includes(o.id)) delete o.comp })
      this.avisar(ids.length === 1 ? 'Agora este elemento muda sozinho' : `${ids.length} elementos agora mudam sozinhos`)
    },
    /** Seta do teclado ou do campo: anda um passo e trava nos alinhamentos. */
    moverSelecao(eixo, dir, passo = ed.PASSO, agora = Date.now()) {
      const chave = this.selecao.join(',')
      if (!chave || ed.travado(this.trava, eixo, dir, chave, agora)) return
      const r = ed.moverComTrava(this.projeto.elementos, this.selecao, eixo, dir, passo)
      this.mudar((p) => { p.elementos = r.elementos })
      this.trava = r.alinhou ? { eixo, dir, chave, t: agora } : null
      if (r.alinhou) this.mostrarAlinhamento(r.alinhou)
    },
    /** Aviso e linha-guia laranja do alinhamento encontrado. */
    mostrarAlinhamento(al) {
      const outro = al.outro && this.projeto.elementos.find((el) => el.id === al.outro)
      const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1)
      this.avisar(outro ? `${cap(BORDAS[al.eixo][al.borda])} alinhou com ${BORDAS[al.eixo][al.ponta]} de ${nomeElemento(this.projeto, outro)} (${al.t} mm)` : PAREDES[al.eixo])
      this.guia = al
    },
    /** Gira os selecionados 90°: um elemento gira no lugar; vários (um móvel) giram juntos em torno do meio deles. */
    girarSelecao(pivo = null) {
      if (!Array.isArray(pivo)) pivo = null
      this.mudar((p) => {
        const sel = p.elementos.filter((el) => this.selecao.includes(el.id))
        if (!pivo && sel.length < 2) return void (p.elementos = p.elementos.map((el) => (this.selecao.includes(el.id) ? ed.girar(el) : el)))
        const cs = sel.map(ed.caixaDe), meio = (k) => Math.round((Math.min(...cs.map((c) => c[`${k}0`])) + Math.max(...cs.map((c) => c[`${k}1`]))) / 2)
        // pivô = ponto clicado (canto que fica parado), senão o meio do grupo
        const [cx, cz] = pivo ? [Math.round(pivo[0]), Math.round(pivo[2])] : [meio('x'), meio('z')]
        p.elementos = p.elementos.map((el) => (this.selecao.includes(el.id) ? ed.girarNoGrupo(el, 90, cx, cz) : el))
      })
      this.avisar('Girado 90°')
    },
    /** Deita ou levanta as chapas selecionadas. */
    deitarSelecao() {
      this.mudar((p) => { p.elementos = p.elementos.map((el) => (this.selecao.includes(el.id) ? ed.deitar(el) : el)) })
    },
    /** Encosta o elemento ativo num lado de outro elemento. */
    encostarAtivo(alvoId, lado) {
      const el = this.ativo, alvo = this.projeto.elementos.find((o) => o.id === alvoId)
      if (!el || !alvo) return
      const novo = ed.encostar(el, alvo, lado, this.projeto.elementos)
      if (!novo) {
        this.avisar('Para encaixar dentro, escolha a lateral da esquerda e tenha outra lateral à direita dela')
        return
      }
      this.mudar((p) => { p.elementos = p.elementos.map((o) => (o.id === el.id ? novo : o)) })
    },
    /** Abre ou fecha a porta/gaveta da peça; porta sem dobradiça não abre. Com quieto, só avisa quando não abre. */
    alternarAbertura(peca, quieto = false) {
      const chave = peca.porta ? `p${peca.porta}` : peca.gaveta ? `g${peca.gaveta}` : null
      if (!chave) return
      if (peca.semDob) return this.avisar('Porta sem dobradiça não abre: coloque as dobradiças no painel')
      const lista = this.abertas[peca.el] || []
      const abre = !lista.includes(chave)
      this.abertas = { ...this.abertas, [peca.el]: abre ? [...lista, chave] : lista.filter((c) => c !== chave) }
      if (peca.porta) this.abertas = comBandejas(this.projeto, this.abertas, peca.el)
      if (!quieto) this.avisar(`${abre ? 'Abriu' : 'Fechou'}: ${peca.porta ? 'porta' : peca.bandeja ? 'prateleira deslizante' : 'gaveta'} ${peca.porta || peca.gaveta}`)
    },
    /** A peça está aberta? (porta ou gaveta) */
    estaAberta(peca) {
      const chave = peca.porta ? `p${peca.porta}` : `g${peca.gaveta}`
      return (this.abertas[peca.el] || []).includes(chave)
    },
    /** "Montar no vão" da chapa ativa: divisórias, prateleiras, portas, fundo ou conteúdo das células. */
    montarNoVao(oque, n, celulas) {
      const el = this.ativo
      if (!el || this.bloqueado([el.id])) return
      const r = montarVao(this.projeto, el, oque, n, celulas)
      if (r.erro) return this.avisar(r.erro)
      this.guardar()
      this.projeto = pronto(herdarTexturas(this.projeto, r.projeto, el))
      this.selecao = [r.ficou]
      this.avisar(r.msg)
    },
    /** Muda a configuração de uma porta do elemento (lado, dobradiças, folha, pistão). */
    configurarPorta(id, i, patch) {
      if (this.bloqueado([id])) return
      this.mudar((p) => {
        const el = p.elementos.find((o) => o.id === id)
        const cfgs = [...(el.cfgPortas || [])]
        while (cfgs.length <= i) cfgs.push({})
        cfgs[i] = { ...cfgs[i], ...patch }
        el.cfgPortas = cfgs.slice(0, el.n || 1)
      })
    },
    /**
     * Aplica a textura nas peças dos elementos selecionados (menos ferragens): pintura do metalon só
     * nos tubos, textura de chapa só nas chapas; assim chapa e metalon têm cores próprias.
     */
    aplicarTextura(tex) {
      if (this.bloqueado()) return
      const pintura = ehPintura(tex)
      const material = materialDaTextura(TEXTURAS_PADRAO.find((t) => t.id === tex))
      const els = new Map(this.projeto.elementos.map((el) => [el.id, el]))
      const alvo = this.pecas.filter((p) => this.selecao.includes(p.el) && (tex === 'padrao' ? materialDaPeca(p, els.get(p.el)) === 'chapa' : materialDaPeca(p, els.get(p.el)) === material))
      if (!alvo.length) {
        this.avisar(pintura ? 'Pintura do metalon vale só para tubos: selecione um metalon ou uma barra.' : 'Textura de chapa vale só para o MDF: não pinta o metalon nem os itens da casa.')
        return
      }
      this.mudar((p) => {
        p.ov = { ...(p.ov || {}) }
        for (const pc of alvo) {
          if (tex === 'padrao') delete p.ov[`${pc.el}/${pc.id}`]
          else p.ov[`${pc.el}/${pc.id}`] = { tex }
        }
      })
      this.avisar(`Textura aplicada em ${alvo.length} peças`)
    },
    /** Modal "Texturas do móvel": aplica de uma vez as mudanças do rascunho ({ chave: textura ou null }); um só Desfazer. */
    aplicarTexturasDasPartes(mudancas) {
      const chaves = Object.keys(mudancas || {})
      if (!chaves.length || this.bloqueado()) return 0
      this.mudar((p) => {
        p.ov = { ...(p.ov || {}) }
        for (const k of chaves) {
          if (mudancas[k] === null) delete p.ov[k]
          else p.ov[k] = { ...(p.ov[k] || {}), tex: mudancas[k] }
        }
      })
      this.avisar(`Texturas aplicadas em ${chaves.length} ${chaves.length === 1 ? 'peça' : 'peças'}. Ctrl+Z desfaz.`)
      return chaves.length
    },
    /** Tecla C: abre a textura com contraste; sem seleção, pega todos os elementos de chapa à vista. */
    pedirContraste() {
      if (!this.selecao.length) this.selecao = this.projeto.elementos.filter((el) => !['aparelho', 'pes', 'metalon', 'barra'].includes(el.tipo)).map((el) => el.id)
      if (this.selecao.length) this.pedidoContraste++
    },
    /** Textura com contraste nos elementos selecionados; ajustes seguidos na mesma sessão viram um só passo do desfazer. */
    aplicarContraste({ principal, contraste, pontos }, sessao) {
      const pecas = this.pecas.filter((p) => this.selecao.includes(p.el))
      const dist = distribuir(pecas, this.selecionados, pontos)
      if (!dist.length) return
      const fn = (p) => {
        p.ov = { ...(p.ov || {}) }
        for (const { peca, lado } of dist) {
          const tex = lado === 'contraste' ? contraste : principal
          if (tex === 'padrao') delete p.ov[`${peca.el}/${peca.id}`]
          else p.ov[`${peca.el}/${peca.id}`] = { tex }
        }
      }
      if (sessao && this.sessaoContraste === sessao) this.aplicar(fn)
      else this.mudar(fn)
      this.sessaoContraste = sessao
      this.contraste = { principal, contraste, pontos: [...pontos] }
      try {
        localStorage.setItem(CHAVE_CONTRASTE, JSON.stringify(this.contraste))
      } catch {
        /* navegador sem armazenamento: só não lembra a combinação */
      }
    },
    /** Copia a seleção (Ctrl+C). */
    copiarSelecao() {
      if (!this.selecao.length) return
      this.clip = ed.copiar(this.projeto, this.selecao)
      this.avisar(this.selecao.length === 1 ? 'Copiado' : `${this.selecao.length} elementos copiados`)
    },
    /** Cola o que foi copiado ao lado (Ctrl+V); colagens seguidas vão mais para a direita. */
    colarClip() {
      if (!this.clip) return
      const r = ed.colar(this.projeto, this.clip)
      this.guardar()
      this.projeto = pronto(r.projeto)
      this.selecao = r.ids
      const onde = this.acomodarNovos(r.ids, { junto: uniao(this.clip.map((c) => ed.caixaDe(c.el))) })
      this.clip = this.clip.map((c, i) => {
        const { x, z } = this.projeto.elementos.find((e) => e.id === r.ids[i])
        return { ...c, el: { ...c.el, x, z } }
      })
      this.avisar(`${onde ? `Cópia ${onde}` : 'Colado ao lado'}. Arraste para posicionar.`)
    },
    /** Duplica a seleção (Ctrl+D). */
    duplicarSelecao() {
      if (!this.selecao.length) return
      const r = ed.colar(this.projeto, ed.copiar(this.projeto, this.selecao)), junto = this.caixaDaSelecao()
      this.guardar()
      this.projeto = pronto(r.projeto)
      this.selecao = r.ids
      const onde = this.acomodarNovos(r.ids, { junto })
      if (onde) this.avisar(`Cópia ${onde}. Arraste para posicionar.`)
    },
    /** Entra no Ambiente: paredes, vários móveis e a conferência das conexões. */
    entrarAmbiente() {
      if (!this.projeto.amb?.planta && this.destino?.planta) this.aplicarPlanta(this.destino.planta)
      if (!this.projeto.amb || !this.projeto.moveis?.length) {
        this.mudar((p) => {
          p.amb = { ...AMBIENTE_PADRAO, ...(p.amb || {}) }
          if (!p.moveis?.length) p.moveis = [{ id: 'm1', nome: p.nome }]
          for (const el of p.elementos) el.movel ||= p.moveis[0].id
        })
      }
      this.modoAmbiente = true
      this.selecao = []
      this.movelSel = null
      this.voltaAmbiente = null
    },
    /** Duplo clique num móvel do Ambiente: abre o modo Móvel com o elemento clicado; Esc volta. */
    entrarNoMovel(id) {
      const el = this.projeto.elementos.find((e) => e.id === id)
      if (!el) return
      const mid = el.movel || 'm1'
      this.modoAmbiente = false
      this.movelSel = null
      this.voltaAmbiente = mid
      this.selecao = [id]
      const nome = this.projeto.moveis?.find((m) => m.id === mid)?.nome || 'móvel'
      this.avisar(`Dentro de ${nome}: arraste para mover, Esc volta ao Ambiente`)
    },
    /** Esc no móvel aberto pelo duplo clique: volta ao Ambiente com o móvel selecionado. */
    voltarAoAmbiente() {
      const mid = this.voltaAmbiente
      this.entrarAmbiente()
      if (this.projeto.elementos.some((e) => (e.movel || 'm1') === mid)) this.selecionarMovel(mid)
    },
    /** Volta ao montador do elemento. */
    sairAmbiente() {
      this.voltaAmbiente = null
      this.modoAmbiente = false
      this.movelSel = null
      this.selecao = []
    },
    /** Seleciona um móvel inteiro no Ambiente (realça os elementos dele). */
    selecionarMovel(mid) {
      this.movelSel = mid
      this.selecao = mid ? this.projeto.elementos.filter((e) => (e.movel || 'm1') === mid).map((e) => e.id) : []
    },
    /** Muda as paredes medidas ou os vãos do projeto. */
    atualizarAmbiente(patch) {
      this.mudar((p) => { p.amb = { ...AMBIENTE_PADRAO, ...(p.amb || {}), ...patch } })
    },
    /** Planta que vale para o Ambiente: a do projeto ou a do cômodo do orçamento. */
    plantaDoAmbiente() {
      return this.projeto.amb?.planta || this.destino?.planta || null
    },
    /** Põe a planta no ambiente do projeto; largura, lateral e pé-direito viram a caixa que a envolve. */
    aplicarPlanta(planta) {
      const [L, P, A] = caixaDaPlanta(planta)
      const { moveis, ...semMoveis } = planta
      this.mudar((p) => { p.amb = { ...AMBIENTE_PADRAO, ...(p.amb || {}), L, P, A, planta: semMoveis } })
    },
    /** Guarda a planta no cômodo do orçamento, com o retrato dos móveis vistos de cima (sem destino, não faz nada). */
    async guardarPlantaNoComodo() {
      const d = this.destino, planta = this.projeto.amb?.planta
      if (!d?.comodoId || !planta) return false
      const corpo = { ...copia(planta), moveis: moveisNaPlanta(this.moveis, (mid) => this.medidaDoMovel(mid)) }
      await salvarPlantaDoComodo(d.orcamentoId, d.comodoId, corpo)
      this.destino = { ...d, planta: corpo }
      return true
    },
    /** Renomeia um móvel. */
    renomearMovel(mid, nome) {
      if (!nome.trim()) return
      this.mudar((p) => { p.moveis = p.moveis.map((m) => (m.id === mid ? { ...m, nome: nome.trim().slice(0, 80) } : m)) })
    },
    /** Caixa do móvel para medida (proposta, planta): sem puxadores nem acessórios, igual ao Salvar no orçamento. */
    medidaDoMovel(mid) {
      return caixaDasPecas(this.pecas.filter((p) => p.movel === mid))
    },
    /** Caixa que envolve as peças do móvel no ambiente. */
    caixaMovel(mid) {
      const ps = this.pecas.filter((p) => p.movel === mid && !['cooktop', 'queimador', 'cuba', 'rodabanca'].includes(p.g))
      if (!ps.length) return null
      return ps.reduce((b, p) => ({ x0: Math.min(b.x0, p.x0), x1: Math.max(b.x1, p.x1), y0: Math.min(b.y0, p.y0), y1: Math.max(b.y1, p.y1), z0: Math.min(b.z0, p.z0), z1: Math.max(b.z1, p.z1) }), { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, z0: Infinity, z1: -Infinity })
    },
    /** Move o móvel inteiro (todos os elementos dele). */
    moverMovel(mid, dx = 0, dy = 0, dz = 0) {
      const c = this.caixaMovel(mid)
      if (c && c.y0 + dy < 0) dy = -c.y0
      this.guardar()
      this.projeto = pronto(aplicarCorrecao(this.projeto, { movel: mid, dx, dy, dz }))
    },
    /** Põe o canto do móvel numa posição: x da parede esquerda, y do chão, z da parede do fundo. */
    posicionarMovel(mid, eixo, valor) {
      const c = this.caixaMovel(mid)
      if (!c || !Number.isFinite(valor)) return
      this.moverMovel(mid, eixo === 'x' ? valor - c.x0 : 0, eixo === 'y' ? valor - c.y0 : 0, eixo === 'z' ? valor - c.z0 : 0)
    },
    /** Encosta o móvel na parede mais perto (fundo ou frente). */
    encostarMovel(mid) {
      const c = this.caixaMovel(mid)
      if (!c) return
      const planta = this.projeto.amb?.planta
      if (planta) return this.encostarNaPlanta(mid, c, planta)
      const frente = this.ambiente.P - c.z1
      this.moverMovel(mid, 0, 0, frente < c.z0 ? frente : -c.z0)
      this.avisar('Encostado na parede')
    },
    /** Encosta o móvel na parede da planta mais perto dele (só paredes em esquadro com os eixos). */
    encostarNaPlanta(mid, c, planta) {
      const cs = [[c.x0, c.z0], [c.x1, c.z0], [c.x1, c.z1], [c.x0, c.z1]]
      const retas = paredesDaPlanta(planta.cantos).filter((w) => Math.abs(w.u[0]) > 0.999 || Math.abs(w.u[1]) > 0.999)
      const perto = retas.map((w) => ({ w, d: Math.min(...cs.map((q) => distanciaParede(w, q))) })).sort((a, b) => a.d - b.d)[0]
      if (!perto || !cs.every(([x, z]) => dentro(planta, x, z, 1))) return this.avisar('Arraste o móvel para dentro do cômodo antes de encostar.')
      this.moverMovel(mid, Math.round(perto.w.n[0] * perto.d), 0, Math.round(perto.w.n[1] * perto.d))
      this.avisar('Encostado na parede')
    },
    /** Alinha a esquerda do móvel com a de outro. */
    alinharMovel(mid, outro) {
      const a = this.caixaMovel(mid), b = this.caixaMovel(outro)
      if (a && b) this.moverMovel(mid, b.x0 - a.x0, 0, 0)
    },
    /** Apoia o móvel em cima de outro (base de um no topo do outro). */
    apoiarMovel(mid, outro) {
      const a = this.caixaMovel(mid), b = this.caixaMovel(outro)
      if (a && b) this.moverMovel(mid, 0, b.y1 - a.y0, 0)
    },
    /** Faz a correção sugerida por uma conexão. */
    corrigir(conexao) {
      if (!conexao.correcao) return
      this.guardar()
      this.projeto = pronto(aplicarCorrecao(this.projeto, conexao.correcao))
      this.avisar(`Ajustado: ${conexao.correcao.texto.toLowerCase()}`)
    },
    /** Guarda o projeto atual antes de gerar um ambiente por cima dele. */
    guardarAntes() {
      if (!this.antesDoExemplo) this.antesDoExemplo = copia(this.projeto)
    },
    /** Volta ao projeto que estava aberto antes do ambiente gerado. */
    voltarDoExemplo() {
      if (!this.antesDoExemplo) return
      this.abrir(this.antesDoExemplo)
      this.antesDoExemplo = null
      this.modoAmbiente = !!this.projeto.amb && this.moveis.length > 1
      this.avisar('Voltou ao seu projeto, do jeito que estava')
    },
    /** Fica com o ambiente gerado como o projeto atual. */
    manterExemplo() {
      this.antesDoExemplo = null
      this.avisar('Pronto: este projeto agora é o seu')
    },
    /** Apaga a seleção (Delete). */
    apagarSelecao() {
      if (!this.selecao.length || this.bloqueado()) return
      const ids = [...this.selecao]
      this.mudar((p) => ed.apagar(p, ids))
      this.selecao = []
      this.avisar(ids.length === 1 ? 'Elemento apagado' : `${ids.length} elementos apagados`)
    },
    /** Abre ou fecha a janela Produção e montagem. */
    mostrarProducao(aberta = true) {
      if (aberta && this.montagem.aberta) this.sairMontagem()
      this.producao.aberta = aberta
    },
    /** Abre a janela Salvar no orçamento com a foto da vista atual. */
    abrirSalvar(foto) {
      if (this.montagem.aberta) this.sairMontagem()
      this.producao.aberta = false
      this.alternarMenu('biblioteca', false)
      this.selecao = []
      this.salvar = { aberta: true, retrato: null, foto, erro: '' }
    },
    /** Fecha a janela Salvar no orçamento. */
    fecharSalvar() {
      this.salvar = { aberta: false, retrato: null, foto: null, erro: '' }
    },
    /** Liga o montador ao cômodo do orçamento de onde ele foi aberto (e ao item, se for edição). */
    definirDestino(destino) {
      this.destino = destino
      this.vinculo = destino?.item ? { orcamento: destino.codigo, item: destino.item, nome: destino.nome, ambiente: destino.comodoNome, quantidade: destino.quantidade } : null
    },
    /** Congela o móvel no cômodo do orçamento (o preço sai do back); com item, vira a versão seguinte. */
    async confirmarSalvar({ nome, quantidade, novaVersao }) {
      const d = this.destino
      if (!d) {
        this.salvar = { ...this.salvar, erro: 'Abra o montador pelo cômodo do orçamento para salvar o móvel nele.' }
        return
      }
      const item = novaVersao && d.item ? d.item : null
      try {
        const r = await salvarMovel(d.orcamentoId, d.comodoId, { item, nome, quantidade, foto: this.salvar.foto, projeto: copia(this.projeto), estoque: copia(this.estoque), usarEstoque: this.producao.usarEstoque, parametros: { ...this.producao.parametros } })
        this.definirDestino({ ...d, item: r.item, nome: r.nome, quantidade: r.quantidade })
        this.salvar = { ...this.salvar, retrato: { ...r, orcamento: d.codigo, ambiente: d.comodoNome }, erro: '' }
        this.avisar(`${r.nome} salvo no ${d.codigo} como versão ${r.versao}`)
      } catch (e) {
        this.salvar = { ...this.salvar, erro: e.status === 409 ? 'Este orçamento já foi enviado e não muda mais.' : e.message }
      }
    },
    /** Abre a janela AR na obra com a foto da vista atual. */
    abrirAR(foto, fotoDe = null) {
      if (this.montagem.aberta) this.sairMontagem()
      this.producao.aberta = false
      this.alternarMenu('biblioteca', false)
      this.selecao = []
      this.ar = { aberta: true, foto, fotoDe }
    },
    /** Fecha a janela AR na obra. */
    fecharAR() {
      this.ar = { aberta: false, foto: null }
    },
    /** Guarda a foto da obra no item do orçamento ligado ao móvel. */
    async guardarFotoObra(foto, legenda = '') {
      if (!this.vinculo || !this.destino) throw new Error('Salve o móvel num orçamento antes da foto da obra.')
      const f = await guardarFotoDaObra(this.destino.orcamentoId, this.vinculo.item, { foto, legenda })
      this.avisar(`Foto da obra guardada no ${f.orcamento}, item ${f.item}`)
      return f
    },
    /** Vistas guardadas do modo render; ficam no projeto e vão junto quando o móvel é salvo. */
    vistasDoRender() {
      if (!Array.isArray(this.projeto.vistas)) this.projeto.vistas = []
      return this.projeto.vistas
    },
    /** Imagens do render que já estão na proposta do móvel ligado (sem orçamento, lista vazia). */
    async carregarRendersDaProposta() {
      const d = this.destino, v = this.vinculo
      const lista = d && v ? await rendersDoMovel(d.orcamentoId, v.item).catch(() => []) : []
      this.render.naProposta = Array.isArray(lista) ? lista : []
    },
    /** Põe a imagem do render na proposta do item do orçamento ligado ao móvel. */
    async porNaProposta(imagem, legenda = '') {
      if (!this.vinculo || !this.destino) throw new Error('Salve o móvel num orçamento para pôr a imagem na proposta.')
      const r = await guardarRender(this.destino.orcamentoId, this.vinculo.item, { imagem, luz: this.render.luz, legenda })
      this.render.naProposta = [...this.render.naProposta, r]
      this.avisar(`Imagem na proposta do ${r.orcamento}, item ${r.item}`)
      return r
    },
    /** Tira a imagem do render da proposta do item. */
    async tirarDaProposta(renderId) {
      await removerRender(this.destino.orcamentoId, this.vinculo.item, renderId)
      this.render.naProposta = this.render.naProposta.filter((r) => r.id !== renderId)
    },
    /** Abre ou fecha um menu da faixa do montador; abrir um fecha o que estava aberto. */
    alternarMenu(nome, aberto = this.menuAberto !== nome) {
      if (aberto) this.menuAberto = nome
      else if (this.menuAberto === nome) this.menuAberto = ''
    },
    /** Entra ou sai do modo render (imagem com cara de foto); entrar fecha a produção e os menus. */
    alternarRender(aberto = !this.render.aberto) {
      if (aberto && this.verificarCamadas().length) return false
      if (aberto) {
        if (this.montagem.aberta) this.sairMontagem()
        this.producao.aberta = false
        this.menuAberto = ''
        this.alternarItens(false)
        this.selecao = []
      }
      this.render.aberto = aberto
      return true
    },
    /** Verificação de camadas antes do render: com peças de elementos diferentes no mesmo espaço, seleciona e avisa (o render não abre). */
    verificarCamadas() {
      const achadas = sobreposicoes(pecasQueAparecem(this.pecas, this.projeto.elementos))
      if (!achadas.length) return achadas
      const nome = (id) => { const el = this.projeto.elementos.find((e) => e.id === id); return el ? nomeElemento(this.projeto, el) : id }
      const pares = achadas.map((c) => `${nome(c.a.el)} com ${nome(c.b.el)}`)
      this.selecao = [...new Set(achadas.flatMap((c) => [c.a.el, c.b.el]))]
      const lista = pares.slice(0, 3).join('; ') + (pares.length > 3 ? ` e mais ${pares.length - 3}` : '')
      this.avisar(`O render não abre: há peças ocupando o mesmo espaço (${lista}). Elas estão selecionadas: afaste ou ajuste e tente de novo.`)
      return achadas
    },
    /** Abre ou fecha a biblioteca de itens da casa; trocar = id do item que será substituído pelo escolhido. */
    alternarItens(aberta = !this.itens.aberta, trocar = null) {
      this.itens.aberta = aberta
      this.itens.trocar = aberta ? trocar : null
    },
    /** Guarda o item nos usados agora. */
    lembrarItem(itemId, varId) {
      const r = [[itemId, varId], ...this.itens.recentes.filter(([i, v]) => i !== itemId || v !== varId)].slice(0, 6)
      this.itens.recentes = r
      try {
        localStorage.setItem(CHAVE_RECENTES, JSON.stringify(r))
      } catch {
        // navegador sem armazenamento: a lista fica só nesta sessão
      }
    },
    /**
     * Põe o item da biblioteca no ambiente pelo apoio dele (piso, bancada, parede, teto); ponto é onde foi solto
     * e tampoId o tampo embaixo do ponteiro. O cooktop não é item solto: vira o recorte do tampo.
     */
    colocarItem(itemId, varId, { ponto = null, tampoId = null } = {}) {
      const it = ITENS.find((i) => i.id === itemId)
      if (!it) return
      if (this.itens.trocar) return this.trocarItem(this.itens.trocar, itemId, varId)
      const els = this.projeto.elementos
      const tampo = els.find((e) => e.id === tampoId && ehTampoDeitado(e)) || (ehTampoDeitado(this.ativo) ? this.ativo : null) || (it.apoio === 'tampo' || !ponto ? els.find(ehTampoDeitado) : null)
      this.lembrarItem(it.id, varianteDe(it, varId).id)
      if (it.apoio === 'tampo') {
        if (!tampo) return this.avisar('O cooktop entra no tampo: solte em cima de um tampo deitado ou selecione o tampo antes.')
        const v = varianteDe(it, varId)
        if (v.tampo?.cooktop && !cooktopCabe(tampo, v.tampo.cooktop)) {
          const m = tampoMinimoDoCooktop(v.tampo.cooktop)
          return this.avisar(`Este tampo é pequeno para o cooktop de ${v.tampo.cooktop} bocas: precisa de ${m.L} × ${m.P} mm.`)
        }
        const centro = ponto ? { cooktopX: Math.round(Math.max(0, Math.min(tampo.L, ponto[0] - tampo.x))) } : {}
        this.atualizar(tampo.id, { ...v.tampo, ...centro })
        this.selecao = [tampo.id]
        return this.avisar(`${it.nome} ${v.nome.toLowerCase()} no tampo: o recorte entrou na pedra.`)
      }
      const el = elDaVariante(it, varId)
      const xLivre = ed.novoElemento(this.projeto, 'aparelho', el).x, junto = this.caixaDaSelecao()
      const solto = !ponto && !(it.apoio === 'bancada' && tampo)
      this.adicionar('aparelho', { ...el, ...posicaoNoApoio(it, el, { ponto, tampo: it.apoio === 'bancada' ? tampo : null, peDireito: this.ambiente.A, xLivre }) })
      const onde = solto ? this.acomodarNovos(this.selecao, { junto, naParede: it.apoio === 'parede' }) : ''
      if (onde) this.avisar(`${NOMES_APARELHOS[el.ap]} ${onde}. Arraste para posicionar.`)
      if (varianteDe(it, varId).embutida) this.frenteDaLavaLoucas(this.selecao[0], 'mdf')
    },
    /** Lava-louças com a frente de MDF dos armários (entra no corte e no custo) ou de inox aparente, no mesmo vão. */
    frenteDaLavaLoucas(id, frente) {
      const el = this.projeto.elementos.find((e) => e.id === id)
      if (!el || this.bloqueado([id]) || (frente === 'mdf') === !!el.embutido) return
      const { novo, tex } = frente === 'mdf' ? embutirLavaLoucas(this.projeto, el) : { novo: desembutirLavaLoucas(el) }
      this.mudar((p) => {
        p.elementos = p.elementos.map((o) => (o.id === id ? novo : o))
        p.ov = Object.fromEntries(Object.entries(p.ov || {}).filter(([k]) => !k.startsWith(`${id}/`)))
        if (!novo.embutido) return
        if (!tex) return texturaPadrao(p, [id])
        for (const q of pecasNoAmbiente(novo)) if (['porta', 'quadro-porta', 'rodape'].includes(q.g)) p.ov[`${id}/${q.id}`] = { tex }
      })
      this.avisar(novo.embutido ? 'Lava-louças embutida: a frente e o rodapé entram no corte e no custo' : 'Lava-louças de inox aparente: só referência, fora do corte e do custo')
    },
    /** Troca o item da casa por outro da biblioteca no mesmo lugar (centro, giro e móvel mantidos). */
    trocarItem(id, itemId, varId) {
      const velho = this.projeto.elementos.find((e) => e.id === id)
      const it = ITENS.find((i) => i.id === itemId)
      this.itens.trocar = null
      if (!velho || !it || it.apoio === 'tampo' || this.bloqueado([id])) return
      const antes = itemDoElemento(velho)?.item
      const el = elDaVariante(it, varId, it.acabamentos && velho.acab ? velho.acab : undefined)
      // Trocar entre variantes do mesmo tamanho (tijolinho e cimento, por exemplo) mantém as medidas que já estavam.
      if (antes?.id === it.id && mesmoTamanho(it)) for (const k of ['L', 'A', 'P']) if (velho[k] !== undefined) el[k] = velho[k]
      const pos = { x: Math.round(velho.x + (velho.L - el.L) / 2), y: velho.y, z: Math.round(velho.z + (velho.P - el.P) / 2) }
      if (antes?.apoio !== it.apoio) pos.y = posicaoNoApoio(it, el, { peDireito: this.ambiente.A }).y
      const fica = Object.fromEntries(['id', 'tipo', 'rot', 'movel', 'grupo', 'comp', 'nome'].filter((k) => velho[k] !== undefined).map((k) => [k, velho[k]]))
      this.lembrarItem(it.id, varianteDe(it, varId).id)
      this.mudar((p) => {
        const i = p.elementos.findIndex((e) => e.id === id)
        p.elementos[i] = { ...fica, ...el, x: Math.max(0, pos.x), y: pos.y, z: Math.max(0, pos.z) }
      })
      this.selecao = [id]
      if (varianteDe(it, varId).embutida) return this.frenteDaLavaLoucas(id, 'mdf')
      this.avisar(`Trocado por ${it.nome}.`)
    },
    /** Abre ou fecha a lista de móveis salvos. */
    alternarBiblioteca(aberta = !this.bibliotecaAberta) {
      this.alternarMenu('biblioteca', aberta)
    },
    /** Usa um móvel salvo: os elementos entram ao lado do que existe; o salvo não muda. */
    async usarMovel(id, nome = 'Móvel') {
      let salvo
      try {
        salvo = await usarMovelSalvo(id)
      } catch (e) {
        return this.avisar(e.status === 404 ? 'Móvel salvo não encontrado' : e.message)
      }
      const tinha = this.projeto.elementos.length
      const r = ed.juntarMovel(this.projeto, salvo)
      const junto = this.caixaDaSelecao()
      this.mudar((p) => Object.assign(p, r.projeto))
      this.selecao = []
      this.alternarMenu('biblioteca', false)
      const onde = this.acomodarNovos(r.ids, { junto })
      this.avisar(`${nome} entrou${onde ? ` ${onde}` : tinha ? ' ao lado' : ''}. O original não muda.`)
    },
    /** Guarda o móvel atual na biblioteca. */
    async salvarNaBiblioteca(nome, ambiente = 'Outros') {
      try {
        await salvarMovelSalvo({ nome, ambiente, projeto: toRaw(this.projeto), orcamento: this.destino?.codigo || this.vinculo?.orcamento || null })
        this.avisar(`${nome} guardado nos móveis salvos`)
        return true
      } catch (e) {
        this.avisar(e.message)
        return false
      }
    },
    /** Fecha todas as portas e gavetas abertas (foto, render, AR). */
    fecharFrentes() {
      this.abertas = {}
    },
    /** Abre todas as portas (com dobradiça) e gavetas dos elementos informados. */
    abrirFrentes(pecas) {
      const abertas = {}
      for (const p of pecas) {
        const chave = p.porta && !p.semDob ? `p${p.porta}` : p.gaveta ? `g${p.gaveta}` : null
        if (chave && !abertas[p.el]?.includes(chave)) abertas[p.el] = [...(abertas[p.el] || []), chave]
      }
      this.abertas = abertas
    },
    /** Abre o plano de montagem no primeiro passo, com tudo fechado. */
    abrirMontagem() {
      this.producao.aberta = false
      this.selecao = []
      this.montagem = { aberta: true, passo: 0, foco: null }
      this.abertas = {}
    },
    /** Sai do plano de montagem. */
    sairMontagem() {
      this.montagem = { aberta: false, passo: 0, foco: null }
      this.abertas = {}
    },
    /** Vai para o passo i; no passo das portas de giro, as portas do elemento aparecem abertas. */
    irPasso(i) {
      const passos = this.saida?.montagem || []
      if (!passos.length) return
      const passo = Math.max(0, Math.min(i, passos.length - 1)), ps = passos[passo]
      const el = this.projeto.elementos.find((o) => o.id === ps.el)
      const giro = ps.k === 'portas' && el && el.abertura !== 'correr'
      const portas = giro ? [...new Set(this.pecas.filter((p) => p.el === el.id && p.porta && p.g === 'porta').map((p) => `p${p.porta}`))] : []
      this.montagem = { aberta: true, passo, foco: null }
      this.abertas = portas.length ? { [el.id]: portas } : {}
    },
    /** Isola (ou solta) uma peça do passo atual no 3D. */
    focarPeca(id) {
      this.montagem = { ...this.montagem, foco: this.montagem.foco === id ? null : id }
    },
    /** Muda um parâmetro do custo (fita, hora, frete, margem, indicação...). */
    mudarParametro(chave, valor) {
      this.producao.parametros = { ...this.producao.parametros, [chave]: valor }
    },
  },
})
