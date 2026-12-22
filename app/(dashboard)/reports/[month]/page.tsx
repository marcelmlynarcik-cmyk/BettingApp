import { notFound } from 'next/navigation'
import { requireProfile } from '@/lib/auth'
import { buildMonthlyReportData, lastClosedMonth, reportBody } from '@/lib/monthly-report'

export default async function ReportPage({params}: {params:Promise<{month:string}>}) {
  await requireProfile()
  const { month } = await params
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || month > lastClosedMonth()) notFound()
  const report = await buildMonthlyReportData(month)
  return <article className="mx-auto max-w-2xl rounded-2xl bg-white p-3 text-sm text-slate-800 md:p-6"
    dangerouslySetInnerHTML={{ __html: reportBody(report) }} />
}
