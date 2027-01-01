# Independent Engineering Audit Report — Airbnb Price Predictor

**Audit Date:** 2027-01-01  
**Target Repository:** `Airbnb-Price-Predictor` (branch `master`, commit `0148365`)  
**Live Deployment Audited:** `https://airbnb-price-predictor-nyc27.vercel.app/`  
**Scope:** Read-only independent engineering, ML methodology, data integrity, notebook, API, frontend, security, testing, and deployment audit (no source files modified during audit).

---

## 1. Executive Summary

The **Airbnb Price Predictor** repository delivers an end-to-end academic Linear Regression pipeline paired with a FastAPI serverless backend and a React + TypeScript + Vite + Tailwind CSS frontend deployed as a multi-service Vercel project (`https://airbnb-price-predictor-nyc27.vercel.app/`).

**Core strengths verified during independent execution:**
- Raw dataset (`AB_NYC_2019.csv`, `48,895` rows × `16` columns) is untouched and excluded from Git.
- Both notebooks execute cleanly from a fresh kernel with zero errors and exact output parity.
- Train-test split (`80/20`, `random_state=42`) happens *before* fitting 95th-percentile outlier bounds or Scikit-learn encoders, preventing training-set target/feature leakage.
- All `16` existing Pytest unit and integration tests pass (`1.62s`), `npm run build` succeeds (`1.34s`), `npm audit` reports `0` vulnerabilities, and the live Vercel deployment serves `/api/health`, `/api/model-info`, `/api/predict`, and all `8` static PNG charts with HTTP `200`.

**Key gaps and risks uncovered:**
1. **Evaluation Bias on Trimmed Target Population (MEDIUM):** Evaluating `LinearRegression` solely on the outlier-trimmed test split (`9,164` rows, `price <= $355.70`) yields `R² = 0.4654` (`MAE = $38.60`, `RMSE = $53.06`), whereas on the untrimmed held-out test split (`9,777` rows, including `613` luxury/long-stay listings up to `$8,000`) `R²` drops to **`0.0798`** (`MAE = $63.16`, `RMSE = $191.94`). Reports do not present this untrimmed comparison.
2. **Render Deployment Not Configured (HIGH for Render requirement):** `render.yaml` and `backend/requirements.txt` were removed during the pivot to Vercel Services, leaving Render deployment unconfigured.
3. **Missing Test Coverage & Duplicated EDA Code (MEDIUM):** `src/eda.py` (`0` tests) duplicates chart/summary logic implemented inline in `01_exploratory_data_analysis.ipynb`; `src/train.py`, CORS middleware, and `frontend/` components lack automated tests.
4. **Live UX & Routing Rough Edges (LOW):** Missing favicon (`GET /favicon.ico` returns `404` on live site), `/docs` hits SPA fallback instead of FastAPI Swagger on Vercel, literal backticks render in `InsightsView.tsx`, and `docs/` is empty.

---

## 2. Repository Audit

- **Tracked files (`git ls-files`):** `69` tracked files across `api/`, `backend/`, `frontend/`, `notebooks/`, `reports/`, `src/`, `tests/`, `visualizations/`, plus root configs (`pyproject.toml`, `requirements.txt`, `vercel.json`, `.python-version`, `.gitignore`, `.vercelignore`, `README.md`).
- **Git cleanliness:** Working tree clean on `master` (up to date with `origin/master`).
- **Ignored / Excluded Verification:**
  - `data/raw/AB_NYC_2019.csv` and `data/processed/*` are **not tracked** and never appeared in `git log --stat`.
  - `.venv/`, `frontend/node_modules/`, `frontend/dist/`, `__pycache__/`, `.pytest_cache/` are **not tracked**.
  - No `.env` or secret files are committed.
