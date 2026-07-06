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

  try {
    const response = await fetch(logoDevUrl, { method: 'HEAD', cache: 'no-store' })
    if (!response.ok && response.status !== 202) {
      return NextResponse.json({ error: 'Logo sa cez Logo.dev nenašlo' }, { status: 404 })
    }
  } catch (error) {
    console.error('Logo.dev lookup failed:', error)
    return NextResponse.json({ error: 'Logo.dev sa nepodarilo overiť' }, { status: 502 })
  }

  const proxyUrl = new URL('/api/logos/league/image', request.url)
  proxyUrl.searchParams.set('domain', domain)

  return NextResponse.json({
    ok: true,
    domain,
    logo_url: `${proxyUrl.pathname}${proxyUrl.search}`,
  })
}
