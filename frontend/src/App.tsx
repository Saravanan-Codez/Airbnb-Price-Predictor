import { useCallback, useEffect, useState } from "react";
import { BarChart3, Calculator, Home, Info, Menu, X } from "lucide-react";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { AboutView } from "./components/AboutView";
import { DashboardView } from "./components/DashboardView";
import { InsightsView } from "./components/InsightsView";
import { PredictView } from "./components/PredictView";
import { fetchHealth, fetchModelInfo } from "./lib/api";
import type { HealthResponse, ModelInfoResponse } from "./types/api";

type NavTab = "dashboard" | "predict" | "insights" | "about";

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof Home }> = [
  { id: "dashboard", label: "Dashboard", icon: Home },
  { id: "predict", label: "Price Prediction", icon: Calculator },
  { id: "insights", label: "Model Insights", icon: BarChart3 },
  { id: "about", label: "About Project", icon: Info },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [modelInfo, setModelInfo] = useState<ModelInfoResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

  const handleNavigate = (tab: NavTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const apiBadge = loading
    ? { dot: "bg-amber-400 animate-pulse", text: "Checking API…", tone: "text-amber-700 bg-amber-50 border-amber-200" }
    : health?.status === "ok" && health.model_loaded
      ? { dot: "bg-emerald-500", text: "API Connected", tone: "text-emerald-700 bg-emerald-50 border-emerald-200" }
      : { dot: "bg-red-500", text: "API Offline", tone: "text-red-700 bg-red-50 border-red-200" };

  return (
    <div className="min-h-screen flex bg-[#f6f7f9] text-[#111827]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-[#e4e7ec] bg-white">
        <div className="flex items-center gap-3 px-6 py-5 border-b border-[#e4e7ec]">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#e14950] text-white font-bold text-sm shadow-xs">
            AP
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold tracking-tight text-[#111827] truncate">Airbnb Predictor</p>
            <p className="text-[11px] text-[#52606d] truncate">NYC Linear Regression</p>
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
                className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-[#e14950]/[0.09] text-[#c93b42]"
                    : "text-[#52606d] hover:bg-[#f6f7f9] hover:text-[#111827]"
                }`}
              >
                <Icon className="h-4.5 w-4.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#e4e7ec] space-y-2">
          <div className={`inline-flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium ${apiBadge.tone}`}>
            <span className={`h-2 w-2 rounded-full ${apiBadge.dot}`} />
            <span>{apiBadge.text}</span>
          </div>
          <p className="text-[10px] text-[#52606d] leading-snug px-1">
            Historical 2019 NYC dataset (<code className="font-mono">AB_NYC_2019</code>). Academic ML deliverable.
          </p>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Mobile Top Bar */}
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between border-b border-[#e4e7ec] bg-white/95 backdrop-blur px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#e14950] text-white font-bold text-xs">
              AP
            </div>
            <span className="text-sm font-bold text-[#111827]">Airbnb Price Predictor</span>
          </div>
          <div className="flex items-center gap-2">
            <span className={`h-2.5 w-2.5 rounded-full ${apiBadge.dot}`} title={apiBadge.text} />
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="rounded-lg border border-[#e4e7ec] p-2 text-[#111827] hover:bg-[#f6f7f9]"
            >
              {mobileMenuOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
            </button>
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-b border-[#e4e7ec] bg-white px-4 py-3 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`w-full flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${
                    active ? "bg-[#e14950]/[0.09] text-[#c93b42]" : "text-[#52606d]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* View Content */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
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

        <footer className="border-t border-[#e4e7ec] bg-white px-4 sm:px-8 py-4 text-xs text-[#52606d]">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <span>Airbnb Price Predictor • Predict New York City Airbnb Prices Using Linear Regression</span>
            <span className="font-mono text-[11px]">Data: AB_NYC_2019 (2019 Snapshot)</span>
          </div>
        </footer>
      </div>
      <SpeedInsights />
    </div>
  );
}
