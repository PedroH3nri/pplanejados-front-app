// Cena three.js do montador: desenha as peças e o chão e aplica a câmera do núcleo.
// Fica fora dos componentes Vue para poder ser trocada ou testada à parte.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js'
import { avancarAbertura, escalonar, trechoDaAbertura } from './abertura.js'
import { criarAparencia } from './aparencia.js'
import { direcao } from './camera.js'
import { paredesDaPlanta, vePiso } from './paredes3d.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { definirReflexo, mapaDeReflexo } from './biblioteca/materiais.js'
import { conjuntoDaTextura, CONJUNTOS, criarPbr, uvEmMm } from './render/pbr.js'
import { cooktopDoTampo, modeloNoAmbiente, trocaPeloModelo } from './biblioteca/visual.js'

/** Peças desenhadas como metal (dobradiça e cabideiro). */
const METAL_CENA = new Set(['dobradica', 'tubo-cabide', 'suporte-cabide'])

/** Lê uma cor dos tokens de tema (nada de cor solta no código). */
function token(nome) {
  return getComputedStyle(document.documentElement).getPropertyValue(nome).trim() || '#888888'
}

/** Camada das peças que só recebem o clique: o desenho delas está nas malhas fundidas. */
const SO_CLIQUE = 1

/** Amostras somadas em cada foto do orçamento. */
const AMOSTRAS_FOTO = 24

