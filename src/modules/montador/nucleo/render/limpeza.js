// Limpeza do granulado do render. Em vez de borrar a foto, separa a luz da cor do material, alisa só a luz
// (respeitando quina, profundidade e o quanto cada ponto ainda varia) e devolve a cor por cima: o veio, a junta
// do piso e o contorno das peças ficam nítidos. O quanto cada ponto varia vem de comparar as duas metades do render.
import * as THREE from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'

const PASSADAS = 5

const VERTICE_GUIA = /* glsl */ `
  out vec3 vN; out vec2 vUv; out float vZ;
  void main() {
    vUv = uv; vN = normalize( mat3( modelMatrix ) * normal );
    vec4 p = modelViewMatrix * vec4( position, 1.0 ); vZ = -p.z;
    gl_Position = projectionMatrix * p;
  }`
const FRAGMENTO_GUIA = /* glsl */ `
  layout(location = 0) out vec4 cor; layout(location = 1) out vec4 forma;
  uniform vec3 tom; uniform sampler2D mapa; uniform bool comMapa; uniform float fosco;
  in vec3 vN; in vec2 vUv; in float vZ;
  void main() {
    cor = vec4( comMapa ? texture( mapa, vUv ).rgb * tom : tom, fosco );
    // ponta de esfera e de cilindro pode vir sem face: normalizar zero daria conta impossível e um quadrado preto na foto
    float t = length( vN );
    forma = vec4( ( t > 1e-6 ? vN / t : vec3( 0.0, 1.0, 0.0 ) ) * ( gl_FrontFacing ? 1.0 : -1.0 ), vZ );
  }`
const VERTICE = 'out vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }'
const COMUM = /* glsl */ `
  precision highp float; in vec2 vUv; layout(location = 0) out vec4 saida;
  float lum( vec3 c ) { return dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ); }
  vec3 tomDe( vec4 g ) { return max( g.rgb, vec3( 0.03 ) ); }`

const SEPARAR = /* glsl */ `${COMUM}
  uniform sampler2D foto, metade, cor; uniform float n, n1;
  // ponto que deu conta impossível no render, ou claro além do que o alvo guarda, estragaria os vizinhos ao alisar
  const float TETO = 6.0e4;
  vec3 valida( vec3 c ) { return any( isnan( c ) ) || any( isinf( c ) ) ? vec3( 0.0 ) : clamp( c, 0.0, TETO ); }
  vec3 luzEm( ivec2 p ) { return valida( texelFetch( foto, p, 0 ).rgb ) / tomDe( texelFetch( cor, p, 0 ) ); }
  void main() {
    ivec2 p = ivec2( gl_FragCoord.xy ), fim = textureSize( foto, 0 ) - 1;
    vec3 c = luzEm( p );
    // ponto solto muito mais claro que todos os vizinhos é ruído (firefly): baixa para o maior deles
    float maior = 0.0, soma = 0.0, varia = 0.0, pesos = 0.0;
    for ( int y = -2; y <= 2; y ++ ) for ( int x = -2; x <= 2; x ++ ) {
      ivec2 q = clamp( p + ivec2( x, y ), ivec2( 0 ), fim );
      vec3 t = tomDe( texelFetch( cor, q, 0 ) );
      vec3 total = valida( texelFetch( foto, q, 0 ).rgb ), a = valida( texelFetch( metade, q, 0 ).rgb ), b = ( total * n - a * n1 ) / max( n - n1, 1.0 );
      float d = lum( ( a - b ) / t ), k = exp( -float( x * x + y * y ) / 4.0 );
      varia += k * d * d * n1 * ( n - n1 ) / ( n * n ); pesos += k;
      if ( ( x != 0 || y != 0 ) && abs( x ) < 2 && abs( y ) < 2 ) maior = max( maior, lum( total / t ) );
    }
    float l = lum( c );
    if ( l > maior * 1.2 && l > 0.0 ) c *= maior * 1.2 / l;
    saida = vec4( min( c, TETO ), min( varia / pesos, TETO ) );
  }`

