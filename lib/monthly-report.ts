import { group, metrics, scoredTips, standings } from './monthly-ranking'
import { getAppOrigin } from './app-url'
import { createAdminClient } from '@/lib/supabase/admin'
import { sendSmtpMail } from '@/lib/smtp-mailer'

type TicketRecord = {
  id: string
  date: string
  stake: number | string | null
  combined_odds: number | string | null
  payout: number | string | null
  possible_win: number | string | null
  status: 'win' | 'loss' | 'pending'
  description: string | null
  created_at?: string | null
}

type PredictionRecord = {
  id: string
  ticket_id: string | null
  user_id: string
  odds: number | string | null
  result: string | null
  profit: number | string | null
  tip_date: string | null
  created_at?: string | null
  user?: { name?: string | null } | { name?: string | null }[] | null
  sport?: { name?: string | null } | { name?: string | null }[] | null
  league?: { name?: string | null } | { name?: string | null }[] | null
}

const REPORT_RECIPIENTS = [
  'marcel.mlynarcik@gmail.com',
  'peto1610@gmail.com',
  'm.repka@seznam.cz',
]

function htmlEscape(value: unknown) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

function relationName(value: PredictionRecord['user'] | PredictionRecord['sport'] | PredictionRecord['league']) {
  if (!value) return null
  if (Array.isArray(value)) return value[0]?.name || null
  return value.name || null
}

async function fetchAll<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; count?: number | null; error: { message?: string } | null }>,
) {
  const pageSize = 1000
  let from = 0
  const all: T[] = []

  while (true) {
    const { data, count, error } = await fetchPage(from, from + pageSize - 1)
    if (error) throw new Error(error.message || 'Nepodarilo sa načítať dáta')
    all.push(...(data || []))
    if (!data || data.length < pageSize) {
      if (count != null && count !== all.length) throw Error('Neúplná odpoveď databázy')
      break
    }
    from += pageSize
  }

  return all
}

export async function buildMonthlyReportData(monthKey?: string) {
  const supabase = createAdminClient()
  const [tickets, predictions] = await Promise.all([
    fetchAll<TicketRecord>((from, to) =>
      supabase
        .from('tickets')
        .select('id, date, stake, combined_odds, payout, possible_win, status, description, created_at', { count: 'exact' })
        .order('id').range(from, to),
    ),
    fetchAll<PredictionRecord>((from, to) =>
      supabase
        .from('predictions')
        .select('id, ticket_id, user_id, odds, result, profit, tip_date, created_at, user:users(name), sport:sports(name), league:leagues(name)', { count: 'exact' })
        .order('id').range(from, to),
    ),
  ])

  return analyse(monthKey ?? lastClosedMonth(), tickets, predictions)
}

function shift(key: string, delta: number) {
  const [year, month] = key.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1 + delta, 1)).toISOString().slice(0, 7)
}

export function lastClosedMonth(now = new Date()) {
  const local = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Bratislava' }).format(now)
  return shift(local.slice(0, 7), -1)
}

const label = (key: string) => new Date(key + '-01T12:00Z').toLocaleDateString('sk-SK', { month: 'long', year: 'numeric' })
const num = (n: number, digits = 2) => n.toLocaleString('sk-SK', { minimumFractionDigits: digits, maximumFractionDigits: digits })
const money = (n: number) => num(n) + ' Kč'
const pct = (n: number) => num(n) + ' %'
const cents = (n: unknown) => Math.round(Number(n) * 100)
const escape = htmlEscape

function totals(rows: TicketRecord[]) {
  const closed = rows.filter(t => t.status !== 'pending')
  const stake = closed.reduce((a,t) => a + cents(t.stake), 0)
  const paid = closed.reduce((a,t) => a + cents(t.payout), 0)
  const wins = closed.filter(t => t.status === 'win').length
  return { stake: stake / 100, paid: paid / 100, net: (paid - stake) / 100,
    roi: stake ? 100 * (paid - stake) / stake : 0, wins, count: closed.length, open: rows.length - closed.length }
}

function streak(flags: boolean[], value: boolean) {
  let run = 0, longest = 0
  for (const flag of flags) {
    run = flag === value ? run + 1 : 0
    longest = Math.max(run, longest)
  }
  return longest
}

