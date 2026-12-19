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
  // muda a cada ação -> faz o useEffect buscar a lista de novo
  const [recarregar, setRecarregar] = useState(0)

  // chama um PATCH da API (assumir ou mudar status) e atualiza o quadro
  async function agir(id: number, caminho: string, corpo?: object) {
    const resposta = await fetch(`${API_URL}/pendencias/${id}/${caminho}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(corpo ?? {}),
    })
    if (resposta.status === 401) {
      aoSair()
      return
    }
    if (!resposta.ok) {
      const dados = await resposta.json()
      alert(dados.erro ?? 'Não foi possível concluir a ação')
    }
    setRecarregar((n) => n + 1) // busca a lista atualizada
  }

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
  }, [token, aoSair, recarregar])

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
      <NovaPendencia token={token} aoCriar={() => setRecarregar((n) => n + 1)} />
      <ul>
        {pendencias.map((p) => (
          <li key={p.id}>
            <strong>{p.titulo}</strong> · {p.setorDestino.nome}
            {p.espaco && ` · ${p.espaco.nome}`} · {p.status} · {p.prioridade}
            {p.responsavel ? ` · com ${p.responsavel.nome}` : ' · sem responsável'}
            {!p.responsavel && (
              <button onClick={() => agir(p.id, 'assumir')}>Assumir</button>
            )}
            <button onClick={() => agir(p.id, 'status', { status: 'concluida' })}>
              Concluir
            </button>
          </li>
        ))}
      </ul>
    </main>
  )
}

// ---------- FORMULÁRIO: NOVA PENDÊNCIA ----------
type Setor = { id: number; nome: string }

function NovaPendencia({ token, aoCriar }: { token: string; aoCriar: () => void }) {
  const [setores, setSetores] = useState<Setor[]>([])
  const [titulo, setTitulo] = useState('')
  const [categoria, setCategoria] = useState('outro')
  const [prioridade, setPrioridade] = useState('normal')
  const [setorDestinoId, setSetorDestinoId] = useState('')

  // busca os setores uma vez, para preencher o <select>
  useEffect(() => {
    async function carregarSetores() {
      const resposta = await fetch(`${API_URL}/setores`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (resposta.ok) setSetores(await resposta.json())
    }
    carregarSetores()
  }, [token])

  async function criar(evento: React.FormEvent) {
    evento.preventDefault()

    const resposta = await fetch(`${API_URL}/pendencias`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        titulo,
        categoria,
        prioridade,
        setorDestinoId: Number(setorDestinoId), // o <select> devolve texto; a API quer número
      }),
    })

    if (!resposta.ok) {
      const dados = await resposta.json()
      alert(dados.erro ?? 'Não foi possível criar a pendência')
      return
    }
    setTitulo('') // limpa o campo para a próxima
    aoCriar() // avisa o quadro para recarregar
  }

  return (
    <form onSubmit={criar}>
      <input placeholder="O que precisa ser feito?" value={titulo}
        onChange={(e) => setTitulo(e.target.value)} required minLength={3} />

      <select value={setorDestinoId} onChange={(e) => setSetorDestinoId(e.target.value)} required>
        <option value="">Para qual setor?</option>
        {setores.map((s) => (
          <option key={s.id} value={s.id}>{s.nome}</option>
        ))}
      </select>

      <select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
        <option value="manutencao">Manutenção</option>
        <option value="limpeza">Limpeza</option>
        <option value="achados_perdidos">Achados e perdidos</option>
        <option value="hospede">Hóspede</option>
        <option value="outro">Outro</option>
      </select>

      <select value={prioridade} onChange={(e) => setPrioridade(e.target.value)}>
        <option value="baixa">Baixa</option>
        <option value="normal">Normal</option>
        <option value="urgente">Urgente</option>
      </select>

      <button type="submit">Criar</button>
    </form>
  )
}

export default App
