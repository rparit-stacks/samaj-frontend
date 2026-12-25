import { useEffect, useMemo, useState } from "react";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { Bookmark, Bell, GraduationCap, Loader2, Search, X } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { ExamDetailDialog } from "@/components/dialogs/ExamDetailDialog";
import { ExamCard, ExamListSkeleton, DeadlineChip } from "@/components/exams/ExamParts";
import { compareByDeadline, deadlineOf, typeLabel } from "@/components/exams/exam-utils";
import { useExamToggles } from "@/components/exams/useExamToggles";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useToast } from "@/hooks/use-toast";
import { friendlyErrorText } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { examsApi, type ExamDto } from "@/lib/api";

type Tab = "all" | "saved" | "alerts";
type Status = "all" | "new" | "old";

const TABS: { id: Tab; label: string }[] = [
  { id: "all", label: "All exams" },
  { id: "saved", label: "Saved" },
  { id: "alerts", label: "Alerts" },
];
const STATUSES: { id: Status; label: string }[] = [
  { id: "all", label: "Any status" },
  { id: "new", label: "New" },
  { id: "old", label: "Closed" },
];

const chipBase =
  "press inline-flex h-11 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const chipOn = "border-primary bg-primary text-primary-foreground";
const chipOff = "border-input bg-card text-foreground";

const PAGE_SIZE = 15;

