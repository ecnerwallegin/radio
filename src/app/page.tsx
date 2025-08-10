"use client"

import { useEffect, useMemo, useRef, useState } from 'react'
import { Search, Heart, Globe2, Play, Pause, Volume2, Shuffle, Sun, Moon, Clock, Star, Music, Loader2 } from 'lucide-react'
import dynamic from 'next/dynamic'
import useSWR from 'swr'
import { useTheme } from 'next-themes'
import { useRadioStore } from '@/store/radioStore'
import { Station, fetcher, countryFlagUrl, getLocalTimeForCountry, getCountries, CountryOption } from '@/lib/utils'

const Globe = dynamic(() => import('@/components/Globe'), { ssr: false })

export default function HomePage() {
  const { theme, setTheme } = useTheme()
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState({ country: '', countryCode: '', language: '', tag: '', city: '' })

  const { current, playing, volume, favorites, recent, setVolume, togglePlay, playStation, toggleFavorite } = useRadioStore()
  const [favFilter, setFavFilter] = useState({ countryCode: '', tag: '' })
  const [recFilter, setRecFilter] = useState({ countryCode: '', tag: '' })

  const params = new URLSearchParams({
    name: query,
    // Prefer explicit code if set; Radio-Browser 'countrycode' provides precise matching
    country: filters.country,
    countrycode: filters.countryCode,
    language: filters.language,
    tag: filters.tag,
    state: filters.city,
    limit: '50',
    hidebroken: 'true'
  })

  const { data: stations } = useSWR<Station[]>(query || Object.values(filters).some(Boolean) ? `/api/search?${params}` : '/api/top', fetcher)

  useEffect(() => {
    if (!audioRef.current) return
    audioRef.current.volume = volume
  }, [volume])

  useEffect(() => {
    if (!audioRef.current || !current) return
    audioRef.current.src = (current as any).urlResolved || current.url
    if (playing) audioRef.current.play().catch(() => {})
    else audioRef.current.pause()
  }, [current, playing])

  const onSelectFromGlobe = (s: Station) => {
    // set country filters to the station's country
    const countryName = s.country || ''
    const code = s.countrycode || ''
    if (countryName || code) setFilters(prev => ({ ...prev, country: countryName, countryCode: code }))
    playStation(s)
  }

  const toggleTheme = () => setTheme(theme === 'dark' ? 'light' : 'dark')

  const results = stations ?? []
  const favList = useMemo(() => Object.values(favorites) as Station[], [favorites])
  const stationTags = (s: Station) => (Array.isArray(s.tags) ? s.tags : (s as any).tags?.split(',') || []).filter(Boolean) as string[]
  const filterBy = (s: Station, f: { countryCode: string; tag: string }) => {
    const matchCountry = !f.countryCode || ((s.countrycode || '').toLowerCase() === f.countryCode.toLowerCase())
    const needle = f.tag.trim().toLowerCase()
    const matchTag = !needle || stationTags(s).some(t => t.toLowerCase().includes(needle))
    return matchCountry && matchTag
  }
  const filteredFavs = useMemo(() => favList.filter(s => filterBy(s, favFilter)), [favList, favFilter])
  const filteredRecents = useMemo(() => recent.filter(s => filterBy(s, recFilter)), [recent, recFilter])

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 backdrop-blur bg-white/70 dark:bg-neutral-950/70 border-b border-neutral-200 dark:border-neutral-800">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center gap-3">
          <Globe2 className="text-brand" />
          <h1 className="font-semibold tracking-tight">Nigel's Radio</h1>
          <div className="ml-auto flex items-center gap-2">
            <button aria-label="toggle theme" onClick={toggleTheme} className="p-2 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800">
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <a href="#player" className="p-2 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800">Player</a>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="max-w-7xl mx-auto px-4 py-6 grid md:grid-cols-3 gap-6">
          <div className="md:col-span-2 space-y-4">
            <div className="flex gap-2">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" size={18} />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by country, city, genre, language..."
                  className="w-full pl-9 pr-3 py-2 rounded-md bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 outline-none focus:ring-2 ring-brand"
                />
              </div>
              <button
                onClick={() => {
                  // Feeling lucky: random top station
                  fetch('/api/top?limit=200').then(r => r.json()).then((list: Station[]) => {
                    const rnd = list[Math.floor(Math.random() * list.length)]
                    playStation(rnd)
                  })
                }}
                className="px-3 py-2 rounded-md bg-brand text-white flex items-center gap-2"
              >
                <Shuffle size={16} /> Feeling lucky
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              <CountrySelect
                value={{ code: filters.countryCode, name: filters.country }}
                onChange={(opt) => setFilters(prev => ({ ...prev, country: opt?.name ?? '', countryCode: opt?.code ?? '' }))}
              />
              <FilterInput label="city" value={filters.city} onChange={(v) => setFilters(prev => ({ ...prev, city: v }))} />
              <GenreSelect label="genre" value={filters.tag} onChange={(v) => setFilters(prev => ({ ...prev, tag: v }))} />
              <FilterInput label="language" value={filters.language} onChange={(v) => setFilters(prev => ({ ...prev, language: v }))} />
            </div>

            <section aria-label="results" className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {results.map((s) => (
                <StationCard key={s.stationuuid} s={s} onPlay={() => playStation(s)} onFav={() => toggleFavorite(s)} fav={!!favorites[s.stationuuid]} />
              ))}
            </section>
          </div>

          <aside className="space-y-4">
            <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-3">
              <h3 className="font-medium mb-2 flex items-center gap-2"><Globe2 size={18} /> Explore the globe</h3>
              <Globe
                onPick={onSelectFromGlobe}
                stations={results}
                selected={current ?? null}
                focusCountry={filters.countryCode || filters.country || null}
              />
            </div>

            <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-3">
              <h3 className="font-medium mb-2 flex items-center gap-2"><Clock size={18} /> Recently played</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
                <CountrySelect value={recFilter.countryCode ? { code: recFilter.countryCode, name: '' as any } : undefined} onChange={(opt) => setRecFilter(p => ({ ...p, countryCode: opt?.code ?? '' }))} />
                <GenreSelect label="genre" value={recFilter.tag} onChange={(v) => setRecFilter(p => ({ ...p, tag: v }))} source="recents" items={recent} />
              </div>
              <ul className="space-y-2">
                {recent.length === 0 && <li className="text-sm text-neutral-500">No recent stations yet.</li>}
                {recent.length > 0 && filteredRecents.length === 0 && <li className="text-sm text-neutral-500">No matches.</li>}
                {filteredRecents.map((s) => (
                  <li key={s.stationuuid} className="flex items-center justify-between text-sm">
                    <div className="min-w-0 mr-2">
                      <div className="truncate font-medium">{s.name}</div>
                      <div className="text-xs text-neutral-500 flex items-center gap-1 truncate">
                        <img src={countryFlagUrl(s.countrycode)} alt="flag" className="w-4 h-3 object-cover rounded" />
                        <span className="truncate">{s.country}</span>
                        <span className="mx-1">•</span>
                        <span className="truncate">{stationTags(s).slice(0,2).join(', ')}</span>
                      </div>
                    </div>
                    <button className="text-brand" onClick={() => playStation(s)}>Play</button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-3">
              <h3 className="font-medium mb-2 flex items-center gap-2"><Star size={18} /> Favorites</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
                <CountrySelect value={favFilter.countryCode ? { code: favFilter.countryCode, name: '' as any } : undefined} onChange={(opt) => setFavFilter(p => ({ ...p, countryCode: opt?.code ?? '' }))} />
                <GenreSelect label="genre" value={favFilter.tag} onChange={(v) => setFavFilter(p => ({ ...p, tag: v }))} source="favorites" items={favList} />
              </div>
              <ul className="space-y-2">
                {favList.length === 0 && <li className="text-sm text-neutral-500">No favorites yet.</li>}
                {favList.length > 0 && filteredFavs.length === 0 && <li className="text-sm text-neutral-500">No matches.</li>}
                {filteredFavs.map((s) => (
                  <li key={s.stationuuid} className="flex items-center justify-between text-sm">
                    <div className="min-w-0 mr-2">
                      <div className="truncate font-medium">{s.name}</div>
                      <div className="text-xs text-neutral-500 flex items-center gap-1 truncate">
                        <img src={countryFlagUrl(s.countrycode)} alt="flag" className="w-4 h-3 object-cover rounded" />
                        <span className="truncate">{s.country}</span>
                        <span className="mx-1">•</span>
                        <span className="truncate">{stationTags(s).slice(0,2).join(', ')}</span>
                      </div>
                    </div>
                    <button className="text-brand" onClick={() => playStation(s)}>Play</button>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </section>
      </main>

      <PlayerBar audioRef={audioRef} />
    </div>
  )
}

function CountrySelect({ value, onChange }: { value?: CountryOption; onChange: (opt: CountryOption | null) => void }) {
  const countries = useMemo(() => getCountries(), [])
  return (
    <label className="block text-sm">
      <span className="capitalize text-neutral-500">country</span>
      <select
        className="mt-1 w-full px-3 py-2 rounded-md bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800"
        value={value?.code ?? ''}
        onChange={(e) => {
          const code = e.target.value
          if (!code) return onChange(null)
          const opt = countries.find(c => c.code === code) || null
          onChange(opt)
        }}
      >
        <option value="">All countries</option>
        {countries.map(c => (
          <option key={c.code} value={c.code}>{c.name}</option>
        ))}
      </select>
    </label>
  )
}

function GenreSelect({ label = 'genre', value, onChange, source, items }: { label?: string; value: string; onChange: (v: string) => void; source?: 'favorites' | 'recents' | 'all'; items?: Station[] }) {
  const [opts, setOpts] = useState<string[]>([])
  // Build options from provided items or fetch popular tags
  useEffect(() => {
    const fromItems = (items || []).flatMap(s => (Array.isArray(s.tags) ? s.tags : (s as any).tags?.split(',') || [])).map((t: string) => t?.trim()).filter(Boolean)
    const uniq = Array.from(new Set(fromItems.map(t => t.toLowerCase()))).map(t => fromItems.find(x => x.toLowerCase() === t) as string)
    if (uniq.length > 0) {
      setOpts(uniq.sort((a,b)=>a.localeCompare(b)))
      return
    }
    let aborted = false
    fetch('/api/tags?limit=200').then(r=>r.json()).then((data: {name: string}[]) => {
      if (aborted) return
      const list = data.map(d => d.name).filter(Boolean)
      setOpts(list)
    }).catch(()=>{})
    return () => { aborted = true }
  }, [source, items])
  return (
    <label className="block text-sm">
      <span className="capitalize text-neutral-500">{label}</span>
      <select
        className="mt-1 w-full px-3 py-2 rounded-md bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">All {label}</option>
        {opts.map(t => (
          <option key={t} value={t}>{t}</option>
        ))}
      </select>
    </label>
  )
}

function FilterInput({ label, value, onChange }: { label: string, value: string, onChange: (v: string) => void }) {
  return (
    <label className="block text-sm">
      <span className="capitalize text-neutral-500">{label}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-md bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800" />
    </label>
  )
}

function StationCard({ s, onPlay, onFav, fav }: { s: Station; onPlay: () => void; onFav: () => void; fav: boolean }) {
  const tz = getLocalTimeForCountry(s.countrycode ?? '')
  return (
    <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-3 flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <img src={countryFlagUrl(s.countrycode)} alt="flag" className="w-5 h-4 object-cover rounded" />
        <div className="min-w-0">
          <div className="font-medium truncate" title={s.name}>{s.name}</div>
          <div className="text-xs text-neutral-500 truncate">{s.country} {tz ? `• ${tz}` : ''}</div>
        </div>
      </div>
  <div className="text-xs text-neutral-500 line-clamp-2">{(Array.isArray(s.tags) ? s.tags : (s as any).tags?.split(',')).slice(0,5).join(', ')}</div>
      <div className="flex items-center gap-2 mt-auto">
        <button onClick={onPlay} className="px-3 py-1.5 rounded-md bg-brand text-white flex items-center gap-2 text-sm"><Play size={14} /> Play</button>
        <button onClick={onFav} aria-label="favorite" className={`p-2 rounded border border-neutral-200 dark:border-neutral-800 ${fav ? 'text-red-500' : ''}`}>
          <Heart size={16} fill={fav ? 'currentColor' : 'none'} />
        </button>
      </div>
    </div>
  )
}

import Visualizer from '@/components/Visualizer'

function PlayerBar({ audioRef }: { audioRef: React.MutableRefObject<HTMLAudioElement | null> }) {
  const { current, playing, volume, favorites, setVolume, togglePlay, toggleFavorite } = useRadioStore()
  const [progress, setProgress] = useState(0)
  const [song, setSong] = useState<string | null>(null)
  const [buffering, setBuffering] = useState(false)
  const bufferTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const requestBuffer = () => {
    if (bufferTimerRef.current) clearTimeout(bufferTimerRef.current)
    bufferTimerRef.current = setTimeout(() => {
      setBuffering(true)
      bufferTimerRef.current = null
    }, 200)
  }
  const settleBuffer = () => {
    if (bufferTimerRef.current) {
      clearTimeout(bufferTimerRef.current)
      bufferTimerRef.current = null
    }
    setBuffering(false)
  }

  useEffect(() => {
    const a = audioRef.current
    if (!a) return
    const onTime = () => setProgress((a.currentTime / (a.duration || 1)) * 100)
    a.addEventListener('timeupdate', onTime)
    return () => a.removeEventListener('timeupdate', onTime)
  }, [audioRef])

  // Poll ICY metadata for now-playing song title when a station is playing
  useEffect(() => {
    setSong(null)
    if (!current) return
    const streamUrl = (current as any).urlResolved || current.url
    if (!streamUrl) return
    let cancelled = false
    const fetchOnce = async () => {
      try {
        const res = await fetch(`/api/nowplaying?url=${encodeURIComponent(streamUrl)}`, { cache: 'no-store' })
        if (!res.ok) return
        const data = await res.json()
        if (!cancelled) {
          const t = (data?.title || '').trim()
          setSong(t && t !== '-' ? t : null)
        }
      } catch {}
    }
    // Fetch immediately and then poll
    fetchOnce()
    const id = setInterval(fetchOnce, 20000)
    return () => { cancelled = true; clearInterval(id) }
  }, [current?.stationuuid])

  // Manage buffering state based on audio events and play/track changes (with small debounce)
  useEffect(() => {
    const a = audioRef.current
    if (!a) return
    const onWaiting = () => requestBuffer()
    const onStalled = () => requestBuffer()
    const onLoadStart = () => { if (playing) requestBuffer() }
    const onPlaying = () => settleBuffer()
    const onCanPlay = () => settleBuffer()
    const onEnded = () => settleBuffer()
    const onError = () => settleBuffer()
    a.addEventListener('waiting', onWaiting)
    a.addEventListener('stalled', onStalled)
    a.addEventListener('loadstart', onLoadStart)
    a.addEventListener('playing', onPlaying)
    a.addEventListener('canplay', onCanPlay)
    a.addEventListener('ended', onEnded)
    a.addEventListener('error', onError)
    return () => {
      a.removeEventListener('waiting', onWaiting)
      a.removeEventListener('stalled', onStalled)
      a.removeEventListener('loadstart', onLoadStart)
      a.removeEventListener('playing', onPlaying)
      a.removeEventListener('canplay', onCanPlay)
      a.removeEventListener('ended', onEnded)
      a.removeEventListener('error', onError)
    }
  }, [audioRef, playing])

  // When switching stations while playing, show buffering immediately; clear when paused
  useEffect(() => {
    if (!current || !playing) settleBuffer()
    else requestBuffer()
  }, [current?.stationuuid, playing])

  // Cleanup timer on unmount
  useEffect(() => () => {
    if (bufferTimerRef.current) clearTimeout(bufferTimerRef.current)
  }, [])

  return (
    <footer id="player" className="sticky bottom-0 border-t border-neutral-200 dark:border-neutral-800 bg-white/90 dark:bg-neutral-950/90 backdrop-blur">
      <div className="max-w-7xl mx-auto px-4 py-3 flex items-center gap-3">
        <audio ref={audioRef} preload="none" />
        <div className="min-w-0">
          <div className="font-medium truncate">{current?.name ?? 'Nothing playing'}</div>
          <div className="text-xs text-neutral-500 truncate">{current?.country} {current?.bitrate ? `• ${current?.bitrate} kbps` : ''}</div>
          {buffering && (
            <div className="text-xs text-neutral-500 flex items-center gap-1 truncate" role="status" aria-live="polite">
              <Loader2 size={14} className="animate-spin" /> Buffering…
            </div>
          )}
          {song && (
            <div className="text-xs text-brand flex items-center gap-1 truncate" title={song}>
              <Music size={14} /> <span className="truncate">{song}</span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-2 ml-auto">
          <button onClick={togglePlay} className="p-2 rounded bg-brand text-white" aria-pressed={playing} aria-busy={buffering} title={playing ? 'Pause' : 'Play'}>
            {buffering && playing ? <Loader2 size={16} className="animate-spin" /> : (playing ? <Pause size={16} /> : <Play size={16} />)}
          </button>
          {current && (
            <button
              onClick={() => toggleFavorite(current)}
              aria-label={favorites[current.stationuuid] ? 'unfavorite' : 'favorite'}
              className={`p-2 rounded border border-neutral-200 dark:border-neutral-800 ${favorites[current.stationuuid] ? 'text-red-500' : ''}`}
              title={favorites[current.stationuuid] ? 'Unfavorite' : 'Favorite'}
            >
              <Heart size={16} fill={favorites[current.stationuuid] ? 'currentColor' : 'none'} />
            </button>
          )}
          <div className="flex items-center gap-2">
            <Volume2 size={16} />
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={volume}
              onChange={(e) => setVolume(parseFloat(e.target.value))}
              className="w-28 range"
              style={{ ['--rangeProgress' as any]: `${volume * 100}%` }}
            />
          </div>
        </div>
      </div>
      <div className="px-4">
        <Visualizer audio={audioRef.current} />
      </div>
      <div className="h-1 bg-neutral-200 dark:bg-neutral-800">
        <div className="h-1 bg-brand" style={{ width: `${progress}%` }} />
      </div>
    </footer>
  )
}
