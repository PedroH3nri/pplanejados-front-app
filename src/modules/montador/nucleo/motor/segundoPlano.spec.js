import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('./index.js', () => ({ gerarComMotor: vi.fn(() => ({ projeto: { direto: true } })) }))
import { gerarComMotor } from './index.js'
import { gerarEmSegundoPlano } from './segundoPlano.js'

/** Worker de mentira: guarda o que recebeu e deixa o teste responder ou falhar. */
class WorkerFalso {
  static ultimo = null
  constructor() {
    this.recebido = []
    WorkerFalso.ultimo = this
  }
  postMessage(d) {
    this.recebido.push(d)
  }
  terminate() {}
}

describe('motor em segundo plano', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    gerarComMotor.mockClear()
  })

  it('manda o pedido ao Worker e devolve a resposta dele', async () => {
    vi.stubGlobal('Worker', WorkerFalso)
    const pedido = { tipo: 'quarto_casal', pedido: { tv: 55 } }
    const pr = gerarEmSegundoPlano(pedido)
    expect(WorkerFalso.ultimo.recebido).toEqual([pedido])
    WorkerFalso.ultimo.onmessage({ data: { ok: true, resultado: { projeto: { doWorker: true } } } })
    await expect(pr).resolves.toEqual({ projeto: { doWorker: true } })
    expect(gerarComMotor).not.toHaveBeenCalled()
  })

  it('Worker que não carrega: roda o motor na tela, sem cair no gerador antigo', async () => {
    vi.stubGlobal('Worker', WorkerFalso)
    const pr = gerarEmSegundoPlano({ tipo: 'quarto_casal' })
    WorkerFalso.ultimo.onerror({ message: 'falhou ao carregar' })
    await expect(pr).resolves.toEqual({ projeto: { direto: true } })
  })
})
