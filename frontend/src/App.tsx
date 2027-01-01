import { useCallback, useEffect, useState } from "react";
import { BarChart3, Calculator, Home, Info, Menu, Moon, Sun, X } from "lucide-react";
import { AboutView } from "./components/AboutView";
import { DashboardView } from "./components/DashboardView";
import { InsightsView } from "./components/InsightsView";
import { PetalBackdrop } from "./components/PetalBackdrop";
import { PredictView } from "./components/PredictView";
import { fetchHealth, fetchModelInfo } from "./lib/api";
import type { HealthResponse, ModelInfoResponse } from "./types/api";

type NavTab = "dashboard" | "predict" | "insights" | "about";
type ThemeMode = "dark" | "light";

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof Home }> = [
  { id: "dashboard", label: "Dashboard", icon: Home },
  { id: "predict", label: "Price Prediction", icon: Calculator },
  { id: "insights", label: "Model Insights", icon: BarChart3 },
  { id: "about", label: "About Project", icon: Info },
];

function getInitialTab(): NavTab {
  const hash = window.location.hash.replace(/^#/, "") as NavTab;
  return NAV_ITEMS.some((item) => item.id === hash) ? hash : "dashboard";
}

function getInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem("app-theme");
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // Ignore storage restriction
  }
  return "dark";
}

function BrandLogo() {
  return (
    <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl liquid-glass">
      <svg viewBox="0 0 64 64" fill="none" className="h-6 w-6" aria-hidden="true">
        <path
          d="M14 31L32 16L50 31V48C50 49.1046 49.1046 50 48 50H16C14.8954 50 14 49.1046 14 48V31Z"
          stroke="currentColor"
          strokeWidth="3.8"
          strokeLinejoin="round"
        />
        <path
          d="M22 40.5L29 33.5L34.5 38L42 29"
          stroke="currentColor"
          strokeWidth="3.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="42" cy="29" r="2.8" fill="currentColor" />
      </svg>
    </div>
  );
}

interface ThemeToggleProps {
  theme: ThemeMode;
  onToggle: () => void;
  compact?: boolean;
}

