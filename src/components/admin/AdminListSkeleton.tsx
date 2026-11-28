import { Skeleton } from "@/components/ui/skeleton";

export function AdminListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-3 border border-rule bg-white p-4" aria-busy="true" aria-label="Loading">
      <div className="flex items-center justify-between gap-4">
        <Skeleton className="h-5 w-40 bg-rule" />
        <Skeleton className="h-8 w-24 bg-rule" />
      </div>
      <div className="space-y-2 pt-2">
        {Array.from({ length: rows }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full bg-rule/80" />
        ))}
      </div>
    </div>
  );
}

export function AdminDashboardSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading dashboard">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="border border-rule bg-white p-5">
          <Skeleton className="h-3 w-24 bg-rule" />
          <Skeleton className="mt-3 h-8 w-16 bg-rule" />
        </div>
      ))}
    </div>
  );
}
