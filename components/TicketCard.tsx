'use client'

import { useState } from 'react'
import Link from 'next/link'
import { format } from 'date-fns'
import { cn } from '@/lib/utils'
import type { Ticket } from '@/lib/types'
import { LeagueLogo } from '@/components/league-logo'
import { CheckCircle2, ChevronDown, ChevronUp, Clock, ExternalLink, XCircle } from 'lucide-react'

interface TicketCardProps {
  ticket: Ticket
  expandable?: boolean
  showRelativeDate?: boolean
}

function relativeDateLabel(dateValue: string) {
  const target = new Date(dateValue)
  const today = new Date()
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const startOfTarget = new Date(target.getFullYear(), target.getMonth(), target.getDate())
  const dayDiff = Math.round((startOfToday.getTime() - startOfTarget.getTime()) / 86400000)

  if (dayDiff === 0) return 'dnes'
  if (dayDiff === 1) return 'včera'
  if (dayDiff > 1) return `pred ${dayDiff} dňami`
  return `o ${Math.abs(dayDiff)} dní`
}

export function TicketCard({ ticket, expandable = false, showRelativeDate = false }: TicketCardProps) {
  const pendingAmount = Number(ticket.possible_win || 0)
  const [isExpanded, setIsExpanded] = useState(false)
  const predictions = ticket.predictions || []
  const predictionSegments = Array.from({ length: 3 }, (_, index) => predictions[index]?.result || 'Pending')

  const getStatusIcon = (status: Ticket['status']) => {
    switch (status) {
      case 'win':
        return <CheckCircle2 className="h-5 w-5 text-emerald-600" />
      case 'loss':
        return <XCircle className="h-5 w-5 text-rose-600" />
      case 'pending':
        return <Clock className="h-5 w-5 text-amber-600" />
    }
  }

  const getStatusLabel = (status: Ticket['status']) => {
    switch (status) {
      case 'win':
        return 'Výhra'
      case 'loss':
        return 'Prehra'
      case 'pending':
        return 'Čaká sa'
    }
  }

  const getSegmentClassName = (result: 'OK' | 'NOK' | 'Pending') => {
    switch (result) {
      case 'OK':
        return 'border-emerald-500/30 bg-gradient-to-r from-emerald-400 to-emerald-500 shadow-[0_0_18px_rgba(16,185,129,0.45)]'
      case 'NOK':
        return 'border-rose-500/30 bg-gradient-to-r from-rose-400 to-rose-500 shadow-[0_0_18px_rgba(244,63,94,0.45)]'
      case 'Pending':
        return 'border-amber-500/30 bg-gradient-to-r from-amber-400 to-amber-500 shadow-[0_0_18px_rgba(245,158,11,0.45)]'
    }
  }

  const getStatusIconWrapClass = (status: Ticket['status']) => {
    switch (status) {
      case 'win':
        return 'bg-emerald-500/15 ring-1 ring-emerald-500/35'
      case 'loss':
        return 'bg-rose-500/15 ring-1 ring-rose-500/35'
      case 'pending':
        return 'bg-amber-500/15 ring-1 ring-amber-500/35'
    }
  }

  const getCardToneClass = (status: Ticket['status']) => {
    switch (status) {
      case 'win':
        return 'border-emerald-300/45 bg-gradient-to-br from-emerald-500/[0.08] via-card to-card hover:from-emerald-500/[0.12]'
      case 'loss':
        return 'border-rose-300/45 bg-gradient-to-br from-rose-500/[0.08] via-card to-card hover:from-rose-500/[0.12]'
      case 'pending':
        return 'border-amber-300/45 bg-gradient-to-br from-amber-500/[0.08] via-card to-card hover:from-amber-500/[0.12]'
    }
  }

  const externalTicketHref =
    ticket.ticket_url && /^https?:\/\//i.test(ticket.ticket_url) ? ticket.ticket_url : ticket.ticket_url ? `https://${ticket.ticket_url}` : null

  return (
    <div
      className={cn(
        'group rounded-2xl border p-4 shadow-sm transition-all',
        getCardToneClass(ticket.status),
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={cn('rounded-full p-1.5 transition-colors', getStatusIconWrapClass(ticket.status))}>
            {getStatusIcon(ticket.status)}
          </div>
          <div>
            <p className="text-sm font-semibold text-card-foreground">
              {ticket.description || `Tiket ${format(new Date(ticket.date), 'd.M.')}`}
            </p>
            <p className="text-xs text-card-foreground/75">
              {format(new Date(ticket.date), 'd. MMMM yyyy')}
              {showRelativeDate && <span> ({relativeDateLabel(ticket.date)})</span>}
              {' • '}
              Kurz: {ticket.combined_odds?.toFixed(2) || 'N/A'}
            </p>
          </div>
        </div>

        <div className="text-right">
          <p
            className={cn(
              'text-base font-bold',
              ticket.status === 'win' && 'text-primary',
              ticket.status === 'loss' && 'text-destructive',
              ticket.status === 'pending' && 'text-amber-500'
            )}
          >
            {ticket.status === 'win' ? '+' : ticket.status === 'loss' ? '-' : ''}
            {ticket.status === 'win'
              ? ticket.payout.toFixed(0)
              : ticket.status === 'pending'
                ? (pendingAmount > 0 ? pendingAmount : ticket.stake).toFixed(0)
                : ticket.stake.toFixed(0)} Kč
          </p>
          <p className="text-[10px] font-medium uppercase tracking-wider text-card-foreground/70">
            {ticket.status === 'pending' ? 'Možná výhra' : getStatusLabel(ticket.status)}
          </p>
        </div>
      </div>

      <div className="mt-3">
        <p className="mb-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-card-foreground/70">Stav tipov</p>
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-border/70 bg-white/70 p-1.5 shadow-sm backdrop-blur">
          {predictionSegments.map((result, index) => (
            <div
              key={`${ticket.id}-segment-${index}`}
              className={cn('h-2 rounded-md border transition-all duration-300', getSegmentClassName(result))}
            />
          ))}
        </div>
      </div>

      <div className="mt-2 rounded-xl border border-cyan-500/20 bg-cyan-50/70 px-3 py-2 shadow-sm">
        <p className="text-[10px] font-black uppercase tracking-wide text-cyan-900/80">
          Šanca tiketu
        </p>
        <p className="text-xs font-bold text-cyan-700">
          {typeof ticket.estimated_win_probability === 'number'
            ? `${(ticket.estimated_win_probability * 100).toFixed(1)}%`
            : 'Nedostatok dát'}
        </p>
      </div>

      <div className="mt-3 grid grid-cols-3 items-center gap-2">
        {expandable && predictions.length > 0 ? (
          <button
            onClick={() => setIsExpanded((prev) => !prev)}
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-border/70 bg-white/75 px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-card-foreground/75 shadow-sm backdrop-blur hover:bg-white"
          >
            {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            {isExpanded ? 'Skryť tipy' : `Tipy (${predictions.length})`}
          </button>
        ) : (
          <span className="h-7" />
        )}

        {externalTicketHref ? (
          <a
            href={externalTicketHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-sky-500/30 bg-sky-50/75 px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-sky-700 shadow-sm hover:bg-sky-100/90"
          >
            URL
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        ) : (
          <span className="h-7" />
        )}

        <Link
          href={`/tickets/${ticket.id}`}
          scroll
          className="inline-flex items-center justify-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-50/80 px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-emerald-700 shadow-sm hover:bg-emerald-100/90"
        >
          Detail
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>

      {expandable && isExpanded && predictions.length > 0 && (
        <div className="mt-2.5 space-y-2 border-t border-border pt-2.5">
          {predictions.map((prediction) => {
            const userName =
              typeof prediction.user === 'object' && prediction.user && 'name' in prediction.user
                ? prediction.user.name
                : 'Tipér'

            return (
              <div
                key={prediction.id}
                className="flex items-center justify-between rounded-xl border border-border/70 bg-white/75 px-3 py-2 shadow-sm backdrop-blur"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <LeagueLogo
                    name={prediction.league?.name || 'Liga'}
                    logoUrl={prediction.league?.logo_url}
                    className="h-8 w-8 rounded-lg"
                    imageClassName="p-0.5"
                  />
                  <div className="min-w-0">
                  <p className="text-xs font-semibold text-card-foreground">{userName}</p>
                  <p className="text-[11px] text-card-foreground/75">
                    {prediction.sport?.name || 'Šport'} • {prediction.league?.name || 'Liga'}
                  </p>
                  {typeof prediction.estimated_win_probability === 'number' && (
                    <p className="text-[10px] font-semibold text-cyan-700">
                      Šanca: {(prediction.estimated_win_probability * 100).toFixed(1)}%
                    </p>
                  )}
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs font-bold text-primary">@{Number(prediction.odds || 0).toFixed(2)}</p>
                  <p
                    className={cn(
                      'text-[11px] font-bold uppercase',
                      prediction.result === 'OK' && 'text-emerald-600',
                      prediction.result === 'NOK' && 'text-rose-600',
                      prediction.result === 'Pending' && 'text-amber-600'
                    )}
                  >
                    {prediction.result === 'Pending' ? 'Čaká' : prediction.result}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
