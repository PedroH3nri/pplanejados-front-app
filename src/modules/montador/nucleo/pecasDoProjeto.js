// Peças do projeto inteiro no ambiente, cada uma com o elemento, o móvel, a textura e a cor que ela mostra.
import { corFixa, PECAS_DE_METAL, PINTURA_PADRAO, TEXTURAS_PADRAO } from './catalogo.js'
import { pecasNoAmbiente } from './geometria.js'

/** Cor da textura no catálogo. */
const corDaTextura = (id) => TEXTURAS_PADRAO.find((t) => t.id === id)?.base

/** Cor da peça: a do projeto, a fixa do item, a da textura; metal sem textura usa a pintura padrão. */
function corDaPeca(projeto, p, el, tex) {
  const propria = projeto.cores?.[p.g] || (p.miolo === 'palhinha' && projeto.cores?.['miolo-palhinha']) || corFixa(p, el)
  if (propria) return propria
  if (tex && tex !== 'padrao') return corDaTextura(tex)
  return PECAS_DE_METAL.has(p.g) ? corDaTextura(PINTURA_PADRAO) : undefined
}

/** Peças de todos os elementos (a cuba do tampo fica de fora: o modelo dela já aparece). */
export function pecasDoProjeto(projeto) {
  return projeto.elementos.flatMap((el) => pecasNoAmbiente(el).filter((p) => !(p.g === 'cuba' && el.tipo === 'painel')).map((p) => {
    const tex = projeto.ov?.[`${el.id}/${p.id}`]?.tex
    return { ...p, el: el.id, movel: el.movel || 'm1', tex, cor: corDaPeca(projeto, p, el, tex), ...(p.g === 'led' ? { rot: el.rot || 0 } : {}) }
  }))
}
