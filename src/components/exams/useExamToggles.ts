import { useCallback, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { examsApi, type ExamDto } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";

type Patch = Partial<Pick<ExamDto, "saved" | "alertEnabled">>;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null;
}

/** Applies a patch to one exam wherever it lives in the ["exams"] cache (list pages and detail). */
function patchCache(value: unknown, id: string, patch: Patch): unknown {
  if (!isRecord(value)) return value;
  if (Array.isArray(value.pages)) {
    return {
      ...value,
      pages: value.pages.map((p) =>
        isRecord(p) && Array.isArray(p.content)
          ? { ...p, content: p.content.map((e) => (isRecord(e) && e.id === id ? { ...e, ...patch } : e)) }
          : p,
      ),
    };
  }
  if (value.id === id) return { ...value, ...patch };
  return value;
}

type Kind = "save" | "alert";

/**
 * Optimistic bookmark / alert toggles shared by the list and the detail sheet.
 * The UI flips immediately, rolls back with a toast on failure, and reconciles with the server afterwards.
 */
export function useExamToggles() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [pending, setPending] = useState<Set<string>>(new Set());

  const mark = (key: string, on: boolean) =>
    setPending((prev) => {
      const next = new Set(prev);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });

  const mutation = useMutation({
    mutationFn: async (v: { exam: ExamDto; kind: Kind }) => {
      const { exam, kind } = v;
      if (kind === "save") return exam.saved ? examsApi.unsave(exam.id) : examsApi.save(exam.id);
      return exam.alertEnabled ? examsApi.disableAlert(exam.id) : examsApi.enableAlert(exam.id);
    },
    onMutate: async (v) => {
      const key = `${v.kind}:${v.exam.id}`;
      mark(key, true);
      await queryClient.cancelQueries({ queryKey: ["exams"] });
      const snapshots = queryClient.getQueriesData({ queryKey: ["exams"] });
      const patch: Patch = v.kind === "save" ? { saved: !v.exam.saved } : { alertEnabled: !v.exam.alertEnabled };
      queryClient.setQueriesData({ queryKey: ["exams"] }, (old: unknown) => patchCache(old, v.exam.id, patch));
      return { snapshots };
    },
    onSuccess: (_data, v) => {
      const title =
        v.kind === "save"
          ? v.exam.saved ? "Removed from saved exams" : "Saved to your exams"
          : v.exam.alertEnabled ? "Alert turned off" : "Alert on. We will remind you before the deadline.";
      toast({ title });
    },
    onError: (err, v, ctx) => {
      ctx?.snapshots.forEach(([key, data]) => queryClient.setQueryData(key, data));
      toast({
        title: v.kind === "save" ? "Could not update saved exams" : "Could not update the alert",
        description: friendlyErrorText(err),
        variant: "destructive",
      });
    },
    onSettled: (_d, _e, v) => {
      mark(`${v.kind}:${v.exam.id}`, false);
      queryClient.invalidateQueries({ queryKey: ["exams"] });
    },
  });

  const toggleSave = useCallback((exam: ExamDto) => mutation.mutate({ exam, kind: "save" }), [mutation]);
  const toggleAlert = useCallback((exam: ExamDto) => mutation.mutate({ exam, kind: "alert" }), [mutation]);
  const isPending = (kind: Kind, id: string) => pending.has(`${kind}:${id}`);

  return { toggleSave, toggleAlert, isPending };
}
