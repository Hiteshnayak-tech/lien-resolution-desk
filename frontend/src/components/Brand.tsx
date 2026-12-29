import { Scale } from "lucide-react";
import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn("inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-accent text-accent-ink", className)}
      aria-hidden
    >
      <Scale className="h-[18px] w-[18px]" strokeWidth={1.8} />
    </span>
  );
}

export function Brand({
  className,
  subtitle = "Synthetic demo",
  size = "md",
}: {
  className?: string;
  subtitle?: string | null;
  size?: "md" | "lg";
}) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <BrandMark className={size === "lg" ? "h-9 w-9" : undefined} />
      <div className="min-w-0 leading-tight">
        <p className={cn("font-semibold tracking-[-0.01em] text-ink", size === "lg" ? "text-[16px]" : "text-[14.5px]")}>
          Lien Resolution Desk
        </p>
        {subtitle ? <p className="mt-0.5 truncate text-[11.5px] text-muted">{subtitle}</p> : null}
      </div>
    </div>
  );
}
