import { useEffect, useState } from 'react'
import { apiFetch, EVENTO_SESSAO_EXPIRADA, mensagemDeErro } from './lib/api'
import { descreverEvento, NOME_STATUS, tempoAtras } from './lib/formato'
import type { Evento, Status } from './lib/formato'

// Formato de uma pendência como a API devolve (só o que a tela usa)
type Pendencia = {
  id: number
  titulo: string
  status: Status
  prioridade: string
  setorDestino: { nome: string }
  espaco: { nome: string } | null
  responsavel: { nome: string } | null
  criadoPor: { nome: string }
  criadoEm: string
  atualizadoEm: string
}

function App() {
  // começa com o token que já estiver guardado (sobrevive ao F5)
  const [token, setToken] = useState(sessionStorage.getItem('token'))

  // o cliente HTTP avisa quando a API recusa o token: sem token -> volta para o login
  useEffect(() => {
    const aoExpirar = () => setToken(null)
    window.addEventListener(EVENTO_SESSAO_EXPIRADA, aoExpirar)
    return () => window.removeEventListener(EVENTO_SESSAO_EXPIRADA, aoExpirar)
  }, [])

  if (!token) {
    return <Login aoEntrar={setToken} />
  }
  function sair() {
    sessionStorage.removeItem('token') // esvazia a gaveta
    setToken(null) // avisa a tela: sem token -> volta para o login
  }

  return <Quadro aoSair={sair} />
}

// ---------- TELA DE LOGIN ----------
function Login({ aoEntrar }: { aoEntrar: (token: string) => void }) {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')

  async function entrar(evento: React.FormEvent) {
    evento.preventDefault()

    setErro('')
    try {
      const dados = await apiFetch<{ token: string }>('/auth/login', {
        method: 'POST',
        corpo: { email, senha },
      })
      sessionStorage.setItem('token', dados.token)
      aoEntrar(dados.token) // avisa o App: agora tem token -> mostra o quadro
    } catch (e) {
      setErro(mensagemDeErro(e))
    }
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
      {erro && <p role="alert" className="erro">{erro}</p>}
    </main>
  )
}

// ---------- QUADRO DE PENDÊNCIAS ----------
const INTERVALO_ATUALIZACAO = 30_000 // 30 segundos

