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
  const [isVisible, setIsVisible] = useState(false)
  const [isLeaving, setIsLeaving] = useState(false)

  const copy = useMemo(() => {
    if (locale === 'cs') {
      return {
        eyebrow: 'Lídr měsíce',
        title: 'Aktuálně vede',
        ok: 'OK tipů',
        winRate: 'úspěšnost',
        profit: 'zisk',
        dismiss: 'Zavřít',
      }
    }

    return {
      eyebrow: 'Líder mesiaca',
      title: 'Aktuálne vedie',
      ok: 'OK tipov',
      winRate: 'úspešnosť',
      profit: 'zisk',
      dismiss: 'Zavrieť',
    }
  }, [locale])

  useEffect(() => {
    if (!leader) return

    const sessionKey = `leader-intro:${leader.userId}:${new Date().toISOString().slice(0, 7)}`
    if (window.sessionStorage.getItem(sessionKey)) return

    const showTimer = window.setTimeout(() => setIsVisible(true), 450)
    const hideTimer = window.setTimeout(() => {
      setIsLeaving(true)
      window.setTimeout(() => {
        window.sessionStorage.setItem(sessionKey, '1')
        setIsVisible(false)
      }, 420)
    }, 3300)

    return () => {
      window.clearTimeout(showTimer)
      window.clearTimeout(hideTimer)
    }
  }, [leader])

  if (!leader || !isVisible) return null

  const close = () => {
    const sessionKey = `leader-intro:${leader.userId}:${new Date().toISOString().slice(0, 7)}`
    window.sessionStorage.setItem(sessionKey, '1')
    setIsLeaving(true)
    window.setTimeout(() => setIsVisible(false), 260)
  }

  return (
    <div
      className={cn(
        'fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/45 px-4 backdrop-blur-md transition-opacity duration-300',
        isLeaving ? 'opacity-0' : 'opacity-100',
      )}
      role="dialog"
      aria-label={copy.eyebrow}
      onClick={close}
    >
      <div
        className={cn(
          'relative w-full max-w-sm overflow-hidden rounded-[28px] border border-white/70 bg-white/95 p-5 text-slate-950 shadow-2xl transition-all duration-500 md:max-w-md md:p-6',
          isLeaving ? 'translate-y-4 scale-95 opacity-0' : 'translate-y-0 scale-100 opacity-100',
        )}
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={close}
          aria-label={copy.dismiss}
          className="absolute right-4 top-4 z-10 rounded-full border border-slate-200 bg-white/80 p-1.5 text-slate-500 shadow-sm transition-colors hover:text-slate-900"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="pointer-events-none absolute -right-12 -top-16 h-40 w-40 rounded-full bg-amber-300/35 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-4 h-44 w-44 rounded-full bg-emerald-300/25 blur-3xl" />

        <div className="relative">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/80 bg-amber-50 px-3 py-1 text-[11px] font-black uppercase tracking-[0.22em] text-amber-700">
            <Trophy className="h-3.5 w-3.5" />
            {copy.eyebrow}
          </div>

          <div className="mt-6 flex items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-500">{copy.title}</p>
              <h2 className="mt-1 truncate text-4xl font-black tracking-tight text-slate-950 md:text-5xl">
                {getFirstName(leader.userName)}
              </h2>
            </div>
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-3xl border border-emerald-200 bg-emerald-50 text-4xl font-black text-emerald-600 shadow-inner">
              #1
            </div>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-2">
            <div className="rounded-2xl border border-slate-200 bg-white/80 p-3">
              <p className="text-[10px] font-black uppercase tracking-wider text-slate-500">{copy.ok}</p>
              <p className="mt-1 text-lg font-black text-slate-950">{leader.okTips}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white/80 p-3">
              <p className="text-[10px] font-black uppercase tracking-wider text-slate-500">{copy.winRate}</p>
              <p className="mt-1 text-lg font-black text-slate-950">{leader.winRate.toFixed(1)}%</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white/80 p-3">
              <p className="text-[10px] font-black uppercase tracking-wider text-slate-500">{copy.profit}</p>
              <p className={cn('mt-1 text-lg font-black', leader.netProfit >= 0 ? 'text-emerald-600' : 'text-rose-600')}>
                {formatProfit(leader.netProfit, locale)}
              </p>
            </div>
          </div>

          <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-slate-200">
            <div className="leader-intro-progress h-full rounded-full bg-gradient-to-r from-emerald-500 via-amber-400 to-sky-500" />
          </div>

          <p className="mt-3 text-center text-xs font-semibold text-slate-500">
            {labels.ranking} • Ø {leader.averageOdds.toFixed(2)}
          </p>
        </div>
      </div>
    </div>
  )
}
