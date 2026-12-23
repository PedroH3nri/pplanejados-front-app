import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { ceuComSol, criarLuzes, dentroDoContorno, malhaDeSpots } from './luzes.js'
import { material } from '../biblioteca/materiais.js'
import { LUZES } from './opcoes.js'
import { paredes } from '../planta.js'

const CANTOS = [[0, 0], [5700, 0], [5700, 5000], [0, 5000]]

describe('luzes do render', () => {
  it('spots a 600 mm das paredes, espaçados por igual e só dentro do cômodo', () => {
    const caixa = new THREE.Box3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(5700, 0, 5000))
    const p = malhaDeSpots(caixa)
    expect(p).toHaveLength(16)
    expect(p[0]).toEqual([600, 600])
    expect(p.at(-1)).toEqual([5100, 4400])
    const emL = [[0, 0], [5700, 0], [5700, 2500], [2500, 2500], [2500, 5000], [0, 5000]]
    expect(malhaDeSpots(caixa, (x, z) => dentroDoContorno(emL, x, z)).every(([x, z]) => z < 2500 || x < 2500)).toBe(true)
  })

  it('o sol fica no céu do lado certo e soma a força pedida', () => {
    const { ceu: [alto, horizonte, chao] } = LUZES.dia
    const t = ceuComSol({ alto, horizonte, chao, sol: [0xffffff, 9, [-1, 1, 0]] }, 512)
    const { data, width: w, height: h } = t.image
    let forca = 0
    for (let y = 0; y < h; y++) {
      const fi = ((y + 0.5) / h - 0.5) * Math.PI
      for (let x = 0; x < w; x++) {
        const v = data[(y * w + x) * 4]
        if (v < 100) continue
        const teta = ((x + 0.5) / w - 0.5) * Math.PI * 2
        expect(Math.cos(teta)).toBeLessThan(0)
        expect(fi).toBeGreaterThan(0)
        forca += v * Math.cos(fi) * (Math.PI / h) * ((Math.PI * 2) / w)
      }
    }
    expect(forca).toBeGreaterThan(7)
    expect(forca).toBeLessThan(11)
  })

  it('cada janela vira uma placa de luz virada para dentro; sem cômodo não há spot nem janela', () => {
    const planta = { cantos: CANTOS, espessura: 150, aberturas: [{ tipo: 'janela', parede: 3, x: 1000, largura: 2000, altura: 1200, peitoril: 1000 }, { tipo: 'porta', parede: 0, x: 0, largura: 800, altura: 2100 }] }
    const l = criarLuzes({ copia: new THREE.Group(), contorno: CANTOS, planta, paredes: paredes(CANTOS), peDireito: 2700 })
    expect(l.temJanela).toBe(true)
    const placa = l.grupo.children.find((o) => o.isRectAreaLight)
    expect(placa.position.x).toBeLessThan(-150)
    expect(new THREE.Vector3(0, 0, -1).applyQuaternion(placa.quaternion).x).toBeCloseTo(1)
    const solto = criarLuzes({ copia: new THREE.Group(), contorno: null, peDireito: 2700 })
    expect([solto.temJanela, solto.grupo.children.length]).toEqual([false, 0])
  })

  it('cortina fechada: a luz da janela entra logo depois do tecido, mais fraca', () => {
    const planta = { cantos: CANTOS, espessura: 150, aberturas: [{ tipo: 'janela', parede: 3, x: 1000, largura: 2000, altura: 1200, peitoril: 1000 }] }
    const semCortina = criarLuzes({ copia: new THREE.Group(), contorno: CANTOS, planta, paredes: paredes(CANTOS), peDireito: 2700 })
    const copia = new THREE.Group(), z = semCortina.grupo.children.find((o) => o.isRectAreaLight).position.z
    const pano = new THREE.Mesh(new THREE.BoxGeometry(100, 2600, 2400), material('cortina'))
    pano.position.set(60, 1300, z)
    copia.add(pano)
    const l = criarLuzes({ copia, contorno: CANTOS, planta, paredes: paredes(CANTOS), peDireito: 2700 })
    l.regular(LUZES.tarde)
    const placa = l.grupo.children.find((o) => o.isRectAreaLight)
    expect(placa.position.x).toBeCloseTo(115)
    expect(placa.intensity).toBeLessThan(LUZES.tarde.janela)
    expect(placa.intensity).toBeGreaterThan(0)
  })

  it('o teto espalha luz no cômodo todo, na cor da luz escolhida', () => {
    const l = criarLuzes({ copia: new THREE.Group(), contorno: CANTOS, planta: { cantos: CANTOS, aberturas: [] }, paredes: paredes(CANTOS), peDireito: 2700 })
    for (const luz of Object.values(LUZES)) {
      l.regular(luz)
      const teto = l.grupo.children.find((o) => o.isRectAreaLight)
      expect([teto.intensity, teto.color.getHex()]).toEqual([luz.difusa, luz.corSala])
    }
  })

  it('fita de LED joga luz para baixo, com mais brilho quanto mais estreita', () => {
    const copia = new THREE.Group(), fita = new THREE.Mesh(new THREE.BoxGeometry(600, 8, 18), new THREE.MeshStandardMaterial({ emissive: 0xffcc88 }))
    fita.userData.led = true
    fita.position.set(300, 1500, 100)
    copia.add(fita)
    const l = criarLuzes({ copia, contorno: null, peDireito: 2700 })
    l.regular(LUZES.noite)
    const [placa] = l.grupo.children
    expect([placa.width, placa.height, Math.round(placa.position.y)]).toEqual([600, 18, 1494])
    expect(new THREE.Vector3(0, 0, -1).applyQuaternion(placa.quaternion).y).toBeCloseTo(-1)
    expect(placa.intensity).toBeCloseTo((LUZES.noite.fita * 1000) / 18)
  })
})
