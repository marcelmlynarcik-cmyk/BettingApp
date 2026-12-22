import { createAdminClient } from './supabase/admin'

// Supabase caps individual responses. Read remaining ranges in a stable order.
async function readRows<T>(read: (start: number) => PromiseLike<{
  data: T[] | null
  count: number | null
  error: unknown
}>) {
  const first = await read(0)
  if (first.error) throw first.error
  const rows = first.data ?? []
  const size = rows.length
  if (!size) return rows
  const remaining = Math.ceil((first.count ?? size) / size) - 1
  const pages = await Promise.all(Array.from({ length: remaining }, (_, i) => read((i + 1) * size)))
  for (const page of pages) {
    if (page.error) throw page.error
    rows.push(...(page.data ?? []))
  }
  return rows
}

export function ticketSummary() {
  const db = createAdminClient()
  return readRows(start => db.from('tickets')
    .select('id,date,stake,payout,possible_win,status', start ? {} : { count: 'exact' })
    .order('id').range(start, start + 999))
}

export function predictionSummary() {
  const db = createAdminClient()
  return readRows(start => db.from('predictions')
    .select('ticket_id,user_id,sport_id,league_id,odds,result,tip_date', start ? {} : { count: 'exact' })
    .order('id').range(start, start + 999))
}
