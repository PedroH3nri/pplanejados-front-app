// QR code da etiqueta de produção. A biblioteca uqr (MIT, sem dependências) só codifica;
// o desenho sai como um caminho SVG, sem v-html.
import { encode } from 'uqr'

/** Módulos escuros do QR do texto como um caminho SVG de quadrados 1 × 1 e o tamanho do lado. */
export function qrDoTexto(texto) {
  const { data, size } = encode(texto, { ecc: 'M', border: 0 })
  let d = ''
  data.forEach((linha, y) => linha.forEach((escuro, x) => { if (escuro) d += `M${x} ${y}h1v1h-1z` }))
  return { tam: size, d }
}
