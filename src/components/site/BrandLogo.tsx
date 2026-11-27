import { Link } from "@tanstack/react-router";
import { BRAND_NAME_DISPLAY, BRAND_TAGLINE } from "@/lib/brand";
import { cn } from "@/lib/utils";

type BrandLogoProps = {
  className?: string;
  size?: "default" | "large" | "icon";
  variant?: "auto" | "light" | "dark";
  showTagline?: boolean;
  to?: "/";
};

export function BrandLogo({
  className,
  size = "default",
  variant = "auto",
  showTagline = false,
  to = "/",
}: BrandLogoProps) {
  const height = size === "large" ? "h-11" : size === "icon" ? "h-9" : "h-9";
  const lockupSrc =
    variant === "dark" ? "/brand/logo-dark.svg" : variant === "light" ? "/brand/logo.svg" : undefined;

  return (
    <Link
      to={to}
      className={cn("inline-flex flex-col gap-1 focus-visible:outline-none", className)}
      aria-label={`${BRAND_NAME_DISPLAY} home`}
    >
      <span className="inline-flex items-center">
        {/* Icon-only on small screens */}
        <img
          src="/brand/icon.svg"
          alt=""
          aria-hidden="true"
          className={cn(height, "w-auto sm:hidden")}
        />
        {/* Full lockup from sm up */}
        {lockupSrc ? (
          <img
            src={lockupSrc}
            alt={BRAND_NAME_DISPLAY}
            className={cn(height, "hidden w-auto sm:block")}
          />
        ) : (
          <>
            <img
              src="/brand/logo.svg"
              alt={BRAND_NAME_DISPLAY}
              className={cn(height, "hidden w-auto sm:block dark:hidden")}
            />
            <img
              src="/brand/logo-dark.svg"
              alt={BRAND_NAME_DISPLAY}
              className={cn(height, "hidden w-auto sm:dark:block")}
            />
          </>
        )}
      </span>
      {showTagline && (
        <span className="hidden max-w-[18rem] text-[10px] font-medium uppercase tracking-[0.14em] text-slate sm:block">
          {BRAND_TAGLINE.replace(/\.$/, "")}
        </span>
      )}
    </Link>
  );
}
