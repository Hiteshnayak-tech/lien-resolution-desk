import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  FileUp,
  Info,
  Landmark,
  LogOut,
  MessageSquare,
  Moon,
  Scale,
  Shield,
  ShieldAlert,
  Sun,
  Upload,
} from "lucide-react";
import { BrandMark } from "@/components/Brand";
import { DocumentViewerDialog } from "@/components/DocumentViewer";
import { NotificationsMenu } from "@/components/NotificationsMenu";
import { HolderProofSection } from "@/components/holder/HolderProof";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ErrorPanel, Skeleton } from "@/components/ui/feedback";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import {
  LANGUAGES,
  holderEventText,
  holderOutcomeLabel,
  localizeHoldReason,
  reasonForLang,
  t,
  whenPhrase,
  type Lang,
} from "@/lib/i18n";
import { toggleTheme, useTheme } from "@/lib/theme";
import type { CaseEvent, Deadline, Doc, HolderView, Outcome, Reminder } from "@/lib/types";
import { cn, formatDate, formatDateTime, formatINR, formatTime, initialsOf, parseDate } from "@/lib/utils";

const LANG_KEY = "lrd-holder-lang";
const DEADLINE_ORDER: ("response" | "decision" | "max_hold")[] = ["response", "decision", "max_hold"];
const DEADLINE_LABEL: Record<string, string> = { response: "dlResponse", decision: "dlDecision", max_hold: "dlMaxHold" };
const DEADLINE_HELP: Record<string, string> = { response: "dlResponseHelp", decision: "dlDecisionHelp", max_hold: "dlMaxHoldHelp" };

function readLang(): Lang {
  try {
    const stored = localStorage.getItem(LANG_KEY);
    if (stored === "hi" || stored === "mr" || stored === "en") return stored;
  } catch {
    /* ignore */
  }
  return "en";
}

function scrollToId(id: string, focusId?: string) {
  const target = document.getElementById(id);
  if (!target) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  if (focusId) {
    window.setTimeout(() => document.getElementById(focusId)?.focus({ preventScroll: true }), reduce ? 0 : 350);
  }
}

/* -------------------------------------------------------------------------- */
/* Small building blocks                                                      */
/* -------------------------------------------------------------------------- */

function DeadlineBadge({ deadline, lang }: { deadline: Deadline; lang: Lang }) {
  const tone: BadgeProps["tone"] =
    deadline.status === "completed" ? "ok" : deadline.status === "overdue" ? "danger" : deadline.status === "due_soon" ? "warn" : "neutral";
  const label = t(
    lang,
    deadline.status === "completed" ? "stCompleted" : deadline.status === "overdue" ? "stOverdue" : deadline.status === "due_soon" ? "stDueSoon" : "stUpcoming",
  );
  return (
    <Badge tone={tone} className="shrink-0">
      {deadline.status === "completed" ? (
        <Check className="h-3 w-3" aria-hidden />
      ) : deadline.status === "overdue" ? (
        <AlertTriangle className="h-3 w-3" aria-hidden />
      ) : (
        <Clock className="h-3 w-3" aria-hidden />
      )}
      <span>{label}</span>
      {deadline.status === "overdue" ? <span className="tnum">· {daysHint(lang, deadline)}</span> : null}
      {deadline.status === "due_soon" ? <span className="tnum">· {daysHint(lang, deadline)}</span> : null}
    </Badge>
  );
}

/** Localised "by 5 days" / "in 2 days" suffix for holder deadline badges. */
function daysHint(lang: Lang, deadline: Deadline): string {
  const n = Math.max(1, Math.abs(deadline.days_remaining));
  if (deadline.status === "overdue") return t(lang, n === 1 ? "daysOverdueOne" : "daysOverdueMany", { n });
  return t(lang, n === 1 ? "daysLeftOne" : "daysLeftMany", { n });
}

function deadlineWhen(dl: Deadline, key: "response" | "decision" | "max_hold", view: HolderView, lang: Lang): string {
  if (dl.completed) {
    if (key === "max_hold") {
      if (!view.active_hold) return t(lang, "releasedOnDeadline", { date: formatDate(view.hold.updated_at, lang) });
      return t(lang, "closedWithDecision", { date: formatDate(dl.completed_at ?? dl.due_at, lang) });
    }
    return t(lang, "completedOn", { date: formatDate(dl.completed_at ?? dl.due_at, lang) });
  }
  if (dl.status === "overdue") return t(lang, "overdueSince", { date: formatDate(dl.due_at, lang) });
  return t(lang, "dueOn", { date: formatDate(dl.due_at, lang) });
}