function ThemeToggle({ theme, onToggle, compact = false }: ThemeToggleProps) {
  const isDark = theme === "dark";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label="Dark glass theme"
      title={`Switch to ${isDark ? "light" : "dark"} theme`}
      onClick={onToggle}
      className="group relative inline-flex items-center gap-2 rounded-full glass-surface-subtle px-1.5 py-1 transition-all hover:border-[var(--glass-border-hover)] cursor-pointer"
    >
      <span
        className={`relative flex h-6 w-11 items-center rounded-full p-0.5 transition-colors ${
          isDark ? "bg-white/15" : "bg-slate-900/15"
        }`}
      >
        <span
          className={`flex h-5 w-5 items-center justify-center rounded-full shadow-xs transition-transform duration-200 ${
            isDark
              ? "translate-x-5 bg-[#f4f6f9] text-[#07080b]"
              : "translate-x-0 bg-[#0f172a] text-[#f8fafc]"
          }`}
        >
          {isDark ? <Moon className="h-3 w-3" /> : <Sun className="h-3 w-3" />}
        </span>
      </span>
      {!compact && (
        <span className="pr-2 text-[11px] font-medium text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] transition-colors select-none">
          {isDark ? "Dark" : "Light"}
        </span>
      )}
    </button>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>(getInitialTab);
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [modelInfo, setModelInfo] = useState<ModelInfoResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem("app-theme", theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const loadBackendState = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [healthRes, infoRes] = await Promise.all([fetchHealth(), fetchModelInfo()]);
      setHealth(healthRes);
      setModelInfo(infoRes);
    } catch (err) {
      setHealth(null);
      setModelInfo(null);
      setError(err instanceof Error ? err.message : "Failed to connect to the backend API.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBackendState();
  }, [loadBackendState]);

  useEffect(() => {
    const onHashChange = () => setActiveTab(getInitialTab());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  const handleNavigate = (tab: NavTab) => {
    setActiveTab(tab);
    if (window.location.hash !== `#${tab}`) {
      window.history.pushState(null, "", `#${tab}`);
    }
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const toggleTheme = () => setTheme((prev) => (prev === "dark" ? "light" : "dark"));

  const apiBadge = loading
    ? { dot: "bg-slate-400 animate-pulse", text: "Checking API" }
    : health?.status === "ok" && health.model_loaded
      ? { dot: "bg-[var(--status-ok-dot)]", text: "API Connected" }
      : { dot: "bg-red-400", text: "API Offline" };

  const activeNav = NAV_ITEMS.find((item) => item.id === activeTab)!;

  return (
    <div className="relative min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-x-clip">
      {/* Animated Windows-11-Bloom Flowing Slate-Blue Wallpaper Behind Liquid Glass */}
      <PetalBackdrop theme={theme} />

      {/* Desktop Floating Liquid Glass Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-4 lg:left-4 z-20 rounded-[28px] liquid-glass overflow-hidden">
        <div
          className="flex items-center gap-3 px-5 py-5 border-b"
          style={{ borderColor: "var(--divider)" }}
        >
          <BrandLogo />
          <div className="min-w-0">
            <p className="text-sm font-bold tracking-tight text-[var(--text-primary)] truncate">
              Airbnb Predictor
            </p>
            <p className="text-[11px] text-[var(--text-muted)] truncate">NYC Linear Regression</p>
          </div>
        </div>

        <nav aria-label="Main navigation" className="flex-1 px-3 py-5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                aria-current={active ? "page" : undefined}
                className={`w-full flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-medium transition-all cursor-pointer border ${
                  active
                    ? "text-[var(--nav-active-text)] font-semibold shadow-xs"
                    : "border-transparent text-[var(--text-secondary)] hover:bg-[var(--glass-subtle)] hover:text-[var(--text-primary)]"
                }`}
                style={
                  active
                    ? {
                        background: "var(--nav-active-bg)",
                        borderColor: "var(--nav-active-border)",
                        boxShadow: "inset 0 1px 0 var(--glass-highlight)",
                      }
                    : undefined
                }
              >
                <Icon className="h-4.5 w-4.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t space-y-2.5" style={{ borderColor: "var(--divider)" }}>
          <div
            className="inline-flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium"
            style={{
              background: "var(--status-ok-bg)",
              borderColor: "var(--status-ok-border)",
              color: "var(--status-ok-text)",
            }}
          >
            <span className={`h-2 w-2 rounded-full ${apiBadge.dot}`} />
            <span>{apiBadge.text}</span>
          </div>
          <p className="text-[10px] text-[var(--text-muted)] leading-snug px-1">
            Historical 2019 NYC dataset (<code className="font-mono">AB_NYC_2019</code>). Academic ML deliverable.
          </p>
        </div>
      </aside>

      {/* Main Column */}
      <div className="relative z-10 flex-1 lg:pl-[18rem] flex flex-col min-w-0">
        {/* Desktop Floating Capsule Top Bar with subtle scroll fade above it */}
        <div
          className="hidden lg:block sticky top-0 z-20 px-6 lg:px-8 pt-4 pb-2"
          style={{ background: "var(--topbar-fade)" }}
        >
          <div className="flex items-center justify-between rounded-full liquid-glass px-5 py-2.5">
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <span className="font-semibold text-[var(--text-primary)]">Airbnb Price Predictor</span>
              <span>/</span>
              <span className="text-[var(--text-secondary)]">{activeNav.label}</span>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="rounded-full glass-surface-subtle px-3 py-1 font-mono text-[11px] text-[var(--text-secondary)]">
                AB_NYC_2019
              </span>
              <span
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium"
                style={{
                  background: "var(--status-ok-bg)",
                  borderColor: "var(--status-ok-border)",
                  color: "var(--status-ok-text)",
                }}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${apiBadge.dot}`} />
                {apiBadge.text}
              </span>
              <ThemeToggle theme={theme} onToggle={toggleTheme} />
            </div>
          </div>
        </div>

        {/* Mobile Top Liquid Glass Bar */}
        <header className="lg:hidden sticky top-2 z-30 mx-3 mt-2 flex items-center justify-between rounded-2xl liquid-glass px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <BrandLogo />
            <span className="text-sm font-bold text-[var(--text-primary)]">Airbnb Predictor</span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle theme={theme} onToggle={toggleTheme} compact />
            <span
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium"
              style={{
                background: "var(--status-ok-bg)",
                borderColor: "var(--status-ok-border)",
                color: "var(--status-ok-text)",
              }}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${apiBadge.dot}`} />
              <span>{apiBadge.text}</span>
            </span>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav"
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              className="rounded-xl glass-surface-subtle p-2 text-[var(--text-primary)]"
            >
              {mobileMenuOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
            </button>
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <>
            {/* Invisible tap-catcher: tapping anywhere outside closes the menu */}
            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 z-30 cursor-default bg-transparent lg:hidden"
            />
            <nav
              id="mobile-nav"
              aria-label="Mobile navigation"
              className="animate-fade-in fixed top-[4.5rem] right-3 left-3 z-40 space-y-1 rounded-2xl liquid-glass px-3 py-3 shadow-2xl lg:hidden"
            >
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    aria-current={active ? "page" : undefined}
                    className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-sm font-medium ${
                      active ? "text-[var(--nav-active-text)] font-semibold" : "border-transparent text-[var(--text-secondary)]"
                    }`}
                    style={
                      active
                        ? { background: "var(--nav-active-bg)", borderColor: "var(--nav-active-border)" }
                        : undefined
                    }
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </>
        )}

        {/* View Content */}
        <main id="main-content" className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {activeTab === "dashboard" && (
            <DashboardView
              modelInfo={modelInfo}
              loading={loading}
              error={error}
              onNavigate={(t) => handleNavigate(t)}
              onRetry={() => void loadBackendState()}
            />
          )}
          {activeTab === "predict" && <PredictView modelInfo={modelInfo} />}
          {activeTab === "insights" && (
            <InsightsView
              modelInfo={modelInfo}
              loading={loading}
              error={error}
              onRetry={() => void loadBackendState()}
            />
          )}
          {activeTab === "about" && <AboutView />}
        </main>

        <footer className="mx-4 sm:mx-6 lg:mx-8 mb-4 rounded-2xl liquid-glass px-5 py-3.5 text-xs text-[var(--text-secondary)]">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <span>Airbnb Price Predictor • Predict New York City Airbnb Prices Using Linear Regression</span>
            <span className="font-mono text-[11px]">Data: AB_NYC_2019 (2019 Snapshot)</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
