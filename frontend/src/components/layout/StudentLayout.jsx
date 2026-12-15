import { Link } from "react-router";
import { BrandMark } from "../brand/BrandMark.jsx";
import { SkipLink } from "./SkipLink.jsx";

export function StudentLayout({ children }) {
  return (
    <div className="min-h-screen bg-canvas-tinted flex flex-col">
      <SkipLink />
      <header className="sticky top-0 z-20 border-b border-border bg-surface">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3 sm:px-6">
          <Link to="/" className="inline-flex min-h-[44px] items-center rounded-control">
            <BrandMark />
          </Link>
          <Link
            to="/login"
            className="inline-flex min-h-[44px] items-center rounded-control border border-border-strong bg-surface px-3.5 text-sm font-medium text-ink hover:bg-surface-subtle transition-colors duration-150"
          >
            Staff &amp; Admin Sign In
          </Link>
        </div>
      </header>
      <main
        id="main-content"
        className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 animate-page-enter"
      >
        {children}
      </main>
    </div>
  );
}
