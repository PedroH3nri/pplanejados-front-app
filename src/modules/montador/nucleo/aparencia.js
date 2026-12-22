// Luz, sombra e acabamento da tela de trabalho. Em movimento cada quadro usa a sombra guardada; com a vista
// parada a imagem refina sozinha: soma amostras com a luz em pontos diferentes, e a sombra e as bordas ficam macias.
import * as THREE from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'

/** Amostras somadas com a vista parada. */
export const AMOSTRAS = 48
/** Luzes de céu com sombra (o resto da claridade vem do ambiente). */
const CEUS = 4
/** Posições fixas das luzes de céu enquanto algo se mexe: [volta, altura] de 0 a 1. */
const CEUS_FIXOS = [[0.12, 0.55], [0.38, 0.3], [0.62, 0.28], [0.86, 0.5]]
/** Direção do sol: de cima, pela frente e um pouco da direita. */
const DIRECAO_SOL = new THREE.Vector3(0.45, 0.72, 0.53).normalize()

const VERTICE = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }'

/** Número n da sequência de baixa discrepância de passo g, de 0 a 1 (espalha as amostras por igual). */
export const espalhar = (n, g) => ((n + 1) * g) % 1

/** Direção da luz de céu i na amostra n (n < 0: posição fixa do movimento), na meia esfera de cima. */
export function direcaoDoCeu(i, n) {
  const k = n * CEUS + i
  const [u, v] = n < 0 ? CEUS_FIXOS[i] : [espalhar(k, 0.61803398875), espalhar(k, 0.7548776662)]
  const volta = u * Math.PI * 2, alto = Math.sqrt(0.06 + v * 0.9), base = Math.sqrt(1 - alto * alto)
  return new THREE.Vector3(Math.sin(volta) * base, alto, Math.cos(volta) * base)
}