function Quadro({ aoSair }: { aoSair: () => void }) {
  const [pendencias, setPendencias] = useState<Pendencia[]>([])
  const [carregando, setCarregando] = useState(true)
  // separados: recarregar a lista com sucesso não pode apagar o erro da ação
  const [erroLista, setErroLista] = useState('')
  const [erroAcao, setErroAcao] = useState('')
  // muda a cada ação -> faz o useEffect buscar a lista de novo
  const [recarregar, setRecarregar] = useState(0)
  // muda no "Tentar de novo" -> busca a lista E os setores outra vez
  const [tentativa, setTentativa] = useState(0)
  // relógio do "criada há...": anda a cada minuto, sem chamar a API
  const [agora, setAgora] = useState(() => Date.now())

  useEffect(() => {
    const relogio = setInterval(() => setAgora(Date.now()), 60_000)
    return () => clearInterval(relogio) // saiu do quadro: para o relógio
  }, [])

  // chama um PATCH da API (assumir ou mudar status) e atualiza o quadro
  async function agir(id: number, caminho: string, corpo?: object) {
    setErroAcao('')
    try {
      await apiFetch(`/pendencias/${id}/${caminho}`, { method: 'PATCH', corpo })
    } catch (e) {
      setErroAcao(mensagemDeErro(e))
    }
    setRecarregar((n) => n + 1) // busca a lista atualizada
  }

  // roda quando o quadro aparece na tela e a cada "recarregar"
  useEffect(() => {
    let descartada = false // vira true quando começa uma busca mais nova
    async function carregar() {
      try {
        const lista = await apiFetch<Pendencia[]>('/pendencias')
        if (descartada) return // resposta atrasada: não pode cobrir a mais nova
        setPendencias(lista)
        setErroLista('')
      } catch (e) {
        if (!descartada) setErroLista(mensagemDeErro(e))
      } finally {
        if (!descartada) setCarregando(false) // com ou sem erro, sai do "Carregando..."
      }
    }
    carregar()
    return () => { descartada = true }
  }, [recarregar, tentativa])

  // o quadro se atualiza sozinho, para mostrar o que os outros setores fizeram
  useEffect(() => {
    function atualizar() {
      if (document.hidden) return // ninguém está olhando: não gasta rede nem bateria
      if (erroLista) setTentativa((n) => n + 1) // estava sem conexão: busca os setores também
      else setRecarregar((n) => n + 1)
    }
    const relogio = setInterval(atualizar, INTERVALO_ATUALIZACAO)
    document.addEventListener('visibilitychange', atualizar) // voltou para a aba: busca na hora
    return () => {
      clearInterval(relogio)
      document.removeEventListener('visibilitychange', atualizar)
    }
  }, [erroLista])

  if (carregando) {
    return <p>Carregando pendências...</p>
  }

  return (
    <main>
      <header>
        <h1>Pendências abertas</h1>
        <button onClick={aoSair}>Sair</button>
      </header>
      {erroAcao && erroAcao !== erroLista && (
        <p role="alert" className="erro">{erroAcao}</p>
      )}
      {erroLista && (
        <div>
          <p role="alert" className="erro">{erroLista}</p>
          <button onClick={() => setTentativa((n) => n + 1)}>Tentar de novo</button>
        </div>
      )}
      {pendencias.length === 0 && !erroLista && <p>Nenhuma pendência. 🎉</p>}
      <NovaPendencia tentativa={tentativa} aoCriar={() => setRecarregar((n) => n + 1)} />
      <ul>
        {pendencias.map((p) => (
          <li key={p.id}>
            {p.espaco && <><strong className="local">{p.espaco.nome}</strong> · </>}
            <strong>{p.titulo}</strong> · {p.setorDestino.nome} · {NOME_STATUS[p.status]} · {p.prioridade}
            {p.responsavel ? ` · com ${p.responsavel.nome}` : ' · sem responsável'}
            {!p.responsavel && (
              <button onClick={() => agir(p.id, 'assumir')}>Assumir</button>
            )}
            <button onClick={() => agir(p.id, 'status', { status: 'concluida' })}>
              Concluir
            </button>
            <div>criada {tempoAtras(p.criadoEm, agora)} por {p.criadoPor.nome}</div>
            <Historico pendenciaId={p.id} atualizadoEm={p.atualizadoEm} />
          </li>
        ))}
      </ul>
    </main>
  )
}

// ---------- HISTÓRICO DE UMA PENDÊNCIA ----------
type HistoricoProps = { pendenciaId: number; atualizadoEm: string }

// o botão; a lista só existe (e só busca na API) enquanto estiver aberto
function Historico({ pendenciaId, atualizadoEm }: HistoricoProps) {
  const [aberto, setAberto] = useState(false)

  return (
    <div>
      <button aria-expanded={aberto} onClick={() => setAberto(!aberto)}>
        {aberto ? 'Fechar histórico' : 'Histórico'}
      </button>
      {aberto && <ListaEventos pendenciaId={pendenciaId} atualizadoEm={atualizadoEm} />}
    </div>
  )
}

function ListaEventos({ pendenciaId, atualizadoEm }: HistoricoProps) {
  const [eventos, setEventos] = useState<Evento[] | null>(null) // null = ainda não chegou
  const [erro, setErro] = useState('')
  const [tentativa, setTentativa] = useState(0)

  // atualizadoEm muda quando alguém assume ou muda o status -> busca os eventos novos
  useEffect(() => {
    async function carregar() {
      try {
        setEventos(await apiFetch<Evento[]>(`/pendencias/${pendenciaId}/historico`))
        setErro('')
      } catch (e) {
        setErro(mensagemDeErro(e))
      }
    }
    carregar()
  }, [pendenciaId, atualizadoEm, tentativa])

  if (erro) {
    return (
      <div>
        <p role="alert" className="erro">{erro}</p>
        <button onClick={() => setTentativa((n) => n + 1)}>Tentar de novo</button>
      </div>
    )
  }
  if (!eventos) {
    return <p>Carregando histórico...</p>
  }
  return (
    <ul className="historico">
      {eventos.map((e) => (
        <li key={e.id}>{descreverEvento(e)}</li>
      ))}
    </ul>
  )
}

