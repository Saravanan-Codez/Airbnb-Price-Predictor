import { useState } from "react";
import { ArrowRight, Database, Expand, Gauge, GitBranch, Layers, MapPin, Sparkles, TrendingUp } from "lucide-react";
import type { ModelInfoResponse } from "../types/api";
import { ChartModal } from "./ChartModal";

interface DashboardViewProps {
  modelInfo: ModelInfoResponse | null;
  loading: boolean;
  error: string | null;
  onNavigate: (tab: "predict" | "insights" | "about") => void;
  onRetry: () => void;
}

export function DashboardView({ modelInfo, loading, error, onNavigate, onRetry }: DashboardViewProps) {
  const [zoomedChart, setZoomedChart] = useState<{ src: string; title: string; caption: string } | null>(null);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="space-y-3">
          <div className="h-8 w-2/3 max-w-md rounded-lg" style={{ background: "var(--glass-subtle)" }} />
          <div className="h-4 w-1/2 max-w-sm rounded" style={{ background: "var(--glass-subtle)" }} />
        </div>
        <div className="h-44 rounded-[28px] liquid-glass" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-32 rounded-[24px] liquid-glass" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 h-72 rounded-[26px] liquid-glass" />
          <div className="h-72 rounded-[26px] liquid-glass" />
        </div>
      </div>
    );
  }

  if (error || !modelInfo) {
    return (
      <div
        className="rounded-2xl border p-6 sm:p-8"
        style={{ background: "var(--error-bg)", borderColor: "var(--error-border)", color: "var(--error-text)" }}
      >
        <h2 className="text-lg font-semibold">Unable to Load Live Model Metadata</h2>
        <p className="mt-2 text-sm opacity-90 max-w-2xl">
          {error ?? "Backend model metadata is unavailable. All metrics on this dashboard are fetched directly from the FastAPI /api/model-info endpoint."}
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90 cursor-pointer"
          style={{ background: "var(--btn-primary-bg)", color: "var(--btn-primary-text)" }}
        >
          Retry Connection
        </button>
      </div>
    );
  }

  const { dataset, metrics, outlier_treatment } = modelInfo;
  const r2Pct = Math.min(100, Math.max(0, metrics.r2 * 100));

  const statCards = [
    {
      label: "R² Score (Test)",
      value: metrics.r2.toFixed(4),
      sub: `${r2Pct.toFixed(2)}% variance explained`,
      icon: Gauge,
      barPct: r2Pct,
    },
    {
      label: "Mean Absolute Error",
      value: `$${metrics.mae.toFixed(2)}`,
      sub: "Average error per night",
      icon: TrendingUp,
    },
    {
      label: "Root Mean Sq. Error",
      value: `$${metrics.rmse.toFixed(2)}`,
      sub: `MSE: ${metrics.mse.toLocaleString(undefined, { maximumFractionDigits: 2 })}`,
      icon: Layers,
    },
    {
      label: "Dataset Records",
      value: dataset.raw_rows.toLocaleString(),
      sub: `${dataset.raw_columns} cols • ${dataset.total_rows_after_trim.toLocaleString()} post-trim`,
      icon: Database,
    },
  ];

  const pipelineStages = [
    {
      step: "01",
      title: "Audit & Clean",
      detail: `${dataset.raw_rows.toLocaleString()} → ${dataset.cleaned_rows.toLocaleString()} valid rows (${modelInfo.cleaning.invalid_price_rows_removed} zero-price removed, ${modelInfo.cleaning.reviews_per_month_imputed_zero.toLocaleString()} review rates zero-filled).`,
    },
    {
      step: "02",
      title: "Leak-Free Split",
      detail: `${Math.round((1 - dataset.test_size) * 100)}/${Math.round(dataset.test_size * 100)} split (random_state=${dataset.random_state}) prior to fitting thresholds or encoders.`,
    },
    {
      step: "03",
      title: "95th Pct. Trimming",
      detail: `Train-derived caps: price ≤ $${outlier_treatment.thresholds.price_upper.toFixed(2)} and minimum_nights ≤ ${outlier_treatment.thresholds.minimum_nights_upper.toFixed(0)}.`,
    },
    {
      step: "04",
      title: "One-Hot & OLS Fit",
      detail: `${modelInfo.encoded_feature_names.length} encoded features (drop='first') fitted via Scikit-learn ${modelInfo.algorithm}.`,
    },
  ];

  const previewCharts = [
    {
      src: "/visualizations/eda/nyc_listings_geographic_scatter.png",
      title: "NYC Listing Geography across Five Boroughs",
      caption: `Spatial distribution across ${dataset.raw_rows.toLocaleString()} raw NYC listings`,
      tag: "EDA • Geography",
    },
    {
      src: "/visualizations/eda/price_by_category.png",
      title: "Price Separation by Borough & Room Type",
      caption: "Distribution by borough and room type (display capped at $500)",
      tag: "EDA • Categories",
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Glossy Hero Glass Panel */}
      <section className="relative overflow-hidden rounded-[28px] liquid-glass p-6 sm:p-8">
        <div
          className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full blur-3xl"
          style={{ background: "var(--hero-gloss)" }}
        />
        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex flex-wrap items-center gap-2 rounded-full glass-surface-subtle px-3 py-1 text-xs font-medium text-[var(--text-secondary)]">
              <MapPin className="h-3.5 w-3.5 text-[var(--text-primary)]" />
              <span>{dataset.name}</span>
              <span className="opacity-40">•</span>
              <span className="font-mono text-[var(--text-primary)] font-semibold">{modelInfo.algorithm}</span>
            </div>
            <h1 className="mt-4 text-2xl sm:text-[2rem] font-extrabold tracking-[-0.025em] text-[var(--text-primary)] leading-tight">
              NYC Airbnb Price Analytics &amp; Predictor
            </h1>
            <p className="mt-2.5 text-sm sm:text-[15px] text-[var(--text-secondary)] leading-relaxed">
              Interactive pricing baseline powered by a serialized Scikit-learn{" "}
              <strong className="font-semibold text-[var(--text-primary)]">{modelInfo.algorithm}</strong> pipeline
              trained and evaluated on the 2019 New York City Airbnb dataset.
            </p>
                <div
                  className="mt-4 inline-flex items-start gap-2 rounded-xl border px-3.5 py-2 text-xs"
                  style={{
                    background: "var(--callout-bg)",
                    borderColor: "var(--callout-border)",
                    color: "var(--callout-text)",
                  }}
                >
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[var(--text-secondary)] shrink-0" />
                  <span>{modelInfo.historical_data_notice}</span>
                </div>
                <p className="mt-3 text-[11px] text-[var(--text-muted)]">
                  Model trained{" "}
                  {new Date(modelInfo.trained_at_utc).toLocaleDateString("en-US", {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                  })}{" "}
                  • {modelInfo.library}
                </p>
              </div>

          <div className="flex flex-wrap sm:flex-col gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate("predict")}
              className="inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold shadow-sm transition-all hover:opacity-92 cursor-pointer"
              style={{ background: "var(--btn-primary-bg)", color: "var(--btn-primary-text)" }}
            >
              <Sparkles className="h-4 w-4" />
              Launch Price Estimator
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate("insights")}
              className="inline-flex items-center justify-center gap-2 rounded-full glass-surface-subtle px-5 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--glass-border-hover)] transition-colors cursor-pointer"
            >
              Inspect Model Diagnostics
            </button>
          </div>
        </div>
      </section>

      {/* Monochromatic Glass KPI Row */}
      <section aria-label="Model performance metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="rounded-[24px] liquid-glass-interactive p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {card.label}
                </span>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl glass-surface-subtle text-[var(--text-primary)]">
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 font-mono text-2xl sm:text-[1.75rem] font-bold tracking-tight text-[var(--text-primary)] tabular-nums">
                {card.value}
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">{card.sub}</p>
              {typeof card.barPct === "number" && (
                <div className="mt-3 h-1.5 w-full rounded-full overflow-hidden" style={{ background: "var(--bar-track)" }}>
                  <div
                    className="animate-bar-grow h-full rounded-full"
                    style={{ width: `${card.barPct}%`, background: "var(--bar-positive)" }}
                  />
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* Pipeline + Dataset Snapshot */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 rounded-[26px] liquid-glass p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold tracking-tight text-[var(--text-primary)]">
                Training Pipeline Architecture
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Reproducible leak-free workflow executed via{" "}
                <code className="font-mono text-[var(--text-primary)]">src/train.py</code>
              </p>
            </div>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl glass-surface-subtle">
              <GitBranch className="h-4 w-4 text-[var(--text-secondary)]" />
            </span>
          </div>
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {pipelineStages.map((stage) => (
              <div
                key={stage.step}
                className="rounded-xl glass-surface-subtle p-4 transition-colors hover:border-[var(--glass-border-hover)]"
              >
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-5 items-center rounded-md glass-surface-subtle px-1.5 font-mono text-[11px] font-semibold text-[var(--text-primary)]">
                    {stage.step}
                  </span>
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">{stage.title}</h3>
                </div>
                <p className="mt-2 text-xs text-[var(--text-secondary)] leading-relaxed">{stage.detail}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-[26px] liquid-glass p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-bold tracking-tight text-[var(--text-primary)]">Dataset Snapshot</h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">Live metadata from /api/model-info</p>
            <dl className="mt-4 divide-y text-sm" style={{ borderColor: "var(--divider)" }}>
              {[
                ["Source", "Kaggle (AB_NYC_2019)"],
                ["Boroughs", String(modelInfo.supported_categories.neighbourhood_group.length)],
                ["Raw Neighbourhoods", `${dataset.unique_neighbourhoods_raw} (dropped)`],
                ["Room Types", String(modelInfo.supported_categories.room_type.length)],
                ["Train Rows (Trimmed)", dataset.train_rows_after_trim.toLocaleString()],
                ["Test Rows (Trimmed)", dataset.test_rows_after_trim.toLocaleString()],
                ["Library", modelInfo.library],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between py-2.5 gap-3" style={{ borderColor: "var(--divider)" }}>
                  <dt className="text-[var(--text-secondary)] text-xs">{k}</dt>
                  <dd className="font-mono text-xs font-medium text-[var(--text-primary)] text-right tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* Geographic & Category Visual Previews */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {previewCharts.map((chart) => (
          <figure key={chart.src} className="group rounded-[26px] liquid-glass-interactive p-4">
            <div className="relative overflow-hidden rounded-xl bg-white/95 p-1 border border-white/20">
              <img
                src={chart.src}
                alt={chart.title}
                className="w-full object-contain rounded-lg"
              />
              <button
                type="button"
                onClick={() => setZoomedChart(chart)}
                aria-label={`Enlarge ${chart.title}`}
                className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-lg border border-slate-300/80 bg-slate-900/90 px-2.5 py-1.5 text-[11px] font-medium text-white shadow-sm transition-opacity cursor-pointer lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100"
              >
                <Expand className="h-3 w-3" />
                Inspect
              </button>
            </div>
            <figcaption className="mt-3 flex items-center justify-between gap-3 px-1">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--text-primary)] truncate">{chart.title}</p>
                <p className="text-[11px] text-[var(--text-secondary)] truncate">{chart.caption}</p>
              </div>
              <span className="rounded-md glass-surface-subtle px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--text-secondary)] shrink-0 whitespace-nowrap">
                {chart.tag}
              </span>
            </figcaption>
          </figure>
        ))}
      </section>

      {zoomedChart && (
        <ChartModal
          src={zoomedChart.src}
          title={zoomedChart.title}
          caption={zoomedChart.caption}
          onClose={() => setZoomedChart(null)}
        />
      )}
    </div>
  );
}