export default function Exams() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchText, setSearchText] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [status, setStatus] = useState<Status>("all");
  const [tab, setTab] = useState<Tab>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<ExamDto | null>(null);
  const [knownTypes, setKnownTypes] = useState<string[]>([]);
  const { toggleSave, toggleAlert, isPending } = useExamToggles();
  const q = useDebouncedValue(searchText.trim(), 350);

  const listQuery = useInfiniteQuery({
    queryKey: ["exams", tab, q || undefined, typeFilter || undefined, status],
    queryFn: ({ pageParam }) => {
      if (tab === "saved") return examsApi.listSaved({ page: pageParam as number, size: PAGE_SIZE });
      if (tab === "alerts") return examsApi.listAlerts({ page: pageParam as number, size: PAGE_SIZE });
      return examsApi.list({
        page: pageParam as number,
        size: PAGE_SIZE,
        q: q || undefined,
        type: typeFilter || undefined,
        filter: status === "all" ? undefined : status,
      });
    },
    initialPageParam: 0,
    getNextPageParam: (last) => (last.number + 1 < last.totalPages ? last.number + 1 : undefined),
  });

  const loaded = useMemo(() => (listQuery.data?.pages ?? []).flatMap((p) => p.content), [listQuery.data]);

  // Saved and alert lists come without server filters, so search, type and status apply on the device there.
  const exams = useMemo(() => {
    let list = loaded;
    if (tab !== "all") {
      const needle = q.toLowerCase();
      list = list.filter((e) => {
        if (needle && !`${e.title} ${e.type}`.toLowerCase().includes(needle)) return false;
        if (typeFilter && e.type.toLowerCase() !== typeFilter.toLowerCase()) return false;
        const closed = deadlineOf(e)?.closed ?? false;
        if (status === "new" && closed) return false;
        if (status === "old" && !closed) return false;
        return true;
      });
    }
    return [...list].sort(compareByDeadline);
  }, [loaded, tab, q, typeFilter, status]);

  // Category chips come from the exams the API has returned so far; they stay put while a filter narrows the list.
  useEffect(() => {
    if (loaded.length === 0) return;
    setKnownTypes((prev) => {
      const seen = new Map(prev.map((t) => [t.toLowerCase(), t]));
      loaded.forEach((e) => {
        const t = e.type?.trim();
        if (t && !seen.has(t.toLowerCase())) seen.set(t.toLowerCase(), t);
      });
      return seen.size === prev.length ? prev : Array.from(seen.values()).sort((a, b) => a.localeCompare(b));
    });
  }, [loaded]);

  const closingSoon = useMemo(
    () => exams.filter((e) => { const d = deadlineOf(e); return d && !d.closed && d.days !== null && d.days <= 7; }).slice(0, 6),
    [exams],
  );

  // Detail: shown from the list row immediately, then replaced with the full record (paper, documents).
  const examIdFromQuery = searchParams.get("examId");
  useEffect(() => {
    if (examIdFromQuery) setSelectedId(examIdFromQuery);
  }, [examIdFromQuery]);

  const detailQuery = useQuery({
    queryKey: ["exams", "detail", selectedId],
    queryFn: () => examsApi.get(selectedId!),
    enabled: !!selectedId,
  });

  useEffect(() => {
    if (detailQuery.isError && selectedId && !snapshot && !detailQuery.data) {
      toast({ title: "Could not open this exam", description: friendlyErrorText(detailQuery.error), variant: "destructive" });
      closeDetail();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detailQuery.isError]);

  const selectedExam = useMemo(() => {
    const base = detailQuery.data ?? snapshot;
    if (!base) return undefined;
    const live = loaded.find((e) => e.id === base.id);
    return live ? { ...base, saved: live.saved, alertEnabled: live.alertEnabled } : base;
  }, [detailQuery.data, snapshot, loaded]);

  const openDetail = (exam: ExamDto) => {
    setSnapshot(exam);
    setSelectedId(exam.id);
  };

  function closeDetail() {
    setSelectedId(null);
    setSnapshot(null);
    if (searchParams.has("examId")) {
      const next = new URLSearchParams(searchParams);
      next.delete("examId");
      setSearchParams(next, { replace: true });
    }
  }

  const filtersActive = !!q || !!typeFilter || status !== "all";
  const clearFilters = () => {
    setSearchText("");
    setTypeFilter("");
    setStatus("all");
  };

  let content: React.ReactNode;
  if (listQuery.isLoading) {
    content = <ExamListSkeleton />;
  } else if (listQuery.isError) {
    content = <ErrorState error={listQuery.error} onRetry={() => listQuery.refetch()} retrying={listQuery.isRefetching} />;
  } else if (exams.length === 0) {
    const copy =
      filtersActive
        ? { icon: "search", title: "No exams match", description: "Try a different search or clear the filters." }
        : tab === "saved"
          ? { icon: <Bookmark className="h-8 w-8 text-primary" />, title: "No saved exams yet", description: "Tap the bookmark on an exam to keep it here." }
          : tab === "alerts"
            ? { icon: <Bell className="h-8 w-8 text-primary" />, title: "No alerts yet", description: "Turn on the bell on an exam to get reminded before its deadline." }
            : { icon: <GraduationCap className="h-8 w-8 text-primary" />, title: "No exams listed yet", description: "Exams and scholarships will appear here as soon as they are announced." };
    content = (
      <div className="rounded-2xl border border-border bg-card shadow-card">
        <EmptyState
          icon={copy.icon}
          title={copy.title}
          description={copy.description}
          action={
            filtersActive
              ? { label: "Clear filters", onClick: clearFilters }
              : tab !== "all"
                ? { label: "Browse all exams", onClick: () => setTab("all") }
                : undefined
          }
        />
      </div>
    );
  } else {
    content = (
      <>
        <div className={cn("grid gap-4 md:grid-cols-2", listQuery.isRefetching && !listQuery.isFetchingNextPage && "opacity-70 transition-opacity")}>
          {exams.map((exam, i) => (
            <ExamCard
              key={exam.id}
              exam={exam}
              index={i}
              onOpen={() => openDetail(exam)}
              onSave={() => toggleSave(exam)}
              onAlert={() => toggleAlert(exam)}
              savePending={isPending("save", exam.id)}
              alertPending={isPending("alert", exam.id)}
            />
          ))}
        </div>
        {listQuery.isFetchNextPageError && (
          <p role="alert" className="mt-4 text-center text-sm text-destructive">
            {friendlyErrorText(listQuery.error)}
          </p>
        )}
        {listQuery.hasNextPage && (
          <div className="flex justify-center pt-6">
            <Button variant="outline" className="press min-h-11 min-w-[180px] gap-2" onClick={() => listQuery.fetchNextPage()} disabled={listQuery.isFetchingNextPage}>
              {listQuery.isFetchingNextPage && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
              {listQuery.isFetchingNextPage ? "Loading" : "Show more exams"}
            </Button>
          </div>
        )}
      </>
    );
  }

  return (
    <AppLayout title="Exams" pullToRefresh={async () => { await queryClient.refetchQueries({ queryKey: ["exams"], type: "active" }); }}>
      <div className="mx-auto max-w-5xl">
        <div className="sticky top-0 z-20 space-y-3 border-b border-border/60 bg-background/95 px-4 pb-3 pt-3 backdrop-blur md:px-6">
          <div className="hidden md:block">
            <h1 className="text-2xl font-bold">Exams and scholarships</h1>
            <p className="text-sm text-muted-foreground">Deadlines, eligibility and notices in one place</p>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              type="search"
              aria-label="Search exams"
              placeholder="Search exams"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="pl-11 pr-11"
            />
            {searchText && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchText("")}
                className="press absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-muted-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div role="radiogroup" aria-label="Show exams" className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1 md:max-w-md">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={tab === t.id}
                onClick={() => setTab(t.id)}
                className={cn(
                  "press min-h-[40px] rounded-lg px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  tab === t.id ? "bg-card text-primary shadow-sm" : "text-muted-foreground",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 scrollbar-hide md:mx-0 md:px-0" role="group" aria-label="Filter exams">
            {STATUSES.map((s) => (
              <button key={s.id} type="button" aria-pressed={status === s.id} onClick={() => setStatus(s.id)} className={cn(chipBase, status === s.id ? chipOn : chipOff)}>
                {s.label}
              </button>
            ))}
            {knownTypes.length > 0 && <span aria-hidden className="h-6 w-px shrink-0 bg-border" />}
            {knownTypes.length > 0 && (
              <button type="button" aria-pressed={!typeFilter} onClick={() => setTypeFilter("")} className={cn(chipBase, !typeFilter ? chipOn : chipOff)}>
                All types
              </button>
            )}
            {knownTypes.map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={typeFilter.toLowerCase() === t.toLowerCase()}
                onClick={() => setTypeFilter(t)}
                className={cn(chipBase, typeFilter.toLowerCase() === t.toLowerCase() ? chipOn : chipOff)}
              >
                {typeLabel(t)}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-6 p-4 pb-24 md:p-6 md:pb-6">
          {!listQuery.isLoading && !listQuery.isError && closingSoon.length > 0 && (
            <section aria-label="Closing soon" className="space-y-3">
              <h2 className="text-lg font-bold">Closing soon</h2>
              <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 scrollbar-hide md:mx-0 md:px-0">
                {closingSoon.map((exam) => (
                  <button
                    key={exam.id}
                    type="button"
                    onClick={() => openDetail(exam)}
                    className="press-sm w-64 shrink-0 snap-start space-y-2 rounded-2xl border border-border/60 bg-card p-3.5 text-left shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <DeadlineChip exam={exam} />
                    <p className="line-clamp-2 text-sm font-semibold leading-snug">{exam.title}</p>
                  </button>
                ))}
              </div>
            </section>
          )}
          {content}
        </div>
      </div>

      <ExamDetailDialog
        open={!!selectedId && !!selectedExam}
        onOpenChange={(o) => { if (!o) closeDetail(); }}
        exam={selectedExam}
        detailLoading={detailQuery.isLoading}
        detailError={detailQuery.isError}
        onRetryDetail={() => detailQuery.refetch()}
      />
    </AppLayout>
  );
}
