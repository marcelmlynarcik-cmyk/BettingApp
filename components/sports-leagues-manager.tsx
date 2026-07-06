'use client'

import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import type { League, Sport } from '@/lib/types'
import { notifyError, notifySuccess } from '@/lib/notifications'
import { LeagueLogo } from '@/components/league-logo'
import { Pencil, Search, Settings2, Trash2, X } from 'lucide-react'

interface SportsLeaguesManagerProps {
  sports: Sport[]
  leagues: League[]
}

function sortByName<T extends { name: string }>(items: T[]) {
  return [...items].sort((a, b) => a.name.localeCompare(b.name, 'sk', { sensitivity: 'base' }))
}

async function parseApiResponse(response: Response) {
  const payload = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(payload?.error || response.statusText)
  }
  return payload
}

export function SportsLeaguesManager({ sports: initialSports, leagues: initialLeagues }: SportsLeaguesManagerProps) {
  const router = useRouter()
  const [isOpen, setIsOpen] = useState(false)
  const [isMounted, setIsMounted] = useState(false)
  const [sports, setSports] = useState(initialSports)
  const [leagues, setLeagues] = useState(initialLeagues)
  const [newSportName, setNewSportName] = useState('')
  const [newLeagueName, setNewLeagueName] = useState('')
  const [newLeagueSportId, setNewLeagueSportId] = useState(initialSports[0]?.id || '')
  const [newLeagueLogoUrl, setNewLeagueLogoUrl] = useState('')
  const [newLeagueLogoDomain, setNewLeagueLogoDomain] = useState('')
  const [editingSport, setEditingSport] = useState<{ id: string; name: string } | null>(null)
  const [editingLeague, setEditingLeague] = useState<{
    id: string
    name: string
    sport_id: string
    logo_url: string
    logo_domain: string
  } | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [isLookingUpLogo, setIsLookingUpLogo] = useState(false)

  const sortedSports = useMemo(() => sortByName(sports), [sports])
  const sortedLeagues = useMemo(() => sortByName(leagues), [leagues])

  useEffect(() => {
    setIsMounted(true)
  }, [])

  const refreshData = () => {
    router.refresh()
  }

  const handleCreateSport = async () => {
    const name = newSportName.trim()
    if (!name) return

    setIsSaving(true)
    try {
      const payload = await parseApiResponse(await fetch('/api/sports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      }))
      const sport = payload.sport as Sport

      setSports((prev) => [...prev, sport])
      setNewLeagueSportId((prev) => prev || sport.id)
      setNewSportName('')
      notifySuccess('Šport pridaný', name)
      refreshData()
    } catch (error) {
      console.error('Sport create failed:', error)
      notifyError('Šport sa nepodarilo pridať', error instanceof Error ? error.message : undefined)
    } finally {
      setIsSaving(false)
    }
  }

  const handleUpdateSport = async () => {
    if (!editingSport) return
    const name = editingSport.name.trim()
    if (!name) return

    setIsSaving(true)
    try {
      await parseApiResponse(await fetch(`/api/sports/${editingSport.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      }))

      setSports((prev) => prev.map((sport) => (sport.id === editingSport.id ? { ...sport, name } : sport)))
      setEditingSport(null)
      notifySuccess('Šport upravený', name)
      refreshData()
    } catch (error) {
      console.error('Sport update failed:', error)
      notifyError('Šport sa nepodarilo upraviť', error instanceof Error ? error.message : undefined)
    } finally {
      setIsSaving(false)
    }
  }

  const handleDeleteSport = async (sport: Sport) => {
    const hasLeagues = leagues.some((league) => league.sport_id === sport.id)
    if (hasLeagues) {
      notifyError('Najprv zmaž ligy patriace k tomuto športu')
      return
    }

    setIsSaving(true)
    try {
      await parseApiResponse(await fetch(`/api/sports/${sport.id}`, { method: 'DELETE' }))

      setSports((prev) => prev.filter((item) => item.id !== sport.id))
      notifySuccess('Šport zmazaný', sport.name)
      refreshData()
    } catch (error) {
      console.error('Sport delete failed:', error)
      notifyError('Šport sa nepodarilo zmazať', error instanceof Error ? error.message : undefined)
    } finally {
      setIsSaving(false)
    }
  }

  const handleCreateLeague = async () => {
    const name = newLeagueName.trim()
    if (!name || !newLeagueSportId) return
    const logoUrl = newLeagueLogoUrl.trim() || null
    const logoDomain = newLeagueLogoDomain.trim() || null

    setIsSaving(true)
    try {
      const payload = await parseApiResponse(await fetch('/api/leagues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, sport_id: newLeagueSportId, logo_url: logoUrl, logo_domain: logoDomain }),
      }))

      setLeagues((prev) => [...prev, payload.league as League])
      setNewLeagueName('')
      setNewLeagueLogoUrl('')
      setNewLeagueLogoDomain('')
      notifySuccess('Liga pridaná', name)
      refreshData()
    } catch (error) {
      console.error('League create failed:', error)
      notifyError('Liga sa nepodarilo pridať', error instanceof Error ? error.message : undefined)
    } finally {
      setIsSaving(false)
    }
  }

  const handleUpdateLeague = async () => {
    if (!editingLeague) return
    const name = editingLeague.name.trim()
    if (!name || !editingLeague.sport_id) return
    const logoUrl = editingLeague.logo_url.trim() || null
    const logoDomain = editingLeague.logo_domain.trim() || null

    setIsSaving(true)
    try {
      const payload = await parseApiResponse(await fetch(`/api/leagues/${editingLeague.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          sport_id: editingLeague.sport_id,
          logo_url: logoUrl,
          logo_domain: logoDomain,
        }),
      }))
      const updatedLeague = payload.league as League

      setLeagues((prev) =>
        prev.map((league) =>
          league.id === editingLeague.id ? updatedLeague : league,
        ),
      )
      setEditingLeague(null)
      notifySuccess('Liga upravená', name)
      refreshData()
    } catch (error) {
      console.error('League update failed:', error)
      notifyError('Liga sa nepodarilo upraviť', error instanceof Error ? error.message : undefined)
    } finally {
      setIsSaving(false)
    }
  }

  const handleDeleteLeague = async (league: League) => {
    setIsSaving(true)
    try {
      await parseApiResponse(await fetch(`/api/leagues/${league.id}`, { method: 'DELETE' }))

      setLeagues((prev) => prev.filter((item) => item.id !== league.id))
      notifySuccess('Liga zmazaná', league.name)
      refreshData()
    } catch (error) {
      console.error('League delete failed:', error)
      notifyError('Liga sa nepodarilo zmazať', error instanceof Error ? error.message : undefined)
    } finally {
      setIsSaving(false)
    }
  }

  const handleLookupNewLeagueLogo = async () => {
    const domain = newLeagueLogoDomain.trim()
    if (!domain) return

    setIsLookingUpLogo(true)
    try {
      const payload = await parseApiResponse(await fetch(`/api/logos/league?domain=${encodeURIComponent(domain)}`))
      setNewLeagueLogoDomain(payload.domain || domain)
      setNewLeagueLogoUrl(payload.logo_url || '')
      notifySuccess('Logo nájdené', payload.domain)
    } catch (error) {
      console.error('Logo lookup failed:', error)
      notifyError('Logo sa nenašlo', error instanceof Error ? error.message : undefined)
    } finally {
      setIsLookingUpLogo(false)
    }
  }

  const handleLookupEditingLeagueLogo = async () => {
    if (!editingLeague) return
    const domain = editingLeague.logo_domain.trim()
    if (!domain) return

    setIsLookingUpLogo(true)
    try {
      const payload = await parseApiResponse(await fetch(`/api/logos/league?domain=${encodeURIComponent(domain)}`))
      setEditingLeague({ ...editingLeague, logo_domain: payload.domain || domain, logo_url: payload.logo_url || '' })
      notifySuccess('Logo nájdené', payload.domain)
    } catch (error) {
      console.error('Logo lookup failed:', error)
      notifyError('Logo sa nenašlo', error instanceof Error ? error.message : undefined)
    } finally {
      setIsLookingUpLogo(false)
    }
  }

  const getSportName = (sportId: string) => sports.find((sport) => sport.id === sportId)?.name || 'Bez športu'

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="inline-flex w-full items-center justify-between gap-2 rounded-2xl border border-border/70 bg-amber-50/80 px-4 py-3 text-sm font-semibold text-card-foreground shadow-sm transition-all hover:bg-amber-50"
      >
        <span className="inline-flex items-center gap-2">
          <Settings2 className="h-4 w-4" />
          Športy a ligy
        </span>
        <span className="text-xs font-semibold text-muted-foreground">Otvoriť</span>
      </button>

      {isMounted && isOpen && createPortal(
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 p-0 backdrop-blur-sm md:items-center md:p-6">
          <div className="relative max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-border/70 bg-gradient-to-br from-amber-50/95 via-card to-orange-50/90 p-4 text-card-foreground shadow-2xl md:max-w-5xl md:rounded-3xl md:p-6">
            <div className="mb-5 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-black uppercase tracking-tight text-card-foreground md:text-xl">Správa športov a líg</h2>
                <p className="text-sm font-medium text-muted-foreground">Pridávanie, úprava a mazanie bez odchodu zo stránky</p>
              </div>
              <button
                onClick={() => setIsOpen(false)}
                className="rounded-full border border-border/70 bg-white/80 p-2 text-muted-foreground transition-colors hover:bg-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-border/70 bg-white/80 p-4 shadow-sm">
                <h3 className="mb-3 text-xs font-black uppercase tracking-widest text-muted-foreground">Športy</h3>
                <div className="mb-3 flex gap-2">
                  <input
                    value={newSportName}
                    onChange={(e) => setNewSportName(e.target.value)}
                    placeholder="Nový šport"
                    className="w-full rounded-xl border border-border/70 bg-white px-3 py-2 text-sm font-semibold text-card-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
                  />
                  <button
                    onClick={handleCreateSport}
                    disabled={isSaving}
                    className="rounded-xl bg-emerald-500 px-3 py-2 text-xs font-black uppercase tracking-wide text-white disabled:opacity-60"
                  >
                    Pridať
                  </button>
                </div>

                <div className="space-y-2">
                  {sortedSports.map((sport) => (
                    <div key={sport.id} className="rounded-xl border border-border/70 bg-amber-50/55 px-3 py-2.5">
                      {editingSport?.id === sport.id ? (
                        <div className="flex gap-2">
                          <input
                            value={editingSport.name}
                            onChange={(e) => setEditingSport({ ...editingSport, name: e.target.value })}
                            className="w-full rounded-lg border border-border/70 bg-white px-2 py-1 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-400"
                          />
                          <button
                            onClick={handleUpdateSport}
                            disabled={isSaving}
                            className="rounded-lg bg-emerald-500 px-2 py-1 text-[10px] font-black uppercase text-white disabled:opacity-60"
                          >
                            Uložiť
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-card-foreground">{sport.name}</p>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => setEditingSport({ id: sport.id, name: sport.name })}
                              className="rounded-lg border border-border/70 bg-white/80 p-1.5 text-muted-foreground hover:bg-white"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteSport(sport)}
                              className="rounded-lg border border-rose-400/20 p-1.5 text-rose-300 hover:bg-rose-500/10"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-border/70 bg-white/80 p-4 shadow-sm">
                <h3 className="mb-3 text-xs font-black uppercase tracking-widest text-muted-foreground">Ligy</h3>
                <div className="mb-3 grid grid-cols-1 gap-2">
                  <div className="flex items-center gap-2">
                    <LeagueLogo name={newLeagueName || 'Liga'} logoUrl={newLeagueLogoUrl} />
                    <input
                      value={newLeagueName}
                      onChange={(e) => setNewLeagueName(e.target.value)}
                      placeholder="Nová liga"
                      className="w-full rounded-xl border border-border/70 bg-white px-3 py-2 text-sm font-semibold text-card-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
                    />
                  </div>
                  <select
                    value={newLeagueSportId}
                    onChange={(e) => setNewLeagueSportId(e.target.value)}
                    className="w-full rounded-xl border border-border/70 bg-white px-3 py-2 text-sm font-semibold text-card-foreground focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
                  >
                    <option value="">Vybrať šport</option>
                    {sortedSports.map((sport) => (
                      <option key={sport.id} value={sport.id}>
                        {sport.name}
                      </option>
                    ))}
                  </select>
                  <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                    <input
                      value={newLeagueLogoDomain}
                      onChange={(e) => setNewLeagueLogoDomain(e.target.value)}
                      placeholder="Doména pre Logo.dev"
                      className="w-full rounded-xl border border-border/70 bg-white px-3 py-2 text-sm font-semibold text-card-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
                    />
                    <button
                      onClick={handleLookupNewLeagueLogo}
                      disabled={isSaving || isLookingUpLogo || !newLeagueLogoDomain.trim()}
                      className="inline-flex items-center justify-center gap-1 rounded-xl border border-border/70 bg-white px-3 py-2 text-xs font-black uppercase tracking-wide text-card-foreground disabled:opacity-60"
                    >
                      <Search className="h-3.5 w-3.5" />
                      Nájsť
                    </button>
                  </div>
                  <input
                    value={newLeagueLogoUrl}
                    onChange={(e) => setNewLeagueLogoUrl(e.target.value)}
                    placeholder="URL loga"
                    className="w-full rounded-xl border border-border/70 bg-white px-3 py-2 text-sm font-semibold text-card-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
                  />
                  <button
                    onClick={handleCreateLeague}
                    disabled={isSaving}
                    className="rounded-xl bg-emerald-500 px-3 py-2 text-xs font-black uppercase tracking-wide text-white disabled:opacity-60"
                  >
                    Pridať
                  </button>
                </div>

                <div className="space-y-2">
                  {sortedLeagues.map((league) => (
                    <div key={league.id} className="rounded-xl border border-border/70 bg-orange-50/55 px-3 py-2.5">
                      {editingLeague?.id === league.id ? (
                        <div className="grid gap-2">
                          <div className="flex items-center gap-2">
                            <LeagueLogo name={editingLeague.name || 'Liga'} logoUrl={editingLeague.logo_url} />
                            <input
                              value={editingLeague.name}
                              onChange={(e) => setEditingLeague({ ...editingLeague, name: e.target.value })}
                              className="w-full rounded-lg border border-border/70 bg-white px-2 py-1 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-400"
                            />
                          </div>
                          <select
                            value={editingLeague.sport_id}
                            onChange={(e) => setEditingLeague({ ...editingLeague, sport_id: e.target.value })}
                            className="w-full rounded-lg border border-border/70 bg-white px-2 py-1 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-400"
                          >
                            {sortedSports.map((sport) => (
                              <option key={sport.id} value={sport.id}>
                                {sport.name}
                              </option>
                            ))}
                          </select>
                          <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                            <input
                              value={editingLeague.logo_domain}
                              onChange={(e) => setEditingLeague({ ...editingLeague, logo_domain: e.target.value })}
                              placeholder="Doména pre Logo.dev"
                              className="w-full rounded-lg border border-border/70 bg-white px-2 py-1 text-sm font-semibold text-slate-900 placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-emerald-400"
                            />
                            <button
                              onClick={handleLookupEditingLeagueLogo}
                              disabled={isSaving || isLookingUpLogo || !editingLeague.logo_domain.trim()}
                              className="inline-flex items-center justify-center gap-1 rounded-lg border border-border/70 bg-white px-2 py-1 text-[10px] font-black uppercase text-slate-700 disabled:opacity-60"
                            >
                              <Search className="h-3.5 w-3.5" />
                              Nájsť
                            </button>
                          </div>
                          <input
                            value={editingLeague.logo_url}
                            onChange={(e) => setEditingLeague({ ...editingLeague, logo_url: e.target.value })}
                            placeholder="URL loga"
                            className="w-full rounded-lg border border-border/70 bg-white px-2 py-1 text-sm font-semibold text-slate-900 placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-emerald-400"
                          />
                          <button
                            onClick={handleUpdateLeague}
                            disabled={isSaving}
                            className="rounded-lg bg-emerald-500 px-2 py-1 text-[10px] font-black uppercase text-white disabled:opacity-60"
                          >
                            Uložiť
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <LeagueLogo name={league.name} logoUrl={league.logo_url} />
                            <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-card-foreground">{league.name}</p>
                            <p className="text-[11px] text-muted-foreground">{getSportName(league.sport_id)}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => setEditingLeague({
                                id: league.id,
                                name: league.name,
                                sport_id: league.sport_id,
                                logo_url: league.logo_url || '',
                                logo_domain: league.logo_domain || '',
                              })}
                              className="rounded-lg border border-border/70 bg-white/80 p-1.5 text-muted-foreground hover:bg-white"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteLeague(league)}
                              className="rounded-lg border border-rose-400/20 p-1.5 text-rose-300 hover:bg-rose-500/10"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}
