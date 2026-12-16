import iconAsset from "@/assets/barsoo-logo-icon.png.asset.json";
import fullAsset from "@/assets/barsoo-logo-full.png.asset.json";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return <img src={iconAsset.url} alt="" aria-hidden className={cn("h-9 w-auto shrink-0", className)} />;
}

export function LogoFull({ className }: { className?: string }) {
  return <img src={fullAsset.url} alt="مهندسی برسو" className={cn("h-40 w-auto", className)} />;
}

/** Icon plus the company name set in type, readable on light and dark surfaces. */
export function Brand({ className, tone = "dark" }: { className?: string; tone?: "dark" | "light" }) {
  return (
    <span className={cn("flex min-w-0 items-center gap-3", className)}>
      <LogoMark />
      <span className="flex min-w-0 flex-col leading-none">
        <span className={cn("truncate text-xl font-black", tone === "light" ? "text-navy-foreground" : "text-foreground")}>
          برسو
        </span>
        <span className={cn("mt-1 text-[11px] font-medium tracking-wide", tone === "light" ? "text-navy-foreground/60" : "text-muted-foreground")}>
          مهندسی حمل‌ونقل
        </span>
      </span>
    </span>
  );
}
