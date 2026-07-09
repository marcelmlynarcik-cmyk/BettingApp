import type { League, LeagueUsageCount } from '@/lib/types'

type LeagueUsageRow = {
  sport_id: string | null
  league_id: string | null
}

const TOP_LEAGUE_LIMIT = 5

export function buildLeagueUsageCounts(rows: LeagueUsageRow[]): LeagueUsageCount[] {
  const counts = new Map<string, LeagueUsageCount>()

  for (const row of rows) {
    if (!row.sport_id || !row.league_id) continue

    const key = `${row.sport_id}:${row.league_id}`
    const current = counts.get(key)
    counts.set(key, {
      sport_id: row.sport_id,
      league_id: row.league_id,
      count: (current?.count || 0) + 1,
    })
  }

  return [...counts.values()]
}

export function orderLeaguesByPopularity(
  leagues: League[],
  sportId: string | null | undefined,
  usageCounts: LeagueUsageCount[],
) {
  if (!sportId) return []

  const countByLeagueId = new Map(
    usageCounts
      .filter((usage) => usage.sport_id === sportId)
      .map((usage) => [usage.league_id, usage.count]),
  )

  const leaguesForSport = leagues.filter((league) => league.sport_id === sportId)
  const byName = (a: League, b: League) => a.name.localeCompare(b.name, 'sk', { sensitivity: 'base' })
  const popular = leaguesForSport
    .filter((league) => (countByLeagueId.get(league.id) || 0) > 0)
    .sort((a, b) => {
      const countDiff = (countByLeagueId.get(b.id) || 0) - (countByLeagueId.get(a.id) || 0)
      return countDiff || byName(a, b)
    })
    .slice(0, TOP_LEAGUE_LIMIT)

  const popularIds = new Set(popular.map((league) => league.id))
  const rest = leaguesForSport.filter((league) => !popularIds.has(league.id)).sort(byName)

  return [...popular, ...rest]
}
