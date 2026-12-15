import { Check, Copy } from "lucide-react";
import { useState } from "react";

function formatReadable(value) {
  const raw = String(value || "").replace(/\s+/g, "");
  if (raw.includes("-")) return raw;
  return raw.replace(/(.{4})(?=.)/g, "$1 ").trim();
}

export function TrackingId({ value, className = "" }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(String(value));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-control border border-border-strong bg-surface-subtle pl-3 pr-1 py-0.5 ${className}`}
    >
      <code className="font-mono text-sm font-medium tabular-nums tracking-wide text-ink">
        {formatReadable(value)}
      </code>
      <button
        type="button"
        onClick={handleCopy}
        aria-label={copied ? "Tracking ID copied" : `Copy tracking ID ${value}`}
        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-tag text-muted hover:text-ink transition-colors duration-150 cursor-pointer"
      >
        {copied ? (
          <Check size={16} strokeWidth={1.75} className="text-done" aria-hidden="true" />
        ) : (
          <Copy size={16} strokeWidth={1.75} aria-hidden="true" />
        )}
      </button>
    </span>
  );
}