function OutcomeTone(outcome: Outcome): { tone: BadgeProps["tone"]; Icon: typeof CheckCircle2 } {
  if (outcome.source === "police_direction") return { tone: "info", Icon: Shield };
  switch (outcome.outcome) {
    case "release":
    case "partial_release":
      return { tone: "ok", Icon: CheckCircle2 };
    case "escalate":
      return { tone: "warn", Icon: ShieldAlert };
    default:
      return { tone: "warn", Icon: Clock };
  }
}

function OutcomeCard({ outcome, lang }: { outcome: Outcome; lang: Lang }) {
  const { tone, Icon } = OutcomeTone(outcome);
  const police = outcome.source === "police_direction";
  const reason = reasonForLang(outcome, lang);
  const shownLang = lang === "hi" ? "हिंदी" : lang === "mr" ? "मराठी" : "English";
  const released =
    (outcome.outcome === "release" || outcome.outcome === "partial_release") && outcome.amount_paise != null
      ? outcome.amount_paise
      : null;
  return (
    <article>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <Badge tone={tone}>
          <Icon className="h-3.5 w-3.5" aria-hidden />
          {t(lang, police ? "decisionFromPolice" : "decisionFromBank")}
        </Badge>
        <span className="text-[12.5px] text-muted">{t(lang, "onDate", { date: formatDate(outcome.decided_at, lang) })}</span>
      </div>
      <div className="mt-2.5 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h3 className="text-[18px] font-semibold leading-snug tracking-[-0.01em] text-ink sm:text-[19px]">
          {holderOutcomeLabel(lang, outcome.outcome)}
        </h3>
        {released != null ? (
          <div className="text-left sm:text-right">
            <p className="label-caps text-[10.5px]">{t(lang, "amountReleased")}</p>
            <p className="mt-0.5 text-[21px] font-semibold leading-none tracking-[-0.02em] text-ink tnum sm:text-[23px]">
              {formatINR(released)}
            </p>
          </div>
        ) : null}
      </div>

      <div className="mt-3.5 rounded-md border border-line bg-raised px-3.5 py-3 sm:px-4">
        <p className="label-caps text-[10.5px]">{t(lang, police ? "reasonPolice" : "reasonBank")}</p>
        <p className="mt-1.5 max-w-[70ch] text-pretty text-[14.5px] leading-relaxed text-ink">{reason.text || t(lang, "noReason")}</p>
        {!reason.translated ? (
          <p className="mt-2.5 flex items-start gap-1.5 text-[12px] leading-snug text-muted">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            {t(lang, "shownInEnglish", { language: shownLang })}
          </p>
        ) : null}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-muted">
        <span
          className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-accent-soft text-[10px] font-semibold text-link"
          aria-hidden
        >
          {initialsOf(outcome.decided_by_name || "Bank")}
        </span>
        <span>{t(lang, police ? "directedBy" : "decidedBy", { name: outcome.decided_by_name })}</span>
      </div>
    </article>
  );
}

function HolderHeader({
  data,
  lang,
  onLang,
  onSwitchPersona,
  onNotification,
  initials,
}: {
  data: HolderView;
  lang: Lang;
  onLang: (lang: Lang) => void;
  onSwitchPersona: () => void;
  onNotification: (item: Reminder) => void;
  initials: string;
}) {
  const theme = useTheme();
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas">
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-2 px-4 sm:px-6 lg:max-w-6xl">
        <div className="flex min-w-0 items-center gap-2.5">
          <BrandMark />
          <div className="min-w-0 leading-tight">
            <p className="truncate text-[13.5px] font-semibold tracking-[-0.005em] text-ink">
              <span className="sm:hidden">{data.case.bank_name.split(" ")[0]} Bank</span>
              <span className="hidden sm:inline">{data.case.bank_name}</span>
            </p>
            <p className="hidden truncate text-[11.5px] text-muted sm:block">{t(lang, "caseRef", { number: data.case.case_number })}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <div
            role="group"
            aria-label={t(lang, "language")}
            className="inline-flex rounded-md border border-line bg-surface p-0.5"
          >
            {LANGUAGES.map((l) => (
              <button
                key={l.code}
                type="button"
                lang={l.htmlLang}
                onClick={() => onLang(l.code)}
                aria-pressed={lang === l.code}
                aria-label={l.label}
                title={l.label}
                className={cn(
                  "inline-flex h-7 min-w-[32px] items-center justify-center rounded-[4px] px-2 text-[12px] font-medium leading-none transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-link/60",
                  lang === l.code ? "bg-accent text-accent-ink" : "text-muted hover:bg-raised hover:text-ink",
                )}
              >
                {l.short}
              </button>
            ))}
          </div>
          <NotificationsMenu mode="holder" lang={lang} onOpenItem={onNotification} />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={data.customer_name}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-line-strong bg-surface text-[11.5px] font-semibold text-ink transition-colors hover:bg-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-link/60 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
              >
                {initials}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-[260px]">
              <DropdownMenuLabel className="normal-case tracking-normal">
                <span className="block text-[13.5px] font-semibold text-ink">{data.customer_name}</span>
                <span className="mt-0.5 block truncate text-[12px] font-normal normal-case tracking-normal text-muted">
                  {data.account.name}
                </span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={(e) => { e.preventDefault(); toggleTheme(); }}>
                {theme === "dark" ? <Sun className="mt-0.5 h-4 w-4 text-muted" aria-hidden /> : <Moon className="mt-0.5 h-4 w-4 text-muted" aria-hidden />}
                <span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={onSwitchPersona}>
                <LogOut className="mt-0.5 h-4 w-4 text-muted" aria-hidden />
                <span>Switch persona</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}

