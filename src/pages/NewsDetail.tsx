import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Calendar, Eye, Share2, Bookmark } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { ShareDialog } from "@/components/dialogs/ShareDialog";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";
import { OptimizedImage } from "@/components/ui/optimized-image";
import { NewsCard } from "@/components/ui/news-card";
import { NewsCardSkeleton } from "@/components/ui/skeleton-loaders";
import { EmptyState } from "@/components/ui/empty-state";
import { ArticleBody } from "@/components/news/article-body";
import { formatNewsDate } from "@/components/news/news-parts";
import { newsApi, type NewsItem } from "@/lib/api";

// Saved articles are kept on this device only (the server has no "saved news" feature).
const SAVED_NEWS_KEY = "samaj.savedNews";

function readSavedNews(): number[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(SAVED_NEWS_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((n): n is number => typeof n === "number") : [];
  } catch {
    return [];
  }
}

function ArticleSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Loading article">
      <Skeleton className="aspect-[16/9] w-full rounded-2xl" />
      <Skeleton className="h-6 w-28 rounded-full" />
      <Skeleton className="h-8 w-full" />
      <Skeleton className="h-8 w-2/3" />
      <Skeleton className="h-4 w-40" />
      <div className="flex gap-3">
        <Skeleton className="h-12 flex-1 rounded-xl" />
        <Skeleton className="h-12 flex-1 rounded-xl" />
      </div>
      <div className="space-y-3 pt-2">
        {[100, 95, 100, 88, 100, 70].map((w, i) => (
          <Skeleton key={i} className="h-4" style={{ width: `${w}%` }} />
        ))}
      </div>
    </div>
  );
}

export default function NewsDetail() {
  const { id } = useParams();
  const numericId = id ? Number(id) : NaN;
  const validId = !Number.isNaN(numericId);
  const { toast } = useToast();
  const [shareOpen, setShareOpen] = useState(false);
  const [saved, setSaved] = useState(() => readSavedNews().includes(numericId));

  useEffect(() => {
    setSaved(readSavedNews().includes(numericId));
  }, [numericId]);

  const toggleSaved = () => {
    const current = readSavedNews();
    const next = saved ? current.filter((n) => n !== numericId) : [...current, numericId];
    try {
      localStorage.setItem(SAVED_NEWS_KEY, JSON.stringify(next));
    } catch {
      // Storage blocked (private mode): still flip the button so it reflects the tap.
    }
    setSaved(!saved);
    toast({ title: saved ? "Removed from saved" : "Saved on this device" });
  };

  const articleQuery = useQuery({
    queryKey: ["news", "detail", numericId],
    enabled: validId,
    queryFn: () => newsApi.get(numericId),
  });
  const news = articleQuery.data;

  const recsQuery = useQuery({
    queryKey: ["news", "recommendations", numericId],
    enabled: validId,
    queryFn: () => newsApi.getRecommendations(numericId, 4),
  });

  if (!validId) {
    return (
      <AppLayout title="News">
        <ErrorState error={{ status: 404 }} title="Article not found" message="This link does not point to a news article." />
      </AppLayout>
    );
  }

  return (
    <AppLayout title="News" backTo="/news">
      <div className="mx-auto max-w-3xl space-y-8 p-4 md:p-6">
        {articleQuery.isLoading ? (
          <ArticleSkeleton />
        ) : articleQuery.isError || !news ? (
          <ErrorState
            error={articleQuery.error}
            onRetry={() => articleQuery.refetch()}
            retrying={articleQuery.isRefetching}
          />
        ) : (
          <div className="space-y-5 rise-in">
            {news.imageUrl && (
              <div className="aspect-[16/9] w-full overflow-hidden rounded-2xl bg-muted shadow-card">
                <OptimizedImage
                  src={news.imageUrl}
                  alt={news.title}
                  containerClassName="h-full w-full"
                  className="h-full w-full object-cover"
                />
              </div>
            )}

            <header className="space-y-3">
              {news.categoryName && (
                <Badge className="bg-primary/10 px-3 py-1 text-xs font-semibold text-primary hover:bg-primary/10">
                  {news.categoryName}
                </Badge>
              )}
              <h1 className="text-2xl font-bold leading-tight tracking-tight md:text-3xl">{news.title}</h1>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                {news.publishedAt && (
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-4 w-4" aria-hidden />
                    {formatNewsDate(news.publishedAt)}
                  </span>
                )}
                {typeof news.views === "number" && news.views > 0 && (
                  <span className="inline-flex items-center gap-1.5">
                    <Eye className="h-4 w-4" aria-hidden />
                    {news.views} views
                  </span>
                )}
              </div>
            </header>

            <div className="flex gap-3">
              <Button
                type="button"
                className="press min-h-12 flex-1 gap-2"
                onClick={() => setShareOpen(true)}
              >
                <Share2 className="h-5 w-5" />
                Share
              </Button>
              <Button
                type="button"
                variant={saved ? "secondary" : "outline"}
                className="press min-h-12 flex-1 gap-2"
                aria-pressed={saved}
                onClick={toggleSaved}
              >
                <Bookmark className={saved ? "h-5 w-5 fill-current" : "h-5 w-5"} />
                {saved ? "Saved" : "Save"}
              </Button>
            </div>
            <ShareDialog open={shareOpen} onOpenChange={setShareOpen} title={news.title} url={window.location.href} />

            {news.summary && (
              <p className="max-w-[68ch] border-l-4 border-secondary pl-4 text-base font-medium leading-relaxed text-foreground/80">
                {news.summary}
              </p>
            )}

            <ArticleBody content={news.content ?? ""} />
          </div>
        )}

        <section className="space-y-3" aria-labelledby="recommended-news">
          <h2 id="recommended-news" className="text-lg font-bold">
            Recommended news
          </h2>
          {recsQuery.isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <NewsCardSkeleton key={i} variant="compact" />
              ))}
            </div>
          ) : recsQuery.isError ? (
            <ErrorState
              compact
              error={recsQuery.error}
              onRetry={() => recsQuery.refetch()}
              retrying={recsQuery.isRefetching}
            />
          ) : recsQuery.data && recsQuery.data.length > 0 ? (
            <div className="space-y-3">
              {recsQuery.data.map((item: NewsItem) => (
                <NewsCard
                  key={item.id}
                  id={String(item.id)}
                  title={item.title}
                  summary={item.summary}
                  category={item.categoryName}
                  date={formatNewsDate(item.publishedAt)}
                  image={item.imageUrl ?? undefined}
                  isPinned={item.pinned}
                  isNew={false}
                  variant="compact"
                />
              ))}
            </div>
          ) : (
            <EmptyState icon="news" title="No other articles yet" description="Check back soon for more news." className="py-8" />
          )}
        </section>
      </div>
    </AppLayout>
  );
}
