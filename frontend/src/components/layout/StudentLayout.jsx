import { useEffect, useRef } from "react";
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
  hideBrand = false,
}) {
  const headerRef = useRef(null);

  useEffect(() => {
    const root = document.documentElement;
    const prevScrollPaddingTop = root.style.scrollPaddingTop;
    const prevHeaderHeight = root.style.getPropertyValue("--student-header-height");

    function updateHeaderMetrics() {
      const el = headerRef.current;
      if (!el) return;
      const height = Math.ceil(el.getBoundingClientRect().height);
      root.style.scrollPaddingTop = `${height + 12}px`;
      root.style.setProperty("--student-header-height", `${height}px`);
    }

    updateHeaderMetrics();

    let observer = null;
    if (typeof ResizeObserver !== "undefined" && headerRef.current) {
      observer = new ResizeObserver(updateHeaderMetrics);
      observer.observe(headerRef.current);
    }
    window.addEventListener("resize", updateHeaderMetrics);

    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updateHeaderMetrics);
      root.style.scrollPaddingTop = prevScrollPaddingTop;
      if (prevHeaderHeight) {
        root.style.setProperty("--student-header-height", prevHeaderHeight);
      } else {
        root.style.removeProperty("--student-header-height");
      }
    };
  }, []);

  return (
    <div className="min-h-screen bg-canvas-tinted flex flex-col">
      <SkipLink />
      {topBanner}
      <header
        ref={headerRef}
        className="sticky top-0 z-20 w-full border-b border-border bg-surface"
      >
        <div
          className={`mx-auto flex w-full ${containerClass} min-w-0 flex-wrap items-center ${
            hideBrand ? "justify-end" : "justify-between"
          } gap-x-3 gap-y-1 px-4 py-2 sm:px-6`}
        >
          {!hideBrand && (
            <Link
              to={brandTo}
              aria-label="KKW Admission Portal"
              className="inline-flex min-h-[44px] min-w-0 max-w-full items-center rounded-control"
            >
              <BrandMark compact={compactBrand} />
            </Link>
          )}
          {headerRight || (
            <Link
              to="/login"
              className="inline-flex min-h-[44px] max-w-full items-center rounded-control px-1 text-xs font-medium text-muted underline-offset-4 hover:text-ink hover:underline transition-colors duration-150 whitespace-nowrap"
            >
              Staff &amp; Admin sign in
            </Link>
          )}
        </div>
      </header>
      <main
        id="main-content"
        className={`mx-auto w-full ${containerClass} min-w-0 flex-1 px-4 py-6 sm:px-6 sm:py-8 animate-page-enter`}
      >
        {children}
      </main>
    </div>
  );
}