- **Structural Observations:**
  - `docs/` exists as an empty directory (`0` files).
  - `models/` exists as an empty directory (`0` files); the deployment model artifact lives under `backend/app/artifacts/airbnb_price_pipeline.joblib` (`4,699` bytes).
  - `frontend/public/visualizations/` duplicates `9` PNG files from `visualizations/` (`eda/` + `evaluation/`) so Vite serves them statically on Vercel.
  - `uvicorn` is listed in `pyproject.toml` (`dependencies`) despite Vercel Services running ASGI directly without invoking `uvicorn` CLI (minor unused serverless package, `~0.71 MB`).

---

## 3. Academic Assignment Compliance Matrix

| # | Requirement | Status | Evidence / Notes |
| --- | --- | --- | --- |
| 1 | Stage 1: Exploratory Data Analysis & Data Auditing | **PASS** | `notebooks/01_exploratory_data_analysis.ipynb` + Stage 1 of `airbnb_price_prediction.ipynb` |
| 2 | Stage 2: Data Cleaning & Handling Missing Values | **PASS** | `src/preprocessing.py::clean_dataset`, Stage 2 of `airbnb_price_prediction.ipynb` |
| 3 | Stage 3: Outlier Identification & Treatment | **PASS** | `fit_outlier_thresholds` + `apply_outlier_trimming`, `outliers_before/after_treatment.png` |
| 4 | Stage 4: Feature Selection & Categorical Encoding | **PASS** | `build_preprocessor()` in `src/preprocessing.py`, Stage 4 of `airbnb_price_prediction.ipynb` |
| 5 | Stage 5: Feature–Target Separation & Validation Split | **PASS** | `split_features_and_target` + `train_test_split_dataset`, Stage 5 |
| 6 | Stage 6: Model Training & Evaluation | **PASS** | `src/train.py`, `src/evaluate.py`, Stage 6 |
| 7 | Stage 7: Residual Analysis & Interpretation | **PASS** | `compute_residual_summary`, `generate_residual_plots`, Stage 7 |
| 8 | Numerical (discrete/continuous) & Categorical (nominal/ordinal) classification | **PASS** | Section 3 table in `01_exploratory_data_analysis.ipynb` |
| 9 | Missing-value counts & percentages | **PASS** | `summarize_missing_values()` in `01_exploratory_data_analysis.ipynb` |
| 10 | Investigation of `last_review` | **PASS** | Crosstab confirming `10,052` missing (`20.56%`) match `number_of_reviews == 0` 1:1 |
| 11 | Investigation of `reviews_per_month` using `number_of_reviews` | **PASS** | Verified `0` missing when `number_of_reviews > 0`; filled with `0.0` when `== 0` |
| 12 | Removal of irrelevant identifier columns | **PASS** | Drops `id`, `name`, `host_id`, `host_name` (`src/preprocessing.py#L25-L30`) |
| 13 | `price` and `minimum_nights` outlier visualization | **PASS** | `visualizations/evaluation/outliers_before_treatment.png` & `outliers_after_treatment.png` |
| 14 | 95th percentile treatment strategy | **PASS** | `DEFAULT_OUTLIER_PERCENTILE = 0.95`; thresholds `price <= 355.70`, `minimum_nights <= 30` |
| 15 | Removal of high-cardinality `neighbourhood` column | **PASS** | `HIGH_CARDINALITY_COLUMNS = ("neighbourhood",)` dropped (`221` unique values) |
| 16 | One-Hot Encoding of `neighbourhood_group` & `room_type` | **PASS** | `OneHotEncoder(drop="first", handle_unknown="ignore", sparse_output=False)` |
| 17 | `drop_first=True` or equivalent | **PASS** | `drop="first"` in Scikit-learn `OneHotEncoder` (drops `Bronx` & `Entire home/apt`) |
| 18 | 80/20 train–test split with reproducible `random_state` | **PASS** | `DEFAULT_TEST_SIZE = 0.2`, `DEFAULT_RANDOM_STATE = 42` |
| 19 | Standard Scikit-learn `LinearRegression` | **PASS** | `sklearn.linear_model.LinearRegression()` in `src/train.py#L51` |
| 20 | `R²`, `MAE`, `MSE`, `RMSE` calculations | **PASS** | `compute_regression_metrics()` in `src/evaluate.py#L19-L34` |
| 21 | Actual vs Predicted plot with 45-degree reference line & Residual analysis | **PASS** | `actual_vs_predicted.png`, `residuals_vs_predicted.png`, `residual_distribution.png` |
| 22 | Interpretation of cheap vs expensive listing accuracy | **PASS** | Price-tier table (`$1–$75` MAE `$26.08` vs `$251+` MAE `$128.22`) in notebook & reports |
| 23 | One-page stakeholder summary | **PASS** | `reports/project_summary.md` (`57` lines, plain-English R² and MAE explanation) |

