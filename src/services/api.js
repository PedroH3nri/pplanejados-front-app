// Cliente HTTP da API. O token de acesso fica só em memória; o refresh vive num cookie httpOnly.
let tokenAcesso = null
let renovacaoEmAndamento = null
let aoExpirarSessao = () => {}

export class ErroApi extends Error {
  constructor(status, mensagem, campos = {}, cabecalhos = null) {
    super(mensagem)
    this.status = status
    this.campos = campos
    this.cabecalhos = cabecalhos
  }

  // Lê um cabeçalho da resposta de erro (ex.: Retry-After), ou null.
  cabecalho(nome) {
    return this.cabecalhos?.get?.(nome) ?? null
  }
}

export function definirToken(token) {
  tokenAcesso = token
}

export function quandoSessaoExpirar(callback) {
  aoExpirarSessao = callback
}

export async function renovarSessao() {
  renovacaoEmAndamento ??= fetch('/api/auth/refresh', { method: 'POST', credentials: 'same-origin' })
    .then(async (resposta) => {
      if (!resposta.ok) return null
      const dados = await resposta.json()
      definirToken(dados.access_token)
      return dados
    })
    .catch(() => null)
    .finally(() => {
      renovacaoEmAndamento = null
    })
  return renovacaoEmAndamento
}

async function chamar(metodo, caminho, { corpo, params, renovar = true, arquivo = false } = {}) {
  const url = new URL(`/api${caminho}`, window.location.origin)
  for (const [chave, valor] of Object.entries(params ?? {})) {
    if (valor !== null && valor !== undefined && valor !== '') url.searchParams.set(chave, valor)
  }
  const headers = { Accept: 'application/json' }
  const formulario = corpo instanceof FormData
  if (corpo !== undefined && !formulario) headers['Content-Type'] = 'application/json'
  if (tokenAcesso) headers.Authorization = `Bearer ${tokenAcesso}`

  const resposta = await fetch(url, {
    method: metodo,
    headers,
    body: corpo === undefined || formulario ? corpo : JSON.stringify(corpo),
    credentials: 'same-origin',
  })

  if (resposta.status === 401 && renovar && !caminho.startsWith('/auth/')) {
    if (await renovarSessao()) return chamar(metodo, caminho, { corpo, params, renovar: false, arquivo })
    definirToken(null)
    aoExpirarSessao()
  }
  if (!resposta.ok) throw await erroDaResposta(resposta)
  if (arquivo) return resposta.blob()
  return resposta.status === 204 ? null : resposta.json()
}

export async function erroDaResposta(resposta) {
  let detalhe = null
  try {
    detalhe = (await resposta.json()).detail
  } catch {
    // corpo vazio ou não-JSON
  }
  if (typeof detalhe === 'string') return new ErroApi(resposta.status, detalhe, {}, resposta.headers)
  if (Array.isArray(detalhe)) {
    const campos = {}
    for (const item of detalhe) {
      const campo = (item.loc ?? []).filter((p) => p !== 'body').join('.')
      campos[campo || '_'] = String(item.msg ?? '').replace(/^Value error, /, '')
    }
    return new ErroApi(resposta.status, 'Confira os campos destacados.', campos)
  }
  if (resposta.status >= 500) return new ErroApi(resposta.status, 'O servidor não respondeu. Tente de novo.')
  return new ErroApi(resposta.status, 'Não foi possível concluir.')
}

export const api = {
  get: (caminho, params) => chamar('GET', caminho, { params }),
  post: (caminho, corpo) => chamar('POST', caminho, { corpo }),
  put: (caminho, corpo) => chamar('PUT', caminho, { corpo }),
  patch: (caminho, corpo) => chamar('PATCH', caminho, { corpo }),
  delete: (caminho) => chamar('DELETE', caminho),
  // Arquivo protegido (ex.: foto de obra): vem com o token e volta como Blob.
  arquivo: (caminho) => chamar('GET', caminho, { arquivo: true }),
}
