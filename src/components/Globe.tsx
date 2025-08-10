"use client"

import React, { useEffect, useMemo, useRef, useState } from 'react'
import GlobeGL from 'react-globe.gl'
import { Station } from '@/lib/utils'

type Props = {
  onPick: (s: Station) => void
  stations: Station[]
  selected?: Station | null
  focusCountry?: string | null
}

export default function Globe({ onPick, stations, selected, focusCountry }: Props) {
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const globeRef = useRef<any>(null)
  const [dims, setDims] = useState({ w: 0, h: 0 })

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const set = () => setDims({ w: el.clientWidth, h: el.clientHeight })
    set()
    const obs = new ResizeObserver(set)
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  const points = useMemo(() => (stations ?? [])
    .map((s) => ({
      lat: s.geo_lat ?? 0,
      lng: s.geo_long ?? 0,
      size: selected && selected.stationuuid === s.stationuuid ? 1.4 : 0.7,
      color: selected && selected.stationuuid === s.stationuuid ? '#f59e0b' : '#06b6d4',
      station: s
    }))
    .filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lng) && (p.lat !== 0 || p.lng !== 0))
  , [stations, selected])

  // Helper: destination point given start lat/lng, bearing (deg), distance (km)
  function destination(lat: number, lng: number, brngDeg: number, distKm: number) {
    const R = 6371 // Earth radius km
    const brng = (brngDeg * Math.PI) / 180
    const lat1 = (lat * Math.PI) / 180
    const lon1 = (lng * Math.PI) / 180
    const dDivR = distKm / R
    const lat2 = Math.asin(
      Math.sin(lat1) * Math.cos(dDivR) + Math.cos(lat1) * Math.sin(dDivR) * Math.cos(brng)
    )
    const lon2 =
      lon1 +
      Math.atan2(
        Math.sin(brng) * Math.sin(dDivR) * Math.cos(lat1),
        Math.cos(dDivR) - Math.sin(lat1) * Math.sin(lat2)
      )
    return { lat: (lat2 * 180) / Math.PI, lng: (((lon2 * 180) / Math.PI + 540) % 360) - 180 }
  }

  // Build a GeoJSON Polygon approximating a circle around selected station (50 miles ~ 80.47 km)
  const selectedCircle = useMemo(() => {
    if (!selected || !Number.isFinite(selected.geo_lat ?? NaN) || !Number.isFinite(selected.geo_long ?? NaN)) return null
    const lat = selected.geo_lat as number
    const lng = selected.geo_long as number
    const radiusKm = 80.4672
    const steps = 64
    const coords: [number, number][] = [] // [lng, lat]
    for (let i = 0; i <= steps; i++) {
      const bearing = (i / steps) * 360
      const p = destination(lat, lng, bearing, radiusKm)
      coords.push([p.lng, p.lat])
    }
    return {
      type: 'Polygon',
      coordinates: [coords]
    } as any
  }, [selected])

  // Helper to compute a suitable zoom altitude based on geographic spread
  function computeAltitude(ps: { lat: number; lng: number }[]): number {
    if (!ps.length) return 1.4
    const lats = ps.map(p => p.lat)
    const lngs = ps.map(p => p.lng)
    const latSpan = Math.max(...lats) - Math.min(...lats)
    // Handle wrap-around for longitudes roughly
    const sortedLngs = lngs.slice().sort((a,b)=>a-b)
    let lngSpan = sortedLngs[sortedLngs.length - 1] - sortedLngs[0]
    // Try alternative span across the dateline
    for (let i = 1; i < sortedLngs.length; i++) {
      const wrapSpan = (sortedLngs[i-1] + 360) - sortedLngs[i]
      if (wrapSpan < lngSpan) lngSpan = wrapSpan
    }
  const spanDeg = Math.max(latSpan, lngSpan)
  // Map span degrees to altitude in globe radii (lower = closer)
  // Small span -> ~0.2 (very close), large span -> ~1.2
  const alt = 0.18 + (spanDeg / 70) * 1.05
  return Math.min(1.2, Math.max(0.18, alt))
  }

  // Center POV on selected station or average of points when stations set changes
  useEffect(() => {
    const globe = globeRef.current
    if (!globe) return
    let target: { lat: number; lng: number; altitude?: number } | null = null
    if (selected && Number.isFinite(selected.geo_lat ?? NaN) && Number.isFinite(selected.geo_long ?? NaN)) {
      // Get in very close on a single station
      target = { lat: selected.geo_lat as number, lng: selected.geo_long as number, altitude: 0.2 }
    } else if (points.length > 0) {
      const lat = points.reduce((a, p) => a + p.lat, 0) / points.length
      const lng = points.reduce((a, p) => a + p.lng, 0) / points.length
      target = { lat, lng, altitude: 1.4 }
    }
    if (target) globe.pointOfView(target, 1000)
  }, [selected, points])

  // Zoom to country when focusCountry changes
  useEffect(() => {
    const globe = globeRef.current
    if (!globe || !focusCountry) return
    const fc = focusCountry.toLowerCase()
    const matches = points.filter(p =>
      (p.station?.country && p.station.country.toLowerCase() === fc) ||
      (p.station?.countrycode && p.station.countrycode.toLowerCase() === fc)
    )
    if (matches.length > 0) {
      const lat = matches.reduce((a, p) => a + p.lat, 0) / matches.length
      const lng = matches.reduce((a, p) => a + p.lng, 0) / matches.length
      const alt = computeAltitude(matches)
      // Stronger zoom so the country fills the explorer box
      globe.pointOfView({ lat, lng, altitude: Math.max(0.2, alt * 0.6) }, 1100)
    }
  }, [focusCountry, points])

  return (
    <div ref={wrapRef} className="h-72 rounded overflow-hidden">
      {dims.w > 0 && dims.h > 0 && (
        <GlobeGL
          ref={globeRef as any}
          width={dims.w}
          height={dims.h}
          globeImageUrl="https://unpkg.com/three-globe@2.35.0/example/img/earth-dark.jpg"
          backgroundColor="rgba(0,0,0,0)"
          rendererConfig={{ antialias: true, alpha: true }}
          pointsData={points}
          pointAltitude={(p: any) => 0.01 + p.size / 100}
          pointColor={(p: any) => p.color}
          pointLabel={(p: any) => p.station?.name}
          onPointClick={(p: any) => onPick(p.station)}
          // Draw 50-mile radius around selected
          polygonsData={selectedCircle ? [{ geometry: selectedCircle }] : []}
          polygonGeoJsonGeometry={(d: any) => d.geometry}
          polygonCapColor={() => 'rgba(245, 158, 11, 0.15)'}
          polygonSideColor={() => 'rgba(245, 158, 11, 0.25)'}
          polygonAltitude={0.002}
          polygonCapCurvatureResolution={5}
        />
      )}
    </div>
  )
}
