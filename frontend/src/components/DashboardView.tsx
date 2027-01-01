import { ArrowRight, Database, Gauge, GitBranch, Layers, MapPin, TrendingUp } from "lucide-react";
import type { ModelInfoResponse } from "../types/api";

interface DashboardViewProps {
  modelInfo: ModelInfoResponse | null;
  loading: boolean;
  error: string | null;
  onNavigate: (tab: "predict" | "insights" | "about") => void;
  onRetry: () => void;
}

export function DashboardView({ modelInfo, loading, error, onNavigate, onRetry }: DashboardViewProps) {
  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-36 rounded-2xl bg-white border border-[#e4e7ec]" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-xl bg-white border border-[#e4e7ec]" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 h-72 rounded-xl bg-white border border-[#e4e7ec]" />
          <div className="h-72 rounded-xl bg-white border border-[#e4e7ec]" />
        </div>
      </div>
    );
  }

  if (error || !modelInfo) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50/70 p-6 sm:p-8 text-red-900">
        <h2 className="text-lg font-semibold">Unable to Load Live Model Metadata</h2>
        <p className="mt-2 text-sm text-red-800 max-w-2xl">
          {error ?? "Backend model metadata is unavailable. All metrics on this dashboard are fetched directly from the FastAPI /api/model-info endpoint."}
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#e14950] px-4 py-2 text-sm font-medium text-white hover:bg-[#c93b42] transition-colors cursor-pointer"
        >
          Retry Connection
        </button>
      </div>
    );
  }

  const { dataset, metrics, outlier_treatment } = modelInfo;

  const statCards = [
    {
      label: "R² Score (Test Set)",
      value: metrics.r2.toFixed(4),
      sub: `${(metrics.r2 * 100).toFixed(2)}% variance explained`,
      icon: Gauge,
      accent: "text-[#0f766e] bg-teal-50",
    },
    {
      label: "Mean Absolute Error",
      value: `$${metrics.mae.toFixed(2)}`,
      sub: "Avg. dollar difference per night",
      icon: TrendingUp,
      accent: "text-[#e14950] bg-rose-50",
    },
    {
      label: "Root Mean Squared Error",
      value: `$${metrics.rmse.toFixed(2)}`,
      sub: `MSE: ${metrics.mse.toLocaleString(undefined, { maximumFractionDigits: 2 })}`,
      icon: Layers,
      accent: "text-slate-700 bg-slate-100",
    },
    {
      label: "Raw Dataset Records",
      value: dataset.raw_rows.toLocaleString(),
      sub: `${dataset.raw_columns} columns • ${dataset.total_rows_after_trim.toLocaleString()} post-trim`,
      icon: Database,
      accent: "text-amber-700 bg-amber-50",
    },
  ];

  const pipelineStages = [
    {
      step: "01",
      title: "Audit & Clean",
      detail: `${dataset.raw_rows.toLocaleString()} → ${dataset.cleaned_rows.toLocaleString()} valid rows (${modelInfo.cleaning.invalid_price_rows_removed} zero-price removed, ${modelInfo.cleaning.reviews_per_month_imputed_zero.toLocaleString()} review rates set to 0).`,
    },
    {
      step: "02",
      title: "Split Before Fitting",
      detail: `${Math.round((1 - dataset.test_size) * 100)}/${Math.round(dataset.test_size * 100)} train-test split (random_state=${dataset.random_state}) before learning outlier bounds or encoders.`,
    },
    {
      step: "03",
      title: "95th Pct. Trimming",
      detail: `Train thresholds: price ≤ $${outlier_treatment.thresholds.price_upper.toFixed(2)} and minimum_nights ≤ ${outlier_treatment.thresholds.minimum_nights_upper.toFixed(0)}.`,
    },
    {
      step: "04",
      title: "One-Hot & OLS Fit",
      detail: `${modelInfo.encoded_feature_names.length} encoded features (drop='first') trained with Scikit-learn ${modelInfo.algorithm}.`,
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-[#e4e7ec] bg-white p-6 sm:p-8 shadow-xs">
        <div className="absolute -right-24 -top-24 h-64 w-64 rounded-full bg-[#e14950]/[0.05] pointer-events-none" />
        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#e4e7ec] bg-[#f6f7f9] px-3 py-1 text-xs font-medium text-[#52606d]">
              <MapPin className="h-3.5 w-3.5 text-[#e14950]" />
              <span>{dataset.name}</span>
              <span className="text-slate-300">|</span>
              <span className="font-mono text-[#111827]">{modelInfo.algorithm}</span>
            </div>
            <h1 className="mt-4 text-2xl sm:text-3xl font-bold tracking-tight text-[#111827]">
              Airbnb Price Predictor
            </h1>
            <p className="mt-2.5 text-sm sm:text-base text-[#52606d] leading-relaxed">
              Predict New York City nightly Airbnb listing prices using a leak-free Scikit-learn{" "}
              <strong className="font-semibold text-[#111827]">{modelInfo.algorithm}</strong> pipeline
              trained and evaluated on the historical 2019 NYC Airbnb dataset.
            </p>
            <p className="mt-3 text-xs text-amber-800 bg-amber-50 border border-amber-200/80 rounded-lg px-3 py-2 inline-block">
              Historical Snapshot Notice: {modelInfo.historical_data_notice}
            </p>
          </div>
          <div className="flex flex-wrap sm:flex-col gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate("predict")}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#e14950] px-5 py-3 text-sm font-semibold text-white shadow-xs hover:bg-[#c93b42] transition-colors cursor-pointer"
            >
              Predict Listing Price
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate("insights")}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#e4e7ec] bg-white px-5 py-2.5 text-sm font-medium text-[#111827] hover:bg-[#f6f7f9] transition-colors cursor-pointer"
            >
              Inspect Model Diagnostics
            </button>
          </div>
        </div>
      </section>

      {/* Live KPI Row */}
      <section aria-label="Model performance metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-xl border border-[#e4e7ec] bg-white p-5 shadow-xs hover:border-slate-300 transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wider text-[#52606d]">
                  {card.label}
                </span>
                <span className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${card.accent}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 font-mono text-2xl sm:text-[1.75rem] font-semibold tracking-tight text-[#111827] tabular-nums">
                {card.value}
              </p>
              <p className="mt-1 text-xs text-[#52606d]">{card.sub}</p>
            </div>
          );
        })}
      </section>

      {/* Dataset Overview + Pipeline */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 rounded-2xl border border-[#e4e7ec] bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-[#111827]">Training Pipeline Architecture</h2>
              <p className="mt-1 text-xs text-[#52606d]">
                End-to-end leak-free workflow executed via <code className="font-mono text-[#111827]">src/train.py</code>
              </p>
            </div>
            <GitBranch className="h-4 w-4 text-[#52606d] shrink-0" />
          </div>
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {pipelineStages.map((stage) => (
              <div
                key={stage.step}
                className="rounded-xl border border-[#e4e7ec] bg-[#fafbfc] p-4"
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-[#e14950]">{stage.step}</span>
                  <h3 className="text-sm font-semibold text-[#111827]">{stage.title}</h3>
                </div>
                <p className="mt-1.5 text-xs text-[#52606d] leading-relaxed">{stage.detail}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#e4e7ec] bg-white p-6 shadow-xs flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#111827]">Dataset Snapshot</h2>
            <p className="mt-1 text-xs text-[#52606d]">Verified metadata from live API</p>
            <dl className="mt-4 divide-y divide-[#e4e7ec] text-sm">
              {[
                ["Source", "Kaggle (AB_NYC_2019)"],
                ["Unique Boroughs", String(modelInfo.supported_categories.neighbourhood_group.length)],
                ["Raw Neighbourhoods", `${dataset.unique_neighbourhoods_raw} (dropped)`],
                ["Room Types", String(modelInfo.supported_categories.room_type.length)],
                ["Train Rows (Post-Trim)", dataset.train_rows_after_trim.toLocaleString()],
                ["Test Rows (Post-Trim)", dataset.test_rows_after_trim.toLocaleString()],
                ["Library", modelInfo.library],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between py-2.5 gap-3">
                  <dt className="text-[#52606d] text-xs">{k}</dt>
                  <dd className="font-mono text-xs font-medium text-[#111827] text-right tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* Geographic & Category Preview */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <figure className="rounded-2xl border border-[#e4e7ec] bg-white p-4 shadow-xs">
          <img
            src="/visualizations/eda/nyc_listings_geographic_scatter.png"
            alt="Geographic scatter plot of NYC Airbnb listings by borough"
            className="w-full rounded-lg border border-slate-100 bg-white object-contain"
          />
          <figcaption className="mt-3 flex items-center justify-between gap-2 text-xs text-[#52606d] px-1">
            <span>NYC Listing Geography across Five Boroughs</span>
            <span className="font-mono text-[11px] shrink-0 whitespace-nowrap">EDA Plot</span>
          </figcaption>
        </figure>
        <figure className="rounded-2xl border border-[#e4e7ec] bg-white p-4 shadow-xs">
          <img
            src="/visualizations/eda/price_by_category.png"
            alt="Listing price distribution by borough and room type"
            className="w-full rounded-lg border border-slate-100 bg-white object-contain"
          />
          <figcaption className="mt-3 flex items-center justify-between gap-2 text-xs text-[#52606d] px-1">
            <span>Price Separation by Borough &amp; Room Type (display capped at $500)</span>
            <span className="font-mono text-[11px] shrink-0 whitespace-nowrap">EDA Plot</span>
          </figcaption>
        </figure>
      </section>
    </div>
  );
}
