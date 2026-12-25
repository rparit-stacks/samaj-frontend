import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Download, ExternalLink, Eye, FileText, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { ExamDocumentDto } from "@/lib/api";

export function formatFileSize(bytes: number | null | undefined): string {
  if (bytes == null || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Inline PDF rendering is unreliable on phones/tablets; open those in a new tab instead. */
function canEmbedPdf(): boolean {
  if (typeof navigator === "undefined") return false;
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  if (mobile) return false;
  const nav = navigator as Navigator & { pdfViewerEnabled?: boolean };
  return nav.pdfViewerEnabled !== false;
}

function safeFileName(doc: ExamDocumentDto): string {
  const base = (doc.fileName || doc.title || "document").trim();
  return base.toLowerCase().endsWith(".pdf") ? base : `${base}.pdf`;
}

interface ExamDocumentsListProps {
  documents: ExamDocumentDto[];
}

export function ExamDocumentsList({ documents }: ExamDocumentsListProps) {
  const { toast } = useToast();
  const [viewing, setViewing] = useState<ExamDocumentDto | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  if (!documents.length) return null;

  const handleView = (doc: ExamDocumentDto) => {
    if (canEmbedPdf()) {
      setViewing(doc);
    } else {
      window.open(doc.url, "_blank", "noopener,noreferrer");
    }
  };

  const handleDownload = async (doc: ExamDocumentDto) => {
    setDownloadingId(doc.id);
    try {
      const res = await fetch(doc.url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(new Blob([blob], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = safeFileName(doc);
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
    } catch {
      // Cross-origin fetch blocked or failed: let the browser handle the file directly.
      const win = window.open(doc.url, "_blank", "noopener,noreferrer");
      if (!win) {
        toast({
          title: "Could not download",
          description: "Please allow pop-ups or use the View option.",
          variant: "destructive",
        });
      }
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <>
      <div className="space-y-2">
        <h4 className="font-semibold flex items-center gap-2 text-sm">
          <FileText className="h-4 w-4 text-primary" />
          Documents (PDF)
        </h4>
        <ul className="space-y-2">
          {documents.map((doc) => (
            <li
              key={doc.id}
              className="flex flex-col gap-2 rounded-lg border bg-muted/30 p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium truncate">{doc.title}</p>
                <p className="text-xs text-muted-foreground truncate">
                  {doc.fileName}
                  {formatFileSize(doc.sizeBytes) ? ` · ${formatFileSize(doc.sizeBytes)}` : ""}
                </p>
              </div>
              <div className="flex gap-2 shrink-0">
                <Button type="button" variant="outline" size="sm" onClick={() => handleView(doc)}>
                  <Eye className="h-4 w-4 mr-1" />
                  View
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleDownload(doc)}
                  disabled={downloadingId === doc.id}
                >
                  {downloadingId === doc.id ? (
                    <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4 mr-1" />
                  )}
                  Download
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="w-[calc(100vw-1.25rem)] max-w-5xl h-[90vh] p-3 sm:p-4 flex flex-col gap-2">
          <DialogHeader className="p-0 pr-8">
            <DialogTitle className="text-base truncate">{viewing?.title}</DialogTitle>
          </DialogHeader>
          {viewing && (
            <>
              <iframe
                title={viewing.title}
                src={viewing.url}
                className="flex-1 w-full rounded border bg-white"
              />
              <div className="flex justify-end">
                <Button variant="outline" size="sm" asChild>
                  <a href={viewing.url} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4 mr-1" />
                    Open in new tab
                  </a>
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
