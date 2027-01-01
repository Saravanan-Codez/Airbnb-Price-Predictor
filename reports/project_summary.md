# Project Summary — Airbnb Price Predictor

**Academic Title:** Predict New York City Airbnb Prices Using Linear Regression  
**Dataset:** New York City Airbnb Open Data (`AB_NYC_2019.csv`, Kaggle — 2019 snapshot)  
**Primary Model:** Scikit-learn `LinearRegression` (with leak-free `ColumnTransformer` preprocessing)

---

## Executive Summary

The **Airbnb Price Predictor** estimates nightly listing prices in New York City using historical 2019 Airbnb listing data. Beyond serving as an interpretable college-level AIML project, the repository delivers a complete, tested, deployment-ready full-stack web application consisting of a **FastAPI backend** and a **React + TypeScript + Vite + Tailwind CSS frontend**.

---

## Data & Modeling Highlights

- **Original Dataset:** `48,895` listings across `16` columns (`0` exact duplicates; raw CSV untouched).
- **Data Cleaning:** Dropped irrelevant identifiers/text (`id`, `name`, `host_id`, `host_name`), `last_review` (`20.56%` missing, unreviewed listings), and high-cardinality `neighbourhood` (`221` unique values). Imputed `reviews_per_month = 0.0` for all `10,052` listings with `number_of_reviews == 0`. Removed `11` invalid `price == 0` listings (`48,884` cleaned rows).
- **Leak-Free Validation & Outlier Treatment:** Split **80/20** (`random_state=42`: `39,107` train / `9,777` test) *before* learning the **95th percentile** upper bounds strictly from training data (`price <= $355.70`, `minimum_nights <= 30`). Trimming removed `2,523` train rows and `613` test rows (`36,584` train / `9,164` test retained), including all `minimum_nights >= 365` listings.
- **Encoding & Model:** Retained `9` raw inputs (`neighbourhood_group`, `room_type`, and `7` numerical features). One-Hot Encoding with `drop='first'` and `handle_unknown='ignore'` produced **`13` encoded features**, trained with ordinary least squares `LinearRegression`.

---

## Actual Held-Out Test Set Results

| Metric | Value | Plain-English Meaning |
| --- | ---: | --- |
| **R² Score** | `0.4654` | The model explains **46.54%** of the variation in nightly listing prices within the trimmed 2019 NYC test set. |
| **MAE** | `$38.60` | On average, a predicted nightly price differs from the actual historical listing price by **$38.60**. |
| **MSE** | `2,815.34` | Average squared dollar error; penalizes larger misses much more heavily than small ones. |
| **RMSE** | `$53.06` | Typical error magnitude weighted toward larger misses is **$53.06** per night. |

### Residual Accuracy by Price Tier

- **`$1–$75` (`3,047` listings):** MAE **`$26.08`**, Mean Residual `-$21.93` (slight over-prediction).
- **`$76–$150` (`3,633` listings):** MAE **`$33.89`**, Mean Residual `-$18.00`.
- **`$151–$250` (`1,913` listings):** MAE **`$40.71`**, Mean Residual `+$32.85`.
- **`$251+` (`571` listings):** MAE **`$128.22`**, Mean Residual `+$128.20` (systematic under-prediction).

---

## Business Implications & Limitations

- **Best suited as an interpretable baseline**, especially for budget and mid-range listings (`$1–$150/night`).
- **Not a live pricing engine:** Trained on a **2019 historical snapshot** (`AB_NYC_2019.csv`), not current market rates.
- **Data gaps explain remaining variance (`53.46%`):** Key price drivers—bedrooms, bathrooms, guest capacity, amenities, interior quality, seasonality, and transit access—are absent from `AB_NYC_2019.csv`.
- **Linear & outlier constraints:** Luxury listings above `$355.70/night` and stays over `30` nights fall outside the trimmed training range.

---

## Deliverables & Verification

- **Notebooks:** `notebooks/01_exploratory_data_analysis.ipynb` and `notebooks/airbnb_price_prediction.ipynb` (both executed end-to-end).
- **Modular ML Package:** `src/data_loader.py`, `src/eda.py`, `src/preprocessing.py`, `src/train.py`, `src/evaluate.py`.
- **Full-Stack App:** FastAPI backend (`backend/app/main.py` + `airbnb_price_pipeline.joblib`) and React/TypeScript frontend (`frontend/`).
- **Automated Tests:** `16/16` Pytest unit and API integration tests (including Vercel `/api/*` serverless routes) passing without requiring the raw CSV.
- **Deployment Ready:** Configured as a single-project **Vercel** deployment (`vercel.json`, `api/index.py`, `pyproject.toml`, `.python-version`) with same-origin `/api/*` routing.
