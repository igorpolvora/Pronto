// Transforma os dados da API em texto para a tela

export type Status = 'aberta' | 'em_andamento' | 'concluida'

export type Evento = {
  id: number
  acao: 'criou' | 'assumiu' | 'mudou_status' | 'comentou'
  statusAnterior: Status | null
  statusNovo: Status | null
  comentario: string | null
  criadoEm: string // a API manda em UTC, ex.: 2026-12-19T06:03:00.000Z
  funcionario: { nome: string }
}

export const NOME_STATUS: Record<Status, string> = {
  aberta: 'aberta',
  em_andamento: 'em andamento',
  concluida: 'concluída',
}

const NOME_ACAO: Record<Evento['acao'], string> = {
  criou: 'criou',
  assumiu: 'assumiu',
  mudou_status: 'mudou o status',
  comentou: 'comentou',
}

// fuso fixo: o horário é o do hotel, mesmo se o aparelho estiver com o fuso errado
const dia = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit',
})
const hora = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit',
})

// "19/12 03:03"
export function dataHora(iso: string): string {
  const data = new Date(iso)
  return `${dia.format(data)} ${hora.format(data)}`
}

// "há 2 h" (agora em milissegundos, como o Date.now())
export function tempoAtras(iso: string, agora: number): string {
  const minutos = Math.floor((agora - new Date(iso).getTime()) / 60_000)
  if (minutos < 1) return 'agora mesmo'
  if (minutos < 60) return `há ${minutos} min`
  const horas = Math.floor(minutos / 60)
  if (horas < 24) return `há ${horas} h`
  const dias = Math.floor(horas / 24)
  return dias === 1 ? 'há 1 dia' : `há ${dias} dias`
}

// "19/12 03:04 — Recepcionista Noite assumiu (aberta → em andamento)"
export function descreverEvento(e: Evento): string {
  const status = [e.statusAnterior, e.statusNovo]
    .filter((s) => s !== null)
    .map((s) => NOME_STATUS[s])
    .join(' → ')
  const frase = `${dataHora(e.criadoEm)} — ${e.funcionario.nome} ${NOME_ACAO[e.acao]}`
  return frase + (status && ` (${status})`) + (e.comentario ? `: ${e.comentario}` : '')
}
