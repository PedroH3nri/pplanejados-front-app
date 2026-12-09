// Unidade de medida da equipe (Ajustes): o sistema guarda tudo em mm; só a tela mostra e recebe em cm.
import { ref } from 'vue'

export const unidade = ref('mm')

/** Troca a unidade usada pelas telas (qualquer valor que não seja cm vira mm). */
export const definirUnidade = (nova) => {
  unidade.value = nova === 'cm' ? 'cm' : 'mm'
}

/** Valor em mm convertido para a unidade da tela (número). */
export const naUnidade = (mm) => (unidade.value === 'cm' ? Number(mm) / 10 : Number(mm))

/** Número digitado na unidade da tela convertido para mm inteiro. */
export const emMm = (valor) => Math.round(unidade.value === 'cm' ? Number(valor) * 10 : Number(valor))

/** Medida formatada sem a unidade: 2.750 (mm) ou 275 (cm, com uma casa quando precisa). */
export const medida = (mm) =>
  naUnidade(mm).toLocaleString('pt-BR', { maximumFractionDigits: unidade.value === 'cm' ? 1 : 0 })

/** Várias medidas com a unidade no fim: "2.750 × 1.840 mm" ou "275 × 184 cm". */
export const medidas = (...valores) => `${valores.map(medida).join(' × ')} ${unidade.value}`