---

## 4. Machine Learning Methodology Audit

- **No Target / Preprocessing Leakage:** `train_test_split_dataset()` (`src/train.py#L76-L80`) executes *before* `fit_outlier_thresholds()` (`L83`) and *before* `pipeline.fit(X_train, y_train)` (`L92`). Encoders (`OneHotEncoder`) and imputers (`SimpleImputer`) fit exclusively on `X_train`.
- **Pipeline Consistency:** `backend/app/artifacts/airbnb_price_pipeline.joblib` serializes the full `sklearn.pipeline.Pipeline` (`ColumnTransformer` + `LinearRegression`), guaranteeing identical preprocessing during training and API inference.
- **Unknown Category Handling:** Verified that `OneHotEncoder(drop="first", handle_unknown="ignore")` encodes unseen categories as all-zero dummy vectors without crashing (emitting a Scikit-learn `UserWarning`).
- **Target Population & Outlier Filtering Bias (CRITICAL ANALYTICAL CAVEAT):**
  - Applying `price <= 355.70` and `minimum_nights <= 30` trimming to the **held-out test set** (`9,777 → 9,164` rows, removing `613` test observations) restricts evaluation to non-luxury, short-to-medium stay listings (`<= $355.70/night`).
  - Independent verification on the **untrimmed** held-out test set (`9,777` rows, containing prices up to `$8,000`) shows `LinearRegression` (capped at max prediction `$266.73`) achieves **`R² = 0.0798`**, **`MAE = $63.16`**, **`MSE = 36,840.38`**, **`RMSE = $191.94`**. Reporting only trimmed test metrics (`R² = 0.4654`) overstates real-world accuracy if users input luxury properties or fail to notice the trimmed domain boundary.

---

## 5. Data Integrity Results

Independent execution against `data/raw/AB_NYC_2019.csv` confirmed exact reproducibility:

| Processing Stage | Rows | Columns | Change / Reason |
| --- | ---: | ---: | --- |
| Raw CSV (`AB_NYC_2019.csv`) | `48,895` | `16` | Untouched original file (`0` exact duplicates) |
| Column removal (`clean_dataset`) | `48,895` | `10` | Dropped `id`, `name`, `host_id`, `host_name`, `last_review`, `neighbourhood` |
| Missing `reviews_per_month` imputation | `48,895` | `10` | `10,052` rows with `number_of_reviews == 0` filled with `0.0` (`0` remaining NaNs) |
| Invalid target removal (`price <= 0`) | `48,884` | `10` | Removed `11` rows with `price == 0` (`airbnb_cleaned.csv` matches `(48884, 10)`) |
| 80/20 Split (`random_state=42`) | Train `39,107` / Test `9,777` | `10` | Leak-free split before outlier bounds |
| Train 95th-pct trimming (`price <= 355.70`, `min_nights <= 30`) | Train `36,584` / Test `9,164` | `10` | Removed `2,523` train rows (`36` with `min_nights >= 365`) & `613` test rows (`7` with `min_nights >= 365`); `3,136` total removed |

Saved CSVs (`data/processed/airbnb_cleaned.csv`, `train_trimmed.csv`, `test_trimmed.csv`) match programmatic outputs identically.

---

## 6. Notebook Execution Results

