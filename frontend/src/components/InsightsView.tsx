import type { ModelInfoResponse } from "../types/api";

interface InsightsViewProps {
  modelInfo: ModelInfoResponse | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

const EVALUATION_GALLERY = [
  {
    src: "/visualizations/evaluation/actual_vs_predicted.png",
    title: "Actual vs. Predicted Price (45° Reference)",
    caption: "Points on the dashed diagonal represent perfect predictions; high-price listings show systematic under-prediction.",
  },
  {
    src: "/visualizations/evaluation/residuals_vs_predicted.png",
    title: "Residuals vs. Predicted Values",
    caption: "Residual spread widens at higher predicted prices (heteroscedasticity), illustrating nonlinear market variance.",
  },
  {
    src: "/visualizations/evaluation/residual_distribution.png",
    title: "Residual Distribution Histogram",
    caption: "Nearly zero mean residual with a right-skewed tail driven by upper-tier listings.",
  },
  {
    src: "/visualizations/eda/numerical_correlation_heatmap.png",
    title: "Numerical Feature Correlation Heatmap",
    caption: "Individual raw numerical features show weak linear correlation with price; correlation does not imply causation.",
  },
  {
    src: "/visualizations/evaluation/outliers_before_treatment.png",
    title: "Outlier Distribution — Before Trimming",
    caption: "Extreme training values up to $10,000/night and 1,250 minimum nights before 95th percentile treatment.",
  },
  {
    src: "/visualizations/evaluation/outliers_after_treatment.png",
    title: "Outlier Distribution — After Trimming",
    caption: "Training distribution after trimming above the training-derived 95th percentile thresholds.",
  },
];

export function InsightsView({ modelInfo, loading, error, onRetry }: InsightsViewProps) {
  if (loading) {
    return (
      <div className="space-y-5 animate-pulse">
        <div className="h-28 rounded-2xl bg-white border border-[#e4e7ec]" />
        <div className="h-64 rounded-2xl bg-white border border-[#e4e7ec]" />
      </div>
    );
  }

  if (error || !modelInfo) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50/70 p-6 text-red-900">
        <h2 className="text-base font-semibold">Model Insights Unavailable</h2>
        <p className="mt-1.5 text-sm text-red-800">{error ?? "Unable to load /api/model-info from backend."}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 rounded-lg bg-[#e14950] px-4 py-2 text-xs font-semibold text-white hover:bg-[#c93b42] cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  const coefEntries = Object.entries(modelInfo.coefficients).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  const maxAbsCoef = Math.max(...coefEntries.map(([, v]) => Math.abs(v)), 1);

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#111827]">Model Insights &amp; Diagnostics</h1>
        <p className="mt-1 text-sm text-[#52606d]">
          Actual test-set evaluation metrics, residual accuracy by price tier, fitted coefficients, and diagnostic plots.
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
          <div key={item.label} className="rounded-xl border border-[#e4e7ec] bg-white p-4 shadow-xs">
            <p className="text-xs uppercase tracking-wider text-[#52606d] font-medium">{item.label}</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-[#111827] tabular-nums">{item.val}</p>
            <p className="mt-0.5 text-[11px] text-[#52606d]">{item.note}</p>
          </div>
        ))}
      </div>

