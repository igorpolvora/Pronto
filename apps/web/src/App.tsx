import { useState } from 'react'

function App() {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')

   async function entrar(evento: React.FormEvent) {
    evento.preventDefault()

    const resposta = await fetch('http://localhost:3333/auth/login', {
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
    console.log('Token salvo!')
  }

  return (
    <main>
      <h1>Pronto</h1>
      <form onSubmit={entrar}>
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <input
          type="password"
          placeholder="Senha"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
        />
        <button type="submit">Entrar</button>
      </form>
      <p>Você digitou: {email}</p>
    </main>
  )
}

export default App