Both notebooks were executed from a clean kernel via `jupyter nbconvert --to notebook --execute` into temporary scratch copies without modifying workspace files:
- `notebooks/01_exploratory_data_analysis.ipynb` → exited `0`, output size `2,043,372` bytes (exact byte-size match with saved notebook).
- `notebooks/airbnb_price_prediction.ipynb` → exited `0`, output size `989,432` bytes (exact byte-size match with saved notebook).
- Both notebooks execute sequentially with zero hidden state dependencies and accurate saved outputs.

---

## 7. Model Evaluation Verification

Independently recalculated metrics match `backend/app/artifacts/model_metadata.json`, `reports/model_evaluation.md`, `reports/project_summary.md`, `README.md`, and `airbnb_price_prediction.ipynb` to 4 decimal places:

| Metric | Trimmed Test Set (`9,164` rows) | Untrimmed Test Set (`9,777` rows) | Metadata / Report Match |
| --- | ---: | ---: | --- |
| **R² Score** | `0.4654` | `0.0798` | Exact match (trimmed) |
| **MAE** | `$38.5971` (`$38.60`) | `$63.1606` (`$63.16`) | Exact match (trimmed) |
| **MSE** | `2,815.3412` | `36,840.3786` | Exact match (trimmed) |
| **RMSE** | `$53.0598` (`$53.06`) | `$191.9385` (`$191.94`) | Exact match (trimmed) |

Residual plots (`actual_vs_predicted.png`, `residuals_vs_predicted.png`, `residual_distribution.png`) visibly confirm heteroscedasticity and systematic under-prediction of higher-priced listings (`$251+` tier MAE `$128.22` vs `$1–$75` tier MAE `$26.08`).

---

## 8. Backend Audit

- **Startup & Loading:** `lifespan` in `backend/app/main.py#L42-L47` loads `airbnb_price_pipeline.joblib` and `model_metadata.json` once into `app.state.predictor`. No model retraining occurs per request.
- **Validation & Inference:** `PredictionRequest` (`backend/app/schemas.py#L12-L41`) validates NYC coordinate bounds, integer constraints, and literal enum values (`Borough`, `RoomType`). `PricePredictorService.predict` checks out-of-distribution `minimum_nights > 30`, `number_of_reviews == 0` with `reviews_per_month > 0`, and floors negative raw outputs at `0.00` while returning `raw_prediction_usd` and warnings transparently.
- **Live Vercel API Checks (`https://airbnb-price-predictor-nyc27.vercel.app`):**
  - `GET /api/health` → HTTP `200`, `{"status":"ok","model_loaded":true,"metadata_loaded":true,"algorithm":"LinearRegression"}`
  - `GET /api/model-info` → HTTP `200`, exact metrics (`r2: 0.4654`, `mae: 38.5971`, `mse: 2815.3412`, `rmse: 53.0598`)
  - `POST /api/predict` (Manhattan Entire home/apt, lat `40.758`, lon `-73.9855`) → HTTP `200`, `estimated_price_usd: 196.81`
  - Invalid `POST /api/predict` (`{"neighbourhood_group":"Invalid"}`) → HTTP `422`

---

## 9. Frontend Audit

- **Build & Type Check:** `npm.cmd run build` (`tsc --noEmit && vite build`) passed cleanly in `1.34s` (`dist/index.html 0.82 kB`, `index.css 25.45 kB`, `index.js 277.19 kB`).
- **Live Browser QA (`https://airbnb-price-predictor-nyc27.vercel.app/`):**
  - All 4 views (`Dashboard`, `Price Prediction`, `Model Insights`, `About Project`) render cleanly with `0` console errors.
  - All metrics on Dashboard & Model Insights match live `/api/model-info` (`0.4654`, `$38.60`, `$53.06`, `48,895` records).
  - Live `Price Prediction` click returned `$194.81` via `POST /api/predict` (HTTP `200`) with historical 2019 disclaimer.
  - All `8` PNG charts returned HTTP `200` with zero broken images.
  - **Observed issues:** Missing `<link rel="icon">` (`GET /favicon.ico` returns HTTP `404`), literal backticks in `InsightsView.tsx#L142`, tablet-stacked copy `"on the left"` in `PredictView.tsx#L368`, and unlabeled mobile status dot in `App.tsx#L106`.

