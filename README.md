# Airbnb Price Predictor

**Academic Project Title:** *Predict New York City Airbnb Prices Using Linear Regression*

A complete, leak-free, tested, and deployment-ready full-stack machine learning application that predicts historical New York City Airbnb listing prices using **Scikit-learn Linear Regression**, served by a **FastAPI** backend and presented through a **React + TypeScript + Vite + Tailwind CSS** analytics dashboard.

> **Historical Data Notice:** This model is trained on the **2019** New York City Airbnb Open Data snapshot (`AB_NYC_2019.csv`). Predicted prices reflect historical 2019 market patterns and **do not** represent current real-world Airbnb pricing.

---

## Problem Statement

Pricing an Airbnb listing in New York City is challenging because nightly rates vary substantially across boroughs, room types, minimum-stay policies, and listing activity. Without a data-driven baseline, hosts risk underpricing or overpricing their properties. This project builds an interpretable **Linear Regression** model to estimate nightly listing prices from structured listing attributes.

## Project Objectives

- Audit and explore the original NYC Airbnb dataset (`AB_NYC_2019.csv`) without modifying it.
- Build a clean, leak-free preprocessing pipeline (missing-value imputation, invalid target removal, train-only 95th percentile outlier trimming, and `drop='first'` One-Hot Encoding).
- Train, evaluate, and diagnose an Ordinary Least Squares `LinearRegression` model using `R²`, `MAE`, `MSE`, `RMSE`, and residual plots.
- Deliver the complete 7-stage academic submission notebook (`notebooks/airbnb_price_prediction.ipynb`).
- Serve real trained predictions and metadata through a validated FastAPI REST API.
- Provide a modern, responsive React analytics dashboard communicating live with the backend.

---

## Dataset Details & Source