type Tip = ReturnType<typeof scoredTips<PredictionRecord>>[number]
const sport = (p: Tip) => relationName(p.sport) || 'Neznámy šport'
const league = (p: Tip) => relationName(p.league) || 'Neznáma liga'
const band = (p: Tip) => p.price < 1.5 ? 'Pod 1,50' : p.price < 2 ? '1,50 – 1,99' : p.price < 3 ? '2,00 – 2,99' : p.price < 5 ? '3,00 – 4,99' : '5,00 a viac'
function segments(rows: Tip[], key: (p: Tip) => string) {
  return Array.from(group(rows, key), ([name, tips]) => ({ name, ...metrics(tips) }))
    .sort((a,b) => b.count - a.count || a.name.localeCompare(b.name, 'sk'))
}

export function analyse(key: string, tickets: TicketRecord[], predictions: PredictionRecord[]) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(key) || key > lastClosedMonth()) throw Error('Neplatný alebo neukončený mesiac')
  const byId = new Map(tickets.map(t => [t.id,t]))
  if (byId.size !== tickets.length || new Set(predictions.map(p => p.id)).size !== predictions.length) throw Error('Duplicitné záznamy')
  const chron = (id: string | null) => byId.get(id || '')?.created_at || ''
  const legs = group(predictions, p => p.ticket_id || '')
  const ordered = tickets.slice().sort((a,b) => a.date.localeCompare(b.date) || chron(a.id).localeCompare(chron(b.id)) || a.id.localeCompare(b.id))
  const history = ordered.filter(t => t.date.slice(0,7) <= key)
  const months = group(history, t => t.date.slice(0,7))
  const rows = months.get(key) || []
  const closed = rows.filter(t => t.status !== 'pending')
  const current = totals(rows)
  const trend = Array.from({length:6}, (_, i) => {
    const month = shift(key, i - 5)
    return { month, ...totals(months.get(month) || []) }
  })
  const previous = trend[4]
  const scored = scoredTips(tickets, predictions).sort((a,b) => a.date.localeCompare(b.date) || chron(a.ticket_id).localeCompare(chron(b.ticket_id)) || a.id.localeCompare(b.id))
  const tips = scored.filter(p => p.month === key)
  const ranking = standings(tips).map(r => ({ ...r, name: relationName(r.rows[0].user) || 'Neznámy tipér' }))
  const last = ranking[ranking.length - 1]
  const breakfastLoser = last && ranking.length > 1 && ranking.filter(r => r.rank === last.rank).length === 1 ? last : null
  const misses = (id: string) => (legs.get(id) || []).filter(p => p.result?.toUpperCase() === 'NOK').length
  const breakdown = Array.from(group(closed, t => {
    const n = legs.get(t.id)?.length || 0
    return `${n - misses(t.id)} z ${n}`
  }), ([name, items]) => ({name, ...totals(items)})).sort((a,b) => b.name.localeCompare(a.name))
  const issues: string[] = []
  const orderedByRules = ranking.every((entry, i) => {
    const above = ranking[i - 1]
    if (!above) return entry.rank === 1
    if (above.okTips !== entry.okTips) return above.okTips > entry.okTips
    if (above.yield !== entry.yield) return above.yield > entry.yield
    return above.avgOdds >= entry.avgOdds
  })
  if (!orderedByRules || (breakfastLoser && breakfastLoser.rank !== ranking.length)) issues.push('Neplatné poradie')
  if (tips.some(p => !Number.isFinite(p.price) || !Number.isFinite(p.share) || p.share <= 0)) issues.push('Neplatné kurzy alebo vklady')
  if (!closed.length || !ranking.length) issues.push('Chýbajú uzavreté tikety alebo tipy')
  if (current.open || predictions.some(p => p.tip_date?.startsWith(key) && !['OK','NOK'].includes(p.result?.toUpperCase() || ''))) issues.push('Nevyhodnotené výsledky')
  if (closed.some(t => {
    const parts = legs.get(t.id) || []
    return parts.length !== 3 || parts.some(p => !['OK','NOK'].includes(p.result?.toUpperCase() || '') || !(Number(p.odds) >= 1))
      || !(Number(t.stake) > 0) || !['win','loss'].includes(t.status)
      || (t.status === 'win') !== (misses(t.id) === 0)
      || (t.status === 'win' ? !(Number(t.payout) > 0) : Number(t.payout) !== 0)
  })) issues.push('Nesúlad tiketu a jeho tipov')
  if (tips.some(p => !byId.has(p.ticket_id || '') || !relationName(p.user) || !(p.price >= 1)) ||
      ranking.some(r => !Number.isFinite(r.yield + r.avgOdds) || r.okTips !== r.rows.filter(p => p.hit).length) ||
      ranking.reduce((a,r) => a + r.count,0) !== tips.length) issues.push('Neúplný rebríček')
  if (!Number.isFinite(current.roi) || breakdown.reduce((v,r) => v + cents(r.net),0) !== cents(current.net)
      || cents(current.paid) - cents(current.stake) !== cents(current.net)) issues.push('Nesúlad financií')
  return { monthKey:key, monthLabel:label(key), current, previous, trend, ranking, breakfastLoser,
    breakdown, tips, closed, scored, months, misses, issues, history }
}
type Report = ReturnType<typeof analyse>

