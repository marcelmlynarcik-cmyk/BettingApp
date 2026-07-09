import { createAdminClient } from '@/lib/supabase/admin'
import { TicketsPageClient } from './client'
import type { LeagueUsageCount, Ticket as TicketType, Prediction, User, Sport, League } from '@/lib/types'
import { buildLeagueUsageCounts } from '@/lib/league-popularity'
import {
  buildProbabilityIndex,
  estimatePredictionProbability,
  estimateTicketProbability,
  type ClosedPredictionRecord,
} from '@/lib/ticket-probability'

export const dynamic = 'force-dynamic'

async function getTickets() {
  const supabase = createAdminClient()
  
  const [{ data: tickets }, { data: closedPredictions }] = await Promise.all([
    supabase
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
      .order('created_at', { ascending: false }),
    supabase
      .from('predictions')
      .select('user_id, sport_id, league_id, odds, result')
      .in('result', ['OK', 'NOK']),
  ])

  const statsIndex = buildProbabilityIndex((closedPredictions || []) as ClosedPredictionRecord[])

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

async function getLeagueUsageCounts(): Promise<LeagueUsageCount[]> {
  const supabase = createAdminClient()
  const { data: predictions } = await supabase.from('predictions').select('sport_id, league_id')
  return buildLeagueUsageCounts(predictions || [])
}

async function getCurrentBankroll() {
  const supabase = createAdminClient()

  const [{ data: allTickets }, { data: cashflow }] = await Promise.all([
    supabase.from('tickets').select('stake, payout'),
    supabase.from('finance_transactions').select('amount').in('type', ['deposit', 'withdraw']),
  ])

  const totalPayouts = (allTickets || []).reduce((sum, ticket) => sum + Number(ticket.payout || 0), 0)
  const totalStakes = (allTickets || []).reduce((sum, ticket) => sum + Number(ticket.stake || 0), 0)
  const totalCashflow = (cashflow || []).reduce((sum, tx) => sum + Number(tx.amount || 0), 0)

  return totalPayouts + totalCashflow - totalStakes
}

export default async function TicketsPage() {
  const [tickets, users, sports, leagues, leagueUsageCounts, currentBankroll] = await Promise.all([
    getTickets(),
    getUsers(),
    getSports(),
    getLeagues(),
    getLeagueUsageCounts(),
    getCurrentBankroll(),
  ])

  return (
    <TicketsPageClient
      tickets={tickets}
      users={users}
      sports={sports}
      leagues={leagues}
      leagueUsageCounts={leagueUsageCounts}
      currentBankroll={currentBankroll}
    />
  )
}
