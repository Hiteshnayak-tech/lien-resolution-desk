import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Navigate } from "react-router-dom";
import {
  AlertTriangle,
  CalendarClock,
  Clock,
  Info,
  Lock,
  PhoneCall,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { ErrorPanel, Skeleton, Spinner } from "@/components/ui/feedback";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/lib/toast";
import type { Policy, SettingsResponse } from "@/lib/types";
import { cn, formatDateLong, formatDateTime } from "@/lib/utils";

type PolicyKey = keyof Policy;

const FIELD_DEFS: { key: PolicyKey; label: string; hint: string; order: number }[] = [
  {
    key: "response_days",
    label: "Reply deadline",
    hint: "How many days the account holder has to reply or send proof after the hold starts.",
    order: 1,
  },
  {
    key: "decision_after_response_days",
    label: "Decision after a reply",
    hint: "How many days the bank has to decide once the holder has replied.",
    order: 2,
  },
  {
    key: "decision_no_response_days",
    label: "Decision if there is no reply",
    hint: "The day, counted from the hold start, by which the bank must decide if the holder has not replied.",
    order: 3,
  },
  {
    key: "max_hold_days",
    label: "Maximum hold",
    hint: "The longest a hold can stay in place without a police direction. Must be at least the no-reply decision deadline.",
    order: 4,
  },
];

const POLICY_KEYS: PolicyKey[] = ["response_days", "decision_after_response_days", "decision_no_response_days", "max_hold_days"];

type FormState = Record<PolicyKey, string>;

function toForm(policy: Policy): FormState {
  return {
    response_days: String(policy.response_days),
    decision_after_response_days: String(policy.decision_after_response_days),
    decision_no_response_days: String(policy.decision_no_response_days),
    max_hold_days: String(policy.max_hold_days),
  };
}

function parseForm(form: FormState): { values: Policy | null; errors: Partial<Record<PolicyKey, string>> } {
  const errors: Partial<Record<PolicyKey, string>> = {};
  const nums = {} as Policy;
  for (const key of POLICY_KEYS) {
    const raw = form[key].trim();
    if (!/^\d{1,3}$/.test(raw)) {
      errors[key] = "Enter a whole number of days between 1 and 365.";
      continue;
    }
    const n = Number(raw);
    if (n < 1 || n > 365) {
      errors[key] = "Enter a whole number of days between 1 and 365.";
      continue;
    }
    nums[key] = n;
  }
  if (Object.keys(errors).length > 0) return { values: null, errors };

  if (nums.decision_no_response_days < nums.response_days) {
    errors.decision_no_response_days = `Cannot be earlier than the reply deadline (day ${nums.response_days}). A decision must never fall before the holder's chance to reply.`;
  }
  if (nums.max_hold_days < nums.decision_no_response_days) {
    errors.max_hold_days = `Cannot be shorter than the no-reply decision deadline (day ${nums.decision_no_response_days}).`;
  }
  if (nums.decision_after_response_days > nums.max_hold_days) {
    errors.decision_after_response_days = `Cannot exceed the maximum hold (${nums.max_hold_days} days).`;
  }
  if (Object.keys(errors).length > 0) return { values: null, errors };
  return { values: nums, errors };
}

function todayUtc(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function addDays(d: Date, days: number): Date {
  const copy = new Date(d.getTime());
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export default function SettingsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [data, setData] = useState<SettingsResponse | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState("");
  const [form, setForm] = useState<FormState | null>(null);
  const [touched, setTouched] = useState<Partial<Record<PolicyKey, boolean>>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const today = useMemo(() => todayUtc(), []);

  const load = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setStatus("loading");
    setError("");
    try {
      const res = await api<SettingsResponse>("/api/settings/deadlines", { signal: controller.signal });
      setData(res);
      setForm(toForm(res.policy));
      setTouched({});
      setSubmitAttempted(false);
      setFormError(null);
      setStatus("ready");
    } catch (err) {
      if ((err as Error)?.name === "AbortError") return;
      setError(err instanceof Error ? err.message : "");
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    document.title = "Deadline policy · Lien Resolution Desk";
    document.documentElement.lang = "en";
  }, []);

  useEffect(() => {
    if (user?.role === "police") return;
    void load();
    return () => abortRef.current?.abort();
  }, [load, user?.role]);

  const parsed = useMemo(() => (form ? parseForm(form) : { values: null, errors: {} as Partial<Record<PolicyKey, string>> }), [form]);

  if (user?.role === "police") return <Navigate to="/console" replace />;

  const canEdit = Boolean(data?.can_edit);
  const disabled = !canEdit || saving || !form;
  const dirty = Boolean(data && form && POLICY_KEYS.some((k) => form[k].trim() !== String(data.policy[k])));
  const equalsDefaults = Boolean(data && parsed.values && POLICY_KEYS.every((k) => parsed.values![k] === data.defaults[k]));

  const showError = (key: PolicyKey): string | undefined => {
    if (!submitAttempted && !touched[key]) return undefined;
    return parsed.errors[key];
  };

  const setField = (key: PolicyKey, raw: string) => {
    const digits = raw.replace(/[^\d]/g, "").slice(0, 3);
    setForm((prev) => (prev ? { ...prev, [key]: digits } : prev));
    setTouched((prev) => ({ ...prev, [key]: true }));
    if (formError) setFormError(null);
  };

  const discard = () => {
    if (!data) return;
    setForm(toForm(data.policy));
    setTouched({});
    setSubmitAttempted(false);
    setFormError(null);
  };

  const resetToDefaults = () => {
    if (!data) return;
    setForm(toForm(data.defaults));
    setTouched({});
    setSubmitAttempted(false);
    setFormError(null);
  };

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!form || !data) return;
    setSubmitAttempted(true);
    setFormError(null);
    const result = parseForm(form);
    if (!result.values) {
      const firstKey = POLICY_KEYS.find((k) => result.errors[k]);
      if (firstKey) document.getElementById(`policy-${firstKey}`)?.focus();
      return;
    }
    setSaving(true);
    try {
      const res = await api<SettingsResponse>("/api/settings/deadlines", { method: "PUT", body: result.values });
      setData(res);
      setForm(toForm(res.policy));
      setTouched({});
      setSubmitAttempted(false);
      toast.push({
        title: "Deadline policy updated",
        description: "Active cases now use these day counts. The change is recorded in the audit log.",
        tone: "success",
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "The policy could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  /* ------------------------------------------------------------------ view */

  if (status === "loading" && !data) {
    return (
      <div className="animate-fade-in max-w-[1120px]" aria-busy="true" aria-label="Loading deadline policy">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="mt-2.5 h-4 w-full max-w-[640px]" />
        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="card grid gap-5 p-5 sm:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="space-y-2">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-10 w-40" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-3/4" />
              </div>
            ))}
          </div>
          <div className="card space-y-3 p-5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-5 w-44" />
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (status === "error" || !data || !form) {
    return (
      <div className="animate-fade-in">
        <h1 className="text-[24px] font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-[28px]">Deadline policy</h1>
        <ErrorPanel
          className="mt-4"
          title="The deadline policy could not be loaded"
          body={error || "Check that the server is running and try again."}
          onRetry={() => void load()}
        />
      </div>
    );
  }

  const p = parsed.values;
  const exampleDates = p
    ? {
        today: isoDate(today),
        reply: isoDate(addDays(today, p.response_days)),
        decisionAfterReply: isoDate(addDays(today, p.response_days + p.decision_after_response_days)),
        decisionNoReply: isoDate(addDays(today, p.decision_no_response_days)),
        maxHold: isoDate(addDays(today, p.max_hold_days)),
        hardCap: isoDate(addDays(today, 365)),
      }
    : null;
  const afterReplyPastCap = p ? p.response_days + p.decision_after_response_days > p.max_hold_days : false;

  return (
    <div className="animate-fade-in max-w-[1120px]">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[24px] font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-[28px]">Deadline policy</h1>
            <Badge tone={canEdit ? "info" : "neutral"} className="shrink-0">
              {canEdit ? <ShieldCheck className="h-3 w-3" aria-hidden /> : <Lock className="h-3 w-3" aria-hidden />}
              {canEdit ? "Approver only · you can edit" : "Read-only for your role"}
            </Badge>
          </div>
          <p className="mt-1.5 max-w-[76ch] text-[13.5px] leading-relaxed text-muted">
            The day counts behind every deadline on a case: how long the holder has to reply, when the bank must decide, and how long a
            hold can last without a police direction.
          </p>
        </div>
      </div>

      {!canEdit ? (
        <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-line bg-raised px-3.5 py-3 text-[12.5px] leading-relaxed text-muted">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-faint" aria-hidden />
          <p>
            <span className="font-medium text-ink">Only an approver can change deadline policy.</span> You are viewing the current values
            and can check what they would mean for a new hold, but the fields are locked for your role. Ask an approver if something looks
            wrong.
          </p>
        </div>
      ) : null}

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        {/* Form */}
        <form className="card overflow-hidden" onSubmit={save} noValidate aria-labelledby="policy-form-heading">
          <div className="border-b border-line px-4 py-4 sm:px-5">
            <h2 id="policy-form-heading" className="text-[16px] font-semibold tracking-[-0.01em] text-ink">
              Policy values
            </h2>
            <p className="mt-0.5 max-w-[68ch] text-[12.5px] leading-relaxed text-muted">
              Changes apply to every active case as soon as you save, including deadlines that have already been shown to account
              holders. Saving is recorded in the audit log as a policy change.
            </p>
          </div>

          <div className="grid gap-x-6 gap-y-6 p-4 sm:grid-cols-2 sm:p-5">
            {FIELD_DEFS.map((f) => {
              const err = !disabled ? showError(f.key) : undefined;
              return (
                <Field key={f.key} label={f.label} htmlFor={`policy-${f.key}`} hint={f.hint} error={err}>
                  <div className="relative max-w-[190px]">
                    <Input
                      id={`policy-${f.key}`}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      autoComplete="off"
                      value={form[f.key]}
                      onChange={(e) => setField(f.key, e.target.value)}
                      onBlur={() => setTouched((prev) => ({ ...prev, [f.key]: true }))}
                      disabled={disabled}
                      aria-invalid={err ? true : undefined}
                      className="pr-14 tnum"
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13px] text-muted" aria-hidden>
                      days
                    </span>
                  </div>
                </Field>
              );
            })}
          </div>

          {formError ? (
            <div
              role="alert"
              className="mx-4 mb-4 flex items-start gap-2 rounded-md border border-danger/35 bg-danger-soft px-3 py-2.5 text-[12.5px] leading-relaxed text-ink sm:mx-5"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden />
              <span>{formError}</span>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-raised/50 px-4 py-3.5 sm:px-5">
            <div className="min-w-0">
              {canEdit ? (
                <Button variant="ghost" size="sm" onClick={resetToDefaults} disabled={saving || equalsDefaults} className="-ml-2">
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                  Reset to defaults
                </Button>
              ) : null}
              <p className="mt-1 text-[11.5px] leading-snug text-faint tnum">
                {equalsDefaults ? "Using the starting defaults. " : ""}
                Last saved {formatDateTime(data.updated_at)}.
              </p>
            </div>
            {canEdit ? (
              <div className="flex items-center gap-2">
                {dirty ? (
                  <Button variant="ghost" size="md" onClick={discard} disabled={saving}>
                    Discard changes
                  </Button>
                ) : null}
                <Button type="submit" disabled={saving || !dirty}>
                  {saving ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" aria-hidden />}
                  {saving ? "Saving…" : "Save policy"}
                </Button>
              </div>
            ) : (
              <Badge tone="neutral">
                <Lock className="h-3 w-3" aria-hidden />
                Locked
              </Badge>
            )}
          </div>
        </form>

        {/* Worked example */}
        <aside className="lg:sticky lg:top-6" aria-labelledby="preview-heading">
          <section className="card overflow-hidden">
            <div className="border-b border-line px-4 py-3.5">
              <p className="label-caps flex items-center gap-1.5 text-[10.5px]">
                <CalendarClock className="h-3.5 w-3.5" aria-hidden />
                Worked example
              </p>
              <h2 id="preview-heading" className="mt-0.5 text-[15.5px] font-semibold tracking-[-0.01em] text-ink">
                If a hold started today
              </h2>
              <p className="mt-0.5 text-[12px] leading-snug text-muted tnum">Day 0 is {formatDateLong(exampleDates?.today)}. Dates are illustrative.</p>
            </div>

            {p && exampleDates ? (
              <>
                <ol className="px-4 py-1">
                  <PreviewRow day="Day 0" title="Hold placed on the account" date={formatDateLong(exampleDates.today)} tone="neutral" Icon={Clock} />
                  <PreviewRow
                    day={`Day ${p.response_days}`}
                    title="Reply or proof due from the account holder"
                    date={formatDateLong(exampleDates.reply)}
                    tone="info"
                    Icon={CalendarClock}
                  />
                  <PreviewRow
                    day={`Day ${p.response_days + p.decision_after_response_days}`}
                    title={`Bank must decide if the holder replied on day ${p.response_days}`}
                    date={formatDateLong(exampleDates.decisionAfterReply)}
                    note={
                      afterReplyPastCap
                        ? `Day ${p.response_days + p.decision_after_response_days} falls after the maximum hold of ${p.max_hold_days} days. Without a police direction the hold ends on day ${p.max_hold_days}, so the bank must decide by then.`
                        : `${p.decision_after_response_days} day${p.decision_after_response_days === 1 ? "" : "s"} after the reply (day ${p.response_days})`
                    }
                    tone={afterReplyPastCap ? "warn" : "ok"}
                    Icon={ShieldCheck}
                  />
                  <PreviewRow
                    day={`Day ${p.decision_no_response_days}`}
                    title="Bank must decide if there is no reply"
                    date={formatDateLong(exampleDates.decisionNoReply)}
                    tone="warn"
                    Icon={CalendarClock}
                  />
                  <PreviewRow
                    day={`Day ${p.max_hold_days}`}
                    title="Hold ends automatically without a police direction"
                    date={formatDateLong(exampleDates.maxHold)}
                    tone="neutral"
                    Icon={Lock}
                  />
                </ol>
                <div className="border-t border-line bg-raised/60 px-4 py-3">
                  <p className="flex items-start gap-2 text-[12px] leading-relaxed text-muted">
                    <PhoneCall className="mt-0.5 h-3.5 w-3.5 shrink-0 text-faint" aria-hidden />
                    <span>
                      <span className="font-medium text-ink">Police direction:</span> a cyber-crime unit can direct the hold to continue
                      past day {p.max_hold_days}, up to Day 365 ({formatDateLong(exampleDates.hardCap)}) from the hold start date. The bank
                      can still decide earlier.
                    </span>
                  </p>
                </div>
              </>
            ) : (
              <div className="px-4 py-5">
                <p className="flex items-start gap-2 rounded-md border border-warn/35 bg-warn-soft px-3 py-2.5 text-[12.5px] leading-relaxed text-ink">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warn" aria-hidden />
                  <span>Fix the highlighted values to see the worked example. Every value must be a whole number of days from 1 to 365 and the dates must stay in order.</span>
                </p>
              </div>
            )}
          </section>

          <div className="card mt-4 p-4">
            <p className="label-caps text-[10.5px]">Starting defaults</p>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted tnum">
              Reply within {data.defaults.response_days} days · decide within {data.defaults.decision_after_response_days} days after a
              reply or {data.defaults.decision_no_response_days} days without one · hold up to {data.defaults.max_hold_days} days.
            </p>
            <p className="mt-2 flex items-start gap-1.5 text-[11.5px] leading-snug text-faint">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              A police direction may extend a hold for up to 365 days from the day it started, whatever the maximum hold says.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function PreviewRow({
  day,
  title,
  date,
  note,
  tone,
  Icon,
}: {
  day: string;
  title: string;
  date: string;
  note?: string;
  tone: "neutral" | "info" | "ok" | "warn";
  Icon: typeof Clock;
}) {
  const toneText =
    tone === "ok" ? "text-ok" : tone === "warn" ? "text-warn" : tone === "info" ? "text-link" : "text-muted";
  return (
    <li className="flex gap-3 border-b border-line py-3 last:border-b-0">
      <span className={cn("mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line bg-raised", toneText)} aria-hidden>
        <Icon className="h-3.5 w-3.5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <p className="text-[13px] font-semibold leading-snug text-ink">{title}</p>
          <span className="shrink-0 rounded bg-raised px-1.5 py-0.5 text-[10.5px] font-semibold text-muted tnum">{day}</span>
        </div>
        <p className="mt-0.5 text-[12px] font-medium text-ink tnum">{date}</p>
        {note ? <p className="mt-0.5 text-[11.5px] leading-snug text-muted">{note}</p> : null}
      </div>
    </li>
  );
}