const heading = (title: string) => `<h2 style="margin:24px 0 8px;font-size:19px;color:#112e43">${escape(title)}</h2>`
const note = (s:string) => `<p style="font-size:13px;color:#506376;margin:10px 0">${escape(s)}</p>`
function table(headers:string[], rows:string[][]) {
  const row = (cells:string[], tag:string) => '<tr>' + cells.map((v,i) =>
    `<${tag} style="padding:9px 2px;border-bottom:1px solid #dfe7ed;text-align:${i?'right':'left'};overflow-wrap:anywhere;vertical-align:top">${escape(v)}</${tag}>`).join('') + '</tr>'
  return `<table width="100%" style="border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums"><thead style="color:#536477">${row(headers,'th')}</thead><tbody>${rows.map(r=>row(r,'td')).join('')}</tbody></table>`
}
const signed = (n:number) => (n>0?'+':'') + money(n)
const insight = (d:Report) => {
  const { current:c, previous:p, closed, tips } = d
  const lines = []
  if (p.count && c.count) lines.push(`Oproti predošlému mesiacu sa výsledok zmenil o ${signed(c.net-p.net)} a ROI o ${num(c.roi-p.roi)} percentuálneho bodu.`)
  if (tips.length && c.count) lines.push(`Úspešnosť tipov bola ${pct(metrics(tips).rate)}. Vyhralo ${pct(c.wins*100/c.count)} uzavretých tiketov.`)
  const losses = closed.filter(t=>t.status==='loss')
  const near = losses.filter(t=>d.misses(t.id)===1)
  if (near.length) lines.push(`Jeden nesprávny tip rozhodoval pri ${near.length} z ${losses.length} prehratých tiketov. Vklady na nich spolu dosiahli ${money(totals(near).stake)}.`)
  return lines
}

function reason(a: Report['ranking'][number], b: Report['ranking'][number]) {
  if (a.okTips !== b.okTips) return 'počet správnych tipov'
  if (a.yield !== b.yield) return 'výnos pri rovnakom počte správnych tipov'
  if (a.avgOdds !== b.avgOdds) return 'priemerný kurz pri zhode počtu tipov a výnosu'
  return 'úplná zhoda'
}

