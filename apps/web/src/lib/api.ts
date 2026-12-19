// Evento disparado no window quando a API recusa o token (o App escuta e volta ao login)
export const EVENTO_SESSAO_EXPIRADA = 'sessao-expirada'

const API_URL = obterUrlDaApi()

function obterUrlDaApi(): string {
  // || em vez de ??: no .env copiado do exemplo a variável vem como texto vazio
  const url = import.meta.env.VITE_API_URL || ''
  if (url) return url
  if (import.meta.env.DEV) return 'http://localhost:3333'
  throw new Error('VITE_API_URL não foi definida no build de produção.')
}

type Opcoes = {
  method?: 'GET' | 'POST' | 'PATCH'
  corpo?: object
}

// Devolve o JSON da resposta ou lança um Error com mensagem pronta para a tela
export async function apiFetch<T>(caminho: string, opcoes: Opcoes = {}): Promise<T> {
  const { method = 'GET', corpo } = opcoes
  const token = sessionStorage.getItem('token')

  const headers: Record<string, string> = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (corpo) headers['Content-Type'] = 'application/json'

  let resposta: Response
  try {
    resposta = await fetch(`${API_URL}${caminho}`, {
      method,
      headers,
      body: corpo ? JSON.stringify(corpo) : undefined,
    })
  } catch {
    // o fetch só falha assim quando nem houve resposta (API fora do ar, sem internet)
    throw new Error('Sem conexão com o servidor. Verifique a internet e tente de novo.')
  }

  // só é sessão expirada se mandamos token: senha errada no login também é 401
  if (resposta.status === 401 && token) {
    sessionStorage.removeItem('token')
    window.dispatchEvent(new Event(EVENTO_SESSAO_EXPIRADA))
  }

  if (!resposta.ok) {
    // se a resposta não for JSON (ex.: página de erro de um proxy), usa a mensagem genérica
    const dados = await resposta.json().catch(() => null)
    throw new Error(dados?.erro ?? 'Algo deu errado. Tente novamente.')
  }

  return resposta.json()
}

// No catch o erro chega como unknown; aqui vira texto para a tela
export function mensagemDeErro(erro: unknown): string {
  return erro instanceof Error ? erro.message : 'Algo deu errado. Tente novamente.'
}
