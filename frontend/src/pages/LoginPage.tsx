import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  FileSearch,
  Languages,
  LockKeyhole,
  Scale,
  ShieldCheck,
  Store,
  UserRound,
} from "lucide-react";
import { Brand } from "@/components/Brand";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorPanel, Skeleton, Spinner } from "@/components/ui/feedback";
import { authApi } from "@/lib/api";
import { homeForRole, useAuth } from "@/lib/auth";
import type { Persona, Role } from "@/lib/types";
import { cn } from "@/lib/utils";

const PERSONA_NOTES: Record<string, string> = {
  u_rohan: "Shopkeeper · proof uploaded, waiting for the bank to review",
  u_ananya: "Designer · reply date passed, no proof sent yet",
  u_imran: "Sports store · hold released, case resolved",
  u_aditi: "Reviews proof and records a recommendation",
  u_vikram: "Approves or returns the analyst’s recommendation",
  u_kavita: "Pune Cyber Crime Cell · sees cases shared with her unit",
};

const ROLE_LABEL: Record<Role, string> = {
  holder: "Account holder",
  analyst: "Bank analyst",
  approver: "Bank approver",
  police: "Police officer",
};

const ROLE_ICON: Record<Role, typeof Store> = {
  holder: Store,
  analyst: FileSearch,
  approver: BadgeCheck,
  police: ShieldCheck,
};

const GROUPS: { role: Role; title: string; blurb: string }[] = [
  { role: "holder", title: "Account holders", blurb: "See only their own hold and case" },
  { role: "analyst", title: "Bank staff", blurb: "Review proof, recommend and approve decisions" },
  { role: "police", title: "Police liaison", blurb: "Shared cases, comments and hold directions" },
];