function summary(d:Report) {
  const {current:c,previous:p,ranking:r,trend,breakfastLoser:last} = d
  const prev = standings(d.scored.filter(t=>t.month===trend[4].month))
  const max = Math.max(1,...trend.map(m=>Math.abs(m.net)))
  const bars = trend.map(m=>`<tr><td>${m.month.slice(5)}/${m.month.slice(2,4)}</td><td width="43%" style="padding:6px"><div style="width:${Math.round(Math.abs(m.net)*100/max)}%;height:9px;border-radius:4px;background:${m.net<0?'#b64651':'#078568'}"></div></td><td align="right">${m.count?signed(m.net):'—'}</td></tr>`).join('')
  return `<div style="background:#112e43;padding:22px 16px;border-radius:14px;color:#fff">
  <b style="color:#94ead5;font-size:13px;letter-spacing:1px">BETTINGAPP &nbsp; / &nbsp; ${d.monthLabel.toUpperCase()}</b>
  <div style="margin-top:16px;font-size:14px">Čistý výsledok tímu</div>
  <strong style="font-size:29px">${c.count?signed(c.net):'Bez výsledku'}</strong>
  <div>ROI ${c.count?pct(c.roi):'—'} · Výhry ${c.wins} z ${c.count}</div></div>
  ${table(['V Kč','Predošlý mesiac','Tento mesiac'],[['Vklady',p.count?num(p.stake):'—',num(c.stake)],['Výplaty',p.count?num(p.paid):'—',num(c.paid)],['Výsledok',p.count?num(p.net):'—',num(c.net)]])}
  ${note(`Výhry ${c.wins} · Prehry ${c.count-c.wins} · Otvorené ${c.open}. Do ROI vstupujú iba uzavreté tikety.`)}
  ${heading('Vývoj za šesť mesiacov')}<table width="100%" style="font-size:13px">${bars}</table>
  ${heading('Poradie tipérov')}
  ${table(['Tipér','OK / NOK','Výnos','Ø kurz'],r.map(t=>{
    const old=prev.find(x=>x.id===t.id)
    const delta=old?old.rank-t.rank:0
    return [`${t.rank}. ${t.name}${delta?(delta>0?' ↑':' ↓')+Math.abs(delta):''}`,`${t.okTips} / ${t.count-t.okTips}`,pct(t.yield),num(t.avgOdds)]
  }))}
  ${note('Rozhodujú správne tipy, potom vyšší výnos a vyšší priemerný kurz. Šípky ukazujú zmenu poradia. Výnos tipéra simuluje samostatné stávky s rovnakým podielom vkladu na každý tip.')}
  ${r.length?`<div style="padding:14px;background:#fff5d8;color:#70490b;border-radius:12px"><b>Prvé miesto · ${escape(r.filter(t=>t.rank===1).map(t=>t.name).join(' / '))}</b>${r.length>1?note(reason(r[0],r[1])):''}
  <b>Raňajky · ${escape(last?.name || 'bez jednoznačného poradia')}</b>${r.length>1?note(reason(r[r.length-1],r[r.length-2])):''}</div>`:''}
  ${heading('Bilancia tiketov')}
  ${table(['Správne tipy','Tikety','Podiel','Výsledok'],d.breakdown.map(b=>[b.name,String(b.count),pct(b.count*100/c.count),signed(b.net)]))}
  ${heading('Čo ukazujú čísla')}${insight(d).map(s=>`<p style="margin:10px 0">${escape(s)}</p>`).join('')}`
}

function segmentTable(title:string, rows:ReturnType<typeof segments>) {
  if (!rows.length) return ''
  return heading(title)+table(['Skupina','OK / spolu','Úspech','Ø kurz','Výnos'],rows.map(s=>[
    s.name+(s.count<10?' *':''),`${s.okTips} / ${s.count}`,pct(s.rate),num(s.avgOdds),pct(s.yield)]))
}

