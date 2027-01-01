import { AlertCircle, BookOpen, Database, Layers, ShieldCheck } from "lucide-react";

export function AboutView() {
  const sections = [
    {
      icon: BookOpen,
      title: "Problem Statement",
      body: "Pricing a New York City Airbnb listing accurately is difficult due to large differences across boroughs, room types, minimum-stay policies, and listing activity. This academic AIML project develops an interpretable Linear Regression baseline to estimate nightly listing prices from structured historical features.",
    },
    {
      icon: Database,
      title: "Dataset Source",
      body: "Built using the original New York City Airbnb Open Data (AB_NYC_2019.csv) published on Kaggle (dgomonov/new-york-city-airbnb-open-data). It captures 48,895 listings across 16 columns from 2019. The raw dataset is preserved unmodified and excluded from Git.",
    },
    {
      icon: Layers,
      title: "Linear Regression Methodology & Preprocessing",
      body: "Irrelevant identifiers (id, name, host_id, host_name), snapshot dates (last_review), and high-cardinality neighbourhood (221 levels) are dropped. Missing reviews_per_month values where number_of_reviews equals 0 are filled with 0. Invalid price ≤ 0 rows are removed. An 80/20 train-test split (random_state=42) is created before computing 95th percentile trimming thresholds (price and minimum_nights) strictly on the training set. Categorical features (neighbourhood_group, room_type) use One-Hot Encoding with drop='first' and handle_unknown='ignore' inside a Scikit-learn Pipeline paired with LinearRegression.",
    },
    {
      icon: ShieldCheck,
      title: "Evaluation Methodology",
      body: "Model performance is evaluated on the held-out test set using R² Score, Mean Absolute Error (MAE), Mean Squared Error (MSE), and Root Mean Squared Error (RMSE), alongside Actual vs. Predicted, Residuals vs. Predicted, and Residual Distribution diagnostics.",
    },
  ];

  const limitations = [
    "Historical 2019 data: Predictions reflect 2019 NYC market behavior and do not represent current real-world Airbnb pricing.",
    "Trimmed domain scope: Extreme luxury listings and stays exceeding the training 95th percentile are excluded from training and trimmed evaluation.",
    "Linear assumptions: Ordinary Least Squares cannot capture nonlinear neighborhood micro-markets or interaction effects (e.g., room type × borough).",
    "Missing domain features: Bedroom/bathroom count, guest capacity, amenities, interior quality, seasonality, and transit proximity are not present in AB_NYC_2019.csv.",
    "Higher error on expensive listings: Residual diagnostics show substantially smaller errors on budget/mid-range listings than on listings priced above $250/night.",
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-extrabold tracking-[-0.02em] text-[var(--text-primary)]">
          About the Project
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Academic Project Title: Predict New York City Airbnb Prices Using Linear Regression
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {sections.map((section) => {
          const Icon = section.icon;
          return (
            <div key={section.title} className="rounded-[26px] liquid-glass p-6">
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl glass-surface-subtle text-[var(--text-primary)]">
                <Icon className="h-4.5 w-4.5" />
              </div>
              <h2 className="mt-4 text-base font-bold text-[var(--text-primary)]">{section.title}</h2>
              <p className="mt-2 text-sm text-[var(--text-secondary)] leading-relaxed">{section.body}</p>
            </div>
          );
        })}
      </div>

      <section
        className="rounded-[26px] liquid-glass p-6"
      >
        <div className="flex items-center gap-2 text-[var(--text-primary)]">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <h2 className="text-base font-bold">Known Model Limitations</h2>
        </div>
        <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)] list-disc pl-5">
          {limitations.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      <section className="rounded-[26px] liquid-glass p-6">
        <h2 className="text-base font-bold text-[var(--text-primary)]">Full-Stack Architecture</h2>
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="rounded-xl glass-surface-subtle p-4">
            <p className="font-semibold text-[var(--text-primary)]">ML Pipeline</p>
            <p className="mt-1 text-[var(--text-secondary)]">
              Python 3.14, Pandas, NumPy, SciPy, Scikit-learn, Matplotlib, Seaborn, Jupyter
            </p>
          </div>
          <div className="rounded-xl glass-surface-subtle p-4">
            <p className="font-semibold text-[var(--text-primary)]">Backend API (Vercel Functions)</p>
            <p className="mt-1 text-[var(--text-secondary)]">
              FastAPI, Pydantic v2, Joblib serialized pipeline, same-origin /api/* serverless routing
            </p>
          </div>
          <div className="rounded-xl glass-surface-subtle p-4">
            <p className="font-semibold text-[var(--text-primary)]">Frontend UI (Vercel Static)</p>
            <p className="mt-1 text-[var(--text-secondary)]">
              React 19, TypeScript, Vite, Tailwind CSS v4, Lucide icons
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
