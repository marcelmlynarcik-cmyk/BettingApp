import { Skeleton } from '@/components/ui/skeleton'

function MetricSkeleton() {
  return (
    <div className="rounded-2xl border border-border/70 bg-white/75 p-4 shadow-sm">
      <Skeleton className="h-3 w-28" />
      <Skeleton className="mt-4 h-8 w-36" />
      <Skeleton className="mt-3 h-4 w-24" />
    </div>
  )
}

export default function DashboardLoading() {
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <section className="rounded-[28px] border border-border/70 bg-gradient-to-br from-amber-50/90 via-card to-orange-50/75 p-5 shadow-sm md:p-7">
        <div className="grid gap-6 xl:grid-cols-[1.4fr_0.9fr]">
          <div className="space-y-5">
            <Skeleton className="h-7 w-40 rounded-full" />
            <div className="space-y-3">
              <Skeleton className="h-12 w-64" />
              <Skeleton className="h-5 w-full max-w-2xl" />
              <Skeleton className="h-5 w-3/4 max-w-xl" />
            </div>
            <div className="grid gap-3 md:grid-cols-[1.2fr_0.8fr]">
              <div className="rounded-[24px] border border-border/70 bg-white/75 p-4 shadow-sm">
                <Skeleton className="h-3 w-36" />
                <Skeleton className="mt-4 h-14 w-56" />
                <div className="mt-4 grid gap-2 sm:grid-cols-3">
                  <Skeleton className="h-16 rounded-2xl" />
                  <Skeleton className="h-16 rounded-2xl" />
                  <Skeleton className="h-16 rounded-2xl" />
                </div>
                <Skeleton className="mt-3 h-24 rounded-2xl" />
              </div>
              <div className="rounded-[24px] border border-border/70 bg-white/75 p-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-3 w-36" />
                  <Skeleton className="h-6 w-20 rounded-full" />
                </div>
                <Skeleton className="mt-4 h-[92px] rounded-2xl" />
                <div className="mt-3 flex justify-between">
                  <Skeleton className="h-4 w-20" />
                  <Skeleton className="h-4 w-20" />
                </div>
              </div>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
            <MetricSkeleton />
            <MetricSkeleton />
            <MetricSkeleton />
          </div>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <MetricSkeleton key={index} />
        ))}
      </div>

      <section className="rounded-2xl border border-border/70 bg-card p-4 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-4">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-10 w-28 rounded-xl" />
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-32 rounded-2xl" />
          ))}
        </div>
      </section>
    </div>
  )
}
