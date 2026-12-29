import { useMemo, useRef, useState, type DragEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Circle,
  Eye,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Info,
  MinusCircle,
  Paperclip,
  ScanText,
  ShieldAlert,
  Upload,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, Spinner } from "@/components/ui/feedback";
import { ApiError, api } from "@/lib/api";
import {
  localizeFlag,
  localizeMissingItem,
  localizedSummaryNarrative,
  t,
  type Lang,
} from "@/lib/i18n";
import { useToast } from "@/lib/toast";
import type { Doc, DocSummary, HolderView, Proof } from "@/lib/types";
import { cn, formatBytes, formatDate, formatINR } from "@/lib/utils";

const CATEGORIES = ["proof_invoice", "proof_delivery", "proof_chat", "statement"] as const;
const REQUIRED = ["proof_invoice", "proof_delivery"] as const;
const SUGGESTED = ["proof_chat", "statement"] as const;
const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXT = ["pdf", "jpg", "jpeg", "png", "webp", "csv"];

function nextCategory(proof: Proof): string {
  const uploaded = new Set(proof.uploaded_categories);
  for (const cat of [...REQUIRED, ...SUGGESTED]) {
    if (!uploaded.has(cat)) return cat;
  }
  return "proof_invoice";
}

function validateFile(lang: Lang, file: File): string | null {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!ALLOWED_EXT.includes(ext)) return t(lang, "uploadErrType");
  if (file.size === 0) return t(lang, "uploadErrEmpty");
  if (file.size > MAX_BYTES) return t(lang, "uploadErrSize");
  return null;
}

function ProofStatusBadge({ status, lang }: { status: Proof["status"]; lang: Lang }) {
  if (status === "ready_for_review") {
    return (
      <Badge tone="ok" className="shrink-0">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
        {t(lang, "proofStatusReady")}
      </Badge>
    );
  }
  if (status === "needs_more") {
    return (
      <Badge tone="warn" className="shrink-0">
        <AlertCircle className="h-3.5 w-3.5" aria-hidden />
        {t(lang, "proofStatusNeedsMore")}
      </Badge>
    );
  }
  return (
    <Badge tone="neutral" className="shrink-0">
      <Circle className="h-3 w-3" aria-hidden />
      {t(lang, "proofStatusNotStarted")}
    </Badge>
  );
}

function CategoryRow({ cat, uploaded, required, lang }: { cat: string; uploaded: boolean; required: boolean; lang: Lang }) {
  return (
    <li className="flex items-start gap-2.5">
      {uploaded ? (
        <CheckCircle2 className="mt-0.5 h-[17px] w-[17px] shrink-0 text-ok" aria-hidden />
      ) : (
        <Circle className={cn("mt-0.5 h-[17px] w-[17px] shrink-0", required ? "text-warn" : "text-faint")} aria-hidden />
      )}
      <div className="min-w-0 flex-1">
        <p className="text-[13.5px] font-medium leading-snug text-ink">{t(lang, `cat_${cat}`)}</p>
        <p className="text-[12px] leading-snug text-muted">
          {uploaded ? t(lang, "proofUploaded") : required ? t(lang, "proofMissingRequired") : t(lang, "proofMissingSuggested")}
        </p>
      </div>
      <Badge tone={uploaded ? "ok" : "neutral"} className="ml-2 shrink-0">
        {required ? t(lang, "proofRequired") : t(lang, "proofSuggested")}
      </Badge>
    </li>
  );
}

function CheckBox({
  label,
  statusText,
  tone,
  lines,
}: {
  label: string;
  statusText: string;
  tone: "ok" | "warn" | "neutral";
  lines: string[];
}) {
  const Icon = tone === "ok" ? CheckCircle2 : tone === "warn" ? AlertCircle : MinusCircle;
  return (
    <div className="rounded-md border border-line bg-surface px-3 py-2.5">
      <p className="label-caps text-[10.5px]">{label}</p>
      <p
        className={cn(
          "mt-1 flex items-start gap-1.5 text-[13px] font-medium leading-snug",
          tone === "ok" && "text-ok",
          tone === "warn" && "text-warn",
          tone === "neutral" && "text-muted",
        )}
      >
        <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        <span className="text-ink">{statusText}</span>
      </p>
      <div className="mt-1.5 space-y-0.5 text-[12px] leading-snug text-muted">
        {lines.map((line) => (
          <p key={line} className="break-words">
            {line}
          </p>
        ))}
      </div>
    </div>
  );
}

