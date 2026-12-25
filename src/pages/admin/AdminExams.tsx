import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Calendar, GraduationCap, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { AdminFilterBar, AdminListSkeleton, AdminPageHeader, StatusChip, type ChipTone } from "@/components/admin/kit";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { adminExamApi } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";

const typeTone = (t: string): ChipTone => {
  const map: Record<string, ChipTone> = { upsc: "primary", ssc: "info", banking: "success", state: "warning" };
  return map[t.toLowerCase()] ?? "neutral";
};

function formatDate(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export default function AdminExams() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { confirm, confirmDialog } = useConfirm();
  const [searchQuery, setSearchQuery] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const { data: exams, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ["admin", "exams", "list"],
    queryFn: () => adminExamApi.list({ page: 0, size: 100 }),
  });

  const filteredExams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = exams?.content ?? [];
    if (!q) return list;
    return list.filter(
      (e) => e.title.toLowerCase().includes(q) || e.description.toLowerCase().includes(q) || e.type.toLowerCase().includes(q),
    );
  }, [exams, searchQuery]);

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminExamApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "exams"] });
      toast.success("Exam deleted");
    },
    onError: (err) => toast.error(friendlyErrorText(err)),
    onSettled: () => setDeletingId(null),
  });

  const handleDelete = async (id: string, title: string) => {
    const ok = await confirm({
      title: "Delete this exam?",
      description: `"${title}" and its attached papers and documents will be permanently removed. This cannot be undone.`,
      confirmLabel: "Delete exam",
      destructive: true,
    });
    if (!ok) return;
    setDeletingId(id);
    deleteMutation.mutate(id);
  };

  const total = exams?.content?.length ?? 0;

  return (
    <AdminLayout>
      <AdminPageHeader
        title="Exams & Scholarships"
        description="Manage listings, structured papers and PDF documents."
        actions={
          <Button asChild className="press min-h-12 sm:min-h-10">
            <Link to="/admin/exams/new"><Plus className="mr-2 h-4 w-4" aria-hidden />Create exam</Link>
          </Button>
        }
      />
      <AdminFilterBar search={searchQuery} onSearchChange={setSearchQuery} searchPlaceholder="Search exams by title, type or description" />

      {isLoading ? (
        <AdminListSkeleton rows={5} />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} retrying={isRefetching} />
      ) : filteredExams.length === 0 ? (
        total === 0 ? (
          <EmptyState icon={<GraduationCap className="h-8 w-8 text-primary" />} title="No exams yet" description="Create the first exam or scholarship listing so members can see it." action={{ label: "Create exam", onClick: () => navigate("/admin/exams/new") }} />
        ) : (
          <EmptyState icon="search" title="No exams match your search" description="Try a different keyword." action={{ label: "Clear search", onClick: () => setSearchQuery("") }} />
        )
      ) : (
        <ul className="space-y-3">
          {filteredExams.map((exam, i) => (
            <li
              key={exam.id}
              style={{ "--i": Math.min(i, 8) } as React.CSSProperties}
              className="rise-in flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center"
            >
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold text-foreground">{exam.title}</h3>
                  <StatusChip label={exam.type} tone={typeTone(exam.type)} />
                  {exam.expired && <StatusChip label="Expired" tone="danger" />}
                </div>
                <p className="mb-2 line-clamp-2 text-sm text-muted-foreground">{exam.description}</p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  {formatDate(exam.lastDate) && (
                    <span className="flex items-center gap-1"><Calendar className="h-3 w-3" aria-hidden />Last date: {formatDate(exam.lastDate)}</span>
                  )}
                  {formatDate(exam.examDate) && (
                    <span className="flex items-center gap-1"><Calendar className="h-3 w-3" aria-hidden />Exam: {formatDate(exam.examDate)}</span>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
                <Button asChild variant="outline" className="press min-h-11">
                  <Link to={`/admin/exams/${exam.id}/edit`}><Pencil className="mr-2 h-4 w-4" aria-hidden />Edit</Link>
                </Button>
                <Button
                  variant="outline"
                  className="press min-h-11 text-destructive"
                  disabled={deletingId === exam.id}
                  onClick={() => handleDelete(exam.id, exam.title)}
                >
                  {deletingId === exam.id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <Trash2 className="mr-2 h-4 w-4" aria-hidden />}
                  Delete
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {confirmDialog}
    </AdminLayout>
  );
}