---

## 10. Security Findings

- **Secrets / Credentials Scan:** `Select-String` across all Python, TypeScript, and config files returned `0` hardcoded secrets, API keys, or tokens. Git history shows no committed `.env` or CSV dataset.
- **Dependency Vulnerabilities:** `npm audit` reported `0 vulnerabilities`; `pip check` reported `No broken requirements found.` (`pip-audit` is not installed in `.venv`, so Python CVE scanning was not automated).
- **CORS & Input Validation:** `CORSMiddleware` restricts `allow_origins` via `ALLOWED_ORIGINS` (defaults to local Vite ports; `allow_credentials=False`). All prediction inputs are strictly bounded by Pydantic v2 field constraints.

---

## 11. Vercel Readiness

- **Status: READY & LIVE (`https://airbnb-price-predictor-nyc27.vercel.app/`)**
- `vercel.json` cleanly separates Services `app` (`root: "."`, `framework: "fastapi"`, `entrypoint: "api/index.py"`) and `frontend` (`root: "frontend"`, `framework: "vite"`), with `/api/(.*)` and `/api` routed to `app` and `/(.*)` routed to `frontend`.
- `.python-version` (`3.14`) and `pyproject.toml` lean runtime dependencies kept the compressed/stripped serverless Python bundle at `265.74 MB` (below Vercel's `500 MB` limit).
- **Gap:** `/docs` and `/openapi.json` are not routed in `vercel.json`, so visiting `/docs` on Vercel serves the React SPA instead of FastAPI Swagger UI.

---

## 12. Render Readiness

- **Status: FAIL (Not Configured)**
- `render.yaml` and `backend/requirements.txt` were intentionally deleted during the migration to single-project Vercel Services. While `uvicorn backend.app.main:app` runs cleanly locally, deploying to Render currently requires recreating a `render.yaml` blueprint and/or configuring Render's build/start commands and `ALLOWED_ORIGINS` manually (and ensuring Render installs from `requirements.txt` or `pyproject.toml`).

---

## 13. Automated Test Results

- **`pytest -v`:** `16 passed, 1 warning in 1.62s` (`7` API tests in `tests/test_api.py`, `9` ML pipeline tests in `tests/test_ml_pipeline.py`).
- **Missing Test Coverage:**
  - `src/eda.py`: `0` unit tests.
  - `src/train.py::run_training_pipeline`: `0` end-to-end training integration tests.
  - `backend/app/main.py`: CORS middleware headers and `500` exception handler are untested in `tests/test_api.py`.
  - `frontend/`: `0` automated Vitest/React Testing Library tests.

---

## 14. Performance Observations

- Serialized model artifact (`airbnb_price_pipeline.joblib`) is `4,699` bytes and loads once at startup (`PricePredictorService.load()`), avoiding per-request I/O or retraining.
- Serverless Python dependency footprint (`pandas` + `numpy` + `scipy` + `scikit-learn`) totals `265.74 MB` on Vercel (`322.35 MB` locally before Vercel bytecode/dependency optimization), which introduces a heavier cold-start cost relative to pure-NumPy inference if serverless instances scale to zero, though inference once warm is sub-millisecond.
- Frontend bundle is lightweight (`277.19 kB` JS, `82.65 kB` gzipped; `25.45 kB` CSS).

---

## 15. Outstanding Issues (Prioritized)

| # | Severity | File & Line | Symbol / Component | Exact Problem | Evidence | Recommended Correction |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | **HIGH** | Repository root (deleted files) | Render Deployment (`render.yaml`, `backend/requirements.txt`) | Render deployment files were removed during Vercel Services migration; Render readiness check fails if dual-host deployment is still required. | Absent from `git ls-files` and root directory. | If Render support is still desired, restore `render.yaml` and a lean `backend/requirements.txt` alongside `vercel.json`. |
| 2 | **MEDIUM** | [src/train.py](file:///d:/Unlox_Machine_Learning/Airbnb-Price-Predictor/src/train.py#L83-L97), [reports/model_evaluation.md](file:///d:/Unlox_Machine_Learning/Airbnb-Price-Predictor/reports/model_evaluation.md) | `run_training_pipeline` | Evaluation metrics (`R² = 0.4654`) are reported only on the trimmed test set (`9,164` rows); untrimmed test performance (`R² = 0.0798`, `RMSE = $191.94` across `9,777` rows) is omitted. | Independent Python run against `te_b` vs `te_a`. | Compute and report both trimmed-domain and full-untrimmed test metrics side-by-side in `model_metadata.json` and `reports/model_evaluation.md`. |
| 3 | **MEDIUM** | [src/eda.py](file:///d:/Unlox_Machine_Learning/Airbnb-Price-Predictor/src/eda.py), [notebooks/01_exploratory_data_analysis.ipynb](file:///d:/Unlox_Machine_Learning/Airbnb-Price-Predictor/notebooks/01_exploratory_data_analysis.ipynb) | `generate_eda_visualizations` / inline notebook helpers | `01_exploratory_data_analysis.ipynb` duplicates helper functions instead of importing `src/eda.py`, and `src/eda.py` only generates 6 of 9 EDA PNGs. | Side-by-side inspection of `src/eda.py#L31-L242` and notebook cells. | Refactor `01_exploratory_data_analysis.ipynb` to import helpers from `src/eda.py` and add unit tests for `src/eda.py`. |
| 4 | **MEDIUM** | [tests/](file:///d:/Unlox_Machine_Learning/Airbnb-Price-Predictor/tests/test_api.py), [frontend/](file:///d:/Unlox_Machine_Learning/Airbnb-Price-Predictor/frontend/package.json) | Test Suite | No automated tests for `src/eda.py`, `src/train.py::run_training_pipeline`, CORS headers, or React frontend components. | `pytest -v` collects 16 tests; `frontend/package.json` has no `test` script. | Add pipeline training test (with `tmp_path` synthetic CSV), `src/eda.py` tests, CORS tests, and Vitest component tests. |
| 5 | **LOW** | [frontend/index.html](file:///d:/Unlox_Machine_Learning/Airbnb-Price-Predictor/frontend/index.html#L1-L18) | `<head>` | No `<link rel="icon">` defined; browsers request `/favicon.ico` and receive HTTP `404` on Vercel. | Live QA browser check observed `GET /favicon.ico -> 404`. | Add an SVG favicon in `frontend/public/favicon.svg` and reference it in `frontend/index.html`. |
| 6 | **LOW** | [vercel.json](file:///d:/Unlox_Machine_Learning/Airbnb-Price-Predictor/vercel.json#L14-L32), [backend/app/main.py](file:///d:/Unlox_Machine_Learning/Airbnb-Price-Predictor/backend/app/main.py#L51-L60) | Rewrites / FastAPI docs | `/docs` and `/openapi.json` are not rewritten to service `app` on Vercel, so Swagger UI falls through to the frontend SPA. | `vercel.json` only rewrites `/api` and `/api/(.*)` to `app`. | Mount `docs_url="/api/docs"`, `openapi_url="/api/openapi.json"` or add explicit `/docs` rewrite if Swagger is desired in production. |
| 7 | **LOW** | [frontend/src/components/InsightsView.tsx](file:///d:/Unlox_Machine_Learning/Airbnb-Price-Predictor/frontend/src/components/InsightsView.tsx#L141-L143) | `InsightsView` | Literal markdown backticks render verbatim around `` (`latitude`, `longitude`) `` in JSX text. | Verified in `InsightsView.tsx#L142` and live Vercel screenshot. | Replace backticks with `<code>` tags or plain text. |
| 8 | **LOW** | [frontend/src/components/PredictView.tsx](file:///d:/Unlox_Machine_Learning/Airbnb-Price-Predictor/frontend/src/components/PredictView.tsx#L135-L137), [L368](file:///d:/Unlox_Machine_Learning/Airbnb-Price-Predictor/frontend/src/components/PredictView.tsx#L367-L369), [frontend/src/App.tsx](file:///d:/Unlox_Machine_Learning/Airbnb-Price-Predictor/frontend/src/App.tsx#L106) | `PredictView`, `App` | Empty-state copy says `"on the left"` when stacked vertically on mobile/tablet; mobile status dot has no text label; `PredictView` numeric inputs coerce empty field immediately to `0`. | Code inspection and `862x818` live viewport audit. | Update copy to `"in the form"`, add `whitespace-nowrap` to `POST /api/predict` badge, add `sr-only` / visible label on mobile status indicator. |
| 9 | **LOW** | [pyproject.toml](file:///d:/Unlox_Machine_Learning/Airbnb-Price-Predictor/pyproject.toml#L13) | `[project].dependencies` | `uvicorn` is bundled into Vercel serverless function despite Vercel running ASGI directly. | `pyproject.toml#L13` | Move `uvicorn` to `[project.optional-dependencies]` (`dev` / `local`) if only needed locally. |
| 10 | **INFO** | [docs/](file:///d:/Unlox_Machine_Learning/Airbnb-Price-Predictor/docs) | Repository directory | `docs/` directory is empty; all docs reside in `README.md` and `reports/`. | `Get-ChildItem docs` returned empty. | Either add architecture/API docs under `docs/` or remove empty directory if unneeded. |

---

## Final Scorecard

| Dimension | Score (/100) | Rationale |
| --- | :---: | --- |
| **Academic Assignment Compliance** | **96 / 100** | All 7 stages and 23 checklist items implemented accurately (`LinearRegression`, `drop='first'`, 95th percentile trimming, 80/20 split, residuals, stakeholder summary); minor deduction for omitting untrimmed test baseline in reports. |
| **ML Methodology Correctness** | **88 / 100** | Leak-free split before outlier bounds and encoders, identical pipeline for training/inference; `-12` for evaluating primary metrics only on trimmed test subset (`R² = 0.4654` vs untrimmed `0.0798`) without surfacing both. |
| **Python Code Quality** | **86 / 100** | Clean typing, docstrings, modular `src/` + `backend/`, zero `pip check` issues; `-14` for duplicated EDA logic between `src/eda.py` and `01_exploratory_data_analysis.ipynb` and unused `uvicorn` in serverless deps. |
| **Backend Reliability** | **91 / 100** | Startup-only loading, Pydantic v2 bounds, transparent extrapolation/negative-output warnings, `503` degraded handling, live Vercel `/api/*` verified; minor deduction for `/docs` unreachable on Vercel rewrite and untested `500`/CORS paths. |
| **Frontend Quality** | **87 / 100** | Zero console errors, real backend data, responsive layout, clean states, passing TS strict build; deducted for missing favicon (`404`), literal backticks in `InsightsView.tsx`, mobile copy/dot polish, and lack of URL routing. |
| **Security** | **90 / 100** | Zero hardcoded secrets, `0` npm audit vulnerabilities, raw CSV excluded from Git & history, env-based CORS; `-10` because Python CVE audit (`pip-audit`) was not available/run in `.venv`. |
| **Test Coverage** | **76 / 100** | All `16/16` backend/ML tests pass cleanly without raw CSV; deducted for `0` tests covering `src/eda.py`, `src/train.py`, CORS middleware, and `0` frontend unit tests. |
| **Deployment Readiness** | **82 / 100** | Vercel Services deployment is live and verified (`95+`), **but** Render readiness fails (`render.yaml` and `backend/requirements.txt` removed), pulling the combined deployment score down. |
| **Documentation** | **91 / 100** | Thorough `README.md`, `dataset_inspection.md`, `model_evaluation.md`, `project_summary.md`, and well-commented notebooks; minor deduction for empty `docs/` folder and omitting untrimmed test metrics. |
