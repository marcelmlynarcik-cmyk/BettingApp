import { ticketSummary, predictionSummary } from '@/lib/dashboard-rows'
import { createAdminClient } from '@/lib/supabase/admin'
import { TicketsPageClient } from './client'
import type { Ticket as TicketType, Prediction, User, Sport, League } from '@/lib/types'
import { buildLeagueUsageCounts } from '@/lib/league-popularity'
import {
  buildProbabilityIndex,
  estimatePredictionProbability,
  estimateTicketProbability,
  type ClosedPredictionRecord,
} from '@/lib/ticket-probability'

export const dynamic = 'force-dynamic'

const PAGE_SIZE = 10

async function getTickets(page: number, status: string) {
  const supabase = createAdminClient()
  
  const query = supabase
      .from('tickets')
      .select(`
        *,
        predictions (
          *,
          user:users (*),
          sport:sports (*),
          league:leagues (*)
        )
      `)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
  if (status !== 'all') query.eq('status', status)
  const start = (page - 1) * PAGE_SIZE
  return query.range(start, start + PAGE_SIZE - 1).throwOnError()
}

function estimateTickets(tickets: unknown[], statsIndex: ReturnType<typeof buildProbabilityIndex>) {
  const typedTickets = ((tickets || []) as (TicketType & {
    predictions: (Prediction & { user?: User; sport?: Sport; league?: League })[]
  })[])

  return typedTickets.map((ticket) => {
    const predictions = (ticket.predictions || []).map((prediction) => {
      const estimate = estimatePredictionProbability(
        {
          user_id: prediction.user_id,
          sport_id: prediction.sport_id,
          league_id: prediction.league_id,
          odds: Number(prediction.odds),
        },
        statsIndex,
      )

      return {
        ...prediction,
        estimated_win_probability: estimate?.probability ?? null,
        probability_sample_size: estimate?.sampleSize ?? null,
        probability_source: estimate?.sourceLabel ?? null,
      }
    })

    const ticketProbability = estimateTicketProbability(
      predictions.map((prediction: Prediction) => ({
        user_id: prediction.user_id,
        sport_id: prediction.sport_id,
        league_id: prediction.league_id,
        odds: Number(prediction.odds),
        result: prediction.result,
      })),
      statsIndex,
    )

    return {
      ...ticket,
      predictions,
      estimated_win_probability: ticketProbability,
    }
  })
}

async function getUsers() {
  const supabase = createAdminClient()
  const { data: users } = await supabase.from('users').select('*')
  return users || []
}

async function getSports() {
  const supabase = createAdminClient()
  const { data: sports } = await supabase.from('sports').select('*').order('name', { ascending: true })
  return sports || []
}

async function getLeagues() {
  const supabase = createAdminClient()
  const { data: leagues } = await supabase.from('leagues').select('*').order('name', { ascending: true })
  return leagues || []
}

export default async function TicketsPage({ searchParams }: {
  searchParams: Promise<{ page?: string; status?: string }>
}) {
  const params = await searchParams
  const status = ['pending', 'win', 'loss'].find(value => value === params.status) ?? 'all'
  const requested = Math.max(1, Math.min(1000000, Math.floor(Number(params.page)) || 1))
  const [detail, users, sports, leagues, predictions, summary, cashflow] = await Promise.all([
    getTickets(requested, status),
    getUsers(),
    getSports(),
    getLeagues(),
    predictionSummary(),
    ticketSummary(),
    createAdminClient().from('finance_transactions').select('amount').in('type', ['deposit', 'withdraw']).throwOnError(),
  ])
  const stats = {
    total: summary.length,
    pending: summary.filter(t => t.status === 'pending').length,
    won: summary.filter(t => t.status === 'win').length,
    lost: summary.filter(t => t.status === 'loss').length,
  }
  const count = status === 'all' ? stats.total : summary.filter(t => t.status === status).length
  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE))
  const page = Math.min(requested, totalPages)
  const rows = page === requested ? detail.data : (await getTickets(page, status)).data
  const statsMap = buildProbabilityIndex(predictions.filter(p => p.result === 'OK' || p.result === 'NOK') as ClosedPredictionRecord[])
  const tickets = estimateTickets(rows, statsMap)
  const leagueUsageCounts = buildLeagueUsageCounts(predictions)
  const currentBankroll = summary.reduce((sum, t) => sum + Number(t.payout || 0) - Number(t.stake || 0), 0)
    + cashflow.data.reduce((sum, tx) => sum + Number(tx.amount || 0), 0)

  return (
    <TicketsPageClient
      stats={stats}
      statsMap={statsMap}
      currentPage={page}
      totalPages={totalPages}
      statusFilter={status}
      tickets={tickets}
      users={users}
      sports={sports}
      leagues={leagues}
      leagueUsageCounts={leagueUsageCounts}
      currentBankroll={currentBankroll}
    />
  )
}
