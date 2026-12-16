import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { Brand, LogoFull } from "@/components/brand/Logo";
import heroImg from "@/assets/hero-fleet.webp";

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <div className="flex items-center justify-between gap-3">
          <Link to="/">
            <Brand />
          </Link>
          <Link to="/" className="inline-flex items-center gap-2 rounded-xl border bg-card px-4 py-2.5 text-sm font-bold shadow-soft transition hover:-translate-y-0.5 hover:border-primary hover:text-primary">
            <ArrowRight className="h-4 w-4" /> بازگشت به صفحه اول
          </Link>
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10 animate-fade-up">
          <h1 className="text-3xl font-black">{title}</h1>
          <p className="mt-2 text-muted-foreground">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </div>
      <div className="relative hidden overflow-hidden bg-gradient-hero lg:block">
        <img src={heroImg} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover opacity-40 mix-blend-luminosity" />
        <div className="absolute inset-0 grid-lines opacity-50" aria-hidden />
        <div className="relative flex h-full flex-col items-center justify-center p-12 text-center text-navy-foreground">
          <div className="rounded-[2.5rem] bg-card p-10 shadow-elegant animate-float">
            <LogoFull className="h-56" />
          </div>
          <p className="mt-10 max-w-sm text-2xl font-black leading-[1.6]">
            مدیریت هوشمند حمل‌ونقل، <span className="text-gradient">برای سازمانی منظم‌تر</span>
          </p>
        </div>
      </div>
    </div>
  );
}
