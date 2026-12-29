import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, CheckCheck } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/feedback";
import { api } from "@/lib/api";
import { holderNotificationText, t, type Lang } from "@/lib/i18n";
import type { NotificationsResponse, Reminder } from "@/lib/types";
import { cn, formatDate, relativeTime } from "@/lib/utils";

export function NotificationsMenu({
  lang,
  mode,
  onOpenItem,
  className,
}: {
  lang?: Lang;
  mode: "holder" | "staff";
  className?: string;
  onOpenItem?: (item: Reminder) => void;
}) {
  const navigate = useNavigate();
  const [items, setItems] = useState<Reminder[]>([]);
  const [unread, setUnread] = useState(0);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("loading");
  const [open, setOpen] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const res = await api<NotificationsResponse>("/api/notifications");
      setItems(res.items);
      setUnread(res.unread);
      setStatus("idle");
    } catch {
      setStatus((prev) => (prev === "loading" ? "error" : prev));
    }
  }, []);

  useEffect(() => {
    refresh();
    const id = window.setInterval(refresh, 60000);
    return () => window.clearInterval(id);
  }, [refresh]);

  useEffect(() => {
    if (open) refresh();
  }, [open, refresh]);

  async function markRead(id: string) {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, read_at: i.read_at ?? new Date().toISOString() } : i)));
    setUnread((n) => Math.max(0, n - 1));
    try {
      const res = await api<NotificationsResponse>(`/api/notifications/${id}/read`, { method: "POST" });
      setItems(res.items);
      setUnread(res.unread);
    } catch {
      /* next refresh will reconcile */
    }
  }

  async function markAll() {
    try {
      const res = await api<NotificationsResponse>("/api/notifications/read-all", { method: "POST" });
      setItems(res.items);
      setUnread(res.unread);
    } catch {
      refresh();
    }
  }

  function handleOpen(item: Reminder) {
    if (!item.read_at) void markRead(item.id);
    setOpen(false);
    if (onOpenItem) onOpenItem(item);
    else navigate(`/console/cases/${item.case_id}`);
  }

  function display(item: Reminder): { title: string; body: string } {
    if (mode === "holder" && lang) return holderNotificationText(lang, item);
    return { title: item.title, body: item.body };
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn("relative", className)}
          aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
          title={mode === "holder" && lang ? t(lang, "notifications") : "Notifications"}
        >
          <Bell className="h-[18px] w-[18px]" aria-hidden />
          {unread > 0 ? (
            <span className="absolute right-0.5 top-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold leading-none text-accent-ink tnum">
              {unread > 9 ? "9+" : unread}
            </span>
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-[min(360px,calc(100vw-1.5rem))] p-0">
        <div className="flex items-center justify-between gap-3 px-3.5 pb-2 pt-3">
          <DropdownMenuLabel className="p-0">
            {mode === "holder" && lang ? t(lang, "notifTitle") : "Notifications"}
            {unread > 0 ? <span className="ml-1.5 font-medium normal-case tracking-normal text-faint">({unread})</span> : null}
          </DropdownMenuLabel>
          {unread > 0 ? (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                void markAll();
              }}
              className="inline-flex items-center gap-1.5 rounded px-1 py-0.5 text-[12px] font-medium text-link transition-colors hover:underline"
            >
              <CheckCheck className="h-3.5 w-3.5" aria-hidden />
              {mode === "holder" && lang ? t(lang, "notifMarkAll") : "Mark all read"}
            </button>
          ) : null}
        </div>
        <DropdownMenuSeparator className="mx-0 my-0" />
        {status === "loading" && items.length === 0 ? (
          <div className="flex items-center justify-center gap-2 px-4 py-7 text-[13px] text-muted">
            <Spinner className="h-4 w-4 text-link" /> Loading reminders…
          </div>
        ) : status === "error" && items.length === 0 ? (
          <div className="px-4 py-5 text-center text-[13px] text-muted">
            <p>{mode === "holder" && lang ? t(lang, "notifError") : "Reminders could not be loaded."}</p>
            <button type="button" onClick={() => void refresh()} className="link mt-2 text-[13px]">
              Try again
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="px-5 py-7 text-center text-[13px] leading-relaxed text-muted">
            {mode === "holder" && lang ? t(lang, "notifEmpty") : "You’re all caught up. Reminders appear here when a date is near."}
          </div>
        ) : (
          <div className="max-h-[min(60vh,380px)] overflow-y-auto p-1">
            {items.map((item) => {
              const text = display(item);
              const isUnread = !item.read_at;
              return (
                <DropdownMenuItem
                  key={item.id}
                  onSelect={() => handleOpen(item)}
                  className={cn("items-start gap-2.5 px-2.5 py-2.5", isUnread && "bg-accent-soft/50")}
                >
                  <span
                    className={cn("mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full", isUnread ? "bg-link" : "bg-transparent")}
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1">
                    <span className={cn("block text-[13px] leading-snug text-ink", isUnread ? "font-semibold" : "font-medium")}>
                      {text.title}
                    </span>
                    <span className="mt-0.5 block text-[12px] leading-snug text-muted">{text.body}</span>
                    <span className="mt-1 block text-[11px] text-faint">
                      {item.due_at ? `${formatDate(item.due_at)} · ${relativeTime(item.updated_at)}` : relativeTime(item.updated_at)}
                      {isUnread ? " · Unread" : ""}
                    </span>
                  </span>
                </DropdownMenuItem>
              );
            })}
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
