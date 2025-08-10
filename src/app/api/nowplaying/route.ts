export const runtime = 'nodejs'

function isValidHttpUrl(url: string) {
  try {
    const u = new URL(url)
    return u.protocol === 'http:' || u.protocol === 'https:'
  } catch {
    return false
  }
}

async function readIcyTitle(res: Response): Promise<string | null> {
  const metaintHeader = res.headers.get('icy-metaint')
  if (!metaintHeader) return null
  const metaint = parseInt(metaintHeader, 10)
  if (!Number.isFinite(metaint) || metaint <= 0) return null
  const body = res.body
  if (!body) return null
  const reader = body.getReader()
  let bytesUntilMeta = metaint
  // Read and discard audio bytes up to the metadata block
  while (bytesUntilMeta > 0) {
    const { value, done } = await reader.read()
    if (done || !value) return null
    if (value.length <= bytesUntilMeta) {
      bytesUntilMeta -= value.length
      continue
    } else {
      // Metadata length byte is within this chunk
      const metaLenByte = value[bytesUntilMeta]
      const metaLen = metaLenByte * 16
      if (metaLen === 0) return null
      const remaining = value.length - bytesUntilMeta - 1
      let metaBuf = value.slice(bytesUntilMeta + 1)
      // If chunk doesn't contain full metadata, read the rest
      let need = metaLen - metaBuf.length
      while (need > 0) {
        const nxt = await reader.read()
        if (nxt.done || !nxt.value) break
        const take = Math.min(need, nxt.value.length)
        const combined = new Uint8Array(metaBuf.length + take)
        combined.set(metaBuf, 0)
        combined.set(nxt.value.slice(0, take), metaBuf.length)
        metaBuf = combined
        need -= take
      }
      const text = new TextDecoder('latin1').decode(metaBuf)
      const m = /StreamTitle='([^']*)'/.exec(text)
      return m?.[1] || null
    }
  }
  return null
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const stream = url.searchParams.get('url')
    if (!stream || !isValidHttpUrl(stream)) {
      return new Response(JSON.stringify({ error: 'invalid_url' }), { status: 400, headers: { 'content-type': 'application/json' } })
    }
    const res = await fetch(stream, {
      headers: {
        'Icy-MetaData': '1',
        'User-Agent': 'WorldRadio/1.0 (+https://example.com)'
      },
      redirect: 'follow'
    })
    if (!res.ok) {
      return new Response(JSON.stringify({ title: null }), { headers: { 'content-type': 'application/json' } })
    }
    const title = await readIcyTitle(res).catch(() => null)
    const stationName = res.headers.get('icy-name')
    return new Response(JSON.stringify({ title, stationName }), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })
  } catch (e) {
    return new Response(JSON.stringify({ title: null }), { headers: { 'content-type': 'application/json' } })
  }
}
