// Escolha da luz no path tracing. A biblioteca sorteia a lâmpada às cegas: com 16 spots, LED e janela quase todo
// raio vai para uma luz que não alcança o ponto, e a imagem fica granulada. Aqui cada ponto compara 8 luzes e fica
// com uma na proporção do que ela ilumina ali (reamostragem por importância, sem viés), e o sol tem a vez dele.
// São trocas no texto do shader da versão fixa da biblioteca (0.0.27); sem achar o trecho, segue o sorteio dela.

const CANDIDATAS = 8

const FUNCAO = /* glsl */ `
	vec3 normalNoPonto;
	LightRecord luzPelaImportancia( sampler2D lights, sampler2DArray iesProfiles, uint lightCount, vec3 rayOrigin, vec3 ruv ) {
		LightRecord escolhida;
		escolhida.pdf = 0.0;
		float soma = 0.0, peso = 0.0;
		float sorte = fract( ruv.x * float( lightCount ) * ${CANDIDATAS}.0 * 16.0 );
		for ( int k = 0; k < ${CANDIDATAS}; k ++ ) {
			vec3 r = fract( ruv + vec3( float( k ) / ${CANDIDATAS}.0, float( k ) * 0.7548776662, float( k ) * 0.5698402910 ) );
			LightRecord c = randomLightSample( lights, iesProfiles, lightCount, rayOrigin, r );
			float alcanca = max( dot( normalNoPonto, c.direction ), 0.0 );
			float p = c.pdf > 0.0 ? dot( c.emission, vec3( 0.2126, 0.7152, 0.0722 ) ) * alcanca / c.pdf : 0.0;
			if ( p <= 0.0 ) continue;
			soma += p;
			float troca = p / soma;
			if ( sorte < troca ) {
				escolhida = c;
				peso = p;
				sorte = sorte / troca;
			} else sorte = ( sorte - troca ) / ( 1.0 - troca );
		}
		if ( peso > 0.0 ) escolhida.emission *= soma / ( ${CANDIDATAS}.0 * peso );
		return escolhida;
	}
	#define DENOM_LUZ ( float( lights.count ) * ( envMapInfo.totalSum != 0.0 && environmentIntensity != 0.0 ? 4.0 / 3.0 : 1.0 ) )
	#define DENOM_CEU ( lights.count != 0u ? 4.0 : 1.0 )
`

/** Trechos trocados: [de, para]. */
export const TROCAS = [
  ['vec3 directLightContribution(', `${FUNCAO}\n\tvec3 directLightContribution(`],
  ['LightRecord lightRec = randomLightSample( lights.tex, iesProfiles, lights.count, rayOrigin, rand3( 6 ) );', 'normalNoPonto = surf.volumeParticle ? vec3( 0.0 ) : surf.normal;\n\t\t\tLightRecord lightRec = luzPelaImportancia( lights.tex, iesProfiles, lights.count, rayOrigin, rand3( 6 ) );'],
  ['rand( 5 ) < float( lights.count ) / lightsDenom', 'rand( 5 ) < float( lights.count ) / DENOM_LUZ'],
  ['float lightPdf = lightRec.pdf / lightsDenom;', 'float lightPdf = lightRec.pdf / DENOM_LUZ;'],
  ['misHeuristic( scatterRec.pdf, lightRec.pdf / lightsDenom )', 'misHeuristic( scatterRec.pdf, lightRec.pdf / DENOM_LUZ )'],
  ['envPdf /= lightsDenom;', 'envPdf /= DENOM_CEU;'],
]

/** Troca o sorteio de luzes no shader; devolve false (e não mexe em nada) se a biblioteca mudou. */
export function escolherLuzPelaImportancia(material) {
  const texto = material.fragmentShader
  if (!TROCAS.every(([de]) => texto.includes(de))) return false
  material.fragmentShader = TROCAS.reduce((t, [de, para]) => t.split(de).join(para), texto)
  material.needsUpdate = true
  return true
}
