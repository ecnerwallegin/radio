import * as ct from 'countries-and-timezones'

export type Station = {
  stationuuid: string
  name: string
  url: string
  urlResolved?: string
  favicon?: string
  country?: string
  countrycode?: string
  state?: string
  language?: string
  tags?: string[]
  bitrate?: number
  votes?: number
  geo_lat?: number
  geo_long?: number
}

export const fetcher = (url: string) => fetch(url).then(r => r.json())

export function prettyK(n: number) {
  if (n < 1000) return String(n)
  if (n < 10000) return (n / 1000).toFixed(1) + 'k'
  return Math.round(n / 1000) + 'k'
}

export function countryFlagUrl(code?: string) {
  if (!code) return 'https://flagcdn.com/16x12/un.png'
  return `https://flagcdn.com/16x12/${code.toLowerCase()}.png`
}

export function getLocalTimeForCountry(countryCode: string): string | null {
  if (!countryCode) return null
  const zones = ct.getTimezonesForCountry(countryCode)
  if (!zones || zones.length === 0) return null
  const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', timeZone: zones[0].name })
  return now
}

export type CountryOption = { code: string; name: string }

// Returns ISO alpha-2 country code with human-readable name, sorted by name
export function getCountries(): CountryOption[] {
  const all = ct.getAllCountries() as Record<string, { id: string; name: string }>
  const list = Object.values(all).map(c => ({ code: c.id, name: c.name }))
  // Ensure unique and sort
  const seen = new Set<string>()
  const deduped: CountryOption[] = []
  for (const c of list) {
    if (c.code && !seen.has(c.code)) { seen.add(c.code); deduped.push(c) }
  }
  return deduped.sort((a, b) => a.name.localeCompare(b.name))
}
