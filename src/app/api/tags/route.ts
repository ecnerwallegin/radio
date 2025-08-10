const RB = 'https://de1.api.radio-browser.info/json'

export async function GET(req: Request) {
  const url = new URL(req.url)
  const search = url.searchParams.get('search') || ''
  const limit = parseInt(url.searchParams.get('limit') || '200', 10)
  const res = await fetch(`${RB}/tags?${new URLSearchParams({ searchterm: search, order: 'stationcount', reverse: 'true' })}`)
  if (!res.ok) return new Response(JSON.stringify([]), { headers: { 'content-type': 'application/json', 'cache-control': 'max-age=86400' } })
  const data = await res.json()
  const tags = (Array.isArray(data) ? data : []).map((t: any) => ({ name: t.name as string, stationcount: t.stationcount || 0 }))
  tags.sort((a,b)=> b.stationcount - a.stationcount)
  return new Response(JSON.stringify(tags.slice(0, limit)), { headers: { 'content-type': 'application/json', 'cache-control': 'max-age=3600' } })
}
