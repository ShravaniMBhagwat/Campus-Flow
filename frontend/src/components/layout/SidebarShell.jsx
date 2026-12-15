import {
  Clock,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { NavLink, useLocation } from "react-router";
import { useAuth } from "../../context/AuthContext.jsx";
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
}) {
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
        aria-label={navLabel}
        className="flex-1 overflow-y-auto px-2.5 py-5"
      >
        <div className="space-y-6">
          {sections.map((section, sectionIdx) => (
            <div key={section.label}>
              {!collapsed ? (
                <p className="px-2.5 font-mono text-[11px] font-medium uppercase tracking-wider text-on-chrome-muted">
                  {section.label}
                </p>
              ) : (
                sectionIdx > 0 && (
                  <hr className="mx-2 mb-3 border-chrome-700" />
                )
              )}

              <ul className="mt-2 space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;

                  if (staticLinks) {
                    const isActive = item.to === activeTo;
                    return (
                      <li key={item.to}>
                        <span
                          aria-label={item.label}
                          title={collapsed ? item.label : undefined}
                          aria-current={isActive ? "page" : undefined}
                          className={`flex min-h-[44px] items-center rounded-control border-l-[3px] px-2.5 py-2 text-sm transition-colors duration-150 ${
                            collapsed ? "justify-center" : "justify-between gap-2.5"
                          } ${
                            isActive
                              ? "border-signal bg-chrome-900 font-medium text-on-chrome"
                              : "border-transparent text-on-chrome-muted"
                          }`}
                        >
                          <span className="flex items-center gap-3 min-w-0">
                            <Icon
                              size={18}
                              strokeWidth={1.75}
                              className={isActive ? "text-signal shrink-0" : "shrink-0"}
                              aria-hidden="true"
                            />
                            {!collapsed && (
                              <span className="truncate">{item.label}</span>
                            )}
                          </span>
                          {!collapsed && item.tag && (
                            <MonoTag variant="soon" tone="dark">
                              {item.tag}
                            </MonoTag>
                          )}
                        </span>
                      </li>
                    );
                  }

                  return (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end={item.end}
                        onClick={onNavigate}
                        aria-label={item.label}
                        title={collapsed ? item.label : undefined}
                        className={({ isActive }) =>
                          `focus-dark flex min-h-[44px] items-center rounded-control border-l-[3px] px-2.5 py-2 text-sm transition-colors duration-150 ${
                            collapsed
                              ? "justify-center"
                              : "justify-between gap-2.5"
                          } ${
                            isActive
                              ? "border-signal bg-chrome-900 font-medium text-on-chrome"
                              : "border-transparent text-on-chrome-muted hover:bg-chrome-900/70 hover:text-on-chrome"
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
                              {!collapsed && (
                                <span className="truncate">{item.label}</span>
                              )}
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
  children,
}) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [serverStatus, setServerStatus] = useState("checking");
  const [lastCheckedAt, setLastCheckedAt] = useState(null);
  const [istClock, setIstClock] = useState(() => formatIstNow());

  const menuButtonRef = useRef(null);
  const drawerRef = useRef(null);
  const closeButtonRef = useRef(null);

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

  useEffect(() => {
    if (!drawerOpen) return;

    closeButtonRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        setDrawerOpen(false);
        menuButtonRef.current?.focus();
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
  }, [drawerOpen]);

  function closeDrawer() {
    setDrawerOpen(false);
    menuButtonRef.current?.focus();
  }

  return (
    <div className="min-h-screen bg-canvas-tinted md:flex">
      <SkipLink />

      {/* Desktop persistent dark-chrome sidebar */}
      <aside
        className={`hidden md:block md:shrink-0 md:border-r md:border-chrome-700 transition-[width] duration-200 ${
          collapsed ? "md:w-[72px]" : "md:w-[264px]"
        }`}
      >
        <div className="sticky top-0 h-screen">
          <SidebarNavPanel
            sections={sections}
            navLabel={navLabel}
            collapsed={collapsed}
            onToggleCollapse={() => setCollapsed((prev) => !prev)}
            serverStatus={serverStatus}
            lastCheckedAt={lastCheckedAt}
            user={user}
            onLogout={logout}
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
                aria-expanded={drawerOpen}
                onClick={() => setDrawerOpen(true)}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-control border border-border-strong bg-surface text-ink hover:bg-surface-subtle transition-colors duration-150 cursor-pointer md:hidden"
              >
                <Menu size={20} strokeWidth={1.75} aria-hidden="true" />
              </button>

              <p className="truncate text-base font-semibold text-ink sm:text-lg">
                {topBarTitle}
              </p>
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

        {/* Mobile Drawer */}
        {drawerOpen && (
          <div className="fixed inset-0 z-40 flex md:hidden">
            <div
              className="fixed inset-0 bg-chrome-950/50"
              aria-hidden="true"
              onClick={closeDrawer}
            />
            <aside
              ref={drawerRef}
              role="dialog"
              aria-modal="true"
              aria-label={navLabel}
              className="relative z-10 h-full w-[272px] max-w-[85vw] border-r border-chrome-700 bg-chrome-950 shadow-float"
            >
              <SidebarNavPanel
                sections={sections}
                navLabel={navLabel}
                serverStatus={serverStatus}
                lastCheckedAt={lastCheckedAt}
                user={user}
                onLogout={logout}
                onNavigate={() => setDrawerOpen(false)}
                closeButton={
                  <button
                    ref={closeButtonRef}
                    type="button"
                    aria-label="Close navigation menu"
                    onClick={closeDrawer}
                    className="focus-dark inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-control border border-chrome-outline bg-chrome-900 text-on-chrome-muted hover:text-on-chrome transition-colors duration-150 cursor-pointer"
                  >
                    <X size={18} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                }
              />
            </aside>
          </div>
        )}

        <main
          id="main-content"
          className="flex-1 p-4 md:p-6"
        >
          <div
            key={location.pathname}
            className="mx-auto max-w-[1280px] animate-page-enter"
          >
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
