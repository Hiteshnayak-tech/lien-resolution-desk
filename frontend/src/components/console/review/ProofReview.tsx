import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Info,
  Maximize2,
  MinusCircle,
  ScanText,
  ShieldAlert,
} from "lucide-react";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, Spinner } from "@/components/ui/feedback";
import { DocumentViewerDialog } from "@/components/DocumentViewer";
import { SectionTitle } from "@/components/console/shared";
import { fetchBlobUrl } from "@/lib/api";
import type { AmountCheck, DateCheck, Doc, DocSummary, Proof } from "@/lib/types";
import { cn, formatBytes, formatDate, formatDateTime, formatINR } from "@/lib/utils";

const CATEGORY_ORDER: Record<string, number> = {
  proof_invoice: 0,
  proof_delivery: 1,
  proof_chat: 2,
  statement: 3,
};

const EXTRACTION_LABEL: Record<string, string> = {
  pdf_text: "Read from PDF text",
  csv_text: "Read from CSV rows",
  image_no_text: "Image — text not read",
  image_text: "Read from image text",
  llm_document: "Read with language model",
  docx_text: "Read from document text",
  txt_text: "Read from text file",
};

function isTextLike(doc: Doc): boolean {
  const mime = doc.mime_type.toLowerCase();
  return mime.startsWith("text/") || mime.includes("csv");
}
function isPdf(doc: Doc): boolean {
  return doc.mime_type.toLowerCase().includes("pdf");
}
function isImage(doc: Doc): boolean {
  return doc.mime_type.toLowerCase().startsWith("image/");
}
function DocIcon({ doc, className }: { doc: Doc; className?: string }) {
  const Icon = isImage(doc) ? ImageIcon : doc.category === "statement" ? FileSpreadsheet : FileText;
  return <Icon className={className} aria-hidden />;
}

/* -------------------------------------------------------------------------- */
/* Check chip in the document header                                          */
/* -------------------------------------------------------------------------- */

function CheckChip({ label, status }: { label: string; status: "match" | "mismatch" | "not_found" }) {
  const tone: BadgeProps["tone"] = status === "match" ? "ok" : status === "mismatch" ? "warn" : "neutral";
  const Icon = status === "match" ? CheckCircle2 : status === "mismatch" ? AlertTriangle : MinusCircle;
  const word = status === "match" ? "match" : status === "mismatch" ? "differs" : "not found";
  return (
    <Badge tone={tone} className="px-1.5 py-0 text-[10.5px]">
      <Icon className="h-3 w-3" aria-hidden />
      {label}: {word}
    </Badge>
  );
}

/* -------------------------------------------------------------------------- */
/* Original file pane                                                         */
/* -------------------------------------------------------------------------- */

type LoadState =
  | { status: "loading" }
  | { status: "ready"; url: string; text: string | null }
  | { status: "error"; message: string };