/** Cria a cena num canvas e devolve funções para desenhar, mover a câmera e liberar memória; aoAnimar avisa que há porta, gaveta ou luz se movendo. */
export function criarCena(canvas, { aoAnimar = () => {} } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  const cena = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 100000)
  // o tone mapping neutro segura o que passaria de 100% sem mudar as cores médias (madeiras, cinzas, azul)
  renderer.toneMapping = THREE.NeutralToneMapping
  const chao = new THREE.GridHelper(40000, 400, token('--montador-grade-forte'), token('--montador-grade'))
  cena.add(chao)
  // sem cômodo não há piso: só a sombra do móvel aparece sobre a grade
  const sombraNoChao = new THREE.Mesh(new THREE.PlaneGeometry(40000, 40000).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.22 }))
  sombraNoChao.position.y = -1
  sombraNoChao.receiveShadow = true
  cena.add(sombraNoChao)
  const pecasGrupo = new THREE.Group()
  cena.add(pecasGrupo)
  // peças paradas juntas por móvel e material (e os contornos por móvel): a placa de vídeo desenha dezenas de malhas, não milhares
  const fundidasGrupo = new THREE.Group()
  cena.add(fundidasGrupo)
  // modelos detalhados dos itens da casa: a geometria é do molde (biblioteca/visual.js), nunca liberada aqui
  const modelosGrupo = new THREE.Group()
  cena.add(modelosGrupo)
  const reflexo = mapaDeReflexo(renderer, RoomEnvironment)
  definirReflexo(reflexo)
  const aparencia = criarAparencia(renderer, cena, reflexo)
  aparencia.definirTema(document.documentElement.dataset.theme === 'dark')
  // veio e relevo das chapas: até os mapas chegarem, a peça fica com a cor lisa
  const pbr = criarPbr({ trabalho: true })
  let comMapas = false, ultimoDesenho = null, vivo = true
  pbr.carregar().then(() => {
    comMapas = true
    if (vivo && ultimoDesenho) desenhar(...ultimoDesenho)
    aoAnimar()
  })
  const marcaGrupo = new THREE.Group()
  cena.add(marcaGrupo)
  const matMarca = new LineMaterial({ color: token('--botao'), linewidth: 2.5 })
  const guiaGrupo = new THREE.Group()
  cena.add(guiaGrupo)
  const paredesGrupo = new THREE.Group()
  cena.add(paredesGrupo)
  const luzesGrupo = new THREE.Group()
  cena.add(luzesGrupo)
  const linhasGuia = new THREE.Group()
  cena.add(linhasGuia)
  const gizmo = new THREE.Group()
  gizmo.renderOrder = 999
  cena.add(gizmo)
  const texLinear = texturaBrilho(false)
  const texRedonda = texturaBrilho(true)
  const luz = new Map()
  let refsLuz = []
  let eixoRealcado = null
  const raio = new THREE.Raycaster()
  raio.layers.enable(SO_CLIQUE)
  let selecionados = new Set()
  let raioX = false
  let ultimaCam = null
  let comComodo = false

  const abertura = new Map()
  const moldes = new Map()
  let fitas = []
  // materiais guardados de um desenho para o outro: refazer cada um custa uma compilação na placa de vídeo
  const guardados = new Map()
  const guardar = (chave, criar) => guardados.get(chave) || guardados.set(chave, criar()).get(chave)
  const matOculto = new THREE.MeshBasicMaterial({ visible: false })
  const matMetal = new THREE.MeshStandardMaterial({ color: token('--montador-metal'), roughness: 0.45, metalness: 0.15, side: THREE.DoubleSide })
  const matPeca = new THREE.MeshStandardMaterial({ color: token('--montador-peca'), roughness: 0.8, side: THREE.DoubleSide })
  const matDestaque = new THREE.MeshStandardMaterial({ color: token('--montador-selecao'), roughness: 0.6, side: THREE.DoubleSide })
  const matVidro = new THREE.MeshStandardMaterial({ color: token('--montador-vidro'), roughness: 0.1, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
  const matLinha = new THREE.LineBasicMaterial({ color: token('--montador-aresta'), transparent: true, opacity: 0.45 })
  const semMovimento = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  /** Material da peça pela cor do catálogo: chapa com veio e relevo quando os mapas já chegaram. */
  function matCor(cor, qual) {
    return qual ? pbr.material(cor, qual) : guardar(cor, () => new THREE.MeshStandardMaterial({ color: cor, roughness: 0.75, side: THREE.DoubleSide }))
  }

  /** O mesmo material com um toque de azul, para a peça selecionada continuar mostrando a chapa. */
  function selecionado(m) {
    return guardar(`sel|${m.uuid}`, () => {
      const c = m.clone()
      c.emissive = new THREE.Color(token('--botao'))
      c.emissiveIntensity = 0.16
      return c
    })
  }

  /** Troca as peças desenhadas pelas informadas (em mm, no ambiente); abertas diz se a porta/gaveta está aberta e destaque pinta a peça com a cor de seleção. */
  function desenhar(pecas, abertas = () => false, destaque = () => false, acesa = () => true, aparelhos = new Map()) {
    ultimoDesenho = [pecas, abertas, destaque, acesa, aparelhos]
    limparPecas()
    limparModelos()
    fitas = []
    const tudo = new THREE.Box3(), marcas = new Map()
    const fundir = new Map(), contornos = new Map()
    const comModelo = new Set(), mudou = []
    limparGrupo(luzesGrupo, false)
    refsLuz = []
    for (const p of pecas) {
      const centro = [(p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2, (p.z0 + p.z1) / 2]
      // espelho é opaco e claro (reflete), não transparente como o vidro
      const espelho = p.folha === 'espelho' && p.g === 'porta'
      const vidro = !espelho && (p.folha === 'vidro' || p.miolo === 'vidro' || p.g === 'ap-cristal')
      const emDestaque = destaque(p), sel = emDestaque || selecionados.has(p.el)
      const ehLed = p.g === 'led' && !sel
      const metal = METAL_CENA.has(p.g)
      const qual = comMapas && p.cor && !vidro && !espelho && !metal && !emDestaque ? conjuntoDaTextura(p.tex) : null
      const { geo, arestas } = molde(p, centro, qual)
      const comum = emDestaque ? matDestaque : ehLed ? materialLed(p) : vidro ? matVidro : espelho ? matCor('#cfd9df') : metal ? matMetal : p.cor ? matCor(p.cor, qual) : matPeca
      const base = sel && !emDestaque ? selecionado(comum) : comum
      // item da casa com modelo detalhado: a caixa oficial fica invisível, só para clique e encaixe
      const oculto = !raioX && aparelhos.has(p.el) && trocaPeloModelo(aparelhos.get(p.el), p)
      if (oculto) comModelo.add(p.el)
      const material = oculto ? matOculto : raioX ? transparente(base) : base
      const malha = new THREE.Mesh(geo, material)
      malha.castShadow = !material.transparent
      malha.receiveShadow = true
      malha.userData = { id: p.id, el: p.el, tex: p.tex, cor: p.cor, movel: p.movel, porta: p.porta, gaveta: p.gaveta, bandeja: p.bandeja, semDob: p.semDob, abre: p.abre, led: ehLed, centro }
      const comContorno = p.g !== 'dobradica' && p.g !== 'ap-cesto' && !ehLed && !oculto
      // o que não se move nem é transparente entra na malha fundida; a peça continua na cena só para o clique
      const parada = !p.abre && !ehLed && !material.transparent
      if (parada) malha.layers.set(SO_CLIQUE)
      if (parada && !oculto) juntar(fundir, p.movel, material, geo, centro)
      if (comContorno && !p.abre) juntar(contornos, p.movel, matLinha, arestas, centro)
      else if (comContorno) malha.add(new THREE.LineSegments(arestas, matLinha))
      if (p.metal?.length) {
        // na peça parada o metal fica só para a cópia do render; na tela ele sai da malha fundida
        const ferragem = new THREE.Mesh(geometriaSolida(p.metal, centro), matMetal)
        if (!p.abre) {
          ferragem.layers.set(SO_CLIQUE)
          juntar(fundir, p.movel, matMetal, ferragem.geometry, centro)
        }
        ferragem.castShadow = ferragem.receiveShadow = true
        malha.add(ferragem)
      }
      if (ehLed) {
        fitas.push(p)
        acenderFita(p, material, acesa(p))
      }
      if (p.abre) {
        const chave = `${p.el}/${p.id}`, alvo = abertas(p) ? 1 : 0
        const atual = abertura.get(chave) ?? { t: alvo, v: 0, alvo }
        const nova = semMovimento ? { t: alvo, v: 0, alvo } : { ...atual, alvo, dur: p.abre.dur }
        abertura.set(chave, nova)
        if (atual.alvo !== alvo && !semMovimento) mudou.push({ a: nova, bandeja: p.bandeja, k: p.gaveta })
      }
      posicionar(malha)
      pecasGrupo.add(malha)
      const caixa = new THREE.Box3(new THREE.Vector3(p.x0, p.y0, p.z0), new THREE.Vector3(p.x1, p.y1, p.z1))
      tudo.union(caixa)
      if (selecionados.has(p.el)) {
        const k = selecionados.size > 1 ? p.movel : p.el
        marcas.has(k) ? marcas.get(k).union(caixa) : marcas.set(k, caixa)
      }
    }
    escalonar(mudou)
    for (const [mapa, Malha] of [[fundir, THREE.Mesh], [contornos, THREE.LineSegments]]) {
      for (const { movel, mat: m, geos } of mapa.values()) {
        const malha = new Malha(mergeGeometries(geos), m)
        geos.forEach((g) => g.dispose())
        malha.userData = { movel }
        malha.castShadow = malha.receiveShadow = !!malha.isMesh
        fundidasGrupo.add(malha)
      }
    }
    contornar([...marcas.values(), ...desenharModelos(pecas, comModelo, aparelhos, destaque)])
    for (const [k, a] of luz) if (!refsLuz.some((r) => r.chave === k)) luz.delete(k)
    aplicarLuzes()
    // folga para a porta aberta também fazer sombra
    aparencia.enquadrar(tudo.expandByScalar(250))
    if (emMovimento()) aoAnimar()
  }

  /** Contorno azul em volta de cada caixa selecionada (no móvel inteiro, um só). */
  function contornar(caixas) {
    limparGrupo(marcaGrupo, true, false)
    if (!caixas.length) return
    const linhas = caixas.map((c) => {
      const t = c.getSize(new THREE.Vector3()).addScalar(8), m = c.getCenter(new THREE.Vector3())
      return new THREE.EdgesGeometry(new THREE.BoxGeometry(t.x, t.y, t.z)).translate(m.x, m.y, m.z)
    })
    const marca = new LineSegments2(new LineSegmentsGeometry().fromEdgesGeometry(mergeGeometries(linhas)), matMarca)
    marca.raycast = () => {}
    marcaGrupo.add(marca)
  }

  /**
   * Geometria e contorno da peça, centrados, com o veio em mm quando a chapa tem mapa (qual). Caixas da mesma
   * medida dividem o mesmo molde entre um desenho e outro.
   */
  function molde(p, centro, qual) {
    const c = qual && CONJUNTOS[qual === 'liso' ? 'fina' : qual]
    const comVeio = (g) => (c ? uvEmMm(g, c.tam, c.grao) : g)
    if (p.solidos) {
      const geo = geometriaSolida(p.solidos, centro)
      return { geo: comVeio(geo), arestas: new THREE.EdgesGeometry(geo, 25) }
    }
    const lados = ['x', 'y', 'z'].map((k) => Math.max(0.5, p[`${k}1`] - p[`${k}0`])), chave = `${lados.join('|')}|${c ? c.nome : ''}`
    if (!moldes.has(chave)) {
      const geo = new THREE.BoxGeometry(...lados)
      moldes.set(chave, { geo: comVeio(geo), arestas: new THREE.EdgesGeometry(geo, 25) })
    }
    return moldes.get(chave)
  }

  /** Põe uma cópia da geometria, já no lugar, no lote do móvel e do material. */
  function juntar(mapa, movel, m, geo, centro) {
    const chave = `${movel}|${m.uuid}`
    if (!mapa.has(chave)) mapa.set(chave, { movel, mat: m, geos: [] })
    const g = geo.index ? geo.toNonIndexed() : geo.clone()
    for (const nome of Object.keys(g.attributes)) if (nome !== 'position' && nome !== 'normal' && !(nome === 'uv' && m.normalMap)) g.deleteAttribute(nome)
    g.clearGroups()
    mapa.get(chave).geos.push(g.translate(...centro))
  }

  /** Tira as peças da cena; os moldes ficam guardados, até um limite. */
  function limparPecas() {
    for (const p of pecasGrupo.children) if (p.userData.led) p.material.dispose()
    limparGrupo(pecasGrupo, true, false)
    limparGrupo(fundidasGrupo, true, false)
    if (moldes.size > 3000) moldes.clear()
  }

  /** Só abre ou fecha: muda o destino das portas, gavetas e luzes sem refazer a cena. */
  function definirAberturas(abertas, acesa) {
    const mudou = []
    for (const m of pecasGrupo.children) {
      const { el, id, abre } = m.userData, a = abre && abertura.get(`${el}/${id}`)
      if (!a) continue
      const alvo = abertas(m.userData) ? 1 : 0
      if (a.alvo !== alvo) mudou.push({ a, bandeja: m.userData.bandeja, k: m.userData.gaveta })
      a.alvo = alvo
    }
    escalonar(mudou)
    for (const p of fitas) {
      const l = luz.get(`${p.el}/${p.id}`)
      if (l) l.alvo = acesa(p) ? 1 : 0
    }
    if (semMovimento) {
      for (const a of [...abertura.values(), ...luz.values()]) a.t = a.alvo
      pecasGrupo.children.forEach(posicionar)
      aplicarLuzes()
      aparencia.mudou()
    }
    aoAnimar()
  }

  /** Alguma porta, gaveta ou luz ainda está a caminho? */
  const emMovimento = () => [...abertura.values(), ...luz.values()].some((a) => a.t !== a.alvo || a.v)

  /** Põe o modelo detalhado de cada item da casa; devolve as caixas dos que estão em destaque, para o contorno. */
  function desenharModelos(pecas, ids, aparelhos, destaque) {
    const contornados = []
    for (const id of ids) {
      const el = aparelhos.get(id)
      const doEl = pecas.filter((p) => p.el === id)
      const placa = el.tipo === 'painel' && doEl.find((p) => p.g === 'cooktop')
      if (el.tipo === 'painel' && !placa) continue
      const m = modeloNoAmbiente(placa ? cooktopDoTampo(el, placa) : el)
      m.userData.movel = el.movel
      modelosGrupo.add(m)
      m.traverse((o) => { if (o.isMesh) { o.castShadow = !o.material.transparent; o.receiveShadow = true } })
      if (doEl.some(destaque)) contornados.push(doEl.reduce((c, p) => c.union(new THREE.Box3(new THREE.Vector3(p.x0, p.y0, p.z0), new THREE.Vector3(p.x1, p.y1, p.z1))), new THREE.Box3()))
    }
    return contornados
  }

  /** Tira os modelos da cena sem liberar a geometria (é do molde, reaproveitada). */
  function limparModelos() {
    for (const m of [...modelosGrupo.children]) modelosGrupo.remove(m)
  }

  /** Cópia translúcida do material para o raio-X (as arestas continuam inteiras). */
  function transparente(m) {
    return guardar(`raiox|${m.uuid}`, () => Object.assign(m.clone(), { transparent: true, opacity: Math.min(m.opacity ?? 1, 0.28), depthWrite: false }))
  }

  /** Liga ou desliga o raio-X (vale no próximo desenhar). */
  function definirRaioX(ligado) {
    raioX = !!ligado
  }

  /** Material da fita de LED: acende (emissivo) conforme a animação da luz. */
  function materialLed(p) {
    const cor = new THREE.Color(token(p.luz === 'neutra' ? '--montador-led-neutra' : '--montador-led-quente'))
    return new THREE.MeshStandardMaterial({ color: token('--montador-peca'), emissive: cor, emissiveIntensity: 0, roughness: 0.4 })
  }

  /** Brilho da fita: cortina de luz até a superfície de baixo (ou para o lado) e a mancha de luz nela. */
  function acenderFita(p, matFita, ligada) {
    const chave = `${p.el}/${p.id}`
    const alvo = ligada ? 1 : 0
    const atual = luz.get(chave) ?? { t: 0, alvo }
    luz.set(chave, { t: semMovimento ? alvo : atual.t, alvo })
    const cor = new THREE.Color(token(p.luz === 'neutra' ? '--montador-led-neutra' : '--montador-led-quente'))
    const brilho = (tex, base) => {
      const m = new THREE.MeshBasicMaterial({ color: cor, map: tex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
      refsLuz.push({ chave, m, base })
      return m
    }
    refsLuz.push({ chave, fita: matFita })
    const rot = (p.rot || 0) % 360, frente = FRENTE[rot] || FRENTE[0]
    const cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2
    if (p.lado) {
      const aoX = rot % 180 === 0, sinal = p.lado * SINAL_LADO[rot]
      const alcance = Math.max(60, Math.min(400, p.alcance || 150))
      const plano = new THREE.Mesh(new THREE.PlaneGeometry(p.y1 - p.y0, alcance), brilho(texLinear, 0.5))
      const borda = aoX ? (sinal > 0 ? p.x1 : p.x0) : sinal > 0 ? p.z1 : p.z0
      const frenteDaFita = aoX ? (frente[1] > 0 ? p.z1 : p.z0) : frente[0] > 0 ? p.x1 : p.x0
      if (aoX) {
        plano.rotation.z = sinal > 0 ? Math.PI / 2 : -Math.PI / 2
        plano.position.set(borda + (sinal * alcance) / 2, (p.y0 + p.y1) / 2, frenteDaFita)
      } else {
        plano.rotation.set(0, Math.PI / 2, sinal > 0 ? -Math.PI / 2 : Math.PI / 2)
        plano.position.set(frenteDaFita, (p.y0 + p.y1) / 2, borda + (sinal * alcance) / 2)
      }
      luzesGrupo.add(plano)
      return
    }
    const desce = Math.max(40, Math.min(900, p.alcance || 300))
    const aoX = p.x1 - p.x0 >= p.z1 - p.z0, comp = aoX ? p.x1 - p.x0 : p.z1 - p.z0
    const borda = aoX ? (frente[1] > 0 ? p.z1 : p.z0) : frente[0] > 0 ? p.x1 : p.x0
    const cortina = new THREE.Mesh(new THREE.PlaneGeometry(comp, desce), brilho(texLinear, 0.35))
    if (!aoX) cortina.rotation.y = Math.PI / 2
    cortina.position.set(aoX ? cx : borda, p.y0 - desce / 2, aoX ? borda : cz)
    luzesGrupo.add(cortina)
    const fundo = 360, recuo = fundo / 2 - 80
    const mancha = new THREE.Mesh(new THREE.PlaneGeometry(aoX ? comp * 1.1 : fundo, aoX ? fundo : comp * 1.1), brilho(texRedonda, 0.7))
    mancha.rotation.x = -Math.PI / 2
    mancha.position.set(aoX ? cx : borda - frente[0] * recuo, p.y0 - desce + 1, aoX ? borda - frente[1] * recuo : cz)
    luzesGrupo.add(mancha)
  }

  /** Aplica o estado da animação das luzes nos materiais. */
  function aplicarLuzes() {
    for (const r of refsLuz) {
      const t = luz.get(r.chave)?.t ?? 0
      if (r.fita) r.fita.emissiveIntensity = 1.4 * t
      else r.m.opacity = r.base * t
    }
  }

  /** Coloca a peça no lugar, girando no pivô ou deslizando conforme a abertura atual. */
  function posicionar(malha) {
    const { centro, abre, el, id } = malha.userData
    const c = new THREE.Vector3(...centro)
    const t = abre ? trechoDaAbertura(abertura.get(`${el}/${id}`)?.t ?? 0, abre.de, abre.ate) : 0
    if (!abre || !t) {
      malha.quaternion.identity()
      return malha.position.copy(c)
    }
    if (abre.tipo === 'desliza') return malha.position.copy(c.add(new THREE.Vector3(...abre.d).multiplyScalar(t)))
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...abre.eixo).normalize(), THREE.MathUtils.degToRad(abre.ang * t))
    const pivo = new THREE.Vector3(...abre.p)
    malha.quaternion.copy(q)
    malha.position.copy(c.sub(pivo).applyQuaternion(q).add(pivo))
  }

  /** Avança portas, gavetas e luzes por dt segundos; devolve true se algo se moveu. */
  function avancar(dt) {
    if (!emMovimento()) return false
    for (const a of abertura.values()) avancarAbertura(a, dt)
    for (const a of luz.values()) a.t = a.alvo > a.t ? Math.min(a.alvo, a.t + dt / 0.6) : Math.max(a.alvo, a.t - dt / 0.6)
    for (const m of pecasGrupo.children) if (m.userData.abre) posicionar(m)
    aplicarLuzes()
    if (!emMovimento()) aparencia.mudou()
    return true
  }

  /** Termina na hora as portas e gavetas que estão abrindo ou fechando (antes de uma foto ou do render). */
  function assentar() {
    for (const a of abertura.values()) Object.assign(a, { t: a.alvo, v: 0 })
    pecasGrupo.children.forEach(posicionar)
    aparencia.mudou()
  }

  /** Marca os elementos selecionados (cor de seleção dos tokens). */
  function selecionar(ids) {
    selecionados = new Set(ids)
  }

  /** Elemento e peça sob o ponteiro, ou null no fundo vazio. */
  function pegar(clientX, clientY) {
    const r = canvas.getBoundingClientRect()
    raio.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), camera)
    const hit = raio.intersectObjects(pecasGrupo.children, false)[0]
    return hit ? hit.object.userData : null
  }

  /** Raio do ponteiro na cena (coordenadas normalizadas). */
  function mirar(clientX, clientY) {
    const r = canvas.getBoundingClientRect()
    raio.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), camera)
  }

  /** Peça sob o ponteiro com o ponto tocado e a normal da face (no ambiente), ou null. */
  function pegarPonto(clientX, clientY) {
    mirar(clientX, clientY)
    const hit = raio.intersectObjects(pecasGrupo.children, false).find((h) => h.object.visible)
    if (!hit) return null
    const normal = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : new THREE.Vector3(0, 0, 1)
    return { ...hit.object.userData, ponto: hit.point.toArray(), normal: normal.toArray() }
  }

  /** Ponto onde o ponteiro cruza o plano eixo = valor (ex.: chão y = 0), ou null. */
  function noPlano(clientX, clientY, eixo, valor) {
    mirar(clientX, clientY)
    const n = new THREE.Vector3(eixo === 'x' ? 1 : 0, eixo === 'y' ? 1 : 0, eixo === 'z' ? 1 : 0)
    const alvo = new THREE.Vector3()
    return raio.ray.intersectPlane(new THREE.Plane(n, -valor), alvo) ? alvo.toArray() : null
  }

  /** Quantos pixels da tela anda 1 mm em cada eixo (x, y, z), para arrastar na guia. */
  function eixosTela() {
    const r = canvas.getBoundingClientRect()
    const base = new THREE.Vector3(0, 0, 0).project(camera)
    return ['x', 'y', 'z'].map((k) => {
      const v = new THREE.Vector3(k === 'x' ? 1000 : 0, k === 'y' ? 1000 : 0, k === 'z' ? 1000 : 0).project(camera)
      return [((v.x - base.x) * r.width) / 2 / 1000, (-(v.y - base.y) * r.height) / 2 / 1000]
    })
  }

  /** Mostra uma linha-guia tracejada entre dois pontos (ou nenhuma, com null). */
  function guia(a, b) {
    limparGrupo(guiaGrupo)
    if (a && b) {
      const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...a), new THREE.Vector3(...b)])
      const l = new THREE.Line(geo, new THREE.LineDashedMaterial({ color: token('--montador-guia'), dashSize: 30, gapSize: 20 }))
      l.computeLineDistances()
      guiaGrupo.add(l)
    }
    aoAnimar()
  }

  /**
   * Guia de movimentação do elemento: setas coloridas no centro da base (vermelho largura,
   * verde altura, azul profundidade), linhas tracejadas nos três eixos e a pegada no chão.
   */
  function guiaMovimento(caixa) {
    limparGrupo(gizmo)
    limparGrupo(linhasGuia)
    if (caixa) {
      const c = [(caixa.x0 + caixa.x1) / 2, caixa.y0, (caixa.z0 + caixa.z1) / 2]
      gizmo.position.set(...c)
      for (const [eixo, dir, cor] of [['x', [1, 0, 0], '--montador-eixo-x'], ['y', [0, 1, 0], '--montador-eixo-y'], ['z', [0, 0, 1], '--montador-eixo-z']]) {
        gizmo.add(seta(eixo, new THREE.Vector3(...dir), token(cor)))
        const ponta = 8000
        const tr = (k) => c.map((v, i) => v + dir[i] * k)
        const l = linhaTracejada([tr(-ponta), tr(ponta)], token(cor), 0.45)
        linhasGuia.add(l)
      }
      const { x0, x1, z0, z1, y0 } = caixa
      linhasGuia.add(linhaTracejada([[x0, 1, z0], [x1, 1, z0], [x1, 1, z1], [x0, 1, z1], [x0, 1, z0]], token('--montador-guia'), 0.9))
      if (y0 > 0) linhasGuia.add(linhaTracejada([[c[0], 1, c[2]], [c[0], y0, c[2]]], token('--montador-eixo-y'), 0.8))
      const bola = new THREE.Mesh(new THREE.SphereGeometry(7, 16, 12), new THREE.MeshBasicMaterial({ color: token('--superficie') || '#ffffff', depthTest: false }))
      bola.renderOrder = 1000
      const aro = new THREE.Mesh(new THREE.SphereGeometry(9, 16, 12), new THREE.MeshBasicMaterial({ color: token('--texto'), depthTest: false }))
      aro.renderOrder = 999
      gizmo.add(aro, bola)
    }
    realcarEixo(eixoRealcado)
    aoAnimar()
  }

  /** Seta de duas pontas num eixo, com uma área de clique mais larga e invisível. */
  function seta(eixo, dir, cor) {
    const g = new THREE.Group()
    g.userData = { eixo }
    const mat = new THREE.MeshBasicMaterial({ color: cor, depthTest: false, transparent: true, opacity: 0.85 })
    const haste = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 200, 10), mat)
    g.add(haste)
    for (const s of [1, -1]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(9, 26, 16), mat)
      cone.position.y = s * 112
      if (s < 0) cone.rotation.z = Math.PI
      g.add(cone)
    }
    const alvo = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 250, 8), new THREE.MeshBasicMaterial({ visible: false }))
    alvo.userData = { eixo }
    g.add(alvo)
    g.children.forEach((m) => { m.renderOrder = 1001 })
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)
    return g
  }

  /** Realça a seta do eixo escolhido (as outras ficam mais apagadas). */
  function realcarEixo(eixo) {
    eixoRealcado = eixo
    for (const g of gizmo.children) {
      if (!g.userData.eixo) continue
      const mat = g.children[0].material
      mat.opacity = !eixo || g.userData.eixo === eixo ? 0.95 : 0.3
      g.scale.setScalar(g.userData.eixo === eixo ? 1.15 : 1)
    }
  }

  /** Eixo da seta da guia sob o ponteiro, ou null. */
  function pegarGuia(clientX, clientY) {
    if (!gizmo.children.length) return null
    const r = canvas.getBoundingClientRect()
    raio.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), camera)
    const hit = raio.intersectObjects(gizmo.children, true).find((h) => h.object.userData.eixo)
    return hit ? hit.object.userData.eixo : null
  }

  /** Posição na tela (px dentro do canvas) de um ponto do ambiente. */
  function projetar(pt) {
    const r = canvas.getBoundingClientRect()
    const v = new THREE.Vector3(...pt).project(camera)
    return { x: ((v.x + 1) / 2) * r.width, y: ((1 - v.y) / 2) * r.height }
  }

  /** Paredes e piso do ambiente (null tira). As paredes entre a câmera e o ambiente somem (corte de maquete). */
  function paredes(amb, batidas = []) {
    limparGrupo(paredesGrupo)
    chao.visible = !amb
    comComodo = !!amb
    if (amb?.planta) {
      for (const malha of paredesDaPlanta(amb.planta, token, new Set(batidas))) paredesGrupo.add(malha)
    } else if (amb) {
      const { L, P, A } = amb, t = 60
      const matParede = new THREE.MeshStandardMaterial({ color: token('--montador-cena-parede'), roughness: 0.95, side: THREE.DoubleSide })
      const linha = new THREE.LineBasicMaterial({ color: token('--montador-aresta') })
      const caixas = [
        ['fundo', -t, L, 0, A, -t, 0, (d) => d[2] > 0, (p) => p[2] >= 0],
        ['esquerda', -t, 0, 0, A, 0, P, (d) => d[0] > 0, (p) => p[0] >= 0],
        ['frente', 0, L + t, 0, A, P, P + t, (d) => d[2] < 0, (p) => p[2] <= P],
        ['direita', L, L + t, 0, A, -t, P, (d) => d[0] < 0, (p) => p[0] <= L],
        ['piso', -t, L + t, -t, 0, -t, P + t, vePiso, () => true],
      ]
      for (const [nome, x0, x1, y0, y1, z0, z1, ve, veDe] of caixas) {
        const geo = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0)
        const malha = new THREE.Mesh(geo, nome === 'piso' ? new THREE.MeshStandardMaterial({ color: token('--montador-cena-piso'), roughness: 1 }) : matParede)
        malha.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
        malha.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), linha))
        malha.userData = { ve, veDe, piso: nome === 'piso', semTinta: nome !== 'piso' }
        paredesGrupo.add(malha)
      }
    }
    paredesGrupo.traverse((o) => { o.receiveShadow = !!o.isMesh })
    aparencia.mudou()
    aoAnimar()
  }

  /** Posiciona a câmera ortográfica pela órbita e pelo zoom e redesenha. */
  function aplicarCamera(cam) {
    ultimaCam = cam
    const width = canvas.clientWidth, height = canvas.clientHeight, razao = Math.min(window.devicePixelRatio, 2)
    // trocar o tamanho refaz a imagem inteira na placa: só quando a janela mudou de fato
    const atual = renderer.getSize(new THREE.Vector2())
    if (width !== atual.x || height !== atual.y || razao !== renderer.getPixelRatio()) {
      renderer.setPixelRatio(razao)
      renderer.setSize(width, height, false)
    }
    const meia = cam.raio / cam.zoom, asp = width / Math.max(1, height)
    Object.assign(camera, { left: -meia * Math.max(1, asp), right: meia * Math.max(1, asp), top: meia / Math.min(1, asp), bottom: -meia / Math.min(1, asp) })
    const d = direcao(cam), dist = cam.raio * 10
    camera.far = dist * 2 + 100000
    camera.updateProjectionMatrix()
    for (const m of paredesGrupo.children) m.visible = m.userData.ve(d)
    camera.position.set(cam.centro[0] + d[0] * dist, cam.centro[1] + d[1] * dist, cam.centro[2] + d[2] * dist)
    camera.lookAt(...cam.centro)
    aparencia.seguir(cam.centro, d, dist)
    sombraNoChao.visible = !comComodo && vePiso(d)
    gizmo.scale.setScalar(meia / 900)
    aparencia.quadro(camera, { soSol: emMovimento() })
  }

  /** Foto da vista atual em JPEG, já com a sombra macia (fundo do tema, no máximo 1200 px de largura), para o orçamento. */
  function foto({ semParedes = false, movel = null } = {}) {
    const antes = paredesGrupo.visible, escondidas = movel ? [...pecasGrupo.children, ...fundidasGrupo.children, ...modelosGrupo.children].filter((m) => m.visible && m.userData.movel !== movel).concat(luzesGrupo.children.filter((m) => m.visible)) : []
    if (semParedes) paredesGrupo.visible = false
    for (const m of escondidas) m.visible = false
    aparencia.mudou()
    for (let i = 0; i < AMOSTRAS_FOTO; i++) aparencia.refinar(camera)
    paredesGrupo.visible = antes
    for (const m of escondidas) m.visible = true
    const origem = renderer.domElement, k = Math.min(1, 1200 / origem.width)
    const tela = document.createElement('canvas')
    tela.width = Math.round(origem.width * k)
    tela.height = Math.round(origem.height * k)
    const ctx = tela.getContext('2d')
    ctx.fillStyle = token('--montador-cena-fundo')
    ctx.fillRect(0, 0, tela.width, tela.height)
    ctx.drawImage(origem, 0, 0, tela.width, tela.height)
    aparencia.mudou()
    aoAnimar()
    return tela.toDataURL('image/jpeg', 0.85)
  }

  /**
   * Cópia do que está desenhado para o modo render (peças, modelos dos itens e paredes), sem arestas, guias,
   * grade nem contornos. Divide geometria e material com a cena; quem usa só tira do grupo, nunca libera.
   */
  function copiaParaRender() {
    const grupo = new THREE.Group()
    const semLinhas = (o) => {
      const c = o.clone(false)
      c.layers.set(0) // as peças só de clique voltam a aparecer na cópia
      c.userData = o.userData // o clone do three passa userData por JSON e perde a função ve das paredes
      for (const f of o.children) if (f.isMesh || (f.isGroup && !f.userData.contorno)) c.add(semLinhas(f))
      return c
    }
    for (const m of pecasGrupo.children) if (m.visible && m.material?.visible !== false) grupo.add(semLinhas(m))
    for (const m of modelosGrupo.children) if (m.visible && !m.userData.contorno) grupo.add(semLinhas(m))
    const paredes = new THREE.Group()
    // marcas de planta (giro da porta, pontos de água e luz) são do projeto, não da foto
    for (const m of paredesGrupo.children) if (!m.userData.marca) paredes.add(semLinhas(m))
    grupo.add(paredes)
    grupo.updateMatrixWorld(true)
    return { grupo, paredes, caixa: new THREE.Box3().setFromObject(grupo), cam: ultimaCam }
  }

  /** Libera geometrias, materiais e o contexto WebGL. */
  function destruir() {
    vivo = false
    limparPecas()
    moldes.clear()
    contornar([])
    for (const m of [...guardados.values(), matOculto, matMetal, matPeca, matDestaque, matVidro, matLinha, matMarca]) m.dispose()
    pbr.liberar()
    sombraNoChao.geometry.dispose()
    sombraNoChao.material.dispose()
    aparencia.liberar()
    limparModelos()
    reflexo.dispose()
    limparGrupo(paredesGrupo)
    limparGrupo(luzesGrupo, false)
    limparGrupo(gizmo)
    limparGrupo(linhasGuia)
    texLinear.dispose()
    texRedonda.dispose()
    renderer.dispose()
  }

  return { canvasRect: () => canvas.getBoundingClientRect(), renderer, copiaParaRender, desenhar, definirAberturas, avancar, emMovimento, assentar, definirRaioX, pegarPonto, noPlano, aplicarCamera, destruir, foto, selecionar, pegar, eixosTela, guia, paredes, guiaMovimento, pegarGuia, realcarEixo, projetar, refinar: () => aparencia.refinar(camera), definirEscala: aparencia.definirEscala }
}

