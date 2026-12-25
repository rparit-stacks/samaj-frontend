import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Download, ExternalLink, Eye, FileText, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { ExamDocumentDto } from "@/lib/api";

export function formatFileSize(bytes: number | null | undefined): string {
  if (bytes == null || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Inline PDF rendering is unreliable on phones/tablets and in WebViews; those open the browser instead. */
function canEmbedPdf(): boolean {
  if (typeof navigator === "undefined") return false;
  const mobile = /Android|iPhone|iPad|iPod|Mobile|; wv\)/i.test(navigator.userAgent);
  if (mobile) return false;
  const nav = navigator as Navigator & { pdfViewerEnabled?: boolean };
  return nav.pdfViewerEnabled !== false;
}

function safeFileName(doc: ExamDocumentDto): string {
  const base = (doc.fileName || doc.title || "document").trim();
  return base.toLowerCase().endsWith(".pdf") ? base : `${base}.pdf`;
}

const rowBtn = "press min-h-11 gap-2";

interface ExamDocumentsListProps {
  documents: ExamDocumentDto[];
}

export function ExamDocumentsList({ documents }: ExamDocumentsListProps) {
  const { toast } = useToast();
  const [viewing, setViewing] = useState<ExamDocumentDto | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const embed = canEmbedPdf();

  if (!documents.length) return null;

  /** Desktop only: save the file through a blob so it downloads instead of previewing. Any failure is reported. */
  const handleDownload = async (e: React.MouseEvent<HTMLAnchorElement>, doc: ExamDocumentDto) => {
    if (!embed) return; // phones: the plain https link opens in the browser
    e.preventDefault();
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
    } catch (err) {
      console.warn("Blob download failed, opening the file link instead", err);
      const a = document.createElement("a");
      a.href = doc.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      document.body.appendChild(a);
      a.click();
      a.remove();
      toast({
        title: "Download did not start",
        description: "We opened the file in a new tab instead. Save it from there.",
        variant: "destructive",
      });
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <>
      <ul className="space-y-3">
        {documents.map((doc) => {
          const size = formatFileSize(doc.sizeBytes);
          return (
            <li key={doc.id} className="rounded-2xl border border-border/60 bg-card p-3">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-destructive" aria-hidden>
                  <FileText className="h-6 w-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm font-semibold leading-snug">{doc.title}</p>
                  <p className="truncate text-xs text-muted-foreground">{[doc.fileName, size].filter(Boolean).join(" · ")}</p>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3">
                {embed ? (
                  <Button type="button" variant="outline" className={rowBtn} onClick={() => setViewing(doc)}>
                    <Eye className="h-4 w-4" aria-hidden />
                    View
                  </Button>
                ) : (
                  <Button variant="outline" className={rowBtn} asChild>
                    <a href={doc.url} target="_blank" rel="noopener noreferrer">
                      <Eye className="h-4 w-4" aria-hidden />
                      View
                    </a>
                  </Button>
                )}
                <Button className={rowBtn} asChild disabled={downloadingId === doc.id}>
                  <a href={doc.url} target="_blank" rel="noopener noreferrer" onClick={(e) => handleDownload(e, doc)}>
                    {downloadingId === doc.id ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Download className="h-4 w-4" aria-hidden />}
                    Download
                  </a>
                </Button>
              </div>
            </li>
          );
        })}
      </ul>

      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="h-[90dvh] sm:max-w-5xl">
          <DialogHeader>
            <DialogTitle className="truncate text-base">{viewing?.title}</DialogTitle>
            <DialogDescription className="sr-only">PDF preview</DialogDescription>
          </DialogHeader>
          {viewing && (
            <div className="flex min-h-0 flex-col gap-3">
              <iframe title={viewing.title} src={viewing.url} className="h-[60dvh] w-full rounded-xl border bg-white" />
              <Button variant="outline" className="press min-h-11 gap-2 self-end" asChild>
                <a href={viewing.url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-4 w-4" aria-hidden />
                  Open in new tab
                </a>
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
