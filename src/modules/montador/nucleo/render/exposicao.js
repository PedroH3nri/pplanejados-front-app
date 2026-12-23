// Exposição e revelação da foto. A luz de cada cômodo é diferente (com ou sem janela, móvel claro ou preto):
// a câmera mede a cena e se ajusta, como a de um celular, e o preto guarda o detalhe em vez de virar mancha.
import * as THREE from 'three'

const MEIO_TOM = 0.17
const CLARO = 0.62
const LIMITES = [0.3, 6]

/**
 * Exposição para os pontos medidos (RGBA linear): leva o meio-tom e a parte clara da cena para o lugar delas.
 * ajuste = quanto a luz escolhida pede de mais claro ou mais escuro (1 = neutro).
 */
export function exposicaoDaCena(pontos, ajuste = 1) {
  const l = []
  for (let i = 0; i < pontos.length; i += 4) {
    const v = pontos[i] * 0.2126 + pontos[i + 1] * 0.7152 + pontos[i + 2] * 0.0722
    if (Number.isFinite(v)) l.push(v)
  }
  if (!l.length) return ajuste
  l.sort((a, b) => a - b)
  const claro = l[Math.floor(l.length * 0.85)], miolo = l.slice(Math.floor(l.length * 0.05), Math.ceil(l.length * 0.95))
  const meio = Math.exp(miolo.reduce((s, v) => s + Math.log(Math.max(v, 1e-3)), 0) / miolo.length)
  const k = Math.sqrt((MEIO_TOM / Math.max(meio, 1e-3)) * (CLARO / Math.max(claro, 1e-3)))
  return Math.min(LIMITES[1], Math.max(LIMITES[0], k)) * ajuste
}

// curva "neutra" do three (cor do catálogo fiel, só o muito claro é comprimido) sem o desconto que ela faz no
// escuro: esse desconto zerava o MDF e o metalon pretos
const NEUTRA_SEM_CORTE = /* glsl */ `vec3 CustomToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	float peak = max( color.r, max( color.g, color.b ) );
	const float inicio = 0.7;
	if ( peak < inicio ) return color;
	float d = 1.0 - inicio, novo = 1.0 - d * d / ( peak + d - inicio );
	color *= novo / peak;
	return mix( color, vec3( novo ), 1.0 - 1.0 / ( 0.15 * ( peak - novo ) + 1.0 ) );
}`

/** Põe a curva da foto no lugar da curva livre do three (só o render usa THREE.CustomToneMapping). */
export function usarCurvaDaFoto() {
  const c = THREE.ShaderChunk
  c.tonemapping_pars_fragment = c.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', NEUTRA_SEM_CORTE)
}