- **Name:** New York City Airbnb Open Data (`AB_NYC_2019.csv`)
- **Source:** [Kaggle — New York City Airbnb Open Data](https://www.kaggle.com/datasets/dgomonov/new-york-city-airbnb-open-data)
- **Local Path:** `data/raw/AB_NYC_2019.csv` (git-ignored; never committed or modified)
- **Raw Dimensions:** `48,895` listings × `16` columns (`0` exact duplicate rows)
- **Key Findings:** `last_review` and `reviews_per_month` each had `10,052` missing values (`20.56%`), matching `number_of_reviews == 0` exactly. `price` ranged from `$0` to `$10,000` (median `$106`, mean `$152.72`). Manhattan (`44.30%`) and Brooklyn (`41.12%`) comprised `85.42%` of all listings.

---

## Technology Stack

- **Machine Learning & Data:** Python `3.14`, Pandas, NumPy, SciPy, Scikit-learn, Joblib, Matplotlib, Seaborn, Jupyter
- **Backend API:** FastAPI, Pydantic v2, Uvicorn
- **Frontend UI:** React `19`, TypeScript, Vite `6`, Tailwind CSS `4`, Lucide Icons
- **Testing:** Pytest, HTTPX (`TestClient`)
- **Hosting Target:** Single-project **Vercel** deployment (React static build + FastAPI Python Serverless Function via `api/index.py`)

---

## Repository Structure

```text
Airbnb-Price-Predictor/
├── api/
│   └── index.py                         # Vercel Python Serverless entrypoint (FastAPI)
├── data/
│   ├── raw/                             # AB_NYC_2019.csv (git-ignored, untouched)
│   └── processed/                       # Cleaned & trimmed splits (git-ignored)
├── notebooks/
│   ├── 01_exploratory_data_analysis.ipynb
│   └── airbnb_price_prediction.ipynb    # Main 7-stage academic submission notebook
├── src/
│   ├── __init__.py
│   ├── data_loader.py                   # Read-only loader, validator & inspection report
│   ├── eda.py                           # Reusable EDA summaries & plot generators
│   ├── preprocessing.py                 # Cleaning, leak-free thresholds & ColumnTransformer
│   ├── train.py                         # Training script & artifact serialization
│   └── evaluate.py                      # Metrics, residual diagnostics & report writer
├── backend/
│   ├── __init__.py
│   └── app/
│       ├── main.py                      # FastAPI app (/api/* and root routes)
│       ├── schemas.py                   # Pydantic v2 request/response validation
│       ├── services/predictor.py        # Singleton pipeline loader & inference
│       └── artifacts/
│           ├── airbnb_price_pipeline.joblib
│           └── model_metadata.json
├── frontend/
│   ├── public/visualizations/           # Static high-res EDA & evaluation plots
│   ├── src/
│   │   ├── components/                  # Dashboard, Predict, Insights, About views
│   │   ├── lib/api.ts                   # Same-origin /api client (optional env override)
│   │   └── types/api.ts                 # TypeScript contracts
│   ├── package.json
│   ├── vite.config.ts                   # Includes /api dev proxy to 127.0.0.1:8000
│   └── .env.example                     # Optional VITE_API_BASE_URL override
├── tests/
│   ├── conftest.py
│   ├── test_ml_pipeline.py
│   └── test_api.py
├── visualizations/
│   ├── eda/                             # 9 read-only EDA PNG charts
│   └── evaluation/                      # 5 outlier & residual diagnostic PNG charts
├── reports/
│   ├── dataset_inspection.md
│   ├── model_evaluation.md
│   └── project_summary.md
├── docs/
├── pyproject.toml                       # Lean Vercel Python runtime deps + Pytest config
├── requirements.txt                     # Full local ML + notebook + backend + test deps
├── vercel.json                          # Single-project Vercel build, rewrites & excludeFiles
├── .python-version                      # Pins Python 3.14 on Vercel
└── .gitignore
```

---

## Machine Learning Methodology & Preprocessing

1. **Data Cleaning (`src/preprocessing.py`):** Operates on a copy of raw data. Drops `id`, `name`, `host_id`, `host_name`, `last_review`, and high-cardinality `neighbourhood` (`221` categories). Sets `reviews_per_month = 0.0` where `number_of_reviews == 0` (`10,052` rows). Removes `11` invalid `price <= 0` rows (`48,884` rows remaining).
2. **Leak-Free Train/Test Split:** **80/20** split (`random_state=42`): `39,107` train / `9,777` test rows *before* computing outlier thresholds or fitting encoders.
3. **95th Percentile Outlier Trimming:** Thresholds learned **strictly from training data** (`price <= $355.70`, `minimum_nights <= 30`) and applied consistently to both splits:
   - Training split: `39,107` → `36,584` rows (`2,523` removed, incl. `36` with `minimum_nights >= 365`)
   - Test split: `9,777` → `9,164` rows (`613` removed, incl. `7` with `minimum_nights >= 365`)
4. **Feature Encoding (`ColumnTransformer`):** `neighbourhood_group` (`5` boroughs) and `room_type` (`3` room types) encoded via `OneHotEncoder(drop='first', handle_unknown='ignore')`, plus `7` numerical features with median imputation → **`13` encoded features** (reference categories dropped: `Bronx`, `Entire home/apt`).
5. **Model Training (`src/train.py`):** Standard `sklearn.linear_model.LinearRegression` fitted solely on training data and serialized alongside preprocessing to `backend/app/artifacts/airbnb_price_pipeline.joblib`.

---

## Actual Model Evaluation Results

Evaluated on the held-out trimmed test set (`9,164` listings):

| Metric | Value | Interpretation |
| --- | ---: | --- |
| **R² Score** | `0.4654` | Explains **46.54%** of nightly price variance |
| **MAE** | `$38.60` | Average absolute error per night |
| **MSE** | `2,815.34` | Average squared dollar error |
| **RMSE** | `$53.06` | Error magnitude emphasizing larger misses |

See [reports/model_evaluation.md](reports/model_evaluation.md) and [reports/project_summary.md](reports/project_summary.md) for coefficients and price-tier residual breakdowns.

---

## Visual Diagnostics

| Actual vs. Predicted | Residuals vs. Predicted |
| :---: | :---: |
| ![Actual vs Predicted](visualizations/evaluation/actual_vs_predicted.png) | ![Residuals vs Predicted](visualizations/evaluation/residuals_vs_predicted.png) |

| NYC Geographic Distribution | Correlation Heatmap |
| :---: | :---: |
| ![NYC Scatter](visualizations/eda/nyc_listings_geographic_scatter.png) | ![Correlation Heatmap](visualizations/eda/numerical_correlation_heatmap.png) |

---

## Local Setup & Execution

### 1. Python Environment & ML Pipeline

```powershell
# Activate virtual environment (Windows PowerShell)
python -m venv .venv
.\.venv\Scripts\Activate.ps1

# Install all Python dependencies
pip install -r requirements.txt

# Place AB_NYC_2019.csv at data/raw/AB_NYC_2019.csv, then validate & train:
python -m src.data_loader
python -m src.train

# Run automated test suite (does not require raw CSV)
pytest -v
```

### 2. Run the FastAPI Backend

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000
```

- Health check: `http://127.0.0.1:8000/health`
- Model metadata: `http://127.0.0.1:8000/model-info`
- Interactive Swagger docs: `http://127.0.0.1:8000/docs`

### 3. Run the React Frontend

```powershell
cd frontend
npm install
npm run dev
```

Open `http://127.0.0.1:5173`. Production build check: `npm run build`.

*(Note: on Windows PowerShell where script execution policy blocks `npm.ps1`, use `npm.cmd`.)*

---

## Deployment Instructions (Vercel Services — Single Project)

Both the **React/Vite frontend** (`frontend`) and the **FastAPI Python ML backend** (`app`) are configured as independent [Vercel Services](https://vercel.com/docs/services) inside **one Vercel project**, sharing one domain with same-origin `/api/*` routing.

### 1. Push to GitHub
1. Confirm `data/raw/AB_NYC_2019.csv`, `data/processed/*`, `.venv/`, `frontend/node_modules/`, `frontend/dist/`, and `.env` remain excluded by `.gitignore`.
2. Ensure these deployment files are tracked and pushed:
   - `vercel.json`, `api/index.py`, `pyproject.toml`, `.python-version`
   - `backend/app/artifacts/airbnb_price_pipeline.joblib` (~4.7 KB) and `model_metadata.json`
   - `frontend/` (including `frontend/public/visualizations/`)

### 2. Import & Deploy on Vercel
1. Go to the [Vercel Dashboard](https://vercel.com/new) and import your GitHub repository.
2. **Project Settings:**
   - **Root Directory:** Leave **blank** (repository root) so Vercel loads `vercel.json` and builds both services (`app` and `frontend`).
   - **Environment Variables:** None required for same-origin `/api/*` routing.
     - *(Optional)* `VERCEL_SUPPORT_LARGE_FUNCTIONS=1` if a future change ever exceeds Vercel's standard 500 MB Python bundle cap (current lean ML runtime is ~322 MB uncompressed).
     - *(Optional)* `VITE_API_BASE_URL` only if hosting the FastAPI backend separately.
3. Click **Deploy** (or test locally with `vercel dev`).
4. Verify the live deployment:
   - Frontend: `https://<your-project>.vercel.app/`
   - Health check: `https://<your-project>.vercel.app/api/health` → `{"status":"ok","model_loaded":true,...}`
   - Metadata: `https://<your-project>.vercel.app/api/model-info`
   - Prediction: Use the **Price Prediction** tab (`POST /api/predict`).

> **Why no service bindings?** `frontend` is a static Vite SPA executed in the browser, and Vercel service bindings only resolve at runtime inside server functions (not during static builds or in browser JS). Because `app` does not call any other internal service, the browser simply calls the public `/api/*` rewrite paths on the same origin.

> **How Dependencies Work on Vercel:** `pyproject.toml` defines only the lean runtime packages (`numpy`, `pandas`, `scikit-learn`, `joblib`, `fastapi`, `uvicorn`, `pydantic`) for Python `3.14` (matching `.python-version`), while the `app` service's `excludeFiles` omits `data/`, `notebooks/`, `visualizations/`, `reports/`, `docs/`, `tests/`, `models/`, and `frontend/` from the Python bundle. For local development and notebook execution, install the full stack with `pip install -r requirements.txt`.

---

## Limitations & Future Improvements

### Limitations
- **Historical 2019 dataset:** Estimates reflect 2019 NYC market patterns, not current real-world prices.
- **Trimmed domain:** Outliers above the training 95th percentile (`price > $355.70`, `minimum_nights > 30`) were trimmed for linear regression stability.
- **Linearity & omitted features:** Bedrooms, bathrooms, guest capacity, amenities, seasonality, and transit distance are absent from `AB_NYC_2019.csv`.
- **Higher error on expensive listings:** Residual MAE rises from `$26.08` (`$1–$75` tier) to `$128.22` (`$251+` tier).

### Future Improvements
- Incorporate log-target (`log1p(price)`) regression and regularized linear models (Ridge / Lasso / ElasticNet).
- Engineer spatial features (distance to Midtown/Central Park/transit) and neighborhood target/frequency encoding.
- Compare Linear Regression against tree-based ensembles (Random Forest, Gradient Boosting) as an academic extension.
