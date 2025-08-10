const RB = 'https://de1.api.radio-browser.info/json'

export async function GET(req: Request) {
  const url = new URL(req.url)
  const limit = url.searchParams.get('limit') ?? '50'
  const res = await fetch(`${RB}/stations/topvote?limit=${limit}`, { cache: 'no-store' })
  const data = await res.json()
  return new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json' } })
}
