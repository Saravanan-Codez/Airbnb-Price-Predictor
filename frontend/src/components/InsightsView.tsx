import { useState } from "react";
import { Expand } from "lucide-react";
import type { ModelInfoResponse } from "../types/api";
import { ChartModal } from "./ChartModal";

interface InsightsViewProps {
  modelInfo: ModelInfoResponse | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

type GalleryFilter = "all" | "residuals" | "outliers" | "eda";

const EVALUATION_GALLERY: Array<{
  src: string;
  category: Exclude<GalleryFilter, "all">;
  title: string;
  caption: string;
}> = [
  {
    src: "/visualizations/evaluation/actual_vs_predicted.png",
    category: "residuals",
    title: "Actual vs. Predicted Price (45° Reference)",
    caption: "Points on the dashed diagonal represent perfect predictions; high-price listings show systematic under-prediction.",
  },
  {
    src: "/visualizations/evaluation/residuals_vs_predicted.png",
    category: "residuals",
    title: "Residuals vs. Predicted Values",
    caption: "Residual spread widens at higher predicted prices (heteroscedasticity), illustrating nonlinear market variance.",
  },
  {
    src: "/visualizations/evaluation/residual_distribution.png",
    category: "residuals",
    title: "Residual Distribution Histogram",
    caption: "Nearly zero mean residual with a right-skewed tail driven by upper-tier listings.",
  },
  {
    src: "/visualizations/eda/numerical_correlation_heatmap.png",
    category: "eda",
    title: "Numerical Feature Correlation Heatmap",
    caption: "Individual raw numerical features show weak linear correlation with price; correlation does not imply causation.",
  },
  {
    src: "/visualizations/evaluation/outliers_before_treatment.png",
    category: "outliers",
    title: "Outlier Distribution — Before Trimming",
    caption: "Extreme training values up to $10,000/night and 1,250 minimum nights before 95th percentile treatment.",
  },
  {
    src: "/visualizations/evaluation/outliers_after_treatment.png",
    category: "outliers",
    title: "Outlier Distribution — After Trimming",
    caption: "Training distribution after trimming above the training-derived 95th percentile thresholds.",
  },
];

export function InsightsView({ modelInfo, loading, error, onRetry }: InsightsViewProps) {
  const [filter, setFilter] = useState<GalleryFilter>("all");
  const [zoomedChart, setZoomedChart] = useState<{ src: string; title: string; caption: string } | null>(null);

  if (loading) {
    return (
      <div className="space-y-5 animate-pulse">
        <div className="h-28 rounded-2xl liquid-glass" />
        <div className="h-64 rounded-2xl liquid-glass" />
      </div>
    );
  }

  if (error || !modelInfo) {
    return (
      <div
        className="rounded-2xl border p-6"
        style={{ background: "var(--error-bg)", borderColor: "var(--error-border)", color: "var(--error-text)" }}
      >
        <h2 className="text-base font-semibold">Model Insights Unavailable</h2>
        <p className="mt-1.5 text-sm opacity-90">{error ?? "Unable to load /api/model-info from backend."}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer"
          style={{ background: "var(--btn-primary-bg)", color: "var(--btn-primary-text)" }}
        >
          Retry
        </button>
      </div>
    );
  }

  const coefEntries = Object.entries(modelInfo.coefficients).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  const maxAbsCoef = Math.max(...coefEntries.map(([, v]) => Math.abs(v)), 1);
  const filteredGallery =
    filter === "all" ? EVALUATION_GALLERY : EVALUATION_GALLERY.filter((g) => g.category === filter);

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-extrabold tracking-[-0.02em] text-[var(--text-primary)]">
          Model Insights &amp; Diagnostics
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Held-out test-set evaluation metrics, residual accuracy by price tier, fitted coefficients, and diagnostic plots.
        </p>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "R² Score", val: modelInfo.metrics.r2.toFixed(4), note: "Variance explained" },
          { label: "MAE", val: `$${modelInfo.metrics.mae.toFixed(2)}`, note: "Mean absolute error" },
          { label: "MSE", val: modelInfo.metrics.mse.toLocaleString(undefined, { maximumFractionDigits: 2 }), note: "Mean squared error" },
          { label: "RMSE", val: `$${modelInfo.metrics.rmse.toFixed(2)}`, note: "Root mean squared error" },
        ].map((item) => (
          <div key={item.label} className="rounded-[24px] liquid-glass p-4 sm:p-5">
            <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-semibold">{item.label}</p>
            <p className="mt-2 font-mono text-2xl font-bold text-[var(--text-primary)] tabular-nums">{item.val}</p>
            <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">{item.note}</p>
          </div>
        ))}
      </div>

      {/* Diverging Coefficients + Price Tier Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 rounded-[26px] liquid-glass p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Fitted Linear Regression Coefficients
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Raw-unit weights (USD). Dropped baseline categories:{" "}
                <span className="font-mono text-[var(--text-primary)] font-medium">
                  {Object.values(modelInfo.reference_categories_dropped).join(", ")}
                </span>
              </p>
            </div>
            <span className="rounded-lg glass-surface-subtle px-2.5 py-1 font-mono text-xs text-[var(--text-primary)] self-start sm:self-auto">
              Intercept: {modelInfo.intercept.toLocaleString(undefined, { maximumFractionDigits: 2 })}
            </span>
          </div>

          <div className="space-y-2.5">
            {coefEntries.map(([name, val]) => {
              const halfWidthPct = Math.max(2, (Math.abs(val) / maxAbsCoef) * 50);
              const isPositive = val >= 0;
              return (
                <div key={name} className="grid grid-cols-12 items-center gap-2.5 text-xs">
                  <span className="col-span-6 font-mono text-[11px] text-[var(--text-primary)] break-words" title={name}>
                    {name}
                  </span>
                  <div
                    className="col-span-4 relative h-3 rounded-full overflow-hidden"
                    style={{ background: "var(--bar-track)" }}
                    role="img"
                    aria-label={`${name} coefficient ${val >= 0 ? "positive" : "negative"} ${val.toFixed(2)} dollars`}
                  >
                    <div className="absolute left-1/2 top-0 bottom-0 w-px bg-white/25 z-10" />
                    <div
                      className="absolute top-0 bottom-0 rounded-full"
                      style={{
                        left: isPositive ? "50%" : `${50 - halfWidthPct}%`,
                        width: `${halfWidthPct}%`,
                        background: isPositive ? "var(--bar-positive)" : "var(--bar-negative)",
                      }}
                    />
                  </div>
                  <span
                    className={`col-span-2 text-right font-mono font-semibold tabular-nums ${
                      isPositive ? "text-[var(--text-primary)]" : "text-[var(--text-secondary)]"
                    }`}
                  >
                    {val >= 0 ? "+" : ""}
                    ${val.toFixed(2)}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex items-center gap-4 text-[11px] text-[var(--text-secondary)]" aria-hidden="true">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ background: "var(--bar-positive)" }} />
              Raises price
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ background: "var(--bar-negative)" }} />
              Lowers price
            </span>
            <span className="ml-auto font-mono">USD per unit</span>
          </div>
          <p className="mt-4 text-[11px] text-[var(--text-secondary)] leading-relaxed">
            Note: Coordinate weights (<code className="font-mono text-[var(--text-primary)]">latitude</code>,{" "}
            <code className="font-mono text-[var(--text-primary)]">longitude</code>) represent per-1° slopes across NYC&apos;s compact geographic span (~0.4° latitude, ~0.5° longitude).
          </p>
        </div>

        <div className="xl:col-span-5 rounded-[26px] liquid-glass p-6 space-y-5">
          <div>
            <h2 className="text-base font-bold text-[var(--text-primary)]">Accuracy by Actual Price Tier</h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Compares residual error across budget, mid-range, and upper-tier test listings.
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b text-[var(--text-muted)]" style={{ borderColor: "var(--divider)" }}>
                    <th className="py-2 pr-2 font-semibold">Tier</th>
                    <th className="py-2 px-2 font-semibold text-right">Count</th>
                    <th className="py-2 px-2 font-semibold text-right">MAE</th>
                    <th className="py-2 pl-2 font-semibold text-right">Mean Res.</th>
                  </tr>
                </thead>
                <tbody className="divide-y font-mono tabular-nums" style={{ borderColor: "var(--divider)" }}>
                  {modelInfo.residuals.price_tier_breakdown.map((row) => (
                    <tr key={row.tier} style={{ borderColor: "var(--divider)" }}>
                      <td className="py-2.5 pr-2 font-sans font-semibold text-[var(--text-primary)]">{row.tier}</td>
                      <td className="py-2.5 px-2 text-right text-[var(--text-secondary)]">{row.count.toLocaleString()}</td>
                      <td className="py-2.5 px-2 text-right text-[var(--text-primary)]">${row.mae.toFixed(2)}</td>
                      <td className="py-2.5 pl-2 text-right font-medium text-[var(--text-primary)]">
                        {row.mean_residual >= 0 ? "+" : "-"}${Math.abs(row.mean_residual).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl glass-surface-subtle p-4 text-xs text-[var(--text-secondary)] space-y-1.5">
            <p className="font-semibold text-[var(--text-primary)]">Outlier Trimming Audit (95th Percentile)</p>
            <p>
              Train-derived thresholds:{" "}
              <span className="font-mono text-[var(--text-primary)]">
                price ≤ ${modelInfo.outlier_treatment.thresholds.price_upper.toFixed(2)}
              </span>
              ,{" "}
              <span className="font-mono text-[var(--text-primary)]">
                minimum_nights ≤ {modelInfo.outlier_treatment.thresholds.minimum_nights_upper.toFixed(0)}
              </span>
            </p>
            <p>
              Trimmed{" "}
              <span className="font-mono text-[var(--text-primary)]">{modelInfo.outlier_treatment.train.rows_removed.toLocaleString()}</span>{" "}
              train rows and{" "}
              <span className="font-mono text-[var(--text-primary)]">{modelInfo.outlier_treatment.test.rows_removed.toLocaleString()}</span>{" "}
              test rows ({modelInfo.outlier_treatment.total_rows_removed.toLocaleString()} total).
            </p>
          </div>
        </div>
      </div>

      {/* Diagnostic Visualization Gallery with Filter + Lightbox */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h2 className="text-base font-bold text-[var(--text-primary)]">Evaluation &amp; Residual Plots</h2>
          <div className="inline-flex flex-wrap gap-1.5 rounded-xl glass-surface-subtle p-1 self-start">
            {(
              [
                ["all", "All Plots"],
                ["residuals", "Residuals"],
                ["outliers", "Outliers"],
                ["eda", "Correlation"],
              ] as const
            ).map(([key, label]) => {
              const active = filter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    active ? "" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                  style={
                    active
                      ? { background: "var(--btn-primary-bg)", color: "var(--btn-primary-text)" }
                      : undefined
                  }
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredGallery.map((item) => (
            <figure key={item.src} className="group rounded-[26px] liquid-glass-interactive p-4">
              <div className="relative overflow-hidden rounded-xl bg-white/95 p-1 border border-white/20">
                <img
                  src={item.src}
                  alt={item.title}
                  loading="lazy"
                  className="w-full object-contain rounded-lg"
                />
                <button
                  type="button"
                  onClick={() => setZoomedChart(item)}
                  aria-label={`Enlarge ${item.title}`}
                  className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-lg border border-slate-300/80 bg-slate-900/90 px-2.5 py-1.5 text-[11px] font-medium text-white shadow-sm transition-opacity cursor-pointer lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100"
                >
                  <Expand className="h-3 w-3" />
                  Inspect
                </button>
              </div>
              <figcaption className="mt-3 px-1">
                <p className="text-sm font-semibold text-[var(--text-primary)]">{item.title}</p>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)] leading-relaxed">{item.caption}</p>
              </figcaption>
            </figure>
          ))}
        </div>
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
