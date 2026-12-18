// Materiais físicos (PBR) dos itens da casa: inox reflete, vidro escuro brilha, louça tem verniz, tecido é fosco.
// A cena precisa de um mapa de ambiente (RoomEnvironment) para o metal parecer metal.
import * as THREE from 'three'

const BASE = {
  inox: { color: '#c9ced4', metalness: 0.92, roughness: 0.3 },
  'inox-escovado': { color: '#b9bec5', metalness: 0.9, roughness: 0.42 },
  'inox-preto': { color: '#4a4e55', metalness: 0.85, roughness: 0.3 },
  branco: { color: '#f2f3f4', metalness: 0, roughness: 0.35 },
  'vidro-preto': { color: '#0c0d0f', metalness: 0.1, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.04 },
  vidro: { color: '#dfe9ee', metalness: 0, roughness: 0.05, transmission: 0.92, thickness: 4, ior: 1.5, transparent: true, opacity: 0.55 },
  'vidro-garrafa': { color: '#1f3a2a', metalness: 0, roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.92 },
  'vidro-ambar': { color: '#c9883a', metalness: 0, roughness: 0.1, transparent: true, opacity: 0.55, clearcoat: 1 },
  louca: { color: '#f6f6f3', metalness: 0, roughness: 0.12, clearcoat: 0.8, clearcoatRoughness: 0.08 },
  ceramica: { color: '#c8b8a2', metalness: 0, roughness: 0.4, clearcoat: 0.5 },
  plastico: { color: '#2a2c30', metalness: 0, roughness: 0.55 },
  borracha: { color: '#1c1d20', metalness: 0, roughness: 0.9 },
  ferro: { color: '#1e1f22', metalness: 0.6, roughness: 0.65 },
  latao: { color: '#c7a46a', metalness: 0.95, roughness: 0.28 },
  cobre: { color: '#b8734a', metalness: 0.95, roughness: 0.3 },
  'preto-fosco': { color: '#202124', metalness: 0.3, roughness: 0.6 },
  madeira: { color: '#a77b52', metalness: 0, roughness: 0.62 },
  tecido: { color: '#e9e2d3', metalness: 0, roughness: 0.95, side: THREE.DoubleSide },
  'tecido-escuro': { color: '#6d6a66', metalness: 0, roughness: 0.95 },
  visor: { color: '#0b0c0e', emissive: '#4cc3f0', emissiveIntensity: 0.9, roughness: 0.3 },
  luz: { color: '#fff4d6', emissive: '#ffd99a', emissiveIntensity: 1.6, roughness: 0.4 },
  'luz-fria': { color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.6, roughness: 0.4 },
  tela: { color: '#10141a', metalness: 0.3, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.02 },
  lacre: { color: '#6e1f2b', metalness: 0.4, roughness: 0.45 },
  rotulo: { color: '#efe8d8', metalness: 0, roughness: 0.8 },
  ferroFundido: { color: '#141517', metalness: 0.5, roughness: 0.75 },
  espelho: { color: '#dfe7ec', metalness: 0.55, roughness: 0.06, clearcoat: 1 },
  'vidro-fume': { color: '#1a1d21', metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.45, clearcoat: 1 },
  aluminio: { color: '#d5d8dc', metalness: 0.85, roughness: 0.38 },
  cimento: { color: '#8e8c88', metalness: 0, roughness: 0.92 },
  concreto: { color: '#a29d94', metalness: 0, roughness: 0.9 },
  tijolo: { color: '#9a5a40', metalness: 0, roughness: 0.95 },
  junta: { color: '#cfc6b8', metalness: 0, roughness: 1 },
  'tijolo-claro': { color: '#e6e1d8', metalness: 0, roughness: 0.95 },
  'junta-claro': { color: '#d3cdc2', metalness: 0, roughness: 1 },
  'tijolo-marrom': { color: '#9a5a40', metalness: 0, roughness: 0.95 },
  'junta-marrom': { color: '#86604e', metalness: 0, roughness: 1 },
  'tijolo-escuro': { color: '#4a4441', metalness: 0, roughness: 0.95 },
  'junta-escuro': { color: '#3a3533', metalness: 0, roughness: 1 },
  refratario: { color: '#b8865e', metalness: 0, roughness: 0.95 },
  couro: { color: '#9a6238', metalness: 0, roughness: 0.5, clearcoat: 0.25 },
  tapete: { color: '#4a4744', metalness: 0, roughness: 1 },
  tapete2: { color: '#5b5753', metalness: 0, roughness: 1 },
  papel: { color: '#f3f1ec', metalness: 0, roughness: 0.85 },
  lencol: { color: '#f4f2ee', metalness: 0, roughness: 0.9 },
  manta: { color: '#5b5753', metalness: 0, roughness: 0.95 },
  cortina: { color: '#d8d0c2', metalness: 0, roughness: 0.95, side: THREE.DoubleSide },
  cesto: { color: '#cdbfa6', metalness: 0, roughness: 0.95 },
  cesto2: { color: '#b8a98e', metalness: 0, roughness: 0.95 },
  brasa: { color: '#3a1a0c', emissive: '#ff5a1a', emissiveIntensity: 1.2, roughness: 0.8 },
  'tela-acesa': { color: '#1b2a3a', emissive: '#3b6ea8', emissiveIntensity: 0.5, roughness: 0.2 },
  'tela-doc': { color: '#f6f8fa', emissive: '#f6f8fa', emissiveIntensity: 0.35, roughness: 0.3 },
  tecla: { color: '#e6e8eb', metalness: 0, roughness: 0.6 },
}

/** Acabamento escolhido na variante troca o "corpo" do aparelho (inox, inox preto ou branco). */
export const ACABAMENTOS = { inox: 'Inox', 'inox-preto': 'Inox preto', branco: 'Branco' }

/** Cor base do material (para a amostra do acabamento no painel). */
export const corDoMaterial = (nome) => (BASE[nome] || BASE.plastico).color

const cache = new Map()
let reflexo = null

/** Material físico pelo nome (mesmo objeto para o mesmo nome, para a cena reaproveitar). */
export function material(nome, duplo = false) {
  const chave = duplo ? `${nome}|2` : nome
  if (!cache.has(chave)) {
    const p = BASE[nome] || BASE.plastico
    cache.set(chave, new THREE.MeshPhysicalMaterial({ ...p, ...(duplo ? { side: THREE.DoubleSide } : {}), envMap: reflexo, envMapIntensity: 0.9 }))
  }
  return cache.get(chave)
}

/** Liga o mapa de reflexo só nos materiais dos itens da casa (os móveis continuam com a luz de sempre). */
export function definirReflexo(textura) {
  reflexo = textura
  for (const m of cache.values()) {
    m.envMap = textura
    m.needsUpdate = true
  }
}

/** Gera o mapa de reflexo de uma sala neutra (RoomEnvironment do three.js) para o renderer. */
export function mapaDeReflexo(renderer, RoomEnvironment) {
  const pm = new THREE.PMREMGenerator(renderer)
  const textura = pm.fromScene(new RoomEnvironment(), 0.04).texture
  pm.dispose()
  return textura
}
