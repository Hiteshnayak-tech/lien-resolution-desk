import { useNavigate, NavLink, Outlet } from "react-router-dom";
import {
  Inbox,
  LogOut,
  Menu,
  Moon,
  ScrollText,
  Settings2,
  Sun,
  UserRound,
} from "lucide-react";
import { Brand } from "@/components/Brand";
import { NotificationsMenu } from "@/components/NotificationsMenu";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/lib/auth";
import { ROLE_LABEL } from "@/components/console/shared";
import { toggleTheme, useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/console", label: "Queue", icon: Inbox, end: true },
  { to: "/console/audit", label: "Audit log", icon: ScrollText, end: false },
  { to: "/console/settings", label: "Deadline policy", icon: Settings2, end: false, bankOnly: true },
] as const;

export function ConsoleLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const theme = useTheme();
  if (!user) return null;
  const isBank = user.role === "analyst" || user.role === "approver";
  const nav = NAV.filter((item) => !("bankOnly" in item) || isBank);

  async function switchPersona() {
    await logout();
    navigate("/", { replace: true });
  }

  return (
    <div className="min-h-screen bg-canvas">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[236px] flex-col border-r border-line bg-surface lg:flex">
        <div className="flex h-14 shrink-0 items-center border-b border-line px-4">
          <Brand subtitle="Bank & police console" />
        </div>
        <nav className="flex-1 px-3 py-4" aria-label="Console">
          <p className="label-caps px-2.5 pb-2">Work</p>
          <ul className="space-y-0.5">
            {nav.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => cn("nav-item", isActive && "nav-item-active")}
                >
                  <item.icon className="h-[17px] w-[17px] shrink-0" strokeWidth={1.8} aria-hidden />
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="shrink-0 border-t border-line p-3">
          <div className="flex items-center gap-2.5 px-2 py-1.5">
            <span
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-accent-soft text-[12px] font-semibold text-link"
              aria-hidden
            >
              {user.initials}
            </span>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-[13.5px] font-semibold text-ink">{user.name}</p>
              <p className="mt-0.5 truncate text-[11.5px] text-muted">
                {ROLE_LABEL[user.role]} · {user.organisation}
              </p>
            </div>
          </div>
          <div className="mt-2 flex items-center gap-0.5">
            <NotificationsMenu mode="staff" />
            <ThemeToggle />
            <Button variant="ghost" size="sm" className="ml-auto h-8 px-2 text-[12.5px]" onClick={() => void switchPersona()}>
              <LogOut className="h-3.5 w-3.5" aria-hidden />
              Switch
            </Button>
          </div>
        </div>
      </aside>

      <div className="lg:pl-[236px]">
        {/* Mobile header */}
        <header className="sticky top-0 z-40 border-b border-line bg-canvas lg:hidden">
          <div className="flex h-14 items-center justify-between gap-2 px-4">
            <Brand subtitle="Staff console" />
            <div className="flex shrink-0 items-center gap-0.5">
              <NotificationsMenu mode="staff" />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label="Open menu">
                    <Menu className="h-[18px] w-[18px]" aria-hidden />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-[264px]">
                  <DropdownMenuLabel className="normal-case tracking-normal">
                    <span className="block text-[13.5px] font-semibold text-ink">{user.name}</span>
                    <span className="mt-0.5 block truncate text-[12px] font-normal normal-case tracking-normal text-muted">
                      {ROLE_LABEL[user.role]} · {user.organisation}
                    </span>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {nav.map((item) => (
                    <DropdownMenuItem key={item.to} onSelect={() => navigate(item.to)}>
                      <item.icon className="mt-0.5 h-4 w-4 text-muted" aria-hidden />
                      <span>{item.label}</span>
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={(e) => {
                      e.preventDefault();
                      toggleTheme();
                    }}
                  >
                    {theme === "dark" ? <Sun className="mt-0.5 h-4 w-4 text-muted" aria-hidden /> : <Moon className="mt-0.5 h-4 w-4 text-muted" aria-hidden />}
                    <span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => void switchPersona()}>
                    <LogOut className="mt-0.5 h-4 w-4 text-muted" aria-hidden />
                    <span>Switch persona</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
          <nav className="no-scrollbar flex items-center gap-1 overflow-x-auto border-t border-line px-3" aria-label="Console">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    "relative inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap px-2.5 text-[13px] font-medium transition-colors",
                    isActive ? "text-ink after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:bg-link" : "text-muted",
                  )
                }
              >
                <item.icon className="h-3.5 w-3.5" aria-hidden />
                {item.label}
              </NavLink>
            ))}
          </nav>
        </header>

        <main className="mx-auto w-full max-w-[1440px] px-4 pb-20 pt-5 sm:px-6 lg:px-8 lg:pt-7">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