/** Cria as luzes na cena e devolve como desenhar o quadro em movimento e a imagem que refina parada. */
export function criarAparencia(renderer, cena, reflexo) {
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  cena.environment = reflexo
  const ambiente = new THREE.HemisphereLight(0xffffff, 0xb9b2a8, 1)
  const sol = new THREE.DirectionalLight(0xfff8ee, 1)
  const ceus = Array.from({ length: CEUS }, () => new THREE.DirectionalLight(0xf6f8ff, 1))
  const frente = new THREE.DirectionalLight(0xffffff, 1)
  for (const l of [sol, ...ceus]) {
    l.castShadow = true
    l.shadow.mapSize.setScalar(l === sol ? 2048 : 1024)
    l.shadow.radius = l === sol ? 3 : 6
    l.shadow.bias = -0.0004
    l.shadow.autoUpdate = false
  }
  cena.add(ambiente, sol, sol.target, ...ceus, ...ceus.map((l) => l.target), frente, frente.target)

  const centro = new THREE.Vector3()
  let raio = 2000, sombraVelha = true, amostra = 0, escala = 1

  /** Intensidade das luzes; o tema escuro usa um pouco menos para a tela não ofuscar. */
  function definirTema(escuro) {
    const k = escuro ? 0.9 : 1
    sol.intensity = 1.9 * k
    for (const l of ceus) l.intensity = 0.42 * k
    ambiente.intensity = 0.55 * k
    frente.intensity = 0.55 * k
    cena.environmentIntensity = 0.25 * k
  }

  /** Ajusta a sombra ao tamanho do que está na cena (caixa com tudo o que faz sombra). */
  function enquadrar(caixa) {
    if (caixa.isEmpty()) return
    caixa.getCenter(centro)
    raio = Math.max(400, caixa.getSize(new THREE.Vector3()).length() / 2 + 60)
    for (const l of [sol, ...ceus]) {
      Object.assign(l.shadow.camera, { left: -raio, right: raio, top: raio, bottom: -raio, near: raio * 0.2, far: raio * 4 })
      l.shadow.camera.updateProjectionMatrix()
      // folga de um ponto e meio do mapa de sombra: sem listras na face e sem luz vazando na quina
      l.shadow.normalBias = ((raio * 2) / l.shadow.mapSize.x) * 1.5
      l.target.position.copy(centro)
    }
    mudou()
  }

  /** Põe as luzes na amostra n (n < 0: posição do movimento). */
  function posicionarLuzes(n) {
    ceus.forEach((l, i) => l.position.copy(direcaoDoCeu(i, n)).multiplyScalar(raio * 2).add(centro))
    sol.position.copy(DIRECAO_SOL).multiplyScalar(raio * 2).add(centro)
    if (n < 0) return
    const a = espalhar(n, 0.7548776662) * Math.PI * 2, r = Math.sqrt(espalhar(n, 0.569840291)) * raio * 0.16
    sol.position.add(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r * 0.8, -Math.cos(a) * r))
  }

  const meioTom = { type: THREE.HalfFloatType }
  const alvoCena = new THREE.WebGLRenderTarget(1, 1, { ...meioTom, samples: 4 })
  const alvoSoma = new THREE.WebGLRenderTarget(1, 1, { ...meioTom, depthBuffer: false })
  const somar = new THREE.ShaderMaterial({
    uniforms: { t: { value: alvoCena.texture }, a: { value: 1 } },
    vertexShader: VERTICE,
    fragmentShader: 'uniform sampler2D t; uniform float a; varying vec2 vUv; void main(){ gl_FragColor = texture2D(t, vUv) * a; }',
    // soma = amostra * a + soma * (1 - a), também na transparência do fundo
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ConstantAlphaFactor, blendEquation: THREE.AddEquation,
    depthTest: false, depthWrite: false,
  })
  const mostrar = new THREE.ShaderMaterial({
    uniforms: { t: { value: null } },
    vertexShader: VERTICE,
    fragmentShader: `uniform sampler2D t; varying vec2 vUv;
      void main(){
        vec4 c = texture2D(t, vUv);
        gl_FragColor = vec4(c.a > 0. ? c.rgb / c.a : c.rgb, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * c.a, c.a);
      }`,
    blending: THREE.NoBlending, depthTest: false, depthWrite: false,
  })
  const quadroSoma = new FullScreenQuad(somar), quadroTela = new FullScreenQuad(mostrar)
  const tamanho = new THREE.Vector2()

  /** Acompanha o tamanho da tela; em máquina lenta a imagem em movimento sai menor (escala). */
  function medir(k) {
    renderer.getDrawingBufferSize(tamanho)
    const w = Math.max(1, Math.round(tamanho.x * k)), h = Math.max(1, Math.round(tamanho.y * k))
    for (const a of [alvoCena, alvoSoma]) if (a.width !== w || a.height !== h) a.setSize(w, h)
  }

  /** Desenha a cena no alvo com as sombras pedidas; o resto do renderer volta como estava (o modo render usa o mesmo). */
  function desenharNoAlvo(camera, sombras) {
    const auto = renderer.shadowMap.autoUpdate
    renderer.shadowMap.autoUpdate = false
    renderer.shadowMap.needsUpdate = sombras.length > 0
    for (const l of sombras) l.shadow.needsUpdate = true
    renderer.setRenderTarget(alvoCena)
    renderer.render(cena, camera)
    renderer.shadowMap.autoUpdate = auto
  }

  /** Leva a imagem do alvo para a tela. */
  function paraTela(alvo) {
    mostrar.uniforms.t.value = alvo.texture
    renderer.setRenderTarget(null)
    quadroTela.render(renderer)
  }

  /** Quadro em movimento: uma passada só. Com porta andando (soSol), só a sombra do sol é refeita. */
  function quadro(camera, { soSol = false } = {}) {
    medir(escala)
    posicionarLuzes(-1)
    desenharNoAlvo(camera, sombraVelha ? [sol, ...ceus] : soSol ? [sol] : [])
    sombraVelha = false
    amostra = 0
    paraTela(alvoCena)
  }

  /** Soma mais uma amostra da vista parada; devolve false quando a imagem está pronta. */
  function refinar(camera) {
    if (amostra >= AMOSTRAS) return false
    medir(1)
    const n = amostra++
    posicionarLuzes(n)
    camera.setViewOffset(tamanho.x, tamanho.y, espalhar(n, 0.7548776662) - 0.5, espalhar(n, 0.569840291) - 0.5, tamanho.x, tamanho.y)
    desenharNoAlvo(camera, [sol, ...ceus])
    camera.clearViewOffset()
    sombraVelha = true
    somar.uniforms.a.value = 1 / (n + 1)
    somar.blendAlpha = 1 - 1 / (n + 1)
    // a primeira amostra apaga a soma antiga pelo fator: o three pula o blendColor quando o alfa é 0
    somar.blendDst = n ? THREE.ConstantAlphaFactor : THREE.ZeroFactor
    const limpa = renderer.autoClear
    renderer.autoClear = false
    renderer.setRenderTarget(alvoSoma)
    quadroSoma.render(renderer)
    // as primeiras amostras têm sombra em degraus: a tela só troca quando a soma já está mais lisa que o movimento
    if (n >= 7 || AMOSTRAS < 8) paraTela(alvoSoma)
    else renderer.setRenderTarget(null)
    renderer.autoClear = limpa
    return amostra < AMOSTRAS
  }

  /** Algo mudou na cena: as sombras guardadas não valem mais. */
  function mudou() {
    sombraVelha = true
    amostra = 0
  }

  return {
    definirTema, enquadrar, quadro, refinar, mudou,
    /** Resolução da imagem enquanto se mexe (1 = inteira). */
    definirEscala(k) { escala = k },
    /** A luz de frente acompanha quem olha, um pouco do alto e da esquerda. */
    seguir(foco, d, dist) {
      frente.position.set(foco[0] + (d[0] - d[2] * 0.35) * dist, foco[1] + (d[1] + 0.3) * dist, foco[2] + (d[2] + d[0] * 0.35) * dist)
      frente.target.position.set(...foco)
    },
    /** Libera a memória de vídeo. */
    liberar() {
      for (const a of [alvoCena, alvoSoma]) a.dispose()
      for (const l of [sol, ...ceus]) l.shadow.dispose()
      for (const q of [quadroSoma, quadroTela]) q.dispose()
      somar.dispose()
      mostrar.dispose()
    },
  }
}
