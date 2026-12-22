type Ticket = { id: string; date: string; stake: number | string | null }
type Leg = {
  ticket_id: string | null; user_id: string; odds: number | string | null
  result: string | null; tip_date: string | null; created_at?: string | null
}

export function group<T>(items: T[], key: (item: T) => string) {
  const groups = new Map<string, T[]>()
  for (const item of items) {
    const k = key(item)
    if (!groups.has(k)) groups.set(k, [])
    groups.get(k)!.push(item)
  }
  return groups
}

export function scoredTips<T extends Leg>(tickets: Ticket[], legs: T[]) {
  const byId = new Map(tickets.map(t => [t.id, t]))
  const counts = group(legs, p => p.ticket_id || '')
  return legs.flatMap(p => {
    const result = p.result?.trim().toUpperCase()
    if (result !== 'OK' && result !== 'NOK') return []
    const id = p.ticket_id || ''
    const t = byId.get(id)
    const date = p.tip_date || t?.date || p.created_at || ''
    return [{ ...p, date, month: date.slice(0, 7), hit: result === 'OK',
      price: Number(String(p.odds).replace(',', '.')), share: Number(t?.stake || 0) / counts.get(id)!.length }]
  })
}

type Score = { hit: boolean; price: number; share: number }
export function metrics(rows: Score[]) {
  const stake = rows.reduce((v, p) => v + p.share, 0)
  const paid = rows.reduce((v, p) => v + (p.hit ? p.price * p.share : 0), 0)
  const okTips = rows.filter(p => p.hit).length
  return { okTips, count: rows.length, rate: okTips * 100 / rows.length,
    yield: stake ? Number(((paid - stake) * 100 / stake).toFixed(10)) : 0,
    avgOdds: Number((rows.reduce((v, p) => v + p.price, 0) / rows.length).toFixed(10)) }
}

type Standing = Pick<ReturnType<typeof metrics>, 'okTips' | 'yield' | 'avgOdds'>
export function compare(a: Standing, b: Standing) {
  return b.okTips - a.okTips || b.yield - a.yield || b.avgOdds - a.avgOdds
}

export function standings<T extends Score & { user_id: string }>(tips: T[]) {
  const entries = Array.from(group(tips, p => p.user_id), ([id, rows]) => ({ id, rows, ...metrics(rows) }))
    .sort((a, b) => compare(a, b) || a.id.localeCompare(b.id))
  return entries.map(item => ({ ...item, rank: entries.findIndex(e => !compare(e, item)) + 1 }))
}
