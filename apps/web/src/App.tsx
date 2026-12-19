import { useEffect, useState } from 'react'

const API_URL = 'http://localhost:3333'

// Formato de uma pendência como a API devolve (só o que a tela usa)
type Pendencia = {
  id: number
  titulo: string
  status: string
  prioridade: string
  setorDestino: { nome: string }
  espaco: { nome: string } | null
  responsavel: { nome: string } | null
}

function App() {
  // começa com o token que já estiver guardado (sobrevive ao F5)
  const [token, setToken] = useState(sessionStorage.getItem('token'))

  if (!token) {
    return <Login aoEntrar={setToken} />
  }
  function sair() {
    sessionStorage.removeItem('token') // esvazia a gaveta
    setToken(null) // avisa a tela: sem token -> volta para o login
  }

  return <Quadro token={token} aoSair={sair} />
}

// ---------- TELA DE LOGIN ----------
function Login({ aoEntrar }: { aoEntrar: (token: string) => void }) {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')

  async function entrar(evento: React.FormEvent) {
    evento.preventDefault()

    const resposta = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, senha }),
    })
    const dados = await resposta.json()

    if (!resposta.ok) {
      alert(dados.erro ?? 'Falha no login')
      return
    }
    sessionStorage.setItem('token', dados.token)
    aoEntrar(dados.token) // avisa o App: agora tem token -> mostra o quadro
  }

  return (
    <main>
      <h1>Pronto</h1>
      <form onSubmit={entrar}>
        <input type="email" placeholder="Email" value={email}
          onChange={(e) => setEmail(e.target.value)} />
        <input type="password" placeholder="Senha" value={senha}
          onChange={(e) => setSenha(e.target.value)} />
        <button type="submit">Entrar</button>
      </form>
    </main>
  )
}

// ---------- QUADRO DE PENDÊNCIAS ----------
function Quadro({ token, aoSair }: { token: string; aoSair: () => void }) {
  const [pendencias, setPendencias] = useState<Pendencia[]>([])
  const [carregando, setCarregando] = useState(true)

  // roda UMA vez, quando o quadro aparece na tela
  useEffect(() => {
    async function carregar() {
      const resposta = await fetch(`${API_URL}/pendencias`, {
        headers: { Authorization: `Bearer ${token}` }, // mostra o "cartão"
      })
      // cartão vencido ou inválido (12h): sai e volta para o login
      if (resposta.status === 401) {
        aoSair()
        return
      }
      const dados = await resposta.json()
      setPendencias(dados)
      setCarregando(false)
    }
    carregar()
  }, [token, aoSair])

  if (carregando) {
    return <p>Carregando pendências...</p>
  }

  return (
    <main>
      <header>
        <h1>Pendências abertas</h1>
        <button onClick={aoSair}>Sair</button>
      </header>
      {pendencias.length === 0 && <p>Nenhuma pendência. 🎉</p>}
      <ul>
        {pendencias.map((p) => (
          <li key={p.id}>
            <strong>{p.titulo}</strong> · {p.setorDestino.nome}
            {p.espaco && ` · ${p.espaco.nome}`} · {p.status} · {p.prioridade}
            {p.responsavel ? ` · com ${p.responsavel.nome}` : ' · sem responsável'}
          </li>
        ))}
      </ul>
    </main>
  )
}

export default App