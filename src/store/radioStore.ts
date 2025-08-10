"use client"

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Station } from '@/lib/utils'

interface State {
  current: Station | null
  playing: boolean
  volume: number
  favorites: Record<string, Station>
  recent: Station[]
  setVolume: (v: number) => void
  playStation: (s: Station) => void
  togglePlay: () => void
  toggleFavorite: (s: Station) => void
}

export const useRadioStore = create<State>()(persist(
  (set, get) => ({
    current: null,
    playing: false,
    volume: 0.7,
    favorites: {},
    recent: [],
    setVolume: (v) => set({ volume: v }),
    playStation: (s) => set((state) => ({
      current: s,
      playing: true,
      recent: [s, ...state.recent.filter(r => r.stationuuid !== s.stationuuid)].slice(0, 10)
    })),
    togglePlay: () => set((state) => ({ playing: !state.playing })),
    toggleFavorite: (s) => set((state) => {
      const favs = { ...state.favorites }
      if (favs[s.stationuuid]) delete favs[s.stationuuid]
      else favs[s.stationuuid] = s
      return { favorites: favs }
    })
  }),
  { name: 'radio-store' }
))
