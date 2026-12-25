import { Clock, Download, Eye, File as FileIcon, FileImage, FileSpreadsheet, FileText, Presentation, CheckCircle2, XCircle, Lock, Globe } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { documentsApi, type DocumentDto } from "@/lib/api";
import { useQueryClient } from "@tanstack/react-query";
import {
  KIND_LABEL, KIND_TONE, categoryLabel, docKind, formatDocDate, formatFileSize, type FileKind,
} from "./doc-utils";

const KIND_ICON: Record<FileKind, LucideIcon> = {
  pdf: FileText, doc: FileText, sheet: FileSpreadsheet, slides: Presentation, image: FileImage, text: FileText, other: FileIcon,
};

export function FileTile({ kind, className }: { kind: FileKind; className?: string }) {
  const Icon = KIND_ICON[kind];
  return (
    <div
      className={cn("flex h-14 w-14 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl", KIND_TONE[kind], className)}
      aria-hidden
    >
      <Icon className="h-6 w-6" />
      <span className="text-[10px] font-bold leading-none">{KIND_LABEL[kind]}</span>
    </div>
  );
}

/** Records the download in the background; the file itself opens through a plain https link. */
export function useTrackDownload() {
  const queryClient = useQueryClient();
  return (doc: DocumentDto) => {
    documentsApi
      .recordDownload(doc.id)
      .then(() => queryClient.invalidateQueries({ queryKey: ["documents"] }))
      .catch((err) => console.warn("Could not record download", err));
  };
}

export function StatusChip({ doc }: { doc: DocumentDto }) {
  if (doc.approved)
    return <Chip tone="bg-success/10 text-success" icon={CheckCircle2}>Approved</Chip>;
  if (doc.rejectionReason)
    return <Chip tone="bg-destructive/10 text-destructive" icon={XCircle}>Rejected</Chip>;
  return <Chip tone="bg-secondary/25 text-secondary-foreground" icon={Clock}>Pending review</Chip>;
}

export function VisibilityChip({ doc }: { doc: DocumentDto }) {
  return doc.visibility === "PRIVATE" ? (
    <Chip tone="bg-muted text-muted-foreground" icon={Lock}>Private</Chip>
  ) : (
    <Chip tone="bg-muted text-muted-foreground" icon={Globe}>Public</Chip>
  );
}

export function Chip({ children, tone, icon: Icon }: { children: React.ReactNode; tone: string; icon?: LucideIcon }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium", tone)}>
      {Icon && <Icon className="h-3.5 w-3.5" aria-hidden />}
      {children}
    </span>
  );
}

interface DocumentRowProps {
  doc: DocumentDto;
  index: number;
  onView: () => void;
  /** Show category and status chips used on the "mine" screen. */
  showStatus?: boolean;
  showCategory?: boolean;
}

export function DocumentRow({ doc, index, onView, showStatus, showCategory = true }: DocumentRowProps) {
  const trackDownload = useTrackDownload();
  const kind = docKind(doc);
  const size = formatFileSize(doc.fileSize);
  const date = formatDocDate(doc.createdAt);
  const meta = [size, date, doc.downloadCount > 0 ? `${doc.downloadCount} ${doc.downloadCount === 1 ? "download" : "downloads"}` : ""].filter(Boolean);

  return (
    <li
      className="rise-in rounded-2xl border border-border bg-card p-4 shadow-card"
      style={{ "--i": Math.min(index, 8) } as React.CSSProperties}
    >
      <div className="flex items-start gap-3">
        <FileTile kind={kind} />
        <div className="min-w-0 flex-1 space-y-1.5">
          <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug text-foreground">{doc.title}</h3>
          {meta.length > 0 && <p className="text-xs text-muted-foreground">{meta.join(" · ")}</p>}
          {(showCategory || showStatus) && (
            <div className="flex flex-wrap gap-1.5">
              {showCategory && doc.category && <Chip tone="bg-primary/10 text-primary">{categoryLabel(doc.category)}</Chip>}
              {showStatus && <VisibilityChip doc={doc} />}
              {showStatus && <StatusChip doc={doc} />}
            </div>
          )}
          {showStatus && doc.rejectionReason && (
            <p className="rounded-lg bg-destructive/5 px-3 py-2 text-xs text-foreground">
              <span className="font-semibold">Reason: </span>
              {doc.rejectionReason}
            </p>
          )}
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Button variant="outline" className="press min-h-11 gap-2" onClick={onView}>
          <Eye className="h-4 w-4" aria-hidden />
          View
        </Button>
        <Button asChild className="press min-h-11 gap-2">
          <a href={doc.fileUrl} target="_blank" rel="noopener noreferrer" onClick={() => trackDownload(doc)}>
            <Download className="h-4 w-4" aria-hidden />
            Download
          </a>
        </Button>
      </div>
    </li>
  );
}

export function DocumentListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <ul className="space-y-3" aria-busy="true" aria-label="Loading documents">
      {Array.from({ length: rows }).map((_, i) => (
        <li key={i} className="rounded-2xl border border-border bg-card p-4 shadow-card">
          <div className="flex items-start gap-3">
            <Skeleton className="h-14 w-14 shrink-0 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-4/5" />
              <Skeleton className="h-3 w-1/2" />
              <Skeleton className="h-6 w-24 rounded-full" />
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Skeleton className="h-11 rounded-md" />
            <Skeleton className="h-11 rounded-md" />
          </div>
        </li>
      ))}
    </ul>
  );
}
