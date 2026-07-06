'use client'

import { useEffect, useMemo, useState } from 'react'
import { Trophy, X } from 'lucide-react'
import { getDictionary, type AppLocale } from '@/lib/i18n'
import { cn } from '@/lib/utils'

type LeaderIntroItem = {
  userId: string
  userName: string
  winRate: number
  averageOdds: number
  netProfit: number
  okTips: number
}

function formatProfit(value: number, locale: AppLocale) {
  const formatterLocale = locale === 'cs' ? 'cs-CZ' : 'sk-SK'
  return `${value >= 0 ? '+' : ''}${value.toLocaleString(formatterLocale, { maximumFractionDigits: 0 })} Kč`
}

function getFirstName(name: string) {
  return name.trim().split(/\s+/)[0] || name
}

export function LeaderIntro({ items, locale }: { items: LeaderIntroItem[]; locale: AppLocale }) {
  const leader = items[0]
  const labels = getDictionary(locale)
  const [isVisible, setIsVisible] = useState(Boolean(leader))
  const [isLeaving, setIsLeaving] = useState(false)

  const copy = useMemo(() => {
    if (locale === 'cs') {
      return {
        eyebrow: 'Lídr měsíce',
        title: 'Aktuálně vede',
        subtitle: 'Měsíční forma podle OK tipů',
        ok: 'OK tipů',
        winRate: 'úspěšnost',
        profit: 'zisk',
        odds: 'průměrný kurz',
        dismiss: 'Zavřít',
      }
    }

    return {
      eyebrow: 'Líder mesiaca',
      title: 'Aktuálne vedie',
      subtitle: 'Mesačná forma podľa OK tipov',
      ok: 'OK tipov',
      winRate: 'úspešnosť',
      profit: 'zisk',
      odds: 'priemerný kurz',
      dismiss: 'Zavrieť',
    }
  }, [locale])

  useEffect(() => {
    if (!leader) return

    const sessionKey = `leader-intro:${leader.userId}:${new Date().toISOString().slice(0, 7)}`
    if (window.sessionStorage.getItem(sessionKey)) {
      setIsVisible(false)
      return
    }

    document.body.style.overflow = 'hidden'
    const hideTimer = window.setTimeout(() => {
      setIsLeaving(true)
      window.setTimeout(() => {
        window.sessionStorage.setItem(sessionKey, '1')
        setIsVisible(false)
        document.body.style.overflow = ''
      }, 700)
    }, 14500)

    return () => {
      window.clearTimeout(hideTimer)
      document.body.style.overflow = ''
    }
  }, [leader])

  if (!leader || !isVisible) return null

  const close = () => {
    const sessionKey = `leader-intro:${leader.userId}:${new Date().toISOString().slice(0, 7)}`
    window.sessionStorage.setItem(sessionKey, '1')
    setIsLeaving(true)
    window.setTimeout(() => {
      setIsVisible(false)
      document.body.style.overflow = ''
    }, 500)
  }

  return (
    <div
      className={cn(
        'leader-intro-scene fixed inset-0 z-[999] flex min-h-[100svh] items-center justify-center overflow-hidden bg-slate-950 px-4 text-white transition-opacity duration-500',
        isLeaving ? 'opacity-0' : 'opacity-100',
      )}
      role="dialog"
      aria-label={copy.eyebrow}
      onClick={close}
    >
      <div
        className={cn(
          'leader-intro-stage relative flex w-full max-w-5xl flex-col items-center justify-center py-10 transition-all duration-700',
          isLeaving ? 'translate-y-6 scale-95 opacity-0' : 'translate-y-0 scale-100 opacity-100',
        )}
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={close}
          aria-label={copy.dismiss}
          className="absolute right-4 top-[calc(env(safe-area-inset-top)+1rem)] z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/80 bg-white text-slate-950 shadow-2xl shadow-black/30 transition-transform hover:scale-105 md:right-0 md:top-4"
        >
          <X className="h-6 w-6" />
        </button>

        <div className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(115deg,rgba(16,185,129,0.18),transparent_34%,rgba(245,158,11,0.16)_66%,transparent)]" />
        <div className="pointer-events-none absolute inset-x-0 top-1/2 -z-10 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent" />

        <div className="relative flex w-full flex-col items-center text-center">
          <div className="leader-intro-chip inline-flex items-center gap-2 rounded-full border border-amber-300/30 bg-amber-300/10 px-4 py-2 text-[11px] font-black uppercase tracking-[0.28em] text-amber-200 shadow-lg shadow-amber-950/20 backdrop-blur">
            <Trophy className="h-4 w-4" />
            {copy.eyebrow}
          </div>

          <div className="mt-8 grid w-full items-center gap-7 md:grid-cols-[0.8fr_1.15fr_0.8fr]">
            <div className="leader-intro-rank order-2 flex justify-center md:order-1 md:justify-end">
              <div className="relative flex h-32 w-32 items-center justify-center rounded-[2rem] border border-emerald-300/25 bg-emerald-300/10 text-6xl font-black text-emerald-200 shadow-2xl shadow-emerald-950/40 backdrop-blur md:h-40 md:w-40 md:text-7xl">
                <span className="leader-intro-pulse absolute inset-0 rounded-[2rem] border border-emerald-300/25" />
                #1
              </div>
            </div>

            <div className="leader-intro-name order-1 min-w-0 md:order-2">
              <p className="text-sm font-bold uppercase tracking-[0.24em] text-white/55">{copy.title}</p>
              <h2 className="mt-3 truncate text-6xl font-black tracking-tight text-white md:text-8xl">
                {getFirstName(leader.userName)}
              </h2>
              <p className="mt-4 text-sm font-semibold text-white/70 md:text-base">{copy.subtitle}</p>
            </div>

            <div className="leader-intro-trophy order-3 flex justify-center md:justify-start">
              <div className="flex h-24 w-24 items-center justify-center rounded-full border border-amber-200/25 bg-amber-300/10 text-amber-200 shadow-xl shadow-amber-950/40 backdrop-blur md:h-32 md:w-32">
                <Trophy className="h-12 w-12 md:h-16 md:w-16" />
              </div>
            </div>
          </div>

          <div className="mt-10 grid w-full max-w-3xl grid-cols-2 gap-3 md:grid-cols-4">
            <div className="leader-intro-metric rounded-2xl border border-white/12 bg-white/8 p-4 text-left shadow-xl shadow-slate-950/20 backdrop-blur">
              <p className="text-[10px] font-black uppercase tracking-wider text-white/55">{copy.ok}</p>
              <p className="mt-2 text-2xl font-black text-white">{leader.okTips}</p>
            </div>
            <div className="leader-intro-metric rounded-2xl border border-white/12 bg-white/8 p-4 text-left shadow-xl shadow-slate-950/20 backdrop-blur [animation-delay:140ms]">
              <p className="text-[10px] font-black uppercase tracking-wider text-white/55">{copy.winRate}</p>
              <p className="mt-2 text-2xl font-black text-white">{leader.winRate.toFixed(1)}%</p>
            </div>
            <div className="leader-intro-metric rounded-2xl border border-white/12 bg-white/8 p-4 text-left shadow-xl shadow-slate-950/20 backdrop-blur [animation-delay:280ms]">
              <p className="text-[10px] font-black uppercase tracking-wider text-white/55">{copy.profit}</p>
              <p className={cn('mt-2 text-2xl font-black', leader.netProfit >= 0 ? 'text-emerald-200' : 'text-rose-200')}>
                {formatProfit(leader.netProfit, locale)}
              </p>
            </div>
            <div className="leader-intro-metric rounded-2xl border border-white/12 bg-white/8 p-4 text-left shadow-xl shadow-slate-950/20 backdrop-blur [animation-delay:420ms]">
              <p className="text-[10px] font-black uppercase tracking-wider text-white/55">{copy.odds}</p>
              <p className="mt-2 text-2xl font-black text-white">Ø {leader.averageOdds.toFixed(2)}</p>
            </div>
          </div>

          <div className="mt-10 h-2 w-full max-w-xl overflow-hidden rounded-full bg-white/12">
            <div className="leader-intro-progress h-full rounded-full bg-gradient-to-r from-emerald-500 via-amber-400 to-sky-500" />
          </div>

          <p className="leader-intro-footer mt-5 text-center text-xs font-bold uppercase tracking-[0.22em] text-white/50">
            {labels.ranking}
          </p>
        </div>
      </div>
    </div>
  )
}