function DocReading({ doc, lang }: { doc: Doc; lang: Lang }) {
  const [expanded, setExpanded] = useState(false);
  const summary = doc.summary as DocSummary;
  const amount = summary.checks.amount;
  const dateCheck = summary.checks.date;
  const imageFallback = summary.extracted.extraction === "image_no_text";
  const showNarrative = lang === "en" || imageFallback || expanded;
  const dateLocale = lang === "en" ? "en" : lang;

  const amountFound = (amount.found_paise ?? []).map((p) => formatINR(p));
  const dateFound = (dateCheck.found_dates ?? []).map((d) => formatDate(d, dateLocale));

  return (
    <div className="border-t border-line bg-raised px-3.5 py-3.5 sm:px-4">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p className="label-caps inline-flex items-center gap-1.5">
          <ScanText className="h-3.5 w-3.5" aria-hidden />
          {t(lang, "docAutomated")}
        </p>
        <p className="text-[11.5px] text-faint">{t(lang, "docModel", { model: summary.model })}</p>
      </div>

      {showNarrative ? (
        <p className="mt-2 max-w-[72ch] text-[13.5px] leading-relaxed text-ink">{localizedSummaryNarrative(lang, summary)}</p>
      ) : null}
      {lang !== "en" && !imageFallback ? (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="link mt-2 inline-flex items-center gap-1 text-[12.5px]"
        >
          {expanded ? t(lang, "docHideReading") : t(lang, "docOriginalReading")}
          <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", expanded && "rotate-180")} aria-hidden />
        </button>
      ) : null}

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <CheckBox
          label={t(lang, "checkAmount")}
          statusText={
            amount.status === "match"
              ? t(lang, "checkMatch")
              : amount.status === "mismatch"
                ? t(lang, "checkAmountMismatch")
                : t(lang, "checkAmountNotFound")
          }
          tone={amount.status === "match" ? "ok" : amount.status === "mismatch" ? "warn" : "neutral"}
          lines={[
            ...(typeof amount.expected_paise === "number"
              ? [t(lang, "checkExpectedAmount", { value: formatINR(amount.expected_paise) })]
              : []),
            ...(amountFound.length ? [t(lang, "checkFoundAmounts", { value: amountFound.join(", ") })] : []),
          ]}
        />
        <CheckBox
          label={t(lang, "checkDate")}
          statusText={
            dateCheck.status === "match"
              ? t(lang, "checkDateMatch")
              : dateCheck.status === "mismatch"
                ? t(lang, "checkDateMismatch")
                : t(lang, "checkDateNotFound")
          }
          tone={dateCheck.status === "match" ? "ok" : dateCheck.status === "mismatch" ? "warn" : "neutral"}
          lines={[
            ...(dateCheck.expected_date ? [t(lang, "checkExpectedDate", { value: formatDate(dateCheck.expected_date, lang) })] : []),
            ...(dateFound.length ? [t(lang, "checkFoundDates", { value: dateFound.join(", ") })] : []),
          ]}
        />
      </div>

      {summary.missing.length > 0 ? (
        <div className="mt-3">
          <p className="label-caps text-[10.5px]">{t(lang, "proofNotesTitle")}</p>
          <ul className="mt-1.5 space-y-1">
            {summary.missing.map((item) => (
              <li key={item} className="flex items-start gap-1.5 text-[12.5px] leading-snug text-muted">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                <span>{localizeMissingItem(lang, "document_note", item)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {summary.flags.length > 0 ? (
        <div className="mt-3 space-y-2">
          <p className="sr-only">{t(lang, "docFlagsTitle")}</p>
          {summary.flags.map((flag, i) => (
            <div
              key={`${flag.code}-${i}`}
              className="flex items-start gap-2 rounded-md border border-warn/25 bg-warn-soft px-3 py-2 text-[12.5px] leading-snug text-ink"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warn" aria-hidden />
              <span>{localizeFlag(lang, flag.code, flag.message)}</span>
            </div>
          ))}
        </div>
      ) : null}

      <p className="mt-3 flex items-start gap-1.5 text-[12px] leading-snug text-muted">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        <span>{t(lang, "docAutomatedDisclaimer")}</span>
      </p>
    </div>
  );
}

export function HolderProofSection({
  data,
  lang,
  onUploaded,
  onOpenDoc,
}: {
  data: HolderView;
  lang: Lang;
  onUploaded: (view: HolderView) => void;
  onOpenDoc: (doc: Doc) => void;
}) {
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [category, setCategory] = useState<string>(() => nextCategory(data.proof));
  const [file, setFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const uploaded = useMemo(() => new Set(data.proof.uploaded_categories), [data.proof.uploaded_categories]);

  function pickFile(next: File | null) {
    if (!next) {
      setFile(null);
      return;
    }
    const problem = validateFile(lang, next);
    if (problem) {
      setError(problem);
      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    setError(null);
    setFile(next);
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragOver(false);
    if (uploading) return;
    const dropped = e.dataTransfer?.files?.[0] ?? null;
    if (dropped) pickFile(dropped);
  }

  async function submit() {
    if (uploading) return;
    if (!file) {
      setError(t(lang, "uploadErrNoFile"));
      return;
    }
    const form = new FormData();
    form.append("category", category);
    form.append("file", file, file.name);
    setUploading(true);
    setError(null);
    try {
      const view = await api<HolderView>("/api/holder/documents", { method: "POST", body: form });
      onUploaded(view);
      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
      setCategory(nextCategory(view.proof));
      toast.push({ tone: "success", title: t(lang, "uploadSuccessTitle"), description: t(lang, "uploadSuccessBody") });
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0;
      const message = err instanceof Error ? err.message : "";
      setError(
        status === 413
          ? t(lang, "uploadErrSize")
          : status === 415
            ? t(lang, "uploadErrType")
            : status === 400
              ? /empty/i.test(message)
                ? t(lang, "uploadErrEmpty")
                : t(lang, "uploadErrGeneric")
              : t(lang, "uploadErrGeneric"),
      );
    } finally {
      setUploading(false);
    }
  }

  return (
    <>
      <section id="proof" aria-labelledby="proof-heading" className="card scroll-mt-20 overflow-hidden">
        <div className="border-b border-line px-4 py-4 sm:px-5">
          <div className="flex items-start justify-between gap-3">
            <h2 id="proof-heading" className="text-[18px] font-semibold tracking-[-0.01em] text-ink">
              {t(lang, "proofTitle")}
            </h2>
            <ProofStatusBadge status={data.proof.status} lang={lang} />
          </div>
          <p className="mt-1.5 max-w-[64ch] text-[13.5px] leading-relaxed text-muted">{t(lang, "proofIntro")}</p>
        </div>

        <div className="space-y-5 p-4 sm:p-5">
          <div className="rounded-lg border border-line bg-raised p-3.5 sm:p-4">
            <p className="label-caps">{t(lang, "catProofHeading")}</p>
            <ul className="mt-2.5 space-y-2.5">
              {REQUIRED.map((cat) => (
                <CategoryRow key={cat} cat={cat} uploaded={uploaded.has(cat)} required lang={lang} />
              ))}
            </ul>
            <p className="label-caps mt-4 border-t border-line pt-3.5">{t(lang, "catOptionalHeading")}</p>
            <ul className="mt-2.5 space-y-2.5">
              {SUGGESTED.map((cat) => (
                <CategoryRow key={cat} cat={cat} uploaded={uploaded.has(cat)} required={false} lang={lang} />
              ))}
            </ul>
          </div>

          {data.active_hold ? (
            <div>
              <h3 id="upload-heading" tabIndex={-1} className="text-[15px] font-semibold text-ink focus:outline-none">
                {t(lang, "uploadWhat")}
              </h3>
              <div role="radiogroup" aria-labelledby="upload-heading" className="mt-2.5 grid gap-2 sm:grid-cols-2">
                {CATEGORIES.map((cat) => {
                  const selected = category === cat;
                  return (
                    <label
                      key={cat}
                      className={cn(
                        "flex cursor-pointer items-start gap-2.5 rounded-md border p-3 transition-colors duration-150",
                        "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-link/60 has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-surface",
                        selected ? "border-link bg-accent-soft/70" : "border-line bg-surface hover:bg-raised",
                        uploading && "cursor-not-allowed opacity-60",
                      )}
                    >
                      <input
                        type="radio"
                        name="proof-category"
                        value={cat}
                        checked={selected}
                        disabled={uploading}
                        onChange={() => {
                          setCategory(cat);
                          setError(null);
                        }}
                        className="sr-only"
                      />
                      <span
                        className={cn(
                          "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                          selected ? "border-link" : "border-line-strong",
                        )}
                        aria-hidden
                      >
                        {selected ? <span className="h-2 w-2 rounded-full bg-link" /> : null}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[13.5px] font-medium leading-snug text-ink">{t(lang, `cat_${cat}`)}</span>
                        <span className="mt-0.5 block text-[12px] leading-snug text-muted">{t(lang, `uploadHelp_${cat}`)}</span>
                      </span>
                    </label>
                  );
                })}
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!uploading) setDragOver(true);
                }}
                onDragLeave={(e) => {
                  if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
                  setDragOver(false);
                }}
                onDrop={onDrop}
                className={cn(
                  "mt-3 rounded-lg border-2 border-dashed px-4 py-4 transition-colors duration-150",
                  dragOver ? "border-link bg-accent-soft/60" : "border-line-strong bg-raised/60",
                  error && !file && "border-danger/45",
                )}
              >
                <input
                  ref={inputRef}
                  id="proof-file"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp,.csv,application/pdf,image/jpeg,image/png,image/webp,text/csv"
                  className="sr-only"
                  disabled={uploading}
                  onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
                />
                {file ? (
                  <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 sm:justify-start">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-surface text-link" aria-hidden>
                      <FileText className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1 basis-[180px]">
                      <span className="block break-all text-[13.5px] font-medium leading-snug text-ink">{file.name}</span>
                      <span className="block text-[12px] text-muted tnum">{formatBytes(file.size)}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setFile(null);
                        setError(null);
                        if (inputRef.current) inputRef.current.value = "";
                      }}
                      disabled={uploading}
                      className="link shrink-0 text-[12.5px] disabled:opacity-50"
                    >
                      {t(lang, "uploadRemove")}
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center gap-2 text-center">
                    <div className="flex flex-col items-center gap-2 sm:flex-row">
                      <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()} disabled={uploading}>
                        <Paperclip className="h-3.5 w-3.5" aria-hidden />
                        {t(lang, "uploadChoose")}
                      </Button>
                      <span className="text-[13px] text-muted">{dragOver ? t(lang, "dropActive") : t(lang, "uploadDrop")}</span>
                    </div>
                    <p className="text-[12px] text-faint">{t(lang, "uploadTypes")}</p>
                  </div>
                )}
              </div>

              {error ? (
                <p className="field-error" role="alert">
                  <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
                  <span>{error}</span>
                </p>
              ) : null}

              <div className="mt-3.5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <Button size="lg" onClick={() => void submit()} disabled={uploading || !file} className="w-full sm:w-auto">
                  {uploading ? <Spinner className="h-4 w-4" /> : <Upload className="h-4 w-4" aria-hidden />}
                  {uploading ? t(lang, "uploading") : t(lang, "uploadSubmit")}
                </Button>
                {uploading ? (
                  <p className="text-[12.5px] text-muted" role="status">
                    {t(lang, "uploadProgress")}
                  </p>
                ) : null}
              </div>
              {uploading ? (
                <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-line" aria-hidden>
                  <div className="h-full w-1/3 animate-pulse-dot rounded-full bg-link" />
                </div>
              ) : null}
            </div>
          ) : (
            <p className="flex items-start gap-2 rounded-md border border-line bg-raised px-3.5 py-3 text-[13px] leading-relaxed text-muted">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ok" aria-hidden />
              <span>{t(lang, "resolvedProofNote")}</span>
            </p>
          )}
        </div>
      </section>

      <section id="docs" aria-labelledby="docs-heading" className="card scroll-mt-20 overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5">
          <h2 id="docs-heading" className="text-[16px] font-semibold tracking-[-0.01em] text-ink">
            {t(lang, "yourDocsTitle")}
          </h2>
          {data.documents.length > 0 ? (
            <Badge tone="neutral" className="tnum">
              {data.documents.length}
            </Badge>
          ) : null}
        </div>
        <div className="p-4 sm:p-5">
          {data.documents.length === 0 ? (
            <EmptyState
              compact
              icon={<FileText className="h-5 w-5" />}
              title={data.active_hold ? t(lang, "yourDocsEmpty") : t(lang, "yourDocsEmptyResolved")}
            />
          ) : (
            <div className="space-y-3.5">
              {data.documents.map((doc) => {
                const isImage = doc.mime_type.startsWith("image/");
                const isCsv = doc.category === "statement" && doc.mime_type.includes("csv");
                const Icon = isImage ? ImageIcon : isCsv ? FileSpreadsheet : FileText;
                return (
                  <article key={doc.id} className="animate-fade-in overflow-hidden rounded-lg border border-line bg-surface">
                    <div className="flex flex-wrap items-start gap-3 px-3.5 py-3 sm:px-4">
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-raised text-link" aria-hidden>
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1 basis-[180px]">
                        <p className="break-all text-[13.5px] font-semibold leading-snug text-ink">{doc.original_name}</p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12px] text-muted">
                          <span>{t(lang, `cat_${doc.category}`)}</span>
                          <span aria-hidden>·</span>
                          <span>{t(lang, "uploadedOn", { date: formatDate(doc.created_at, lang) })}</span>
                          <span aria-hidden>·</span>
                          <span className="tnum">{formatBytes(doc.size_bytes)}</span>
                        </p>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onOpenDoc(doc)}
                        aria-label={t(lang, "openDocA11y", { name: doc.original_name })}
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden />
                        {t(lang, "docOpen")}
                      </Button>
                    </div>
                    {doc.summary ? <DocReading doc={doc} lang={lang} /> : null}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
