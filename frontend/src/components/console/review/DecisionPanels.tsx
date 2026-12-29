import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Eye,
  Gavel,
  Globe,
  Info,
  Languages,
  Send,
  ShieldAlert,
  Undo2,
} from "lucide-react";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/form";
import { Spinner } from "@/components/ui/feedback";
import { OUTCOME_META, OutcomeBadge, ROLE_LABEL } from "@/components/console/shared";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/lib/toast";
import type {
  Outcome,
  OutcomeKey,
  Recommendation,
  Role,
  StaffDetail,
} from "@/lib/types";
import { cn, formatDate, formatDateTime, formatINR, parseDate, parseRupeesToPaise } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

export function approvalEffect(outcome: OutcomeKey, amountPaise: number | null, heldPaise: number): string {
  switch (outcome) {
    case "release":
      return `release ${formatINR(heldPaise)} in full`;
    case "partial_release":
      return `release ${formatINR(amountPaise ?? 0)} and leave ${formatINR(Math.max(heldPaise - (amountPaise ?? 0), 0))} on hold`;
    case "continue_hold":
      return `keep ${formatINR(heldPaise)} on hold`;
    case "escalate":
      return `keep ${formatINR(heldPaise)} on hold and mark the case as escalated for the police`;
    default:
      return "apply this outcome";
  }
}

function roleText(role: string | null | undefined): string {
  if (!role) return "Staff";
  return ROLE_LABEL[role as Role] ?? role;
}

