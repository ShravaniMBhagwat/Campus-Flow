import { Link } from "react-router";
import { BrandMark } from "../brand/BrandMark.jsx";
import { SkipLink } from "./SkipLink.jsx";

export function StudentLayout({
  children,
  topBanner = null,
  containerClass = "max-w-4xl",
  headerRight = null,
  compactBrand = false,
  brandTo = "/",
}) {
  return (
    <div className="min-h-screen bg-canvas-tinted flex flex-col">
      <SkipLink />
      {topBanner}
      <header className="sticky top-0 z-20 border-b border-border bg-surface">
        <div
          className={`mx-auto flex ${containerClass} flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-6`}
        >
          <Link
            to={brandTo}
            aria-label="Campus Flow"
            className="inline-flex min-h-[44px] items-center rounded-control"
          >
            <BrandMark compact={compactBrand} />
          </Link>
          {headerRight || (
            <Link
              to="/login"
              className="inline-flex min-h-[44px] items-center rounded-control border border-border-strong bg-surface px-3.5 text-sm font-medium text-ink hover:bg-surface-subtle transition-colors duration-150"
            >
              Staff &amp; Admin Sign In
            </Link>
          )}
        </div>
      </header>
      <main
        id="main-content"
        className={`mx-auto w-full ${containerClass} flex-1 px-4 py-6 sm:px-6 sm:py-8 animate-page-enter`}
      >
        {children}
      </main>
    </div>
  );
}
