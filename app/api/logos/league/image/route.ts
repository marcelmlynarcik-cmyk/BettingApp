import { NextResponse } from 'next/server'

const LOGO_DEV_IMAGE_BASE_URL = 'https://img.logo.dev'

function normalizeDomain(value: string | null) {
  if (!value) return null

  const trimmed = value.trim().toLowerCase()
  if (!trimmed) return null

  try {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
    const url = new URL(withProtocol)
    return url.hostname.replace(/^www\./, '')
  } catch {
    return null
  }
}

function buildLogoDevUrl(domain: string) {
  const token = process.env.LOGO_DEV_PUBLISHABLE_KEY || process.env.LOGO_DEV_TOKEN
  if (!token) return null

  const url = new URL(`${LOGO_DEV_IMAGE_BASE_URL}/${domain}`)
  url.searchParams.set('token', token)
  url.searchParams.set('size', '128')
  url.searchParams.set('format', 'png')
  url.searchParams.set('fallback', '404')
  return url
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const domain = normalizeDomain(searchParams.get('domain'))

  if (!domain) {
    return NextResponse.json({ error: 'Zadaj platnú doménu ligy' }, { status: 400 })
  }

  const logoDevUrl = buildLogoDevUrl(domain)
  if (!logoDevUrl) {
    return NextResponse.json({ error: 'Chýba LOGO_DEV_PUBLISHABLE_KEY v env' }, { status: 500 })
  }

  const response = await fetch(logoDevUrl, { cache: 'force-cache', next: { revalidate: 86400 } })
  if (!response.ok) {
    return NextResponse.json({ error: 'Logo sa nenašlo' }, { status: response.status })
  }

  return new NextResponse(response.body, {
    status: response.status,
    headers: {
      'Content-Type': response.headers.get('Content-Type') || 'image/png',
      'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
    },
  })
}