function details(d:Report) {
  const {tips,closed,ranking,scored,trend}=d
  const panel = (title:string, body:string) => `<details style="padding:14px 0;border-bottom:1px solid #dbe4ec"><summary style="cursor:pointer;font-weight:700;color:#143e57">${escape(title)}</summary>${body}</details>`
  const categories = (rows: Tip[]) => segmentTable('Športy',segments(rows,sport))+segmentTable('Ligy',segments(rows,league))+segmentTable('Kurzy',segments(rows,band))
  const cards = ranking.map(r=>{
    const form = trend.slice(-3).map(m=>{
      const sample = scored.filter(t=>t.month===m.month && t.user_id===r.id)
      return [label(m.month),sample.length?pct(metrics(sample).rate):'—',sample.length?pct(metrics(sample).yield):'—']
    })
    const best = Math.max(0,...r.rows.filter(t=>t.hit).map(t=>t.price))
    const flags = r.rows.map(t=>t.hit)
    const solo = r.rows.filter(t=>!t.hit && d.misses(t.ticket_id || '')===1).length
    const sports = segments(r.rows,sport).filter(s=>s.count>=10).sort((a,b)=>b.yield-a.yield)
    const leagues = segments(r.rows,league).filter(s=>s.count>=10).sort((a,b)=>b.yield-a.yield)
    return panel(`${r.rank}. ${r.name} · úspešnosť ${pct(r.rate)}`,
      table(['Forma','Úspešnosť','Výnos'],form)
      +note(`Najvyšší trafený kurz ${best?num(best):'—'}. Najdlhšie série úspechov a neúspechov ${streak(flags,true)} / ${streak(flags,false)}. Počet tiketov s jedinou chybou tohto tipéra bol ${solo}.`)
      +(sports.length>1?note(`Podľa výnosu bol najlepší šport ${sports[0].name} a najslabší ${sports[sports.length-1].name}.`):'')
      +(leagues.length>1?note(`Najvyšší výnos medzi hodnotenými ligami dosiahla ${leagues[0].name}.`):'')
      +categories(r.rows))
  }).join('')
  const wins = closed.filter(t=>t.status==='win')
  const flags=closed.map(t=>t.status==='win')
  const top = Math.max(0,...wins.map(t=>Number(t.payout)))
  const odds = Math.max(0,...wins.map(t=>Number(t.combined_odds)))
  const prior = Array.from(d.months,([key,rows])=>({key,...totals(rows)})).filter(m=>m.key<d.monthKey && m.count)
  const avg = prior.reduce((v,m)=>v+m.net,0)/(prior.length||1)
  const record = prior.length && d.current.count && d.current.net>Math.max(...prior.map(m=>m.net))
  return heading('Podrobnosti podľa tipéra') + note('Rozbaľte meno alebo kategóriu. Hviezdička označuje menej ako 10 vyhodnotených tipov. Takéto skupiny nehodnotíme.') + cards
    +panel('Tím podľa športu, ligy a kurzu',categories(tips))
    +heading('Mesačné maximá a série')
    +table(['Ukazovateľ','Hodnota'],[['Najvyššia výplata',top?money(top):'—'],['Najvyšší výherný kurz tiketu',odds?num(odds):'—'],['Séria výhier',String(streak(flags,true))],['Séria prehier',String(streak(flags,false))]])
    +(prior.length?note(`Priemerný výsledok za predchádzajúce aktívne mesiace bol ${signed(avg)}. Rozdiel ${signed(d.current.net-avg)}.${record?' Nový rekord mesačného výsledku.':''}`):'')
}

export function reportBody(d: Report) {
  return (d.issues.length ? note('Kontrola údajov: '+d.issues.join(', ')) : '') + summary(d) + details(d)
}

const reportUrl = (d:Report) => getAppOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL ? 'https://'+process.env.VERCEL_PROJECT_PRODUCTION_URL : 'https://betting-app-flax.vercel.app') + '/reports/' + d.monthKey

export function renderMonthlyReportHtml(d:Report) {
  return `<!doctype html><html lang="sk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>BettingApp · ${d.monthLabel}</title></head>
<body style="margin:0;background:#edf2f6;font:15px/1.5 Arial,sans-serif;color:#142e40">
<div style="max-width:580px;margin:auto;background:white;padding:16px">
${summary(d)}
<a href="${escape(reportUrl(d))}" style="display:block;text-align:center;padding:15px;background:#096953;color:white;font-weight:bold;text-decoration:none;border-radius:10px">Otvoriť podrobný report</a>
${note('Po prihlásení nájdete v aplikácii individuálne štatistiky, ligy, športy a rekordy.')}
</div></body></html>`.replace(/></g, '>\r\n<')
}

export function validateDelivery(d: Report) {
  if (d.issues.length) throw Error(d.issues.join(', '))
  if (!reportUrl(d).startsWith('https://')) throw Error('Chýba adresa aplikácie')
  if (d.monthKey !== lastClosedMonth()) throw Error('Odoslať možno len posledný uzavretý mesiac')
}

export async function sendMonthlyReport(data:Report) {
  validateDelivery(data)
  const html = renderMonthlyReportHtml(data)
  const subject = `BettingApp · Mesačná analytika · ${data.monthLabel}`
  const text = [subject,signed(data.current.net)+' · ROI '+pct(data.current.roi),
    ...data.ranking.map(r=>`${r.rank}. ${r.name} — ${r.okTips} OK, výnos ${pct(r.yield)}`),
    'Raňajky · '+(data.breakfastLoser?.name || 'bez rozhodnutia'), ...insight(data),reportUrl(data)].join('\n')
  await sendSmtpMail({ to: REPORT_RECIPIENTS, subject, html, text })
  return { data, recipients: REPORT_RECIPIENTS }
}

export function monthlyReportRecipients() {
  return REPORT_RECIPIENTS
}
