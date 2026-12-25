import * as React from "react";
import Image, { getImageProps } from "next/image";
import { cn } from "@/lib/utils";

interface ChapterLockupProps {
  compact?: boolean;
  onNavy?: boolean;
  className?: string;
}

/**
 * IEEE-HKN Option 6 Chapter Lock-Up (Identity Guidelines 20-EA-337 p. 7 & p. 9):
 * Official horizontal IEEE-Eta Kappa Nu logo separated by a vertical rule from
 * Beta Epsilon Chapter. Uses Next.js Image Optimization (<picture> + getImageProps)
 * so only the viewport-matched AVIF/WebP asset is fetched while keeping official
 * black-on-light / reversed-white-on-dark contrast and exact 20-EA-337 geometry.
 */
export function ChapterLockup({
  compact = false,
  onNavy = false,
  className,
}: ChapterLockupProps) {
  const toneClass = onNavy ? "invert" : "dark:invert";

  const desktopLogo = !compact
    ? getImageProps({
        src: "/brand/ieee-hkn-horizontal.png",
        alt: "",
        width: 135,
        height: 36,
        quality: 90,
        loading: "eager",
      })
    : null;

  const mobileLogo = !compact
    ? getImageProps({
        src: "/brand/ieee-hkn-diamond.png",
        alt: "",
        width: 38,
        height: 32,
        quality: 90,
        loading: "eager",
      })
    : null;

  return (
    <span className={cn("inline-flex items-center gap-3 select-none", className)}>
      <span className="sr-only">IEEE-Eta Kappa Nu</span>

      {compact ? (
        <Image
          src="/brand/ieee-hkn-diamond.png"
          alt=""
          aria-hidden="true"
          width={36}
          height={30}
          quality={90}
          loading="eager"
          className={cn("h-[30px] w-[36px] shrink-0 object-contain", toneClass)}
        />
      ) : (
        <>
          <picture className="inline-flex shrink-0 items-center">
            {(desktopLogo?.props.srcSet || desktopLogo?.props.src) && (
              <source
                media="(min-width: 640px)"
                srcSet={desktopLogo.props.srcSet || desktopLogo.props.src}
                sizes={desktopLogo.props.sizes}
                width={135}
                height={36}
              />
            )}
            <img
              {...mobileLogo!.props}
              alt=""
              aria-hidden="true"
              className={cn(
                "h-[32px] w-[38px] shrink-0 object-contain sm:h-[36px] sm:w-[135px]",
                toneClass
              )}
            />
          </picture>
          <span
            className="hidden sm:inline-block h-6 w-px"
            style={{
              backgroundColor: onNavy
                ? "rgba(255,255,255,0.3)"
                : "var(--border-rule)",
            }}
            aria-hidden="true"
          />
        </>
      )}

      <span className="flex flex-col leading-tight text-left">
        <span
          className="font-ui text-xs font-bold uppercase tracking-wider"
          style={{ color: onNavy ? "#FFC72C" : "var(--brand-ieee-blue)" }}
        >
          Beta Epsilon
        </span>
        <span
          className="font-tech text-xs uppercase"
          style={{ color: onNavy ? "#CBD5E1" : "var(--text-muted)" }}
        >
          Ann Arbor, MI
        </span>
      </span>
    </span>
  );
}