function OriginalPane({ doc, onOpenLarge }: { doc: Doc; onOpenLarge: (doc: Doc) => void }) {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let alive = true;
    let objectUrl: string | null = null;
    setState({ status: "loading" });
    fetchBlobUrl(`/api/documents/${doc.id}/file`)
      .then(async (url) => {
        if (!alive) {
          URL.revokeObjectURL(url);
          return;
        }
        objectUrl = url;
        let text: string | null = null;
        if (isTextLike(doc)) {
          const res = await fetch(url);
          text = await res.text();
        }
        if (alive) setState({ status: "ready", url, text });
      })
      .catch((err: Error) => {
        if (alive) setState({ status: "error", message: err.message || "The original file could not be loaded." });
      });
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [doc, reloadKey]);

  return (
    <div className="flex h-full flex-col">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="label-caps flex items-center gap-1.5">
          <Eye className="h-3.5 w-3.5" aria-hidden />
          Original file
        </p>
        {state.status === "ready" ? (
          <div className="flex items-center gap-1.5">
            <Button variant="ghost" size="sm" className="h-7 px-2 text-[12px]" onClick={() => onOpenLarge(doc)}>
              <Maximize2 className="h-3.5 w-3.5" aria-hidden />
              Open larger
            </Button>
            <Button asChild variant="ghost" size="sm" className="h-7 px-2 text-[12px]">
              <a href={state.url} download={doc.original_name}>
                <Download className="h-3.5 w-3.5" aria-hidden />
                Download
              </a>
            </Button>
          </div>
        ) : null}
      </div>

      {state.status === "loading" ? (
        <div className="doc-stage flex h-[340px] items-center justify-center rounded-md border border-line">
          <span className="flex items-center gap-2 text-[12.5px] text-muted">
            <Spinner className="h-4 w-4 text-link" />
            Loading the original file…
          </span>
        </div>
      ) : state.status === "error" ? (
        <div role="alert" className="flex h-[340px] flex-col items-center justify-center gap-2 rounded-md border border-danger/30 bg-danger-soft px-5 text-center">
          <AlertCircle className="h-5 w-5 text-danger" aria-hidden />
          <p className="text-[13px] font-medium text-ink">{state.message}</p>
          <Button variant="secondary" size="sm" onClick={() => setReloadKey((k) => k + 1)}>
            Try again
          </Button>
        </div>
      ) : isPdf(doc) ? (
        <iframe
          key={state.url}
          src={`${state.url}#navpanes=0&view=FitH`}
          title={`Original file: ${doc.original_name}`}
          className="h-[340px] w-full rounded-md border border-line bg-white"
        />
      ) : isImage(doc) ? (
        <div className="doc-stage flex h-[340px] items-center justify-center overflow-hidden rounded-md border border-line p-2">
          <img
            src={state.url}
            alt={`Original file: ${doc.original_name}`}
            className="max-h-full max-w-full rounded-sm border border-line bg-white object-contain"
          />
        </div>
      ) : (
        <pre className="h-[340px] overflow-auto whitespace-pre rounded-md border border-line bg-surface p-3 font-mono text-[11.5px] leading-relaxed text-ink">
          {state.text ?? ""}
        </pre>
      )}

      <p className="mt-2 text-[11.5px] leading-snug text-faint">
        The original is shown exactly as uploaded. The automatic reading beside it is a helper, not a verification.
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Automated reading pane                                                     */
/* -------------------------------------------------------------------------- */

function CheckBlock({
  title,
  status,
  lines,
}: {
  title: string;
  status: "match" | "mismatch" | "not_found";
  lines: string[];
}) {
  const Icon = status === "match" ? CheckCircle2 : status === "mismatch" ? AlertTriangle : MinusCircle;
  const statusText = status === "match" ? "Matches the hold" : status === "mismatch" ? "Different value read" : "Not found in the reading";
  return (
    <div className="rounded-md border border-line bg-surface px-3 py-2.5">
      <p className="label-caps text-[10.5px]">{title}</p>
      <p
        className={cn(
          "mt-1 flex items-start gap-1.5 text-[12.5px] font-semibold leading-snug",
          status === "match" && "text-ok",
          status === "mismatch" && "text-warn",
          status === "not_found" && "text-muted",
        )}
      >
        <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        <span>{statusText}</span>
      </p>
      <div className="mt-1.5 space-y-0.5 text-[12px] leading-snug text-muted">
        {lines.map((line) => (
          <p key={line} className="break-words tnum">
            {line}
          </p>
        ))}
      </div>
    </div>
  );
}

function Chips({ items, empty }: { items: { key: string; node: React.ReactNode }[]; empty?: string }) {
  if (items.length === 0) return empty ? <p className="text-[12px] text-faint">{empty}</p> : null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((item) => (
        <span
          key={item.key}
          className="inline-flex max-w-full items-center rounded border border-line bg-surface px-1.5 py-0.5 text-[12px] leading-snug text-ink tnum"
        >
          <span className="truncate">{item.node}</span>
        </span>
      ))}
    </div>
  );
}