      {/* Coefficients + Price Tier Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 rounded-2xl border border-[#e4e7ec] bg-white p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#111827]">Fitted Linear Regression Coefficients</h2>
              <p className="text-xs text-[#52606d]">
                Raw-unit weights (USD). Dropped reference categories:{" "}
                <span className="font-mono text-[#111827]">
                  {Object.values(modelInfo.reference_categories_dropped).join(", ")}
                </span>
              </p>
            </div>
            <span className="font-mono text-xs text-[#52606d]">
              Intercept: {modelInfo.intercept.toLocaleString(undefined, { maximumFractionDigits: 2 })}
            </span>
          </div>

          <div className="space-y-2.5">
            {coefEntries.map(([name, val]) => {
              const widthPct = Math.max(2, (Math.abs(val) / maxAbsCoef) * 100);
              const isPositive = val >= 0;
              return (
                <div key={name} className="grid grid-cols-12 items-center gap-2.5 text-xs">
                  <span className="col-span-6 font-mono text-[11px] text-[#111827] break-words" title={name}>
                    {name}
                  </span>
                  <div className="col-span-4 h-3 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${isPositive ? "bg-[#0f766e]" : "bg-[#e14950]"}`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                  <span
                    className={`col-span-2 text-right font-mono font-medium tabular-nums ${
                      isPositive ? "text-[#0f766e]" : "text-[#c93b42]"
                    }`}
                  >
                    {val >= 0 ? "+" : ""}
                    {val.toFixed(2)}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="mt-4 text-[11px] text-[#52606d]">
            Note: Coordinate coefficients (`latitude`, `longitude`) reflect large changes per full 1° step across NYC's narrow span (~0.4° latitude, ~0.5° longitude).
          </p>
        </div>

        <div className="xl:col-span-5 rounded-2xl border border-[#e4e7ec] bg-white p-6 shadow-xs space-y-5">
          <div>
            <h2 className="text-base font-semibold text-[#111827]">Accuracy by Actual Price Tier</h2>
            <p className="mt-1 text-xs text-[#52606d]">
              Compares residual error between lower-priced and higher-priced test listings.
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#e4e7ec] text-[#52606d]">
                    <th className="py-2 pr-2 font-semibold">Tier</th>
                    <th className="py-2 px-2 font-semibold text-right">Count</th>
                    <th className="py-2 px-2 font-semibold text-right">MAE</th>
                    <th className="py-2 pl-2 font-semibold text-right">Mean Res.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f3f5] font-mono tabular-nums">
                  {modelInfo.residuals.price_tier_breakdown.map((row) => (
                    <tr key={row.tier}>
                      <td className="py-2.5 pr-2 font-sans font-medium text-[#111827]">{row.tier}</td>
                      <td className="py-2.5 px-2 text-right text-[#52606d]">{row.count.toLocaleString()}</td>
                      <td className="py-2.5 px-2 text-right text-[#111827]">${row.mae.toFixed(2)}</td>
                      <td
                        className={`py-2.5 pl-2 text-right ${
                          row.mean_residual > 20 ? "text-[#c93b42]" : "text-[#0f766e]"
                        }`}
                      >
                        {row.mean_residual >= 0 ? "+" : "-"}${Math.abs(row.mean_residual).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-[#e4e7ec] bg-[#fafbfc] p-4 text-xs text-[#52606d] space-y-1.5">
            <p className="font-semibold text-[#111827]">Outlier Trimming Audit</p>
            <p>
              Thresholds learned on train only:{" "}
              <span className="font-mono text-[#111827]">
                price ≤ ${modelInfo.outlier_treatment.thresholds.price_upper.toFixed(2)}
              </span>
              ,{" "}
              <span className="font-mono text-[#111827]">
                minimum_nights ≤ {modelInfo.outlier_treatment.thresholds.minimum_nights_upper.toFixed(0)}
              </span>
            </p>
            <p>
              Removed{" "}
              <span className="font-mono text-[#111827]">{modelInfo.outlier_treatment.train.rows_removed.toLocaleString()}</span>{" "}
              train rows and{" "}
              <span className="font-mono text-[#111827]">{modelInfo.outlier_treatment.test.rows_removed.toLocaleString()}</span>{" "}
              test rows ({modelInfo.outlier_treatment.total_rows_removed.toLocaleString()} total).
            </p>
          </div>
        </div>
      </div>

      {/* Diagnostic Visualization Gallery */}
      <section>
        <h2 className="text-base font-semibold text-[#111827] mb-3">Evaluation &amp; Residual Plots</h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {EVALUATION_GALLERY.map((item) => (
            <figure key={item.src} className="rounded-2xl border border-[#e4e7ec] bg-white p-4 shadow-xs">
              <img
                src={item.src}
                alt={item.title}
                loading="lazy"
                className="w-full rounded-lg border border-slate-100 bg-white object-contain"
              />
              <figcaption className="mt-3 px-1">
                <p className="text-sm font-semibold text-[#111827]">{item.title}</p>
                <p className="mt-0.5 text-xs text-[#52606d] leading-relaxed">{item.caption}</p>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
    </div>
  );
}