const STEPS = [
  { n: "1", title: "Trace the money", body: "Chronological replay, FIFO, integer paise. No AI guesswork." },
  { n: "2", title: "Ask the holder", body: "A plain-language page in English, हिंदी and मराठी with one next step." },
  { n: "3", title: "Review and decide", body: "An analyst recommends; a different approver decides." },
  { n: "4", title: "Record the reason", body: "Holder-readable outcomes and an append-only audit trail." },
];

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [personas, setPersonas] = useState<Persona[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [loginError, setLoginError] = useState<string | null>(null);

  useEffect(() => {
    document.title = "Sign in · Lien Resolution Desk";
  }, []);

  const load = useCallback(() => {
    setError(null);
    setPersonas(null);
    authApi
      .personas()
      .then((res) => setPersonas(res.personas))
      .catch((err: Error) => setError(err.message || "The demo personas could not be loaded."));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const grouped = useMemo(() => {
    const list = personas ?? [];
    const staff = list.filter((p) => p.role === "analyst" || p.role === "approver");
    return GROUPS.map((g) => ({
      ...g,
      people:
        g.role === "holder"
          ? list.filter((p) => p.role === "holder")
          : g.role === "police"
            ? list.filter((p) => p.role === "police")
            : staff,
    }));
  }, [personas]);

  async function choose(persona: Persona) {
    if (busy) return;
    setBusy(persona.id);
    setLoginError(null);
    try {
      const nextUser = await login(persona.id);
      navigate(homeForRole(nextUser.role), { replace: true });
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : "Sign-in did not work. Try again.");
      setBusy(null);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-5 sm:px-8">
        <Brand size="lg" subtitle="Bank holds after cyber fraud" />
        <ThemeToggle />
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 gap-10 px-5 pb-14 pt-4 sm:px-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-16 lg:pb-20 lg:pt-12">
        <section className="animate-fade-up">
          <p className="label-caps flex items-center gap-2 text-link">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-link" aria-hidden />
            Synthetic demo · banking and police workflow
          </p>
          <h1 className="mt-4 max-w-[13ch] text-balance text-[34px] font-semibold leading-[1.08] tracking-[-0.025em] text-ink sm:text-[46px] lg:text-[52px]">
            A bank hold, resolved step by step.
          </h1>
          <p className="mt-5 max-w-[52ch] text-pretty text-[15.5px] leading-relaxed text-muted sm:text-[16.5px]">
            When fraud money lands in an innocent shopkeeper’s account, the bank has to hold it. This desk shows the shopkeeper why, asks
            for proof in their own language, and records every decision behind it.
          </p>

          <ul className="mt-7 grid gap-3 text-[14px] text-ink sm:grid-cols-1">
            <li className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-[18px] w-[18px] shrink-0 text-link" strokeWidth={1.8} aria-hidden />
              <span>
                <span className="font-semibold">Each role sees only what it should.</span>{" "}
                <span className="text-muted">Holders see their own case; police see only shared cases.</span>
              </span>
            </li>
            <li className="flex items-start gap-3">
              <Scale className="mt-0.5 h-[18px] w-[18px] shrink-0 text-link" strokeWidth={1.8} aria-hidden />
              <span>
                <span className="font-semibold">Deterministic money tracing.</span>{" "}
                <span className="text-muted">FIFO replay in integer paise — never more than what was traced.</span>
              </span>
            </li>
            <li className="flex items-start gap-3">
              <Languages className="mt-0.5 h-[18px] w-[18px] shrink-0 text-link" strokeWidth={1.8} aria-hidden />
              <span>
                <span className="font-semibold">Reasons the holder can read.</span>{" "}
                <span className="text-muted">The holder page works in English, हिंदी and मराठी.</span>
              </span>
            </li>
          </ul>

          <ol className="mt-9 hidden border-l border-line pl-0 sm:block">
            {STEPS.map((s, i) => (
              <li key={s.n} className={cn("relative flex gap-3.5 pb-5 pl-4 last:pb-0")}>
                <span className="absolute -left-[13px] top-0 inline-flex h-[25px] w-[25px] items-center justify-center rounded-md border border-line bg-surface text-[11.5px] font-semibold text-link tnum">
                  {s.n}
                </span>
                <div className="pl-4">
                  <p className="text-[13.5px] font-semibold text-ink">{s.title}</p>
                  <p className="mt-0.5 max-w-[46ch] text-[13px] leading-relaxed text-muted">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="animate-fade-up animation-delay-1" aria-label="Demo sign in">
          {user ? (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-raised px-3.5 py-2.5 text-[13px]">
              <span className="inline-flex items-center gap-2 text-muted">
                <LockKeyhole className="h-3.5 w-3.5" aria-hidden />
                Signed in as <span className="font-semibold text-ink">{user.name}</span>
              </span>
              <button
                type="button"
                onClick={() => navigate(homeForRole(user.role))}
                className="link inline-flex items-center gap-1 text-[13px]"
              >
                Continue to your page <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </button>
            </div>
          ) : null}

          <div className="card overflow-hidden">
            <div className="border-b border-line px-4 py-4 sm:px-5">
              <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-ink">Choose a demo persona</h2>
              <p className="mt-1 text-[13px] leading-relaxed text-muted">
                No password is needed. Picking a persona opens the view that role is allowed to see.
              </p>
            </div>

            {loginError ? (
              <div className="px-4 pt-4 sm:px-5">
                <ErrorPanel title="Sign-in did not work" body={loginError} />
              </div>
            ) : null}

            {!personas && !error ? (
              <div className="space-y-5 p-4 sm:p-5" aria-busy="true" aria-label="Loading personas">
                {[0, 1].map((g) => (
                  <div key={g}>
                    <Skeleton className="h-3 w-28" />
                    <div className="mt-3 space-y-2">
                      <Skeleton className="h-[54px] w-full" />
                      <Skeleton className="h-[54px] w-full" />
                    </div>
                  </div>
                ))}
              </div>
            ) : null}

            {error ? (
              <div className="p-4 sm:p-5">
                <ErrorPanel title="The demo personas could not be loaded" body={error} onRetry={load} />
              </div>
            ) : null}

            {personas && personas.length === 0 ? (
              <div className="p-4 sm:p-5">
                <EmptyState icon={<UserRound className="h-5 w-5" />} title="No demo personas are available" body="Check that the demo database has been seeded." compact />
              </div>
            ) : null}

            {personas && personas.length > 0 ? (
              <div className="p-2">
                {grouped.map((group) => (
                  <div key={group.title} className="py-1 first:pt-0 last:pb-0">
                    <div className="flex items-baseline justify-between gap-3 px-3 pb-1 pt-2.5">
                      <p className="label-caps">{group.title}</p>
                      <p className="hidden text-[11.5px] text-faint sm:block">{group.blurb}</p>
                    </div>
                    <div>
                      {group.people.map((p) => {
                        const Icon = ROLE_ICON[p.role];
                        const isBusy = busy === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => choose(p)}
                            disabled={busy !== null}
                            aria-busy={isBusy}
                            className={cn(
                              "group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors duration-150",
                              "hover:bg-raised focus-visible:bg-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-link/60",
                              "disabled:cursor-default",
                              busy !== null && !isBusy && "opacity-45",
                            )}
                          >
                            <span
                              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-accent-soft text-[12.5px] font-semibold tracking-wide text-link"
                              aria-hidden
                            >
                              {p.initials}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                <span className="text-[14px] font-semibold text-ink">{p.name}</span>
                                <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-muted">
                                  <Icon className="h-3 w-3" aria-hidden />
                                  {ROLE_LABEL[p.role]}
                                </span>
                              </span>
                              <span className="mt-0.5 block truncate text-[12.5px] text-muted">
                                {PERSONA_NOTES[p.id] ?? `${p.title} · ${p.organisation}`}
                              </span>
                            </span>
                            <span className="ml-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-faint transition-colors group-hover:text-link">
                              {isBusy ? (
                                <Spinner className="h-4 w-4 text-link" label={`Signing in as ${p.name}`} />
                              ) : (
                                <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ) : null}

            <div className="flex items-start gap-2.5 border-t border-line bg-raised px-4 py-3 text-[12.5px] leading-relaxed text-muted sm:px-5">
              <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-link" aria-hidden />
              <p>
                <span className="font-medium text-ink">Try the full loop:</span> upload proof as Rohan, recommend as Aditi, then approve or
                return it as Vikram.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-1.5 px-5 py-5 text-[12px] leading-relaxed text-muted sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>All names, accounts, documents and transactions are synthetic. No real bank, UPI or police system is connected.</p>
          <p className="shrink-0 text-faint">Lien Resolution Desk · demo build</p>
        </div>
      </footer>
    </div>
  );
}