function StatementTable({ summary }: { summary: NonNullable<DocSummary["extracted"]["statement"]> }) {
  const rows = [
    ...summary.credits.map((c, i) => ({ ...c, key: `c-${i}`, kind: "credit" as const })),
    ...summary.debits.map((d, i) => ({ ...d, key: `d-${i}`, kind: "debit" as const })),
  ].sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
  if (rows.length === 0) return null;
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <p className="label-caps text-[10.5px]">Rows read from the statement</p>
        <p className="text-[11.5px] text-muted tnum">
          Credits {formatINR(summary.credits_total_paise)} · Debits {formatINR(summary.debits_total_paise)}
        </p>
      </div>
      <div className="mt-1.5 overflow-hidden rounded-md border border-line">
        <table className="w-full border-collapse text-left text-[12px]">
          <thead className="bg-raised">
            <tr>
              <th className="px-2.5 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.05em] text-muted">Date</th>
              <th className="px-2.5 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.05em] text-muted">Description</th>
              <th className="hidden px-2.5 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.05em] text-muted sm:table-cell">Ref</th>
              <th className="px-2.5 py-1.5 text-right text-[10.5px] font-semibold uppercase tracking-[0.05em] text-muted">Amount</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key} className="border-t border-line">
                <td className="whitespace-nowrap px-2.5 py-1.5 align-top text-muted tnum">{row.date ? formatDate(row.date) : "—"}</td>
                <td className="px-2.5 py-1.5 align-top text-ink">
                  <span className="block">{row.description}</span>
                  {row.reference ? <span className="mt-0.5 block text-[11px] text-faint sm:hidden">{row.reference}</span> : null}
                </td>
                <td className="hidden px-2.5 py-1.5 align-top text-muted tnum sm:table-cell">{row.reference || "—"}</td>
                <td
                  className={cn(
                    "whitespace-nowrap px-2.5 py-1.5 text-right align-top font-medium tnum",
                    row.kind === "credit" ? "text-ok" : "text-ink",
                  )}
                >
                  {row.kind === "credit" ? "+" : "−"}
                  {formatINR(row.amount_paise)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StaffReading({ doc }: { doc: Doc }) {
  const summary = doc.summary as DocSummary;
  const amount: AmountCheck = summary.checks.amount;
  const dateCheck: DateCheck = summary.checks.date;
  const extracted = summary.extracted;
  const statement = extracted.statement ?? null;

  const amountLines = [
    typeof amount.expected_paise === "number" ? `Expected: ${formatINR(amount.expected_paise)}` : null,
    amount.found_paise?.length ? `Read: ${amount.found_paise.map((p) => formatINR(p)).join(", ")}` : null,
  ].filter(Boolean) as string[];
  const dateLines = [
    dateCheck.expected_date ? `Credit date: ${formatDate(dateCheck.expected_date)}` : null,
    dateCheck.found_dates?.length ? `Read: ${dateCheck.found_dates.map((d) => formatDate(d)).join(", ")}` : null,
  ].filter(Boolean) as string[];

  return (
    <div className="flex h-full flex-col">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <p className="label-caps flex items-center gap-1.5">
          <ScanText className="h-3.5 w-3.5" aria-hidden />
          Automated reading
        </p>
        <div className="flex items-center gap-1.5">
          {extracted.extraction ? (
            <span className="text-[11px] text-muted">{EXTRACTION_LABEL[extracted.extraction] ?? extracted.extraction}</span>
          ) : null}
          <Badge tone={summary.model.startsWith("local") ? "neutral" : "info"} className="px-1.5 py-0 text-[10.5px]">
            {summary.model}
          </Badge>
        </div>
      </div>

      {/* Alerts first: injection and judgement removal */}
      {summary.flags.length > 0 ? (
        <div className="mb-3 space-y-2">
          {summary.flags.map((flag, i) => (
            <div key={`${flag.code}-${i}`} className="rounded-md border border-warn/30 bg-warn-soft px-3 py-2.5">
              <p className="flex items-start gap-1.5 text-[12.5px] font-semibold leading-snug text-ink">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warn" aria-hidden />
                <span>
                  {flag.code === "instruction_like_text"
                    ? "Possible instruction in the file — not followed"
                    : flag.code === "judgement_language_removed"
                      ? "Judgement language removed from the reading"
                      : "Reviewer alert"}
                </span>
              </p>
              <p className="mt-1 pl-[22px] text-[12px] leading-snug text-muted">{flag.message}</p>
              {flag.snippet ? (
                <div className="mt-2 pl-[22px]">
                  <p className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-muted">Quoted from the file — evidence only</p>
                  <blockquote className="mt-1 rounded border-l-2 border-warn bg-surface px-2.5 py-1.5 font-mono text-[11.5px] leading-relaxed text-ink break-words">
                    {flag.snippet}
                  </blockquote>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      <p className="text-[13.5px] leading-relaxed text-ink">{summary.summary}</p>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <CheckBlock title="Amount" status={amount.status} lines={amountLines} />
        <CheckBlock title="Date" status={dateCheck.status} lines={dateLines} />
      </div>

      {/* Extracted facts */}
      <dl className="mt-3 space-y-2.5">
        {extracted.parties?.length ? (
          <div>
            <dt className="label-caps text-[10.5px]">Names read</dt>
            <dd className="mt-1">
              <Chips items={extracted.parties.map((p, i) => ({ key: `p-${i}`, node: p }))} />
            </dd>
          </div>
        ) : null}
        {extracted.reference_ids?.length ? (
          <div>
            <dt className="label-caps text-[10.5px]">Reference numbers read</dt>
            <dd className="mt-1">
              <Chips items={extracted.reference_ids.map((r, i) => ({ key: `r-${i}`, node: r }))} />
            </dd>
          </div>
        ) : null}
        {extracted.amounts?.length ? (
          <div>
            <dt className="label-caps text-[10.5px]">Amounts read</dt>
            <dd className="mt-1">
              <Chips
                items={Array.from(new Map(extracted.amounts.filter((a) => a.paise != null).map((a) => [a.paise, a])).values()).map(
                  (a, i) => ({ key: `a-${i}`, node: formatINR(a.paise as number) }),
                )}
              />
            </dd>
          </div>
        ) : null}
        {extracted.dates?.length ? (
          <div>
            <dt className="label-caps text-[10.5px]">Dates read</dt>
            <dd className="mt-1">
              <Chips
                items={Array.from(new Map(extracted.dates.map((d) => [d.date ?? d.raw, d])).values()).map((d, i) => ({
                  key: `d-${i}`,
                  node: d.date ? formatDate(d.date) : d.raw,
                }))}
              />
            </dd>
          </div>
        ) : null}
      </dl>

      {statement ? (
        <div className="mt-3">
          <StatementTable summary={statement} />
        </div>
      ) : null}

      {summary.missing.length > 0 ? (
        <div className="mt-3 rounded-md border border-line bg-raised px-3 py-2.5">
          <p className="label-caps text-[10.5px]">Not found or needs a human look</p>
          <ul className="mt-1.5 space-y-1">
            {summary.missing.map((m) => (
              <li key={m} className="flex items-start gap-1.5 text-[12.5px] leading-snug text-muted">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                <span>{m}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-auto space-y-2 pt-4">
        <p className="flex items-start gap-1.5 rounded-md border border-line bg-raised px-2.5 py-2 text-[11.5px] leading-snug text-muted">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          <span>
            Automated reading only. It checks the amount and date for you; it does not verify authenticity and does not decide
            anything. Read the original before you rely on it.
          </span>
        </p>
        <dl className="grid gap-x-4 gap-y-1 text-[11px] leading-snug text-faint sm:grid-cols-[auto_minmax(0,1fr)]">
          <dt className="font-medium text-muted">Fingerprint (SHA-256)</dt>
          <dd className="break-all font-mono text-[10.5px] text-muted">{doc.sha256}</dd>
          <dt className="font-medium text-muted">Read automatically</dt>
          <dd className="tnum">{summary.created_at ? formatDateTime(summary.created_at) : "—"}</dd>
        </dl>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Document card                                                              */
/* -------------------------------------------------------------------------- */

function DocumentCard({
  doc,
  defaultOpen,
  onOpenLarge,
}: {
  doc: Doc;
  defaultOpen: boolean;
  onOpenLarge: (doc: Doc) => void;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [pane, setPane] = useState<"original" | "reading">("original");
  const summary = doc.summary;
  const bodyId = `doc-body-${doc.id}`;

  return (
    <article className="animate-fade-in overflow-hidden rounded-lg border border-line bg-surface">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={bodyId}
        className="flex w-full items-start gap-3 px-3.5 py-3 text-left transition-colors hover:bg-raised/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-link/60 sm:px-4"
      >
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-raised text-link" aria-hidden>
          <DocIcon doc={doc} className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="break-all text-[13.5px] font-semibold leading-snug text-ink">{doc.original_name}</span>
            <Badge tone="outline" className="px-1.5 py-0 text-[10.5px]">
              {doc.category_label}
            </Badge>
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-muted">
            <span>{formatDate(doc.created_at)}</span>
            <span aria-hidden>·</span>
            <span className="tnum">{formatBytes(doc.size_bytes)}</span>
            <span aria-hidden>·</span>
            <span>
              {doc.uploader_role === "holder" ? "Uploaded by the account holder" : `Uploaded by ${doc.uploader_role}`}
            </span>
          </span>
          {summary ? (
            <span className="mt-2 flex flex-wrap items-center gap-1.5">
              <CheckChip label="Amount" status={summary.checks.amount.status} />
              <CheckChip label="Date" status={summary.checks.date.status} />
              {summary.flags.length > 0 || summary.injection_detected ? (
                <Badge tone="warn" className="px-1.5 py-0 text-[10.5px]">
                  <ShieldAlert className="h-3 w-3" aria-hidden />
                  Flagged for a human look
                </Badge>
              ) : null}
            </span>
          ) : null}
        </span>
        <span className="inline-flex shrink-0 items-center gap-1.5 self-center text-[12px] font-medium text-link">
          <span className="hidden sm:inline">{open ? "Hide" : "Open"}</span>
          <ChevronDown className={cn("h-4 w-4 transition-transform duration-150", open && "rotate-180")} aria-hidden />
        </span>
      </button>

      {open ? (
        <div id={bodyId} className="border-t border-line">
          {/* Mobile pane switch */}
          <div className="flex items-center gap-1 border-b border-line bg-raised px-3 py-2 lg:hidden" role="tablist" aria-label="Document view">
            {(
              [
                { key: "original", label: "Original file" },
                { key: "reading", label: "Automated reading" },
              ] as const
            ).map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={pane === t.key}
                onClick={() => setPane(t.key)}
                className={cn(
                  "inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md text-[12.5px] font-medium transition-colors",
                  pane === t.key ? "bg-accent text-accent-ink" : "text-muted hover:bg-surface hover:text-ink",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="grid lg:grid-cols-2">
            <div className={cn("min-w-0 border-line p-3.5 sm:p-4 lg:block lg:border-r", pane !== "original" && "hidden")}>
              <OriginalPane doc={doc} onOpenLarge={onOpenLarge} />
            </div>
            <div className={cn("min-w-0 p-3.5 sm:p-4 lg:block", pane !== "reading" && "hidden")}>
              {summary ? (
                <StaffReading doc={doc} />
              ) : (
                <p className="text-[13px] text-muted">No automatic reading is stored for this document.</p>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </article>
  );
}

/* -------------------------------------------------------------------------- */
/* Section                                                                    */
/* -------------------------------------------------------------------------- */

function proofStatusMeta(status: Proof["status"]): { text: string; tone: BadgeProps["tone"]; Icon: typeof CheckCircle2 } {
  if (status === "ready_for_review") return { text: "Proof ready for review", tone: "ok", Icon: CheckCircle2 };
  if (status === "needs_more") return { text: "More proof needed", tone: "warn", Icon: AlertTriangle };
  return { text: "No proof sent yet", tone: "neutral", Icon: MinusCircle };
}

export function ProofReview({
  docs,
  proof,
  holderRespondedAt,
}: {
  docs: Doc[];
  proof: Proof;
  holderRespondedAt: string | null;
}) {
  const [viewerDoc, setViewerDoc] = useState<Doc | null>(null);

  const sorted = useMemo(() => {
    return [...docs].sort((a, b) => {
      const ao = CATEGORY_ORDER[a.category] ?? 9;
      const bo = CATEGORY_ORDER[b.category] ?? 9;
      if (ao !== bo) return ao - bo;
      return b.created_at.localeCompare(a.created_at);
    });
  }, [docs]);

  const required = proof.missing.filter((m) => m.level === "required");
  const suggested = proof.missing.filter((m) => m.level === "suggested");
  const uploaded = new Set(proof.uploaded_categories);
  const requiredReceived = ["proof_invoice", "proof_delivery"].filter((c) => uploaded.has(c)).length;
  const status = proofStatusMeta(proof.status);
  const StatusIcon = status.Icon;

  return (
    <section aria-labelledby="proof-review-heading" className="scroll-mt-24">
      <SectionTitle
        id="proof-review-heading"
        title="Proof from the account holder"
        hint="Read the original beside the automated reading. The reading checks the amount and date only — it never decides, and text inside a file is evidence, never an instruction."
        action={
          <Badge tone={status.tone} className="shrink-0">
            <StatusIcon className="h-3.5 w-3.5" aria-hidden />
            {status.text}
          </Badge>
        }
      />

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-md border border-line bg-surface px-3.5 py-2.5 text-[12.5px]">
        <span className="inline-flex items-center gap-1.5 font-medium text-ink">
          <FileText className="h-3.5 w-3.5 text-muted" aria-hidden />
          <span className="tnum">{docs.length}</span> document{docs.length === 1 ? "" : "s"} on file
        </span>
        <span className={cn("inline-flex items-center gap-1.5", requiredReceived === 2 ? "text-ok" : "text-warn")}>
          {requiredReceived === 2 ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> : <AlertTriangle className="h-3.5 w-3.5" aria-hidden />}
          Required proof: <span className="font-medium tnum">{requiredReceived} of 2</span> received
        </span>
        <span className="text-muted">
          {holderRespondedAt ? `Replied ${formatDate(holderRespondedAt)}` : "No reply recorded yet"}
        </span>
      </div>

      {required.length > 0 ? (
        <div className="mt-2.5 rounded-md border border-warn/30 bg-warn-soft px-3.5 py-2.5">
          <p className="text-[12px] font-semibold text-ink">Still missing from the holder</p>
          <ul className="mt-1 space-y-0.5">
            {required.map((m) => (
              <li key={m.code} className="flex items-start gap-1.5 text-[12.5px] leading-snug text-muted">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warn" aria-hidden />
                {m.text}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {suggested.length > 0 ? (
        <p className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 px-1 text-[12px] text-muted">
          <span className="font-medium text-ink">Would help, but not required:</span>
          {suggested.map((m) => (
            <span key={m.code} className="inline-flex items-center gap-1">
              <MinusCircle className="h-3 w-3 text-faint" aria-hidden />
              {m.text}
            </span>
          ))}
        </p>
      ) : null}

      {sorted.length === 0 ? (
        <EmptyState
          className="mt-3"
          icon={<FileText className="h-5 w-5" />}
          title="The holder has not sent any proof yet"
          body={
            holderRespondedAt
              ? "A reply was recorded, but no documents are attached to this case."
              : "When proof arrives it will appear here with the original beside the automatic reading. You can still review the money trail and record a recommendation."
          }
        />
      ) : (
        <div className="mt-3 space-y-3">
          {sorted.map((doc, i) => (
            <DocumentCard key={doc.id} doc={doc} defaultOpen={i === 0} onOpenLarge={setViewerDoc} />
          ))}
        </div>
      )}

      <DocumentViewerDialog
        doc={viewerDoc}
        open={viewerDoc !== null}
        onOpenChange={(open) => {
          if (!open) setViewerDoc(null);
        }}
      />
    </section>
  );
}