const ALISAR = /* glsl */ `${COMUM}
  uniform sampler2D luz, cor, forma; uniform int passo; uniform float forca;
  const float K[3] = float[3]( 0.375, 0.25, 0.0625 );
  void main() {
    ivec2 p = ivec2( gl_FragCoord.xy ), fim = textureSize( luz, 0 ) - 1;
    vec4 c = texelFetch( luz, p, 0 ), f = texelFetch( forma, p, 0 ), g = texelFetch( cor, p, 0 );
    // o que se vê pela janela não tem face nem distância: só se mistura com ele mesmo
    bool fundo = f.w <= 0.0;
    // o quanto a profundidade muda por ponto na própria face: a parede de lado não vira degrau
    vec2 dz = vec2( texelFetch( forma, min( p + ivec2( 1, 0 ), fim ), 0 ).w - f.w, texelFetch( forma, min( p + ivec2( 0, 1 ), fim ), 0 ).w - f.w );
    vec2 dz2 = vec2( f.w - texelFetch( forma, max( p - ivec2( 1, 0 ), ivec2( 0 ) ), 0 ).w, f.w - texelFetch( forma, max( p - ivec2( 0, 1 ), ivec2( 0 ) ), 0 ).w );
    dz = mix( dz, dz2, lessThan( abs( dz2 ), abs( dz ) ) );
    float l = lum( c.rgb ), tolera = forca * mix( 0.6, 1.0, g.a ) * sqrt( max( c.a, 0.0 ) ) + 1e-4;
    // ponto na quina mistura duas faces: aceita vizinho dos dois lados, senão o contorno fica pontilhado
    bool quina = passo <= 2 && length( f.xyz ) < 0.97;
    vec3 soma = c.rgb * K[0] * K[0]; float pesos = K[0] * K[0], varia = c.a * pesos * pesos;
    for ( int y = -2; y <= 2; y ++ ) for ( int x = -2; x <= 2; x ++ ) {
      if ( x == 0 && y == 0 ) continue;
      ivec2 q = p + ivec2( x, y ) * passo;
      if ( any( lessThan( q, ivec2( 0 ) ) ) || any( greaterThan( q, fim ) ) ) continue;
      vec4 cq = texelFetch( luz, q, 0 ), fq = texelFetch( forma, q, 0 ), gq = texelFetch( cor, q, 0 );
      if ( ( fq.w <= 0.0 ) != fundo ) continue;
      float previsto = abs( dot( dz, vec2( x, y ) * float( passo ) ) );
      float w = K[abs( x )] * K[abs( y )] * exp( -abs( l - lum( cq.rgb ) ) / tolera );
      if ( ! fundo ) w *= ( quina ? 1.0 : pow( max( dot( f.xyz, fq.xyz ), 0.0 ), 64.0 ) )
        * exp( -abs( f.w - fq.w ) / ( previsto * 1.5 + f.w * ( quina ? 0.05 : 0.002 ) ) )
        * ( quina || abs( g.a - gq.a ) < 0.1 ? 1.0 : 0.0 );
      if ( ! ( w > 0.0 ) ) continue;
      soma += cq.rgb * w; varia += cq.a * w * w; pesos += w;
    }
    saida = vec4( soma / pesos, varia / ( pesos * pesos ) );
  }`

const JUNTAR = /* glsl */ `${COMUM}
  uniform sampler2D luz, cor;
  #define gl_FragColor saida
  void main() {
    ivec2 p = ivec2( vUv * vec2( textureSize( luz, 0 ) ) );
    saida = vec4( texelFetch( luz, p, 0 ).rgb * tomDe( texelFetch( cor, p, 0 ) ), 1.0 );
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`
const COPIAR = `${COMUM} uniform sampler2D foto; void main() { saida = texelFetch( foto, ivec2( gl_FragCoord.xy ), 0 ); }`

/** Material de tela inteira com as entradas pedidas. */
function deTela(fragmentShader, nomes, toneMapped = false) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VERTICE, fragmentShader, toneMapped, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    uniforms: Object.fromEntries(nomes.map((n) => [n, { value: null }])),
  })
}

