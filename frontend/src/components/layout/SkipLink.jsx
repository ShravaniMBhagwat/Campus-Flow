export function SkipLink({ targetId = "main-content" }) {
  return (
    <a
      href={`#${targetId}`}
      className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:inline-flex focus:min-h-[44px] focus:items-center focus:rounded-control focus:border focus:border-brand focus:bg-surface focus:px-4 focus:text-sm focus:font-medium focus:text-ink focus:shadow-float"
    >
      Skip to main content
    </a>
  );
}
