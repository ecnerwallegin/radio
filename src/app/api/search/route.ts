const RB = 'https://de1.api.radio-browser.info/json'

export async function GET(req: Request) {
  const url = new URL(req.url)
  const q = Object.fromEntries(url.searchParams.entries())

  const params = new URLSearchParams()
  if (q.name) params.set('name', String(q.name))
  if (q.country) params.set('country', String(q.country))
  if (q.countrycode) params.set('countrycode', String(q.countrycode))
  if (q.state) params.set('state', String(q.state))
  if (q.language) params.set('language', String(q.language))
  if (q.tag) params.set('tag', String(q.tag))
  params.set('hidebroken', q.hidebroken ?? 'true')
  params.set('limit', q.limit ?? '50')
  params.set('order', 'votes')

  const res = await fetch(`${RB}/stations/search?${params.toString()}`)
  const data = await res.json()
  return new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json' } })
}