/** Cria a limpeza: meio() guarda a metade do render, limpar() prepara a foto e mostrar() a põe na tela. */
export function criarLimpeza(renderer) {
  const opcoes = { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }
  let alvos = null, n1 = 0, ultima = 0
  const mats = {
    copiar: deTela(COPIAR, ['foto']),
    separar: deTela(SEPARAR, ['foto', 'metade', 'cor', 'n', 'n1']),
    alisar: deTela(ALISAR, ['luz', 'cor', 'forma', 'passo', 'forca']),
    juntar: deTela(JUNTAR, ['luz', 'cor'], true),
  }
  const quadro = new FullScreenQuad()
  const guias = new Map()

  /** Alvos do tamanho da foto. */
  function medir({ width: w, height: h }) {
    if (alvos?.a.width === w && alvos.a.height === h) return
    soltarAlvos()
    const novo = (extra = {}) => new THREE.WebGLRenderTarget(w, h, { ...opcoes, ...extra })
    alvos = { metade: novo({ type: THREE.FloatType }), a: novo(), b: novo(), guia: novo({ count: 2, depthBuffer: true, samples: 4 }) }
  }
  const soltarAlvos = () => { for (const a of Object.values(alvos || {})) a.dispose(); alvos = null }

  /** Desenha um passo no alvo (null = tela). */
  function passar(mat, alvo, entradas) {
    for (const [k, v] of Object.entries(entradas)) mat.uniforms[k].value = v
    quadro.material = mat
    renderer.setRenderTarget(alvo)
    quadro.render(renderer)
  }

  /** Material que desenha a cor e a forma da peça, sem luz. */
  function guiaDe(m) {
    if (!guias.has(m)) {
      const metal = m.metalness > 0.5, acesa = m.emissive && m.emissiveIntensity > 0 && m.emissive.getHex() > 0
      guias.set(m, new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3, vertexShader: VERTICE_GUIA, fragmentShader: FRAGMENTO_GUIA, side: THREE.DoubleSide, toneMapped: false,
        uniforms: { tom: { value: metal || acesa ? new THREE.Color(1, 1, 1) : m.color }, mapa: { value: m.map || null }, comMapa: { value: !!m.map && !metal }, fosco: { value: metal || m.roughness < 0.3 ? 0 : 1 } },
      }))
    }
    return guias.get(m)
  }

  /** Desenha as guias (cor, face e profundidade) da mesma câmera; vidro fica de fora, vale o que está atrás. */
  function desenharGuias(cena, camera) {
    const voltar = [], fundo = cena.background, ambiente = cena.environment
    cena.traverse((o) => {
      if (!o.isMesh) return
      voltar.push([o, o.material, o.visible])
      if (o.material.transparent || o.material.visible === false) o.visible = false
      else o.material = guiaDe(o.material)
    })
    cena.background = cena.environment = null
    const cor = renderer.getClearColor(new THREE.Color()).clone(), alfa = renderer.getClearAlpha(), sombra = renderer.shadowMap.enabled
    renderer.setClearColor(0xffffff, 0)
    renderer.shadowMap.enabled = false
    renderer.setRenderTarget(alvos.guia)
    renderer.clear()
    renderer.render(cena, camera)
    renderer.setClearColor(cor, alfa)
    renderer.shadowMap.enabled = sombra
    Object.assign(cena, { background: fundo, environment: ambiente })
    for (const [o, m, v] of voltar) Object.assign(o, { material: m, visible: v })
  }

  return {
    /** Guarda a foto na metade das amostras. */
    meio(alvo, amostras) {
      medir(alvo)
      n1 = amostras
      passar(mats.copiar, alvos.metade, { foto: alvo.texture })
      renderer.setRenderTarget(null)
    },
    /** Limpa a foto pronta (n amostras); a cena precisa estar como foi renderizada. */
    limpar(alvo, n, cena, camera, forca = 12) {
      medir(alvo)
      desenharGuias(cena, camera)
      const [cor, forma] = alvos.guia.textures
      passar(mats.separar, alvos.a, { foto: alvo.texture, metade: alvos.metade.texture, cor, n, n1 })
      let [de, para] = [alvos.a, alvos.b]
      for (let i = 0; i < PASSADAS; i++) {
        passar(mats.alisar, para, { luz: de.texture, cor, forma, passo: 1 << i, forca })
        ;[de, para] = [para, de]
      }
      ultima = de
      renderer.setRenderTarget(null)
    },
    /** Põe na tela a foto limpa. */
    mostrar() {
      passar(mats.juntar, null, { luz: ultima.texture, cor: alvos.guia.textures[0] })
    },
    /** Solta a memória de vídeo. */
    liberar() {
      soltarAlvos()
      for (const m of [...Object.values(mats), ...guias.values()]) m.dispose()
      quadro.dispose()
    },
  }
}
