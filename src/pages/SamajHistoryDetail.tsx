import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Calendar, Clock, MapPin } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { samajHistoryApi } from "@/lib/api";
import { ErrorState } from "@/components/ui/error-state";
import { OptimizedImage } from "@/components/ui/optimized-image";
import { HistoryDetailSkeleton, TypeBadge, formatHistoryDate } from "@/components/history/history-parts";

export default function SamajHistoryDetail() {
  const { id } = useParams<{ id: string }>();
  const numericId = id ? Number.parseInt(id, 10) : NaN;
  const validId = Number.isFinite(numericId);

  const query = useQuery({
    queryKey: ["samaj-history", "detail", numericId],
    queryFn: () => samajHistoryApi.get(numericId),
    enabled: validId,
  });
  const data = query.data;

  return (
    <AppLayout title="History" backTo="/history">
      <div className="mx-auto max-w-2xl p-4 md:p-6">
        {!validId ? (
          <ErrorState error={{ status: 404 }} title="Entry not found" message="This link does not point to a history entry." />
        ) : query.isLoading ? (
          <HistoryDetailSkeleton />
        ) : query.isError || !data ? (
          <ErrorState error={query.error} onRetry={() => query.refetch()} retrying={query.isRefetching} />
        ) : (
          <article className="space-y-5 rise-in">
            {data.imageUrl && (
              <div className="aspect-[16/9] w-full overflow-hidden rounded-2xl bg-muted shadow-card">
                <OptimizedImage
                  src={data.imageUrl}
                  alt={data.title}
                  containerClassName="h-full w-full"
                  className="h-full w-full object-cover"
                />
              </div>
            )}

            <header className="space-y-3">
              <TypeBadge type={data.type} />
              <h1 className="text-2xl font-bold leading-tight tracking-tight md:text-3xl">{data.title}</h1>
            </header>

            <dl className="divide-y divide-border/60 rounded-2xl border border-border/60 bg-card">
              {data.date && (
                <div className="flex items-start gap-3 p-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Calendar className="h-5 w-5" aria-hidden />
                  </span>
                  <div>
                    <dt className="text-xs text-muted-foreground">Date</dt>
                    <dd className="text-sm font-medium">{formatHistoryDate(data.date, true)}</dd>
                  </div>
                </div>
              )}
              {data.time && (
                <div className="flex items-start gap-3 p-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Clock className="h-5 w-5" aria-hidden />
                  </span>
                  <div>
                    <dt className="text-xs text-muted-foreground">Time</dt>
                    <dd className="text-sm font-medium">{data.time}</dd>
                  </div>
                </div>
              )}
              {data.location && (
                <div className="flex items-start gap-3 p-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <MapPin className="h-5 w-5" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <dt className="text-xs text-muted-foreground">Location</dt>
                    <dd className="break-words text-sm font-medium">{data.location}</dd>
                  </div>
                </div>
              )}
            </dl>

            {data.description && (
              <p className="max-w-[68ch] whitespace-pre-wrap break-words text-base leading-[1.7] text-foreground">
                {data.description}
              </p>
            )}

            <p className="flex items-center gap-2 border-t border-border/60 pt-4 text-xs text-muted-foreground">
              <BookOpen className="h-4 w-4" aria-hidden />
              Samaj community record
            </p>
          </article>
        )}
      </div>
    </AppLayout>
  );
}
