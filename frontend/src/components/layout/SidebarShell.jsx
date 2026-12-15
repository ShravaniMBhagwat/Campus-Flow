import {
  Clock,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { NavLink, useLocation, useNavigate } from "react-router";
import { useAuth } from "../../context/AuthContext.jsx";
import { useReducedMotion } from "../../hooks/useReducedMotion.js";
import { getHealth } from "../../lib/api.js";
import { BrandMark } from "../brand/BrandMark.jsx";
import { MonoTag } from "../ui/MonoTag.jsx";
import { SkipLink } from "./SkipLink.jsx";

function formatIstNow() {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date());
}

function formatIstTime(date) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

function getInitials(name = "") {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "CF";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function SidebarNavPanel({
  sections,
  navLabel,
  collapsed = false,
  onToggleCollapse,
  serverStatus = "checking",
  lastCheckedAt = null,
  user,
  onLogout,
  onNavigate,
  closeButton,
  staticLinks = false,
  activeTo,
  onPreviewSelect,
}) {
  const location = useLocation();
  const navRef = useRef(null);
  const itemRefs = useRef(new Map());
  const [indicator, setIndicator] = useState({ top: 0, height: 0, ready: false });

  const resolvedActivePath = staticLinks ? activeTo : location.pathname;

  const updateIndicator = useCallback(() => {
    const navEl = navRef.current;
    const activeEl = itemRefs.current.get(resolvedActivePath);
    if (!navEl || !activeEl) {
      setIndicator((prev) => ({ ...prev, ready: false }));
      return;
    }

    const navRect = navEl.getBoundingClientRect();
    const itemRect = activeEl.getBoundingClientRect();
    setIndicator({
      top: itemRect.top - navRect.top + navEl.scrollTop + 6,
      height: Math.max(24, itemRect.height - 12),
      ready: true,
    });
  }, [resolvedActivePath]);

  useLayoutEffect(() => {
    updateIndicator();
  }, [updateIndicator, collapsed]);

  useEffect(() => {
    if (typeof ResizeObserver === "undefined" || !navRef.current) {
      return undefined;
    }
    const observer = new ResizeObserver(() => updateIndicator());
    observer.observe(navRef.current);
    return () => observer.disconnect();
  }, [updateIndicator]);

  return (
    <div className="flex h-full flex-col bg-chrome-950 text-on-chrome">
      {/* Brand + Collapse Header */}
      <div
        className={`flex border-b border-chrome-700 ${
          collapsed
            ? "flex-col items-center gap-2 px-2 py-3"
            : "items-center justify-between px-4 py-3.5"
        }`}
      >
        <BrandMark tone="dark" compact iconOnly={collapsed} />

        {onToggleCollapse && (
          <button
            type="button"
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={onToggleCollapse}
            className="focus-dark inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-control border border-chrome-outline bg-chrome-900 text-on-chrome-muted hover:text-on-chrome transition-colors duration-150 cursor-pointer"
          >
            {collapsed ? (
              <PanelLeftOpen size={18} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <PanelLeftClose size={18} strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
        )}

        {closeButton}
      </div>

      {/* Navigation Sections */}
      <nav
        ref={navRef}
        aria-label={navLabel}
        className="relative flex-1 overflow-y-auto px-2.5 py-5"
      >
        {/* Sliding active signal bar */}
        {indicator.ready && (
          <span
            aria-hidden="true"
            style={{
              height: `${indicator.height}px`,
              transform: `translateY(${indicator.top}px)`,
            }}
            className="pointer-events-none absolute left-2.5 top-0 z-10 w-[3px] rounded-full bg-signal transition-[transform,height] duration-150 ease-[var(--ease-out)]"
          />
        )}

        <div className="space-y-6">
          {sections.map((section, sectionIdx) => (
            <div key={section.label}>
              <p
                aria-hidden={collapsed || undefined}
                className={`px-2.5 font-mono text-[11px] font-medium uppercase tracking-wider text-on-chrome-muted transition-opacity duration-150 ${
                  collapsed ? "sr-only" : "opacity-100"
                }`}
              >
                {section.label}
              </p>
              {collapsed && sectionIdx > 0 && (
                <hr className="mx-2 mb-3 border-chrome-700" />
              )}

              <ul className="mt-2 space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;

                  if (staticLinks) {
                    const isActive = item.to === activeTo;
                    return (
                      <li key={item.to}>
                        <button
                          type="button"
                          ref={(el) => {
                            if (el) itemRefs.current.set(item.to, el);
                          }}
                          aria-label={item.label}
                          title={collapsed ? item.label : undefined}
                          aria-current={isActive ? "page" : undefined}
                          onClick={() => onPreviewSelect?.(item.to)}
                          className={`focus-dark flex min-h-[44px] w-full items-center rounded-control px-3 py-2 text-sm transition-colors duration-150 cursor-pointer ${
                            collapsed ? "justify-center" : "justify-between gap-2.5"
                          } ${
                            isActive
                              ? "bg-chrome-900 font-medium text-on-chrome"
                              : "text-on-chrome-muted hover:bg-chrome-900/70 hover:text-on-chrome"
                          }`}
                        >
                          <span className="flex items-center gap-3 min-w-0">
                            <Icon
                              size={18}
                              strokeWidth={1.75}
                              className={isActive ? "text-signal shrink-0" : "shrink-0"}
                              aria-hidden="true"
                            />
                            <span
                              className={`truncate transition-opacity duration-150 ${
                                collapsed ? "sr-only opacity-0" : "opacity-100"
                              }`}
                            >
                              {item.label}
                            </span>
                          </span>
                          {!collapsed && item.tag && (
                            <MonoTag variant="soon" tone="dark">
                              {item.tag}
                            </MonoTag>
                          )}
                        </button>
                      </li>
                    );
                  }

                  return (
                    <li key={item.to}>
                      <NavLink
                        ref={(el) => {
                          if (el) itemRefs.current.set(item.to, el);
                        }}
                        to={item.to}
                        end={item.end}
                        onClick={onNavigate}
                        aria-label={item.label}
                        title={collapsed ? item.label : undefined}
                        className={({ isActive }) =>
                          `focus-dark flex min-h-[44px] items-center rounded-control px-3 py-2 text-sm transition-colors duration-150 ${
                            collapsed
                              ? "justify-center"
                              : "justify-between gap-2.5"
                          } ${
                            isActive
                              ? "bg-chrome-900 font-medium text-on-chrome"
                              : "text-on-chrome-muted hover:bg-chrome-900/70 hover:text-on-chrome"
                          }`
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <span className="flex items-center gap-3 min-w-0">
                              <Icon
                                size={18}
                                strokeWidth={1.75}
                                className={
                                  isActive ? "text-signal shrink-0" : "shrink-0"
                                }
                                aria-hidden="true"
                              />
                              <span
                                className={`truncate transition-opacity duration-150 ${
                                  collapsed ? "sr-only opacity-0" : "opacity-100"
                                }`}
                              >
                                {item.label}
                              </span>
                            </span>
                            {!collapsed && item.tag && (
                              <MonoTag variant="soon" tone="dark">
                                {item.tag}
                              </MonoTag>
                            )}
                          </>
                        )}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </nav>

      {/* Footer Status Card + User Chip + Sign Out */}
      <div className="border-t border-chrome-700 p-3 space-y-2.5">
        {!collapsed ? (
          <div className="rounded-panel border border-chrome-700 bg-chrome-900 p-3">
            <div className="flex items-center gap-2 text-xs font-medium text-on-chrome">
              <span
                aria-hidden="true"
                className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                  serverStatus === "online"
                    ? "bg-bar-done"
                    : serverStatus === "offline"
                      ? "bg-bar-danger"
                      : "bg-bar-locked"
                }`}
              />
              <span>
                {serverStatus === "online"
                  ? "Server online"
                  : serverStatus === "offline"
                    ? "Server unreachable"
                    : "Checking server..."}
              </span>
            </div>
            <p className="mt-1 font-mono text-[11px] tabular-nums text-on-chrome-muted">
              {lastCheckedAt
                ? `Checked ${formatIstTime(lastCheckedAt)} IST`
                : "Health check pending"}
            </p>
          </div>
        ) : (
          <div
            title={
              serverStatus === "online"
                ? "Server online"
                : serverStatus === "offline"
                  ? "Server unreachable"
                  : "Checking server"
            }
            className="flex min-h-[36px] items-center justify-center rounded-control border border-chrome-700 bg-chrome-900"
          >
            <span
              aria-label={
                serverStatus === "online"
                  ? "Server online"
                  : serverStatus === "offline"
                    ? "Server unreachable"
                    : "Checking server"
              }
              className={`h-2.5 w-2.5 rounded-full ${
                serverStatus === "online"
                  ? "bg-bar-done"
                  : serverStatus === "offline"
                    ? "bg-bar-danger"
                    : "bg-bar-locked"
              }`}
            />
          </div>
        )}

        <div
          className={`flex items-center rounded-control border border-chrome-700 bg-chrome-900 ${
            collapsed ? "justify-center p-2" : "gap-2.5 px-2.5 py-2"
          }`}
          title={collapsed ? `${user?.name} (${user?.role})` : undefined}
        >
          <span
            aria-hidden="true"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-chrome-700 font-mono text-xs font-medium text-on-chrome"
          >
            {getInitials(user?.name)}
          </span>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-on-chrome">
                {user?.name}
              </p>
              <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-on-chrome-muted">
                {user?.role}
              </p>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onLogout}
          aria-label="Sign out"
          title={collapsed ? "Sign out" : undefined}
          className={`focus-dark flex min-h-[44px] w-full items-center rounded-control border border-chrome-outline bg-chrome-950 text-sm font-medium text-on-chrome hover:bg-chrome-900 transition-colors duration-150 cursor-pointer ${
            collapsed ? "justify-center px-2" : "gap-2.5 px-3"
          }`}
        >
          <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />
          {!collapsed && <span>Sign out</span>}
        </button>
      </div>
    </div>
  );
}

export function SidebarShell({
  sections,
  navLabel,
  topBarTitle,
  topBarActions,
  // Preview-only props: pass ONLY from dev-only /preview/* pages, never from protected routes.
  topBanner = null,
  previewUser = null,
  previewSignOutTo = "/preview",
  children,
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isReducedMotion = useReducedMotion();

  const resolvedUser = previewUser || user;
  const handleSignOut = previewUser ? () => navigate(previewSignOutTo) : logout;

  const [collapsed, setCollapsed] = useState(false);
  const [drawerMounted, setDrawerMounted] = useState(false);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [serverStatus, setServerStatus] = useState("checking");
  const [lastCheckedAt, setLastCheckedAt] = useState(null);
  const [istClock, setIstClock] = useState(() => formatIstNow());

  const menuButtonRef = useRef(null);
  const drawerRef = useRef(null);
  const closeButtonRef = useRef(null);
  const closeTimerRef = useRef(null);

  useEffect(() => {
    let active = true;

    async function checkHealth() {
      try {
        await getHealth();
        if (active) {
          setServerStatus("online");
          setLastCheckedAt(new Date());
        }
      } catch {
        if (active) {
          setServerStatus("offline");
          setLastCheckedAt(new Date());
        }
      }
    }

    checkHealth();
    const intervalId = setInterval(checkHealth, 30000);
    return () => {
      active = false;
      clearInterval(intervalId);
    };
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setIstClock(formatIstNow());
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => () => clearTimeout(closeTimerRef.current), []);

  const openDrawer = useCallback(() => {
    clearTimeout(closeTimerRef.current);
    setDrawerMounted(true);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => setDrawerVisible(true));
    });
  }, []);

  const closeDrawer = useCallback(
    (restoreFocus = true) => {
      setDrawerVisible(false);
      const delay = isReducedMotion ? 0 : 220;
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = setTimeout(() => {
        setDrawerMounted(false);
        if (restoreFocus) {
          menuButtonRef.current?.focus();
        }
      }, delay);
    },
    [isReducedMotion],
  );

  useEffect(() => {
    if (!drawerMounted) return undefined;

    closeButtonRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeDrawer(true);
        return;
      }

      if (event.key === "Tab" && drawerRef.current) {
        const focusables = drawerRef.current.querySelectorAll(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [drawerMounted, closeDrawer]);

  return (
    <div className="min-h-screen bg-canvas-tinted flex flex-col">
      <SkipLink />
      {topBanner}

      <div className="flex-1 md:flex">
        {/* Desktop persistent dark-chrome sidebar */}
        <aside
          className={`hidden md:block md:shrink-0 md:border-r md:border-chrome-700 transition-[width] duration-200 ease-[var(--ease-out)] ${
            collapsed ? "md:w-[72px]" : "md:w-[264px]"
          }`}
        >
          <div
            className={`sticky ${
              topBanner ? "top-[37px] h-[calc(100vh-37px)]" : "top-0 h-screen"
            }`}
          >
            <SidebarNavPanel
              sections={sections}
              navLabel={navLabel}
              collapsed={collapsed}
              onToggleCollapse={() => setCollapsed((prev) => !prev)}
              serverStatus={serverStatus}
              lastCheckedAt={lastCheckedAt}
              user={resolvedUser}
              onLogout={handleSignOut}
            />
          </div>
        </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Light Top Bar */}
        <header className="sticky top-0 z-20 border-b border-border bg-surface px-4 py-2.5 md:px-6">
          <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                ref={menuButtonRef}
                type="button"
                aria-label="Open navigation menu"
                aria-expanded={drawerMounted && drawerVisible}
                onClick={openDrawer}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-control border border-border-strong bg-surface text-ink hover:bg-surface-subtle transition-colors duration-150 cursor-pointer md:hidden"
              >
                <Menu size={20} strokeWidth={1.75} aria-hidden="true" />
              </button>

              {typeof topBarTitle === "object" && topBarTitle !== null ? (
                <nav aria-label="Breadcrumb" className="min-w-0">
                  <ol className="flex items-center gap-1.5 truncate text-sm">
                    <li className="text-muted">{topBarTitle.parent}</li>
                    <li aria-hidden="true" className="text-border-strong">
                      /
                    </li>
                    <li className="truncate font-medium text-ink" aria-current="page">
                      {topBarTitle.current}
                    </li>
                  </ol>
                </nav>
              ) : (
                <p className="truncate text-base font-semibold text-ink sm:text-lg">
                  {topBarTitle}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <div
                aria-hidden="true"
                className="hidden sm:inline-flex min-h-[36px] items-center gap-2 rounded-control border border-border bg-surface-subtle px-3 font-mono text-xs tabular-nums text-muted"
              >
                <Clock
                  size={14}
                  strokeWidth={1.75}
                  className="text-brand"
                  aria-hidden="true"
                />
                <span>{istClock} IST</span>
              </div>
              {topBarActions}
            </div>
          </div>
        </header>

        {/* Mobile Drawer with slide & backdrop fade */}
        {drawerMounted && (
          <div className="fixed inset-0 z-40 flex md:hidden">
            <div
              className={`fixed inset-0 bg-chrome-950/50 transition-opacity duration-[220ms] ease-[var(--ease-out)] ${
                drawerVisible ? "opacity-100" : "opacity-0"
              }`}
              aria-hidden="true"
              onClick={() => closeDrawer(true)}
            />
            <aside
              ref={drawerRef}
              role="dialog"
              aria-modal="true"
              aria-label={navLabel}
              className={`relative z-10 h-full w-[272px] max-w-[85vw] border-r border-chrome-700 bg-chrome-950 shadow-float transition-transform duration-[220ms] ease-[var(--ease-out)] ${
                drawerVisible ? "translate-x-0" : "-translate-x-full"
              }`}
            >
              <SidebarNavPanel
                sections={sections}
                navLabel={navLabel}
                serverStatus={serverStatus}
                lastCheckedAt={lastCheckedAt}
                user={resolvedUser}
                onLogout={handleSignOut}
                onNavigate={() => closeDrawer(false)}
                closeButton={
                  <button
                    ref={closeButtonRef}
                    type="button"
                    aria-label="Close navigation menu"
                    onClick={() => closeDrawer(true)}
                    className="focus-dark inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-control border border-chrome-outline bg-chrome-900 text-on-chrome-muted hover:text-on-chrome transition-colors duration-150 cursor-pointer"
                  >
                    <X size={18} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                }
              />
            </aside>
          </div>
        )}

        <main id="main-content" className="flex-1 p-4 md:p-6">
          <div
            key={location.pathname}
            className="mx-auto max-w-[1280px] animate-page-enter"
          >
            {children}
          </div>
        </main>
      </div>
      </div>
    </div>
  );
}
