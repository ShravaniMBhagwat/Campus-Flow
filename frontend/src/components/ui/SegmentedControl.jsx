import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

export function SegmentedControl({
  options,
  value,
  onChange,
  label = "View selector",
}) {
  const containerRef = useRef(null);
  const buttonRefs = useRef([]);
  const [thumb, setThumb] = useState({
    left: 0,
    top: 0,
    width: 0,
    height: 0,
    ready: false,
  });

  const updateThumb = useCallback(() => {
    const activeIndex = options.findIndex((opt) => opt.value === value);
    const activeBtn = buttonRefs.current[activeIndex];
    const container = containerRef.current;
    if (!activeBtn || !container) return;

    setThumb({
      left: activeBtn.offsetLeft,
      top: activeBtn.offsetTop,
      width: activeBtn.offsetWidth,
      height: activeBtn.offsetHeight,
      ready: true,
    });
  }, [options, value]);

  useLayoutEffect(() => {
    updateThumb();
  }, [updateThumb]);

  useEffect(() => {
    if (typeof ResizeObserver === "undefined" || !containerRef.current) {
      return undefined;
    }
    const observer = new ResizeObserver(() => updateThumb());
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [updateThumb]);

  function handleKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (index + 1) % options.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (index - 1 + options.length) % options.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = options.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const target = options[nextIndex];
      onChange?.(target.value);
      buttonRefs.current[nextIndex]?.focus();
    }
  }

  return (
    <div
      ref={containerRef}
      role="radiogroup"
      aria-label={label}
      className="relative inline-flex max-w-full flex-wrap items-center gap-0.5 rounded-control border border-border-strong bg-surface-subtle p-1"
    >
      {thumb.ready && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 rounded-tag bg-surface shadow-card transition-[transform,width,height] duration-150 ease-[var(--ease-out)]"
          style={{
            width: `${thumb.width}px`,
            height: `${thumb.height}px`,
            transform: `translate(${thumb.left}px, ${thumb.top}px)`,
          }}
        />
      )}

      {options.map((option, index) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            ref={(el) => {
              buttonRefs.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange?.(option.value)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            className={`relative z-10 min-h-[44px] rounded-tag px-3.5 py-1.5 text-sm font-medium transition-colors duration-150 cursor-pointer ${
              selected ? "text-ink" : "text-muted hover:text-ink"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
