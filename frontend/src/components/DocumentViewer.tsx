import { useEffect, useState } from "react";
import { Download, ExternalLink, FileQuestion } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import { fetchBlobUrl } from "@/lib/api";
import type { Doc } from "@/lib/types";
import { formatBytes } from "@/lib/utils";

export interface ViewerLabels {
  title: string;
  loading: string;
  error: string;
  download: string;
  newTab: string;
  unavailable: string;
  text: string;
  close: string;
}

const DEFAULT_LABELS: ViewerLabels = {
  title: "Original document",
  loading: "Opening the original file…",
  error: "The original file could not be shown here. Try downloading it.",
  download: "Download",
  newTab: "Open in new tab",
  unavailable: "Preview is not available for this file type in the browser.",
  text: "Text in the file",
  close: "Close",
};

type Kind = "pdf" | "image" | "text" | "other";

function kindOf(doc: Doc): Kind {
  const mime = doc.mime_type.toLowerCase();
  if (mime.includes("pdf")) return "pdf";
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("text/") || mime.includes("csv")) return "text";
  return "other";
}

export function DocumentViewerDialog({
  doc,
  open,
  onOpenChange,
  labels,
}: {
  doc: Doc | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  labels?: Partial<ViewerLabels>;
}) {
  const l = { ...DEFAULT_LABELS, ...labels };
  const [url, setUrl] = useState<string | null>(null);
  const [text, setText] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const kind = doc ? kindOf(doc) : "other";

  useEffect(() => {
    if (!open || !doc) return;
    let cancelled = false;
    let objectUrl: string | null = null;
    setUrl(null);
    setText(null);
    setError(null);
    setLoading(true);
    fetchBlobUrl(`/api/documents/${doc.id}/file`)
      .then(async (blobUrl) => {
        if (cancelled) {
          URL.revokeObjectURL(blobUrl);
          return;
        }
        objectUrl = blobUrl;
        setUrl(blobUrl);
        if (kindOf(doc) === "text") {
          const res = await fetch(blobUrl);
          const content = await res.text();
          if (!cancelled) setText(content);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message || l.error);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, doc?.id]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={doc?.original_name ?? l.title}
        description={doc ? `${doc.category_label} · ${formatBytes(doc.size_bytes)} · ${doc.mime_type}` : undefined}
        closeLabel={l.close}
        className="max-w-4xl"
      >
        <div className="doc-stage relative flex min-h-[280px] flex-1 items-center justify-center overflow-auto bg-raised p-3 sm:p-4">
          {loading ? (
            <div className="flex flex-col items-center gap-2.5 py-16 text-muted">
              <Spinner className="h-5 w-5 text-link" />
              <p className="text-[13px]">{l.loading}</p>
            </div>
          ) : error ? (
            <p role="alert" className="max-w-sm py-16 text-center text-[13px] leading-relaxed text-danger">
              {error}
            </p>
          ) : url && kind === "pdf" ? (
            <iframe
              src={`${url}#view=FitH`}
              title={doc?.original_name ?? l.title}
              className="h-[62vh] min-h-[320px] w-full rounded-md border border-line bg-white"
            />
          ) : url && kind === "image" ? (
            <img
              src={url}
              alt={doc?.original_name ?? l.title}
              className="max-h-[62vh] w-auto max-w-full rounded-md border border-line bg-white object-contain"
            />
          ) : url && kind === "text" ? (
            <div className="w-full self-stretch">
              <p className="label-caps mb-2">{l.text}</p>
              <pre className="max-h-[56vh] overflow-auto whitespace-pre-wrap break-words rounded-md border border-line bg-surface p-3 font-sans text-[12.5px] leading-relaxed text-ink">
                {text ?? ""}
              </pre>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 py-16 text-muted">
              <FileQuestion className="h-6 w-6" aria-hidden />
              <p className="max-w-xs text-center text-[13px]">{l.unavailable}</p>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface px-4 py-3 sm:px-5">
          <p className="min-w-0 flex-1 truncate text-[12px] text-faint">{doc?.original_name}</p>
          <div className="flex items-center gap-2">
            {url ? (
              <>
                <Button asChild variant="secondary" size="sm">
                  <a href={url} download={doc?.original_name}>
                    <Download className="h-3.5 w-3.5" aria-hidden />
                    {l.download}
                  </a>
                </Button>
                <Button asChild variant="secondary" size="sm">
                  <a href={url} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                    {l.newTab}
                  </a>
                </Button>
              </>
            ) : null}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
