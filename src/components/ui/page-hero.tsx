import * as React from "react";
import { TripleDiamondBackdrop } from "@/components/ui/triple-diamond";
import { cn } from "@/lib/utils";

export interface PageHeroProps {
  eyebrow: string;
  title: string;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  showDiamonds?: boolean;
  maxWidthClassName?: string;
  children?: React.ReactNode;
  className?: string;
}

/**
 * Full-bleed Architectural Editorial IEEE-HKN Navy (#002855) hero band.
 * Enforces WCAG AA+ contrast for subtitle/markdown slots and >= 44px action targets.
 */
export function PageHero({
  eyebrow,
  title,
  subtitle,
  actions,
  showDiamonds = true,
  maxWidthClassName = "max-w-2xl",
  children,
  className,
}: PageHeroProps) {
  return (
    <section
      className={cn(
        "relative overflow-hidden border-b bg-[#002855] text-white",
        className
      )}
      style={{ borderColor: "var(--brand-navy-deep)" }}
    >
      {showDiamonds && (
        <div className="pointer-events-none absolute -right-16 top-1/2 hidden -translate-y-1/2 sm:block">
          <TripleDiamondBackdrop
            onNavy={true}
            className="h-[300px] w-[300px] lg:h-[340px] lg:w-[340px]"
          />
        </div>
      )}

      <div className="relative mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <div className={cn("space-y-4", maxWidthClassName)}>
          <div className="inline-flex items-center border-l-2 border-[#FFC72C] pl-3 font-tech text-xs font-semibold uppercase tracking-widest text-[#FFC72C]">
            {eyebrow}
          </div>

          <h1 className="font-editorial text-3xl font-semibold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">
            {title}
          </h1>

          {subtitle && (
            <div className="text-sm leading-relaxed text-slate-200 sm:text-base [&_p]:text-slate-200 [&_strong]:text-white [&_h1]:text-white [&_h2]:text-white [&_h3]:text-white [&_h4]:text-white [&_li]:text-slate-200 [&_a]:text-[#FFC72C] [&_a]:underline [&_a]:underline-offset-4 [&_code]:border-white/25 [&_code]:bg-white/10 [&_code]:text-white [&_blockquote]:border-[#FFC72C] [&_blockquote]:bg-white/10 [&_blockquote]:text-slate-200">
              {subtitle}
            </div>
          )}

          {actions && (
            <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:flex-wrap sm:items-center [&_a]:min-h-[44px] [&_a]:min-w-[44px] [&_button]:min-h-[44px] [&_button]:min-w-[44px]">
              {actions}
            </div>
          )}

          {children}
        </div>
      </div>
    </section>
  );
}
