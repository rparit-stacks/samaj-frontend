import { useState } from "react";
import { Download, ExternalLink, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ImageLightbox } from "@/components/ImageLightbox";
import { ShareDialog } from "@/components/dialogs/ShareDialog";
import { FileTile, Chip, useTrackDownload } from "@/components/documents/DocumentParts";
import { categoryLabel, docKind, formatDocDate, formatFileSize } from "@/components/documents/doc-utils";
import type { DocumentDto } from "@/lib/api";

interface DocumentViewerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  document?: DocumentDto | null;
}

/**
 * Images open in the zoomable lightbox. Everything else shows details with plain https links:
 * inline PDF embedding does not render in the Android WebView, so the file opens in the system browser.
 */
export function DocumentViewerDialog({ open, onOpenChange, document: doc }: DocumentViewerDialogProps) {
  const [shareOpen, setShareOpen] = useState(false);
  const trackDownload = useTrackDownload();
  if (!doc) return null;

  const kind = docKind(doc);
  if (kind === "image") {
    return <ImageLightbox images={[{ url: doc.fileUrl, alt: doc.title }]} open={open} onClose={() => onOpenChange(false)} />;
  }

  const meta = [formatFileSize(doc.fileSize), formatDocDate(doc.createdAt)].filter(Boolean).join(" · ");

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <div className="flex items-start gap-3 pr-6">
              <FileTile kind={kind} />
              <div className="min-w-0 space-y-1 text-left">
                <DialogTitle className="line-clamp-3 text-left">{doc.title}</DialogTitle>
                {meta && <DialogDescription className="text-left">{meta}</DialogDescription>}
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-3">
            {doc.category && (
              <div className="flex flex-wrap gap-1.5">
                <Chip tone="bg-primary/10 text-primary">{categoryLabel(doc.category)}</Chip>
              </div>
            )}
            {doc.description && <p className="text-sm leading-relaxed text-foreground">{doc.description}</p>}
            <p className="rounded-xl bg-muted/60 p-3 text-sm text-muted-foreground">
              Open the file in your browser to read it, or download it to keep a copy.
            </p>
          </div>

          <DialogFooter>
            <Button variant="outline" className="press gap-2" onClick={() => setShareOpen(true)}>
              <Share2 className="h-4 w-4" aria-hidden />
              Share
            </Button>
            <Button asChild variant="outline" className="press gap-2">
              <a href={doc.fileUrl} target="_blank" rel="noopener noreferrer" onClick={() => trackDownload(doc)}>
                <Download className="h-4 w-4" aria-hidden />
                Download
              </a>
            </Button>
            <Button asChild className="press gap-2">
              <a href={doc.fileUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-4 w-4" aria-hidden />
                Open in browser
              </a>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ShareDialog open={shareOpen} onOpenChange={setShareOpen} title={doc.title} url={doc.fileUrl} />
    </>
  );
}