/** Malha de faces (polígonos convexos em leque) centrada no meio da peça. */
function geometriaSolida(solidos, centro) {
  const v = []
  for (const sol of solidos) for (const f of sol) {
    for (let k = 1; k < f.length - 1; k++) for (const q of [f[0], f[k], f[k + 1]]) v.push(q[0] - centro[0], q[1] - centro[1], q[2] - centro[2])
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
  geo.computeVertexNormals()
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((v.length / 3) * 2), 2))
  return geo
}

/** Para onde fica a frente do elemento em cada giro (dx, dz). */
const FRENTE = { 0: [0, 1], 90: [1, 0], 180: [0, -1], 270: [-1, 0] }

/** Sinal, no ambiente, do lado +x do elemento em cada giro (largura em x nos giros 0 e 180, em z nos outros). */
const SINAL_LADO = { 0: 1, 90: -1, 180: -1, 270: 1 }

/** Linha tracejada pelos pontos, na cor pedida. */
function linhaTracejada(pontos, cor, opacidade = 1) {
  const geo = new THREE.BufferGeometry().setFromPoints(pontos.map((q) => new THREE.Vector3(...q)))
  const l = new THREE.Line(geo, new THREE.LineDashedMaterial({ color: cor, dashSize: 24, gapSize: 16, transparent: true, opacity: opacidade }))
  l.computeLineDistances()
  return l
}

/** Textura de brilho em tons de branco: degradê de cima para baixo ou mancha redonda. */
function texturaBrilho(redonda) {
  const tela = document.createElement('canvas')
  tela.width = 64
  tela.height = 64
  const ctx = tela.getContext('2d')
  const g = redonda ? ctx.createRadialGradient(32, 32, 0, 32, 32, 32) : ctx.createLinearGradient(0, 0, 0, 64)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(redonda ? 0.45 : 0.35, 'rgba(255,255,255,0.45)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(tela)
}

/** Remove os filhos de um grupo liberando a memória da placa de vídeo (texturas compartilhadas ficam). */
function limparGrupo(grupo, comTextura = true, comMaterial = true) {
  for (const m of [...grupo.children]) {
    m.traverse((o) => {
      o.geometry?.dispose()
      if (o.material && !comTextura) o.material.map = null
      if (comMaterial) o.material?.dispose()
    })
    grupo.remove(m)
  }
}