function ReasonTabs({ reason, reasonHi, reasonMr, audience }: { reason: string; reasonHi?: string | null; reasonMr?: string | null; audience: "holder" | "staff" }) {
  const langs = useMemo(
    () =>
      [
        { key: "en", label: "English", lang: "en", text: reason },
        { key: "hi", label: "हिंदी", lang: "hi", text: reasonHi ?? "" },
        { key: "mr", label: "मराठी", lang: "mr", text: reasonMr ?? "" },
      ].filter((l) => l.key === "en" || l.text.trim().length > 0),
    [reason, reasonHi, reasonMr],
  );
  const [active, setActive] = useState("en");
  const current = langs.find((l) => l.key === active) ?? langs[0];
  const missing: string[] = [];
  if (!reasonHi?.trim()) missing.push("Hindi");
  if (!reasonMr?.trim()) missing.push("Marathi");

  return (
    <div>
      <p className="label-caps text-[10px]">{audience === "holder" ? "Reason the account holder reads" : "Reason recorded with the recommendation"}</p>
      {langs.length > 1 ? (
        <div className="mt-2 inline-flex rounded-md border border-line bg-raised p-0.5" role="tablist" aria-label="Reason language">
          {langs.map((l) => (
            <button
              key={l.key}
              type="button"
              role="tab"
              aria-selected={current.key === l.key}
              onClick={() => setActive(l.key)}
              className={cn(
                "h-7 rounded px-2.5 text-[12px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-link/60",
                current.key === l.key ? "bg-surface text-ink shadow-[0_0_0_1px_rgb(var(--line))]" : "text-muted hover:text-ink",
              )}
            >
              {l.label}
            </button>
          ))}
        </div>
      ) : null}
      <p lang={current.lang} className="mt-2 text-[13.5px] leading-relaxed text-ink">
        {current.text}
      </p>
      {missing.length > 0 ? (
        <p className="mt-2 flex items-start gap-1.5 text-[11.5px] leading-snug text-muted">
          <Languages className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          No {missing.join(" or ")} translation recorded. For those languages the holder sees the English reason with a note that the
          translation is unavailable.
        </p>
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Final outcome banner                                                       */
/* -------------------------------------------------------------------------- */

export function OutcomeBanner({ outcome }: { outcome: Outcome }) {
  const meta = OUTCOME_META[outcome.outcome] ?? OUTCOME_META.continue_hold;
  const Icon = meta.Icon;
  const released = outcome.outcome === "release" || outcome.outcome === "partial_release";
  const isPolice = outcome.source === "police_direction";
  const headline =
    outcome.outcome === "release"
      ? `Release in full${typeof outcome.amount_paise === "number" ? ` — ${formatINR(outcome.amount_paise)}` : ""}`
      : outcome.outcome === "partial_release"
        ? `Partial release — ${formatINR(outcome.amount_paise)}`
        : outcome.outcome === "continue_hold"
          ? "Hold continues"
          : "Escalated to the police";
  const subline =
    outcome.outcome === "release"
      ? `The bank released ${formatINR(outcome.amount_paise)} back to the account holder.`
      : outcome.outcome === "partial_release"
        ? `${formatINR(outcome.amount_paise)} was released. The rest of the hold stays in place.`
        : outcome.outcome === "continue_hold"
          ? isPolice
            ? "The police directed that the hold continue. The bank's hold stays in place."
            : "The hold stays in place while the review or investigation continues."
          : "The case was sent to the cyber-crime unit for direction. The hold stays in place for now.";

  return (
    <section
      aria-labelledby="outcome-title"
      className={cn(
        "overflow-hidden rounded-lg border bg-surface",
        released ? "border-ok/40" : "border-warn/45",
      )}
    >
      <div className={cn("flex items-start gap-3 border-b px-4 py-4 sm:px-5", released ? "border-ok/25 bg-ok-soft/50" : "border-warn/25 bg-warn-soft/50")}>
        <span
          className={cn(
            "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface",
            released ? "text-ok" : "text-warn",
          )}
          aria-hidden
        >
          <Icon className="h-[18px] w-[18px]" strokeWidth={2} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="label-caps text-[10.5px]">{isPolice ? "Police direction · recorded" : "Bank decision · final"}</p>
            <Badge tone={released ? "ok" : "warn"} className="px-1.5 py-0 text-[10.5px]">
              <Gavel className="h-3 w-3" aria-hidden />
              {outcome.outcome === "escalate" ? "Escalated" : "Recorded"}
            </Badge>
          </div>
          <h2 id="outcome-title" className="mt-0.5 text-[19px] font-semibold leading-snug tracking-[-0.015em] text-ink sm:text-[21px]">
            {headline}
          </h2>
          <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{subline}</p>
          <p className="mt-2 text-[12px] text-muted">
            <span className="font-medium text-ink">{outcome.decided_by_name}</span> · {roleText(outcome.decided_by_role)} ·{" "}
            <span className="tnum">{formatDateTime(outcome.decided_at)}</span>
          </p>
        </div>
      </div>
      <div className="px-4 py-4 sm:px-5">
        <ReasonTabs reason={outcome.reason} reasonHi={outcome.reason_hi} reasonMr={outcome.reason_mr} audience="holder" />
        {outcome.recommendation_id ? (
          <p className="mt-3 flex items-start gap-1.5 text-[11.5px] leading-snug text-faint">
            <Globe className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            This is the approved recommendation {outcome.recommendation_id}. The holder can see this outcome and reason on their page.
          </p>
        ) : (
          <p className="mt-3 flex items-start gap-1.5 text-[11.5px] leading-snug text-faint">
            <Globe className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            The holder can see this direction and reason on their page.
          </p>
        )}
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Pending recommendation                                                     */
/* -------------------------------------------------------------------------- */

export function PendingBanner({ rec, heldPaise }: { rec: Recommendation; heldPaise: number }) {
  return (
    <section aria-labelledby="pending-title" className="overflow-hidden rounded-lg border border-line-strong bg-surface">
      <div className="flex items-start gap-3 border-b border-line bg-raised/70 px-4 py-3.5 sm:px-5">
        <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-link" aria-hidden>
          <Send className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="label-caps text-[10.5px]">Waiting for approval · not a decision</p>
          <h2 id="pending-title" className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[16px] font-semibold leading-snug tracking-[-0.01em] text-ink">
            <OutcomeBadge outcome={rec.outcome} />
            <span>{approvalEffect(rec.outcome, rec.amount_paise, heldPaise)}</span>
          </h2>
          <p className="mt-1 text-[12px] text-muted">
            Recommended by <span className="font-medium text-ink">{rec.recommended_by_name}</span> · {formatDateTime(rec.recommended_at)}
          </p>
        </div>
      </div>
      <div className="px-4 py-4 sm:px-5">
        <ReasonTabs reason={rec.reason} reasonHi={rec.reason_hi} reasonMr={rec.reason_mr} audience="staff" />
        <p className="mt-3 flex items-start gap-1.5 rounded-md border border-line bg-raised px-3 py-2 text-[12px] leading-relaxed text-muted">
          <Eye className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          The account holder cannot see a recommendation. Only an approved or rejected decision is shown to them.
        </p>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Analyst panel                                                              */
/* -------------------------------------------------------------------------- */

const OUTCOME_OPTIONS: { key: OutcomeKey; label: string; description: string }[] = [
  { key: "release", label: "Release in full", description: "Give back the whole amount on hold." },
  { key: "partial_release", label: "Partial release", description: "Release part now and keep the rest on hold." },
  { key: "continue_hold", label: "Continue hold", description: "Keep the full hold while the review or investigation continues." },
  { key: "escalate", label: "Escalate to police", description: "Keep the hold and ask the cyber-crime unit to direct next steps." },
];

export function AnalystPanel({ detail, onUpdated }: { detail: StaffDetail; onUpdated: (next: StaffDetail) => void }) {
  const { user } = useAuth();
  const toast = useToast();
  const held = detail.hold?.amount_held_paise ?? 0;
  const pending = detail.pending_recommendation;
  const mine = Boolean(pending && user && pending.recommended_by === user.id);

  const [outcome, setOutcome] = useState<OutcomeKey>("release");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [reasonHi, setReasonHi] = useState("");
  const [reasonMr, setReasonMr] = useState("");
  const [showTranslations, setShowTranslations] = useState(false);
  const [errors, setErrors] = useState<{ amount?: string; reason?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);

  const parsedAmount = outcome === "partial_release" ? parseRupeesToPaise(amount) : null;

  function chooseOutcome(next: OutcomeKey) {
    setOutcome(next);
    setErrors((e) => ({ ...e, amount: undefined }));
    setFormError(null);
  }

  async function withdraw() {
    if (!pending) return;
    setWithdrawing(true);
    setWithdrawError(null);
    try {
      const res = await api<StaffDetail>(`/api/console/recommendations/${pending.id}/withdraw`, { method: "POST" });
      onUpdated(res);
      setConfirmWithdraw(false);
      toast.push({ title: "Recommendation withdrawn", description: "You can now submit a new recommendation.", tone: "success" });
    } catch (err) {
      setWithdrawError(err instanceof Error ? err.message : "The recommendation could not be withdrawn.");
    } finally {
      setWithdrawing(false);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const nextErrors: { amount?: string; reason?: string } = {};
    if (outcome === "partial_release") {
      if (parsedAmount === null) nextErrors.amount = "Enter the amount to release in rupees, for example 50000.";
      else if (parsedAmount <= 0) nextErrors.amount = "Enter an amount greater than zero.";
      else if (parsedAmount > held) nextErrors.amount = `You cannot release more than the amount currently held (${formatINR(held)}).`;
    }
    if (reason.trim().length < 10) {
      nextErrors.reason = "Record a clear reason (at least 10 characters). The account holder will read it.";
    }
    setErrors(nextErrors);
    if (nextErrors.amount || nextErrors.reason) return;

    setSubmitting(true);
    setFormError(null);
    try {
      const res = await api<StaffDetail>(`/api/console/cases/${detail.case.id}/recommendations`, {
        method: "POST",
        body: {
          outcome,
          amount_paise: outcome === "partial_release" ? parsedAmount : undefined,
          reason: reason.trim(),
          reason_hi: reasonHi.trim() || undefined,
          reason_mr: reasonMr.trim() || undefined,
        },
      });
      onUpdated(res);
      setReason("");
      setReasonHi("");
      setReasonMr("");
      setAmount("");
      setOutcome("release");
      setShowTranslations(false);
      setErrors({});
      toast.push({
        title: "Recommendation sent for approval",
        description: "An approver, a different person from you, will approve or return it. The hold has not changed yet.",
        tone: "success",
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "The recommendation could not be submitted.");
    } finally {
      setSubmitting(false);
    }
  }

  if (pending) {
    return (
      <section className="card p-4 sm:p-5" aria-labelledby="analyst-pending-heading">
        <h2 id="analyst-pending-heading" className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
          {mine ? "Your recommendation is waiting for approval" : "A recommendation is already waiting for approval"}
        </h2>
        {mine ? (
          <>
            <p className="mt-1 max-w-[68ch] text-[13px] leading-relaxed text-muted">
              You cannot submit another recommendation until an approver decides this one, or you withdraw it. Withdrawing puts the case
              back in your queue so you can correct it.
            </p>
            {withdrawError ? (
              <p role="alert" className="field-error">
                {withdrawError}
              </p>
            ) : null}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {confirmWithdraw ? (
                <>
                  <span className="text-[13px] font-medium text-ink">Withdraw this recommendation?</span>
                  <Button variant="danger" size="sm" onClick={() => void withdraw()} disabled={withdrawing}>
                    {withdrawing ? <Spinner className="h-3.5 w-3.5" /> : <Undo2 className="h-3.5 w-3.5" aria-hidden />}
                    {withdrawing ? "Withdrawing…" : "Yes, withdraw it"}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setConfirmWithdraw(false)} disabled={withdrawing}>
                    Keep it
                  </Button>
                </>
              ) : (
                <Button variant="secondary" size="sm" onClick={() => setConfirmWithdraw(true)}>
                  <Undo2 className="h-3.5 w-3.5" aria-hidden />
                  Withdraw recommendation
                </Button>
              )}
            </div>
          </>
        ) : (
          <p className="mt-1 max-w-[68ch] text-[13px] leading-relaxed text-muted">
            {pending.recommended_by_name} submitted it. Once it is decided the case comes back to the queue if more work is needed. You can
            still add a comment on the Timeline tab.
          </p>
        )}
      </section>
    );
  }

  if (!detail.permissions.can_recommend) {
    const noActiveHold = !detail.hold || held <= 0 || detail.hold.status === "released";
    return (
      <section className="card p-4 sm:p-5" aria-labelledby="analyst-blocked-heading">
        <h2 id="analyst-blocked-heading" className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
          {noActiveHold ? "No active hold to recommend on" : "A recommendation cannot be submitted right now"}
        </h2>
        <p className="mt-1 max-w-[68ch] text-[13px] leading-relaxed text-muted">
          {noActiveHold
            ? "The hold on this case has been released in full, so there is nothing left to release or continue. The record stays available to read."
            : "This case is not open for a new recommendation. Check the pending recommendation or the timeline for what happens next."}
        </p>
      </section>
    );
  }

  return (
    <section className="card overflow-hidden" aria-labelledby="rec-heading">
      <div className="border-b border-line px-4 py-4 sm:px-5">
        <p className="label-caps text-[10.5px]">Your recommendation</p>
        <h2 id="rec-heading" className="mt-0.5 text-[17px] font-semibold tracking-[-0.015em] text-ink">
          Recommend an outcome
        </h2>
        <p className="mt-1 max-w-[72ch] text-[13px] leading-relaxed text-muted">
          You check the proof and recommend. An approver decides. The account holder reads your reason, so write it for them: plain,
          factual and without blame.
        </p>
      </div>

      <form className="space-y-5 p-4 sm:p-5" onSubmit={submit} noValidate>
        <fieldset>
          <legend className="field-label">Outcome</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {OUTCOME_OPTIONS.map((opt) => {
              const selected = outcome === opt.key;
              const Icon = OUTCOME_META[opt.key].Icon;
              return (
                <label
                  key={opt.key}
                  className={cn(
                    "flex cursor-pointer items-start gap-2.5 rounded-md border p-3 transition-colors duration-150",
                    selected ? "border-link bg-accent-soft/60 ring-1 ring-link" : "border-line bg-surface hover:bg-raised",
                  )}
                >
                  <input
                    type="radio"
                    name="recommendation-outcome"
                    value={opt.key}
                    checked={selected}
                    onChange={() => chooseOutcome(opt.key)}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[rgb(var(--accent))]"
                  />
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5 text-[13.5px] font-semibold text-ink">
                      <Icon className="h-3.5 w-3.5 text-muted" aria-hidden />
                      {opt.label}
                    </span>
                    <span className="mt-0.5 block text-[12px] leading-snug text-muted">{opt.description}</span>
                    {opt.key === "release" ? (
                      <span className="mt-1 block text-[12px] font-medium text-ink tnum">Releases {formatINR(held)}</span>
                    ) : null}
                  </span>
                </label>
              );
            })}
          </div>
          {outcome === "escalate" ? (
            <p className="mt-2 flex items-start gap-1.5 text-[12px] leading-snug text-muted">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              Escalating keeps the hold in place and marks the case as escalated for the police unit. It does not release any money.
            </p>
          ) : null}
        </fieldset>

        {outcome === "partial_release" ? (
          <div>
            <Field
              label="Amount to release"
              htmlFor="rec-amount"
              hint={`On hold now: ${formatINR(held)}. Enter rupees; the rest stays on hold.`}
              error={errors.amount}
            >
              <div className="relative max-w-[260px]">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[14px] text-muted" aria-hidden>
                  ₹
                </span>
                <Input
                  id="rec-amount"
                  inputMode="decimal"
                  autoComplete="off"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    if (errors.amount) setErrors((er) => ({ ...er, amount: undefined }));
                  }}
                  placeholder="e.g. 50000"
                  className="pl-7 tnum"
                  aria-invalid={errors.amount ? true : undefined}
                  aria-describedby={errors.amount ? "rec-amount-error" : undefined}
                />
              </div>
            </Field>
            {parsedAmount !== null && parsedAmount > 0 && parsedAmount <= held ? (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-line bg-raised px-2.5 py-1.5 text-[12.5px] text-ink tnum">
                <CheckCircle2 className="h-3.5 w-3.5 text-ok" aria-hidden />
                Releases {formatINR(parsedAmount)} · keeps {formatINR(held - parsedAmount)} on hold
              </p>
            ) : null}
          </div>
        ) : null}

        <div>
          <Field
            label="Reason the account holder will read"
            htmlFor="rec-reason"
            hint="Write plainly, without jargon or blame. The holder sees this in English, and in Hindi or Marathi if you add translations below."
            error={errors.reason}
          >
            <Textarea
              id="rec-reason"
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (errors.reason) setErrors((er) => ({ ...er, reason: undefined }));
              }}
              rows={4}
              maxLength={1200}
              placeholder="For example: The invoice and delivery note match the amount and date of the credit. Release the hold."
              aria-invalid={errors.reason ? true : undefined}
              aria-describedby={errors.reason ? "rec-reason-error" : undefined}
            />
          </Field>
          <div className="mt-1 flex items-center justify-between gap-3 text-[11.5px] text-faint">
            <span>Minimum 10 characters. Facts and reasons only.</span>
            <span className="shrink-0 tnum">{reason.trim().length} / 1200</span>
          </div>
        </div>

        <div className="rounded-md border border-line bg-raised/60">
          <button
            type="button"
            onClick={() => setShowTranslations((v) => !v)}
            aria-expanded={showTranslations}
            aria-controls="rec-translations"
            className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-[13px] font-medium text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-link/60"
          >
            <span className="flex items-center gap-2">
              <Languages className="h-4 w-4 text-muted" aria-hidden />
              Add Hindi or Marathi translation
              <span className="font-normal text-muted">(optional)</span>
            </span>
            <span className="text-[12px] font-medium text-link">{showTranslations ? "Hide" : "Add"}</span>
          </button>
          {showTranslations ? (
            <div id="rec-translations" className="space-y-3 border-t border-line px-3.5 py-3.5">
              <p className="text-[12px] leading-relaxed text-muted">
                If you leave a language blank, the holder sees the English reason with a note that the translation is unavailable. Write
                the translation yourself rather than relying on a machine.
              </p>
              <Field label="Reason in Hindi" htmlFor="rec-reason-hi" optional>
                <Textarea
                  id="rec-reason-hi"
                  lang="hi"
                  value={reasonHi}
                  onChange={(e) => setReasonHi(e.target.value)}
                  rows={3}
                  maxLength={1200}
                  placeholder="कारण हिंदी में लिखें"
                  className="min-h-[76px]"
                />
              </Field>
              <Field label="Reason in Marathi" htmlFor="rec-reason-mr" optional>
                <Textarea
                  id="rec-reason-mr"
                  lang="mr"
                  value={reasonMr}
                  onChange={(e) => setReasonMr(e.target.value)}
                  rows={3}
                  maxLength={1200}
                  placeholder="कारण मराठीत लिहा"
                  className="min-h-[76px]"
                />
              </Field>
            </div>
          ) : null}
        </div>

        {formError ? (
          <div role="alert" className="flex items-start gap-2 rounded-md border border-danger/35 bg-danger-soft px-3 py-2.5 text-[12.5px] leading-relaxed text-ink">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden />
            <span>{formError}</span>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="flex max-w-[52ch] items-start gap-1.5 text-[12px] leading-relaxed text-muted">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            This sends your recommendation to an approver. It does not change the hold until they approve it.
          </p>
          <Button type="submit" disabled={submitting}>
            {submitting ? <Spinner className="h-4 w-4" /> : <Send className="h-4 w-4" aria-hidden />}
            {submitting ? "Sending…" : "Send for approval"}
          </Button>
        </div>
      </form>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Approver panel                                                             */
/* -------------------------------------------------------------------------- */

export function ApproverDecisionPanel({ detail, onUpdated }: { detail: StaffDetail; onUpdated: (next: StaffDetail) => void }) {
  const { user } = useAuth();
  const toast = useToast();
  const pending = detail.pending_recommendation;
  const held = detail.hold?.amount_held_paise ?? 0;
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const [confirmApprove, setConfirmApprove] = useState(false);

  useEffect(() => {
    // A different recommendation is now pending: clear any in-progress note.
    setNote("");
    setNoteError(null);
    setFormError(null);
    setConfirmApprove(false);
  }, [pending?.id]);

  if (!pending) return null;
  const isSelf = Boolean(user && pending.recommended_by === user.id);
  const released = pending.outcome === "release" || pending.outcome === "partial_release";

  async function decide(kind: "approve" | "reject") {
    if (!pending) return;
    setFormError(null);
    setNoteError(null);
    const trimmed = note.trim();
    if (kind === "reject" && trimmed.length < 3) {
      setNoteError("Explain why you are returning it (at least 3 characters). The analyst will read this.");
      return;
    }
    setBusy(kind);
    try {
      const res = await api<StaffDetail>(`/api/console/recommendations/${pending.id}/${kind}`, {
        method: "POST",
        body: kind === "approve" ? { note: trimmed || undefined } : { note: trimmed },
      });
      onUpdated(res);
      setNote("");
      setConfirmApprove(false);
      if (kind === "approve") {
        toast.push({
          title: "Decision recorded",
          description: "The hold is updated and the account holder can now read the outcome and reason.",
          tone: "success",
        });
      } else {
        toast.push({
          title: "Recommendation returned to the analyst",
          description: "No change has been made to the hold. The analyst can submit a corrected recommendation.",
          tone: "info",
        });
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "The decision could not be recorded.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="overflow-hidden rounded-lg border border-line-strong bg-surface" aria-labelledby="approver-heading">
      <div className="border-b border-line bg-raised/70 px-4 py-4 sm:px-5">
        <p className="label-caps flex items-center gap-1.5 text-[10.5px]">
          <Gavel className="h-3.5 w-3.5" aria-hidden />
          Approver decision
        </p>
        <h2 id="approver-heading" className="mt-0.5 text-[17px] font-semibold tracking-[-0.015em] text-ink">
          Approve or return this recommendation
        </h2>
        <p className="mt-1 max-w-[74ch] text-[13px] leading-relaxed text-muted">
          You are a different person from the analyst who recommended. Approving records the outcome under your name and updates the hold
          straight away. Returning sends it back with your note and changes nothing.
        </p>
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        {isSelf ? (
          <div role="alert" className="flex items-start gap-2 rounded-md border border-warn/35 bg-warn-soft px-3 py-2.5 text-[12.5px] leading-relaxed text-ink">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warn" aria-hidden />
            <span>
              You submitted this recommendation, so you cannot approve or return it. Ask another approver to decide, or withdraw it from
              the analyst account.
            </span>
          </div>
        ) : (
          <>
            <div className="rounded-md border border-line bg-raised px-3.5 py-3">
              <p className="label-caps text-[10px]">If you approve, the system will</p>
              <p className="mt-1 text-[13.5px] font-medium leading-snug text-ink">
                {released ? "Release money: " : "Keep the hold: "}
                {approvalEffect(pending.outcome, pending.amount_paise, held)}.
              </p>
              <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
                Your approval becomes the final decision. The account holder sees the analyst&apos;s reason in English, and in Hindi or
                Marathi when recorded. They do not see your internal note.
              </p>
            </div>

            <Field
              label="Decision note"
              htmlFor="approver-note"
              optional={false}
              hint="Required when returning the recommendation (at least 3 characters). Optional when approving."
              error={noteError}
            >
              <Textarea
                id="approver-note"
                value={note}
                onChange={(e) => {
                  setNote(e.target.value);
                  if (noteError) setNoteError(null);
                  if (formError) setFormError(null);
                  if (confirmApprove) setConfirmApprove(false);
                }}
                rows={3}
                maxLength={1200}
                placeholder="For example: Proof checks are consistent with the amount and date. Approved. Or: Please check the delivery note date before resubmitting."
                aria-invalid={noteError ? true : undefined}
                aria-describedby={noteError ? "approver-note-error" : undefined}
                className="min-h-[78px]"
                disabled={busy !== null}
              />
            </Field>

            {formError ? (
              <div role="alert" className="flex items-start gap-2 rounded-md border border-danger/35 bg-danger-soft px-3 py-2.5 text-[12.5px] leading-relaxed text-ink">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden />
                <span>{formError}</span>
              </div>
            ) : null}

            {confirmApprove ? (
              <div role="group" aria-label="Confirm approval" className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-link/40 bg-accent-soft/60 px-3.5 py-3">
                <p className="text-[13px] font-medium leading-snug text-ink">
                  Record this decision now? {released ? `${formatINR(pending.outcome === "release" ? held : (pending.amount_paise ?? 0))} will be released` : "The hold will continue"} and the holder will be told.
                </p>
                <div className="flex items-center gap-2">
                  <Button variant="primary" size="sm" onClick={() => void decide("approve")} disabled={busy !== null}>
                    {busy === "approve" ? <Spinner className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" aria-hidden />}
                    {busy === "approve" ? "Recording…" : "Yes, record decision"}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setConfirmApprove(false)} disabled={busy !== null}>
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                <p className="text-[12px] text-muted">Approving is final. Returning changes nothing.</p>
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="danger" onClick={() => void decide("reject")} disabled={busy !== null}>
                    {busy === "reject" ? <Spinner className="h-4 w-4" /> : <Undo2 className="h-4 w-4" aria-hidden />}
                    {busy === "reject" ? "Returning…" : "Return to analyst"}
                  </Button>
                  <Button variant="primary" onClick={() => setConfirmApprove(true)} disabled={busy !== null}>
                    <Check className="h-4 w-4" aria-hidden />
                    Approve recommendation
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Police direction panel                                                     */
/* -------------------------------------------------------------------------- */

function addDays(d: Date, days: number): Date {
  const copy = new Date(d.getTime());
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function PoliceDirectionPanel({ detail, onUpdated }: { detail: StaffDetail; onUpdated: (next: StaffDetail) => void }) {
  const toast = useToast();
  const hold = detail.hold;
  const held = hold?.amount_held_paise ?? 0;
  const start = parseDate(detail.case.hold_started_at) ?? new Date();
  const fallbackUntil = addDays(start, detail.policy.max_hold_days);
  const currentUntil = parseDate(detail.case.legal_hold_until) ?? fallbackUntil;
  const hardCap = addDays(start, 365);
  const now = new Date();
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const earliest = new Date(Math.max(addDays(today, 1).getTime(), currentUntil.getTime()));
  const minDate = isoDate(earliest > hardCap ? hardCap : earliest);
  const maxDate = isoDate(hardCap);
  const currentText = formatDate(isoDate(currentUntil));
  // Start from a meaningful extension (30 days past the earliest allowed date), never past the 365-day cap.
  const suggested = addDays(earliest, 30);
  const defaultUntil = isoDate(suggested > hardCap ? hardCap : suggested);

  const [until, setUntil] = useState(defaultUntil);
  const [reason, setReason] = useState("");
  const [reasonHi, setReasonHi] = useState("");
  const [reasonMr, setReasonMr] = useState("");
  const [showTranslations, setShowTranslations] = useState(false);
  const [errors, setErrors] = useState<{ until?: string; reason?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setUntil((prev) => (prev < minDate || prev > maxDate ? defaultUntil : prev));
  }, [minDate, maxDate, defaultUntil]);

  if (!detail.permissions.can_direct || !hold || held <= 0) {
    return (
      <section className="card p-4 sm:p-5" aria-labelledby="police-blocked-heading">
        <h2 id="police-blocked-heading" className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
          No active hold to continue
        </h2>
        <p className="mt-1 max-w-[68ch] text-[13px] leading-relaxed text-muted">
          This hold has been released in full, so there is nothing for the police to direct. You can still read the case and add a comment
          on the Timeline tab.
        </p>
      </section>
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const nextErrors: { until?: string; reason?: string } = {};
    if (!until) nextErrors.until = "Choose the date until which the hold should continue.";
    else if (until < minDate) nextErrors.until = `Choose ${formatDate(minDate)} or later. A direction cannot shorten the current hold date (${currentText}).`;
    else if (until > maxDate) nextErrors.until = `Choose ${formatDate(maxDate)} or earlier. A police direction cannot extend a hold beyond 365 days from when it started.`;
    if (reason.trim().length < 10) nextErrors.reason = "Record a clear reason (at least 10 characters). The account holder will read it.";
    setErrors(nextErrors);
    if (nextErrors.until || nextErrors.reason) return;

    setSubmitting(true);
    setFormError(null);
    try {
      const res = await api<StaffDetail>(`/api/console/cases/${detail.case.id}/police-direction`, {
        method: "POST",
        body: {
          reason: reason.trim(),
          continue_until: until,
          reason_hi: reasonHi.trim() || undefined,
          reason_mr: reasonMr.trim() || undefined,
        },
      });
      onUpdated(res);
      setReason("");
      setReasonHi("");
      setReasonMr("");
      setUntil(defaultUntil);
      setShowTranslations(false);
      setErrors({});
      toast.push({
        title: "Police direction recorded",
        description: `The hold will continue until ${formatDate(until)}. The bank and the account holder can see this.`,
        tone: "success",
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "The direction could not be recorded.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="overflow-hidden rounded-lg border border-warn/40 bg-surface" aria-labelledby="police-heading">
      <div className="border-b border-warn/25 bg-warn-soft/60 px-4 py-4 sm:px-5">
        <p className="label-caps flex items-center gap-1.5 text-[10.5px]">
          <ShieldAlert className="h-3.5 w-3.5 text-warn" aria-hidden />
          Police direction
        </p>
        <h2 id="police-heading" className="mt-0.5 text-[17px] font-semibold tracking-[-0.015em] text-ink">
          Direct the hold to continue
        </h2>
        <p className="mt-1 max-w-[74ch] text-[13px] leading-relaxed text-muted">
          Use this only when the investigation needs the hold to stay. The bank and the account holder will read your reason. The date you
          set replaces the bank&apos;s deadlines for this hold; the bank can still decide earlier.
        </p>
      </div>

      <form className="space-y-4 p-4 sm:p-5" onSubmit={submit} noValidate>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-md border border-line bg-raised px-3.5 py-3 text-[12.5px] sm:grid-cols-4">
          <div>
            <dt className="label-caps text-[10px]">Amount on hold</dt>
            <dd className="mt-0.5 font-semibold text-ink tnum">{formatINR(held)}</dd>
          </div>
          <div>
            <dt className="label-caps text-[10px]">Hold started</dt>
            <dd className="mt-0.5 text-ink tnum">{formatDate(isoDate(start))}</dd>
          </div>
          <div>
            <dt className="label-caps text-[10px]">Current hold date</dt>
            <dd className="mt-0.5 font-medium text-ink tnum">{currentText}</dd>
          </div>
          <div>
            <dt className="label-caps text-[10px]">Furthest allowed</dt>
            <dd className="mt-0.5 text-ink tnum">{formatDate(maxDate)}</dd>
          </div>
        </dl>

        <Field
          label="Continue the hold until"
          htmlFor="police-until"
          hint={`Pick a date from ${formatDate(minDate)} to ${formatDate(maxDate)}. The hold currently runs to ${currentText}.`}
          error={errors.until}
        >
          <Input
            id="police-until"
            type="date"
            min={minDate}
            max={maxDate}
            value={until}
            onChange={(e) => {
              setUntil(e.target.value);
              if (errors.until) setErrors((er) => ({ ...er, until: undefined }));
            }}
            className="max-w-[220px] tnum"
            aria-invalid={errors.until ? true : undefined}
            aria-describedby={errors.until ? "police-until-error" : undefined}
          />
        </Field>

        <div>
          <Field
            label="Reason the account holder will read"
            htmlFor="police-reason"
            hint="Plain and factual. The holder sees this in English, and in Hindi or Marathi if you add translations below."
            error={errors.reason}
          >
            <Textarea
              id="police-reason"
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (errors.reason) setErrors((er) => ({ ...er, reason: undefined }));
              }}
              rows={3}
              maxLength={1200}
              placeholder="For example: The account received part of the proceeds of a reported cyber fraud. The money is needed while the investigation continues. The hold should continue until the date shown above."
              aria-invalid={errors.reason ? true : undefined}
              aria-describedby={errors.reason ? "police-reason-error" : undefined}
            />
          </Field>
          <div className="mt-1 flex justify-end text-[11.5px] text-faint tnum">{reason.trim().length} / 1200</div>
        </div>

        <div className="rounded-md border border-line bg-raised/60">
          <button
            type="button"
            onClick={() => setShowTranslations((v) => !v)}
            aria-expanded={showTranslations}
            aria-controls="police-translations"
            className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-[13px] font-medium text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-link/60"
          >
            <span className="flex items-center gap-2">
              <Languages className="h-4 w-4 text-muted" aria-hidden />
              Add Hindi or Marathi translation
              <span className="font-normal text-muted">(optional)</span>
            </span>
            <span className="text-[12px] font-medium text-link">{showTranslations ? "Hide" : "Add"}</span>
          </button>
          {showTranslations ? (
            <div id="police-translations" className="space-y-3 border-t border-line px-3.5 py-3.5">
              <Field label="Reason in Hindi" htmlFor="police-reason-hi" optional>
                <Textarea
                  id="police-reason-hi"
                  lang="hi"
                  value={reasonHi}
                  onChange={(e) => setReasonHi(e.target.value)}
                  rows={3}
                  maxLength={1200}
                  placeholder="कारण हिंदी में लिखें"
                  className="min-h-[76px]"
                />
              </Field>
              <Field label="Reason in Marathi" htmlFor="police-reason-mr" optional>
                <Textarea
                  id="police-reason-mr"
                  lang="mr"
                  value={reasonMr}
                  onChange={(e) => setReasonMr(e.target.value)}
                  rows={3}
                  maxLength={1200}
                  placeholder="कारण मराठीत लिहा"
                  className="min-h-[76px]"
                />
              </Field>
            </div>
          ) : null}
        </div>

        {formError ? (
          <div role="alert" className="flex items-start gap-2 rounded-md border border-danger/35 bg-danger-soft px-3 py-2.5 text-[12.5px] leading-relaxed text-ink">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden />
            <span>{formError}</span>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="flex max-w-[54ch] items-start gap-1.5 text-[12px] leading-relaxed text-muted">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            This records a police direction on the case and is written to the audit log. It cannot be edited afterwards; record a new
            direction to change the date.
          </p>
          <Button type="submit" disabled={submitting}>
            {submitting ? <Spinner className="h-4 w-4" /> : <ShieldAlert className="h-4 w-4" aria-hidden />}
            {submitting ? "Recording…" : "Record police direction"}
          </Button>
        </div>
      </form>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Recommendation history                                                     */
/* -------------------------------------------------------------------------- */

const REC_STATUS: Record<Recommendation["status"], { label: string; tone: BadgeProps["tone"] }> = {
  pending: { label: "Waiting for approval", tone: "warn" },
  approved: { label: "Approved", tone: "ok" },
  rejected: { label: "Returned to analyst", tone: "danger" },
  withdrawn: { label: "Withdrawn", tone: "neutral" },
};

export function recommendationAmountText(rec: Recommendation, heldPaise: number): string {
  if (rec.outcome === "release") return `Releases ${formatINR(heldPaise)} in full`;
  if (rec.outcome === "partial_release") return `Releases ${formatINR(rec.amount_paise)} · keeps ${formatINR(Math.max(heldPaise - (rec.amount_paise ?? 0), 0))} on hold`;
  return `Keeps ${formatINR(heldPaise)} on hold`;
}

export function RecommendationHistory({ recommendations, heldPaise }: { recommendations: Recommendation[]; heldPaise: number }) {
  if (recommendations.length === 0) {
    return (
      <section className="card p-4 sm:p-5" aria-labelledby="rec-history-heading">
        <h2 id="rec-history-heading" className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
          Recommendation history
        </h2>
        <p className="mt-1 text-[13px] leading-relaxed text-muted">
          No recommendation has been submitted on this case yet. When an analyst submits one, it appears here with the approver&apos;s
          decision.
        </p>
      </section>
    );
  }
  const ordered = [...recommendations].sort((a, b) => b.recommended_at.localeCompare(a.recommended_at));
  return (
    <section className="card overflow-hidden" aria-labelledby="rec-history-heading">
      <div className="border-b border-line px-4 py-3.5 sm:px-5">
        <h2 id="rec-history-heading" className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
          Recommendation history
        </h2>
        <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted">
          Every recommendation stays on the record, including returned and withdrawn ones. Newest first.
        </p>
      </div>
      <ol className="divide-y divide-line">
        {ordered.map((rec) => {
          const st = REC_STATUS[rec.status] ?? REC_STATUS.pending;
          return (
            <li key={rec.id} className="px-4 py-3.5 sm:px-5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                <OutcomeBadge outcome={rec.outcome} />
                <Badge tone={st.tone} className="px-1.5 py-0 text-[10.5px]">
                  {st.label}
                </Badge>
                <span className="text-[12.5px] text-muted tnum">{recommendationAmountText(rec, heldPaise)}</span>
                <span className="ml-auto whitespace-nowrap text-[11.5px] text-muted tnum">{formatDateTime(rec.recommended_at)}</span>
              </div>
              <p lang="en" className="mt-2 text-[13px] leading-relaxed text-ink">
                {rec.reason}
              </p>
              <p className="mt-1.5 text-[12px] text-muted">
                Recommended by <span className="font-medium text-ink">{rec.recommended_by_name}</span>
                {rec.decided_by_name ? (
                  <>
                    {" · "}
                    {rec.status === "approved" ? "Approved" : rec.status === "rejected" ? "Returned" : "Withdrawn"} by{" "}
                    <span className="font-medium text-ink">{rec.decided_by_name}</span>
                    {rec.decided_at ? <span className="tnum"> on {formatDate(rec.decided_at)}</span> : null}
                  </>
                ) : null}
                {rec.reason_hi || rec.reason_mr ? (
                  <span className="ml-1.5 text-faint">· {[rec.reason_hi ? "Hindi" : null, rec.reason_mr ? "Marathi" : null].filter(Boolean).join(" and ")} translation recorded</span>
                ) : null}
              </p>
              {rec.decision_note ? (
                <p className="mt-2 rounded-md border-l-2 border-line bg-raised px-3 py-2 text-[12.5px] leading-relaxed text-muted">
                  <span className="font-medium text-ink">Decision note: </span>
                  {rec.decision_note}
                </p>
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