/* -------------------------------------------------------------------------- */
/* Page                                                                       */
/* -------------------------------------------------------------------------- */

export default function HolderPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<HolderView | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState("");
  const [lang, setLang] = useState<Lang>(readLang);
  const [viewerDoc, setViewerDoc] = useState<Doc | null>(null);
  const [earlierOpen, setEarlierOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setStatus("loading");
    setError("");
    try {
      const view = await api<HolderView>("/api/holder/case", { signal: controller.signal });
      setData(view);
      setStatus("ready");
    } catch (err) {
      if ((err as Error)?.name === "AbortError") return;
      setError(err instanceof Error ? err.message : "");
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    void load();
    return () => abortRef.current?.abort();
  }, [load]);

  useEffect(() => {
    const meta = LANGUAGES.find((l) => l.code === lang);
    document.documentElement.lang = meta?.htmlLang ?? "en";
    document.title = "Your hold · Lien Resolution Desk";
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      /* ignore */
    }
  }, [lang]);

  async function switchPersona() {
    await logout();
    navigate("/", { replace: true });
  }

  function onNotification(item: Reminder) {
    if (item.kind === "response_due") scrollToId("proof", "upload-heading");
    else scrollToId("dates");
  }

  const steps = useMemo(() => (data ? buildSteps(data, lang) : []), [data, lang]);

  if (status === "loading" && !data) return <HolderSkeleton />;

  if (status === "error" || !data) {
    return (
      <div className="flex min-h-screen flex-col bg-canvas">
        <header className="border-b border-line">
          <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-4 sm:px-6 lg:max-w-6xl">
            <div className="flex items-center gap-2.5">
              <BrandMark />
              <span className="text-[13.5px] font-semibold text-ink">Lien Resolution Desk</span>
            </div>
            <ThemeToggle />
          </div>
        </header>
        <main className="mx-auto w-full max-w-lg flex-1 px-4 py-16">
          <ErrorPanel title={t(lang, "loadErrorTitle")} body={error || t(lang, "loadErrorBody")} onRetry={() => void load()} retryLabel={t(lang, "retry")} />
          <button type="button" onClick={() => void switchPersona()} className="link mt-4 text-[13px]">
            {t(lang, "switchPersona")}
          </button>
        </main>
      </div>
    );
  }

  const view = data;
  const held = view.hold.amount_held_paise;
  const usable = view.hold.usable_balance_paise;
  const total = view.hold.total_balance_paise;
  const released = view.hold.amount_released_paise;
  const heldPct = total > 0 ? Math.min(100, Math.max(0, (held / total) * 100)) : 0;
  const usablePct = total > 0 ? 100 - heldPct : 100;
  const title = !view.active_hold ? t(lang, "titleResolved") : released > 0 ? t(lang, "titlePartial") : t(lang, "titleActive");
  const todo = buildTodo(view, lang);
  const TodoIcon = todo.Icon;
  const outcome = view.outcomes[0] ?? null;
  const earlier = view.outcomes.slice(1);
  const dls = Object.fromEntries(view.deadlines.map((d) => [d.key, d])) as Partial<Record<"response" | "decision" | "max_hold", Deadline>>;
  const holdBadge = !view.active_hold
    ? { tone: "ok" as const, Icon: CheckCircle2, label: t(lang, "holdReleased") }
    : view.case.status === "escalated"
      ? { tone: "warn" as const, Icon: ShieldAlert, label: t(lang, "holdEscalated") }
      : { tone: "info" as const, Icon: Clock, label: t(lang, "holdActive") };
  const HoldBadgeIcon = holdBadge.Icon;

  const reasonText = localizeHoldReason(lang, view.hold.reason_code, {
    credit_date: view.hold.reason_params.credit_date ?? view.hold.created_at,
    credit_amount_paise: view.hold.reason_params.credit_amount_paise ?? view.hold.traced_amount_paise,
    credit_count: view.hold.reason_params.credit_count ?? 1,
  });

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <HolderHeader
        data={view}
        lang={lang}
        onLang={setLang}
        onSwitchPersona={() => void switchPersona()}
        onNotification={onNotification}
        initials={user?.initials ?? initialsOf(view.customer_name)}
      />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-14 pt-6 sm:px-6 sm:pt-8 lg:max-w-6xl">
        {/* Heading */}
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <div className="min-w-0">
            <h1 className="text-balance text-[26px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink sm:text-[32px]">{title}</h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
              <span className="font-medium text-ink">{view.account.name}</span>
              <span aria-hidden>·</span>
              <span className="tnum">{t(lang, "accountMasked", { number: view.account.account_number_masked })}</span>
              <span aria-hidden>·</span>
              <span>{t(lang, "caseRef", { number: view.case.case_number })}</span>
            </p>
          </div>
          <p className="text-[12px] text-faint">{t(lang, "asOf", { date: formatDate(view.as_of, lang) })}</p>
        </div>

        {/* Balance */}
        <section aria-labelledby="balance-heading" className="card mt-5 animate-fade-up overflow-hidden px-4 py-5 sm:px-6 sm:py-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge tone={holdBadge.tone}>
              <HoldBadgeIcon className="h-3.5 w-3.5" aria-hidden />
              {holdBadge.label}
            </Badge>
            <h2 id="balance-heading" className="sr-only">
              {t(lang, "balanceSplit", { total: formatINR(total) })}
            </h2>
          </div>

          <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-end sm:gap-0">
            <div className="min-w-0 sm:flex-[1.3]">
              <p className="label-caps flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 rounded-full bg-accent" aria-hidden />
                {t(lang, "onHold")}
              </p>
              <p
                className="mt-1.5 text-[46px] font-semibold leading-[1.02] tracking-[-0.035em] text-ink tnum sm:text-[60px]"
                data-testid="amount-held"
              >
                {formatINR(held)}
              </p>
            </div>
            <div className="min-w-0 border-t border-line pt-4 sm:flex-1 sm:border-l sm:border-t-0 sm:pl-8 sm:pt-0">
              <p className="label-caps flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 rounded-full bg-line-strong" aria-hidden />
                {t(lang, "usableNow")}
              </p>
              <p
                className="mt-1.5 text-[32px] font-semibold leading-[1.05] tracking-[-0.025em] text-ink tnum sm:text-[40px]"
                data-testid="amount-usable"
              >
                {formatINR(usable)}
              </p>
            </div>
          </div>

          <div className="mt-5">
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-line" aria-hidden>
              {held > 0 ? (
                <div
                  className="h-full origin-left animate-bar-grow rounded-r-full bg-accent"
                  style={{ width: `${heldPct}%` }}
                />
              ) : null}
              {usable > 0 ? (
                <div
                  className="h-full origin-left animate-bar-grow bg-line-strong"
                  style={{ width: `${usablePct}%`, animationDelay: "120ms" }}
                />
              ) : null}
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[12px] text-muted">
              <span className="tnum">
                {t(lang, "totalBalance")}: <span className="font-medium text-ink">{formatINR(total)}</span>
              </span>
              {released > 0 ? <span className="tnum">{t(lang, "releasedSoFar", { amount: formatINR(released) })}</span> : null}
            </div>
          </div>
        </section>

        {/* What to do now */}
        <section
          aria-labelledby="todo-title"
          className={cn(
            "mt-4 animate-fade-up animation-delay-1 rounded-lg border p-4 sm:p-5",
            todo.tone === "ok" ? "border-ok/25 bg-ok-soft/50" : todo.tone === "warn" ? "border-warn/30 bg-warn-soft/60" : "border-line bg-surface",
          )}
        >
          <div className="flex items-start gap-3.5">
            <span
              className={cn(
                "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md",
                todo.tone === "ok" ? "bg-ok-soft text-ok" : todo.tone === "warn" ? "bg-warn-soft text-warn" : "bg-accent-soft text-link",
              )}
              aria-hidden
            >
              <TodoIcon className="h-[18px] w-[18px]" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="label-caps">{t(lang, "todoTitle")}</p>
              <h2 id="todo-title" className="mt-1 text-balance text-[17px] font-semibold leading-snug tracking-[-0.01em] text-ink sm:text-[18px]">
                {todo.title}
              </h2>
              <p className="mt-1.5 max-w-[68ch] text-pretty text-[13.5px] leading-relaxed text-muted">{todo.body}</p>
              {todo.cta ? (
                <Button size="lg" className="mt-3.5 w-full sm:w-auto" onClick={() => scrollToId(todo.cta!.target, todo.cta!.focus)}>
                  <Upload className="h-4 w-4" aria-hidden />
                  {todo.cta.label}
                </Button>
              ) : null}
            </div>
          </div>
        </section>

        {/* Decisions */}
        {outcome ? (
          <section aria-labelledby="decisions-title" className="card mt-4 animate-fade-up animation-delay-2 overflow-hidden">
            <div className="border-b border-line px-4 py-3.5 sm:px-5">
              <h2 id="decisions-title" className="text-[16px] font-semibold tracking-[-0.01em] text-ink">
                {t(lang, "decisionsTitle")}
              </h2>
            </div>
            <div className="p-4 sm:p-5">
              <OutcomeCard outcome={outcome} lang={lang} />
              {earlier.length > 0 ? (
                <div className="mt-4 border-t border-line pt-3">
                  <button
                    type="button"
                    onClick={() => setEarlierOpen((v) => !v)}
                    aria-expanded={earlierOpen}
                    className="flex w-full items-center justify-between gap-2 rounded-md py-1 text-left text-[13px] font-medium text-link hover:underline"
                  >
                    {t(lang, "earlierDecisions", { count: earlier.length })}
                    <ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform", earlierOpen && "rotate-180")} aria-hidden />
                  </button>
                  {earlierOpen ? (
                    <div className="mt-3 space-y-5">
                      {earlier.map((o) => (
                        <div key={o.id} className="border-t border-line pt-4 first:border-t-0 first:pt-0">
                          <OutcomeCard outcome={o} lang={lang} />
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </section>
        ) : null}

        {/* Why */}
        <section aria-labelledby="why-title" className="card mt-4 animate-fade-up animation-delay-3 p-4 sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-8">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line bg-raised text-link" aria-hidden>
                  <Scale className="h-[15px] w-[15px]" />
                </span>
                <h2 id="why-title" className="text-[16px] font-semibold tracking-[-0.01em] text-ink">
                  {t(lang, "whyTitle")}
                </h2>
              </div>
              <p className="mt-2.5 max-w-[68ch] text-pretty text-[14px] leading-relaxed text-ink" data-testid="hold-reason">
                {reasonText}
              </p>
              <p className="mt-3 flex items-start gap-1.5 text-[12.5px] leading-snug text-muted">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                <span>{t(lang, "notFinding")}</span>
              </p>
            </div>
            <dl className="shrink-0 space-y-2.5 rounded-md border border-line bg-raised px-3.5 py-3 text-[12.5px] sm:w-[224px]">
              <div>
                <dt className="label-caps text-[10.5px]">{t(lang, "orderedBy")}</dt>
                <dd className="mt-0.5 font-medium leading-snug text-ink">{view.hold.ordered_by}</dd>
              </div>
              <div>
                <dt className="sr-only">{t(lang, "holdPlacedOn", { date: "" })}</dt>
                <dd className="flex items-start gap-1.5 leading-snug text-muted">
                  <CalendarDays className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                  <span>{t(lang, "holdPlacedOn", { date: formatDate(view.hold.created_at, lang) })}</span>
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Main + aside */}
        <div className="mt-4 grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] lg:gap-5">
          <aside className="flex flex-col gap-4 lg:sticky lg:top-[74px]" aria-label={t(lang, "progressTitle")}>
            {/* Progress */}
            <section aria-labelledby="progress-title" className="card p-4 sm:p-5">
              <h2 id="progress-title" className="text-[15px] font-semibold tracking-[-0.005em] text-ink">
                {t(lang, "progressTitle")}
              </h2>
              <ol className="mt-4">
                {steps.map((s, i) => (
                  <li key={s.title} className="relative flex gap-3 pb-4 last:pb-0" aria-current={s.state === "current" ? "step" : undefined}>
                    {i < steps.length - 1 ? (
                      <span
                        className={cn("absolute left-[11px] top-6 h-[calc(100%-20px)] w-px", s.state === "done" ? "bg-ok/35" : "bg-line")}
                        aria-hidden
                      />
                    ) : null}
                    <span
                      className={cn(
                        "relative z-10 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border",
                        s.state === "done"
                          ? "border-ok/30 bg-ok-soft text-ok"
                          : s.state === "current"
                            ? "border-link/40 bg-accent-soft text-link"
                            : "border-line bg-surface text-faint",
                      )}
                      aria-hidden
                    >
                      {s.state === "done" ? (
                        <Check className="h-3.5 w-3.5" strokeWidth={2.25} />
                      ) : s.state === "current" ? (
                        <span className="h-2 w-2 animate-pulse-dot rounded-full bg-link" />
                      ) : (
                        <span className="text-[10.5px] font-semibold tnum">{i + 1}</span>
                      )}
                    </span>
                    <div className="min-w-0 flex-1 pt-0.5">
                      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                        <p className={cn("text-[13.5px] leading-snug", s.state === "next" ? "text-muted" : "font-semibold text-ink")}>
                          {s.title}
                          {s.state === "done" ? <span className="sr-only"> — {t(lang, "stepDone")}</span> : null}
                        </p>
                        {s.state === "current" ? (
                          <Badge tone="info" className="px-1.5 py-0 text-[10.5px]">
                            {t(lang, "stepNow")}
                          </Badge>
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-[12.5px] leading-snug text-muted">{s.sub}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>

            {/* Important dates */}
            <section id="dates" aria-labelledby="dates-title" className="card scroll-mt-20 p-4 sm:p-5">
              <h2 id="dates-title" className="text-[15px] font-semibold tracking-[-0.005em] text-ink">
                {t(lang, "datesTitle")}
              </h2>
              <ul className="mt-2.5 divide-y divide-line">
                {DEADLINE_ORDER.map((key) => {
                  const dl = dls[key];
                  if (!dl) return null;
                  return (
                    <li key={key} className="py-3 last:pb-0">
                      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
                        <p className="text-[13.5px] font-medium leading-snug text-ink">{t(lang, DEADLINE_LABEL[key])}</p>
                        <DeadlineBadge deadline={dl} lang={lang} />
                      </div>
                      <p className={cn("mt-1.5 text-[12.5px] tnum", dl.status === "overdue" ? "font-medium text-danger" : "text-muted")}>
                        {deadlineWhen(dl, key, view, lang)}
                      </p>
                      <p className="mt-1 text-[12.5px] leading-snug text-muted">{t(lang, DEADLINE_HELP[key])}</p>
                    </li>
                  );
                })}
              </ul>
            </section>
          </aside>

          <div className="order-first min-w-0 space-y-4 lg:order-none">
            <HolderProofSection data={view} lang={lang} onUploaded={setData} onOpenDoc={setViewerDoc} />

            {/* Timeline */}
            <section aria-labelledby="timeline-title" className="card p-4 sm:p-5">
              <h2 id="timeline-title" className="text-[16px] font-semibold tracking-[-0.01em] text-ink">
                {t(lang, "timelineTitle")}
              </h2>
              {view.events.length === 0 ? (
                <p className="mt-2 text-[13px] leading-relaxed text-muted">{t(lang, "timelineEmpty")}</p>
              ) : (
                <ol className="mt-4">
                  {view.events.map((ev, i) => (
                    <li key={ev.id} className="relative flex gap-3 pb-4 last:pb-0">
                      {i < view.events.length - 1 ? (
                        <span className="absolute left-[13px] top-7 h-[calc(100%-24px)] w-px bg-line" aria-hidden />
                      ) : null}
                      <span
                        className={cn(
                          "relative z-10 mt-0.5 inline-flex h-[27px] w-[27px] shrink-0 items-center justify-center rounded-full border",
                          ev.event_type === "decision" || ev.event_type === "police_direction"
                            ? "border-link/30 bg-accent-soft text-link"
                            : "border-line bg-raised text-muted",
                        )}
                        aria-hidden
                      >
                        <TimelineIcon event={ev} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13.5px] leading-snug text-ink">{holderEventText(lang, ev)}</p>
                        <p className="mt-0.5 text-[12px] text-muted tnum">
                          {formatDate(ev.created_at, lang)} · {formatTime(ev.created_at)} UTC
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        </div>

        <footer className="mt-10 border-t border-line pt-5 text-[12px] leading-relaxed text-muted">
          <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
            <p>{t(lang, "footerNote")}</p>
            <p className="shrink-0 text-faint">{t(lang, "privacyNote")}</p>
          </div>
        </footer>
      </main>

      <DocumentViewerDialog
        doc={viewerDoc}
        open={viewerDoc !== null}
        onOpenChange={(open) => {
          if (!open) setViewerDoc(null);
        }}
        labels={{
          title: t(lang, "viewerTitle"),
          loading: t(lang, "viewerLoading"),
          error: t(lang, "viewerError"),
          download: t(lang, "viewerDownload"),
          newTab: t(lang, "viewerNewTab"),
          unavailable: t(lang, "viewerUnavailable"),
          text: t(lang, "viewerText"),
          close: t(lang, "viewerClose"),
        }}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Derivations                                                                */
/* -------------------------------------------------------------------------- */

function TimelineIcon({ event }: { event: CaseEvent }) {
  switch (event.event_type) {
    case "hold_placed":
      return <Landmark className="h-3.5 w-3.5" />;
    case "proof_uploaded":
      return <FileUp className="h-3.5 w-3.5" />;
    case "reply_recorded":
      return <MessageSquare className="h-3.5 w-3.5" />;
    case "police_direction":
      return <Shield className="h-3.5 w-3.5" />;
    case "decision":
      return <CheckCircle2 className="h-3.5 w-3.5" />;
    default:
      return <FileText className="h-3.5 w-3.5" />;
  }
}

interface Todo {
  Icon: typeof Upload;
  tone: "accent" | "warn" | "ok";
  title: string;
  body: string;
  cta?: { label: string; target: string; focus?: string };
}

function buildTodo(view: HolderView, lang: Lang): Todo {
  const held = view.hold.amount_held_paise;
  const released = view.hold.amount_released_paise;
  const next = view.next_deadline;
  const dls = Object.fromEntries(view.deadlines.map((d) => [d.key, d])) as Partial<Record<string, Deadline>>;

  if (!view.active_hold || held === 0) {
    return { Icon: CheckCircle2, tone: "ok", title: t(lang, "todoNoActionTitle"), body: t(lang, "todoNoActionBody") };
  }

  if (next?.key === "response") {
    const overdue = next.status === "overdue";
    return {
      Icon: Upload,
      tone: overdue ? "warn" : "accent",
      title: overdue ? t(lang, "todoUploadOverdueTitle") : t(lang, "todoUploadTitle"),
      body: overdue ? t(lang, "todoUploadOverdueBody") : t(lang, "todoUploadBody"),
      cta: { label: t(lang, "todoUploadCta"), target: "proof", focus: "upload-heading" },
    };
  }

  if (released > 0) {
    return {
      Icon: released > 0 ? CheckCircle2 : Clock,
      tone: "accent",
      title: t(lang, "todoPartialTitle"),
      body: t(lang, "todoPartialBody", { amount: formatINR(released) }),
      cta: view.proof.status !== "ready_for_review" ? { label: t(lang, "todoUploadCta"), target: "proof", focus: "upload-heading" } : undefined,
    };
  }

  if (next?.key === "decision") {
    const due = formatDate(next.due_at, lang);
    if (next.status === "overdue") {
      return {
        Icon: AlertTriangle,
        tone: "warn",
        title: t(lang, "todoDecisionOverdueTitle"),
        body: t(lang, "todoDecisionOverdueBody", { date: due, maxDate: formatDate(dls.max_hold?.due_at, lang) }),
      };
    }
    const responded = Boolean(view.case.holder_responded_at);
    return {
      Icon: Clock,
      tone: "accent",
      title: t(lang, responded ? "todoWaitTitle" : "todoWaitNeutralTitle"),
      body: t(lang, responded ? "todoWaitBody" : "todoWaitNeutralBody", { date: due, days: whenPhrase(lang, next.days_remaining) }),
    };
  }

  if (next?.key === "max_hold") {
    const due = formatDate(next.due_at, lang);
    const latest = view.outcomes[0];
    const police = latest?.source === "police_direction";
    return {
      Icon: Clock,
      tone: "accent",
      title: t(lang, "todoEndTitle", { date: due }),
      body: police ? t(lang, "todoPoliceBody", { date: due }) : t(lang, "todoEndBody"),
    };
  }

  return {
    Icon: Clock,
    tone: "accent",
    title: t(lang, "todoWaitNeutralTitle"),
    body: t(lang, "todoWaitNeutralBody", { date: "—", days: "—" }),
  };
}

interface Step {
  title: string;
  sub: string;
  state: "done" | "current" | "next";
}

function buildSteps(view: HolderView, lang: Lang): Step[] {
  const dls = Object.fromEntries(view.deadlines.map((d) => [d.key, d])) as Partial<Record<string, Deadline>>;
  const response = dls.response;
  const decision = dls.decision;
  const maxHold = dls.max_hold;
  const responded = view.case.holder_responded_at;
  // outcomes are newest first; the earliest bank decision marks the decision step.
  const bankDecisions = view.outcomes.filter((o) => o.source === "bank_decision");
  const firstBankDecision = bankDecisions.length ? bankDecisions[bankDecisions.length - 1] : undefined;

  const steps: Step[] = [];
  steps.push({
    title: t(lang, "stepHold"),
    sub: t(lang, "stepPlacedOn", { date: formatDate(view.hold.created_at ?? view.case.hold_started_at, lang) }),
    state: "done",
  });

  if (responded) {
    steps.push({ title: t(lang, "stepReply"), sub: t(lang, "stepReplyDone", { date: formatDate(responded, lang) }), state: "done" });
  } else if (firstBankDecision) {
    steps.push({ title: t(lang, "stepReply"), sub: t(lang, "stepNoReplyClosed"), state: "done" });
  } else if (response) {
    steps.push({
      title: t(lang, "stepReply"),
      sub: response.status === "overdue"
        ? t(lang, "stepReplyOverdue", { date: formatDate(response.due_at, lang) })
        : t(lang, "stepReplyDue", { date: formatDate(response.due_at, lang) }),
      state: "current",
    });
  } else {
    steps.push({ title: t(lang, "stepReply"), sub: "", state: "next" });
  }

  if (firstBankDecision) {
    steps.push({
      title: t(lang, "stepDecision"),
      sub: t(lang, "stepDecisionDone", { date: formatDate(firstBankDecision.decided_at, lang) }),
      state: "done",
    });
  } else if (responded) {
    steps.push({
      title: t(lang, "stepDecision"),
      sub: decision?.status === "overdue" && decision
        ? t(lang, "stepDecisionOverdue", { date: formatDate(decision.due_at, lang) })
        : t(lang, "stepDecisionReviewing"),
      state: "current",
    });
  } else {
    steps.push({ title: t(lang, "stepDecision"), sub: t(lang, "stepDecisionWait"), state: "next" });
  }

  if (!view.active_hold) {
    steps.push({
      title: t(lang, "stepEnd"),
      sub: t(lang, "stepEndReleased", { date: formatDate(view.hold.updated_at, lang) }),
      state: "done",
    });
  } else {
    let sub = maxHold ? t(lang, "stepEndWait", { date: formatDate(maxHold.due_at, lang) }) : "";
    if (view.hold.amount_released_paise > 0) {
      sub = t(lang, "stepEndPartial", { amount: formatINR(view.hold.amount_released_paise) });
    } else if (firstBankDecision && (firstBankDecision.outcome === "continue_hold" || firstBankDecision.outcome === "escalate")) {
      sub = t(lang, "stepEndContinues");
    }
    // Only one step carries the "Now" badge: once the bank has decided and money is still held,
    // the open-ended wait is the date the hold can run to. Otherwise that step is still ahead.
    const holdsAfterDecision = Boolean(firstBankDecision) || view.hold.amount_released_paise > 0;
    steps.push({ title: t(lang, "stepEnd"), sub, state: holdsAfterDecision ? "current" : "next" });
  }

  return steps;
}

/* -------------------------------------------------------------------------- */
/* Loading                                                                    */
/* -------------------------------------------------------------------------- */

function HolderSkeleton() {
  return (
    <div className="min-h-screen bg-canvas" aria-busy="true" aria-label="Loading your case">
      <header className="border-b border-line">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-4 sm:px-6 lg:max-w-6xl">
          <div className="flex items-center gap-2.5">
            <Skeleton className="h-8 w-8" />
            <Skeleton className="h-4 w-32" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-[104px]" />
            <Skeleton className="h-8 w-8" />
            <Skeleton className="h-8 w-8" />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl px-4 pb-14 pt-6 sm:px-6 sm:pt-8 lg:max-w-6xl">
        <Skeleton className="h-8 w-[min(420px,85%)]" />
        <Skeleton className="mt-3 h-4 w-[min(340px,70%)]" />
        <div className="card mt-5 p-5 sm:p-6">
          <Skeleton className="h-5 w-28" />
          <div className="mt-6 flex flex-col gap-6 sm:flex-row">
            <div className="flex-1">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="mt-3 h-12 w-56" />
            </div>
            <div className="flex-1">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="mt-3 h-9 w-40" />
            </div>
          </div>
          <Skeleton className="mt-6 h-2.5 w-full rounded-full" />
        </div>
        <div className="mt-4 rounded-lg border border-line bg-surface p-5">
          <div className="flex gap-3.5">
            <Skeleton className="h-9 w-9" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-5 w-64 max-w-full" />
              <Skeleton className="h-4 w-full max-w-xl" />
            </div>
          </div>
        </div>
        <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="order-2 space-y-4 lg:order-1">
            <div className="card space-y-3 p-5">
              <Skeleton className="h-5 w-36" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-28 w-full" />
            </div>
          </div>
          <div className="order-first space-y-4 lg:order-2">
            <div className="card space-y-3 p-5">
              <Skeleton className="h-4 w-24" />
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex gap-3">
                  <Skeleton className="h-6 w-6 rounded-full" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-28" />
                    <Skeleton className="h-3 w-36" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <span className="sr-only" role="status">
          Loading your case…
        </span>
      </main>
    </div>
  );
}