// ---------- FORMULÁRIO: NOVA PENDÊNCIA ----------
type Setor = { id: number; nome: string }
type Espaco = { id: number; nome: string; tipo: 'quarto' | 'sala' | 'auditorio' | 'area_comum' }

// grupos do campo "Quarto / local", na ordem em que aparecem
const GRUPOS_ESPACO: { tipo: Espaco['tipo']; titulo: string }[] = [
  { tipo: 'quarto', titulo: 'Quartos' },
  { tipo: 'auditorio', titulo: 'Auditórios' },
  { tipo: 'sala', titulo: 'Salas' },
  { tipo: 'area_comum', titulo: 'Áreas comuns' },
]

function NovaPendencia({ tentativa, aoCriar }: { tentativa: number; aoCriar: () => void }) {
  const [setores, setSetores] = useState<Setor[]>([])
  const [titulo, setTitulo] = useState('')
  const [categoria, setCategoria] = useState('outro')
  const [prioridade, setPrioridade] = useState('normal')
  const [setorDestinoId, setSetorDestinoId] = useState('')
  const [espacos, setEspacos] = useState<Espaco[]>([])
  const [espacoId, setEspacoId] = useState('') // '' = sem local
  const [erro, setErro] = useState('')
  const [erroSetores, setErroSetores] = useState('')
  const [erroEspacos, setErroEspacos] = useState('')

  // busca os setores para preencher o <select> (de novo só se a pessoa tentar de novo)
  useEffect(() => {
    async function carregarSetores() {
      try {
        setSetores(await apiFetch<Setor[]>('/setores'))
        setErroSetores('')
      } catch (e) {
        setErroSetores(mensagemDeErro(e))
      }
    }
    carregarSetores()
  }, [tentativa])

  // separado dos setores: se os espaços falharem, ainda dá para criar sem local
  useEffect(() => {
    async function carregarEspacos() {
      try {
        setEspacos(await apiFetch<Espaco[]>('/espacos'))
        setErroEspacos('')
      } catch (e) {
        setErroEspacos(mensagemDeErro(e))
      }
    }
    carregarEspacos()
  }, [tentativa])

  async function criar(evento: React.FormEvent) {
    evento.preventDefault()

    setErro('')
    try {
      await apiFetch('/pendencias', {
        method: 'POST',
        corpo: {
          titulo,
          categoria,
          prioridade,
          setorDestinoId: Number(setorDestinoId), // o <select> devolve texto; a API quer número
          espacoId: espacoId ? Number(espacoId) : undefined, // undefined não vai no JSON
        },
      })
      setTitulo('') // limpa os campos para a próxima
      setEspacoId('') // senão a próxima sairia com o quarto desta
      aoCriar() // avisa o quadro para recarregar
    } catch (e) {
      setErro(mensagemDeErro(e))
    }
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

      <select aria-label="Quarto / local" value={espacoId}
        onChange={(e) => setEspacoId(e.target.value)}>
        <option value="">Quarto / local (opcional)</option>
        {GRUPOS_ESPACO.map((g) => {
          const doGrupo = espacos.filter((e) => e.tipo === g.tipo)
          return doGrupo.length > 0 && (
            <optgroup key={g.tipo} label={g.titulo}>
              {doGrupo.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
            </optgroup>
          )
        })}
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
      {/* o Set tira repetidas: sem internet, as três seriam a mesma mensagem */}
      {[...new Set([erroSetores, erroEspacos, erro])].filter(Boolean).map((m) => (
        <p key={m} role="alert" className="erro">{m}</p>
      ))}
    </form>
  )
}

export default App
