import { createHash } from 'node:crypto'
import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  buildMonthlyReportData,
  monthlyReportRecipients,
  renderMonthlyReportHtml,
  sendMonthlyReport,
  validateDelivery,
} from '@/lib/monthly-report'
import { sendPushToAllUsersSafe } from '@/lib/push-notifications'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function isAuthorized(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret) return false

  const url = new URL(request.url)
  const authHeader = request.headers.get('authorization')
  return authHeader === `Bearer ${secret}` || url.searchParams.get('secret') === secret
}

function monthFromRequest(request: Request) {
  const url = new URL(request.url)
  const month = url.searchParams.get('month')
  return month && /^\d{4}-\d{2}$/.test(month) ? month : undefined
}

export async function GET(request: Request) {
  try {
    if (!isAuthorized(request)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const url = new URL(request.url)
    const month = monthFromRequest(request)
    if (url.searchParams.has('month') && !month) return NextResponse.json({error:'Invalid month'}, {status:400})
    const dryRun = url.searchParams.get('send') !== '1'

    if (dryRun) {
      const data = await buildMonthlyReportData(month)
      const html = await renderMonthlyReportHtml(data)

      if (url.searchParams.get('format') === 'json') {
        return NextResponse.json({
          ok: true,
          dryRun: true,
          month: data.monthKey,
          recipients: monthlyReportRecipients(),
          breakfastLoser: data.breakfastLoser?.name,
          issues: data.issues,
          html,
        })
      }

      return new NextResponse(html, {
        headers: {
          'content-type': 'text/html; charset=utf-8',
        },
      })
    }

    const data = await buildMonthlyReportData(month)
    const eventKey = `monthly-report:${data.monthKey}`
    const supabase = createAdminClient()

    const { data: existing, error } = await supabase.from('push_notification_events')
      .select('id, sent_at').eq('event_type', 'monthly-report-email').eq('event_key', eventKey).limit(1)
    if (error) throw error
    if (existing?.length) {
      return NextResponse.json({ skipped: true, month: data.monthKey, confirmed: Boolean(existing[0].sent_at) })
    }

    validateDelivery(data)
    // The existing unique index excludes null auth_user_id. Claim the UUID primary key
    // before SMTP, retaining an unconfirmed claim if delivery becomes ambiguous.
    const id = createHash('sha256').update(eventKey).digest('hex').slice(0, 32)
    const claim = await supabase.from('push_notification_events').insert({
      id, auth_user_id: null, event_type: 'monthly-report-email', event_key: eventKey,
      payload: { month: data.monthKey, state: 'reserved' }, sent_at: null,
    })
    if (claim.error?.code === '23505') return NextResponse.json({ skipped: true, month: data.monthKey })
    if (claim.error) throw claim.error
    const result = await sendMonthlyReport(data)
    const receipt = await supabase.from('push_notification_events').update({
      payload: { month: data.monthKey, state: 'sent', recipients: result.recipients, breakfastLoser: data.breakfastLoser?.name || null },
      sent_at: new Date().toISOString(),
    }).eq('id', id).select('id').single()
    if (receipt.error) throw receipt.error

    await sendPushToAllUsersSafe({
      type: 'monthly_summary',
      dedupeKey: data.monthKey,
      payload: {
        title: 'Mesačný report je hotový',
        body: result.data.breakfastLoser
          ? `${result.data.monthLabel}: raňajky platí ${result.data.breakfastLoser.name}`
          : `${result.data.monthLabel}: report bol odoslaný`,
        url: `/reports/${data.monthKey}`,
        tag: `monthly-summary:${data.monthKey}`,
      },
    })

    return NextResponse.json({
      ok: true,
      sent: true,
      month: result.data.monthKey,
      recipients: result.recipients,
      breakfastLoser: data.breakfastLoser?.name,
    })
  } catch (error) {
    console.error('Monthly report failed:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Monthly report failed' },
      { status: 500 },
    )
  }
}
