"""Model evaluation, residual diagnostics, and report generation utilities."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

PROJECT_ROOT = Path(__file__).resolve().parent.parent
EVAL_VIZ_DIR = PROJECT_ROOT / "visualizations" / "evaluation"
MODEL_EVAL_REPORT_PATH = PROJECT_ROOT / "reports" / "model_evaluation.md"
MODEL_METADATA_PATH = PROJECT_ROOT / "backend" / "app" / "artifacts" / "model_metadata.json"


def compute_regression_metrics(y_true: np.ndarray | pd.Series, y_pred: np.ndarray | pd.Series) -> dict[str, float]:
    """Calculate R², MAE, MSE, and RMSE regression evaluation metrics."""
    y_true_arr = np.asarray(y_true, dtype=float)
    y_pred_arr = np.asarray(y_pred, dtype=float)

    r2 = float(r2_score(y_true_arr, y_pred_arr))
    mae = float(mean_absolute_error(y_true_arr, y_pred_arr))
    mse = float(mean_squared_error(y_true_arr, y_pred_arr))
    rmse = float(np.sqrt(mse))

    return {
        "r2": round(r2, 4),
        "mae": round(mae, 4),
        "mse": round(mse, 4),
        "rmse": round(rmse, 4),
    }


def compute_residual_summary(y_true: np.ndarray | pd.Series, y_pred: np.ndarray | pd.Series) -> dict[str, Any]:
    """Compute residual diagnostics overall and stratified by actual price tier."""
    actual = np.asarray(y_true, dtype=float)
    predicted = np.asarray(y_pred, dtype=float)
    residuals = actual - predicted
    abs_errors = np.abs(residuals)

    # Dynamic price-tier breakdown to inspect accuracy on cheaper vs more expensive listings
    bins = [0, 75, 150, 250, float("inf")]
    labels = ["$1–$75", "$76–$150", "$151–$250", "$251+"]
    tier_series = pd.cut(actual, bins=bins, labels=labels, right=True)
    tier_df = pd.DataFrame({"tier": tier_series, "actual": actual, "predicted": predicted, "residual": residuals, "abs_error": abs_errors})

    tier_stats: list[dict[str, Any]] = []
    for label in labels:
        subset = tier_df[tier_df["tier"] == label]
        if len(subset) == 0:
            continue
        tier_stats.append(
            {
                "tier": label,
                "count": int(len(subset)),
                "mae": round(float(subset["abs_error"].mean()), 2),
                "mean_residual": round(float(subset["residual"].mean()), 2),
                "rmse": round(float(np.sqrt(np.mean(subset["residual"] ** 2))), 2),
            }
        )

    return {
        "mean_residual": round(float(np.mean(residuals)), 4),
        "std_residual": round(float(np.std(residuals)), 4),
        "median_residual": round(float(np.median(residuals)), 4),
        "min_residual": round(float(np.min(residuals)), 4),
        "max_residual": round(float(np.max(residuals)), 4),
        "negative_prediction_count": int(np.sum(predicted < 0)),
        "price_tier_breakdown": tier_stats,
    }


def generate_outlier_treatment_plots(
    train_before_df: pd.DataFrame,
    train_after_df: pd.DataFrame,
    price_upper: float,
    min_nights_upper: float,
    output_dir: str | Path = EVAL_VIZ_DIR,
) -> list[Path]:
    """Save before-and-after boxplots and histograms for price and minimum_nights."""
    out_dir = Path(output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    sns.set_theme(style="whitegrid", context="notebook")
    saved: list[Path] = []

    def _save(fig: plt.Figure, filename: str) -> None:
        path = out_dir / filename
        fig.savefig(path, dpi=300, bbox_inches="tight")
        plt.close(fig)
        saved.append(path)

    # Before treatment
    fig, axes = plt.subplots(2, 2, figsize=(13, 8.5))
    sns.boxplot(x=train_before_df["price"], color="#d95f02", ax=axes[0, 0])
    axes[0, 0].set_title(f"Price Boxplot — Before Trimming (Train, max={train_before_df['price'].max():,.0f})")
    axes[0, 0].set_xlabel("Price (USD)")

    sns.histplot(train_before_df["price"], bins=50, color="#d95f02", ax=axes[0, 1])
    axes[0, 1].axvline(price_upper, color="black", linestyle="--", label=f"95th pct: {price_upper:.0f} USD")
    axes[0, 1].set_title("Price Histogram — Before Trimming (Train)")
    axes[0, 1].set_xlabel("Price (USD)")
    axes[0, 1].legend()

    sns.boxplot(x=train_before_df["minimum_nights"], color="#7570b3", ax=axes[1, 0])
    axes[1, 0].set_title(
        f"Minimum Nights Boxplot — Before Trimming (Train, max={train_before_df['minimum_nights'].max():,.0f})"
    )
    axes[1, 0].set_xlabel("Minimum Nights")

    sns.histplot(train_before_df["minimum_nights"], bins=50, color="#7570b3", ax=axes[1, 1])
    axes[1, 1].axvline(min_nights_upper, color="black", linestyle="--", label=f"95th pct: {min_nights_upper:.0f} nights")
    axes[1, 1].set_title("Minimum Nights Histogram — Before Trimming (Train)")
    axes[1, 1].set_xlabel("Minimum Nights")
    axes[1, 1].legend()

    fig.suptitle("Outlier Analysis — Before 95th Percentile Treatment (Training Split)", fontsize=13.5, fontweight="bold", y=1.02)
    plt.tight_layout()
    _save(fig, "outliers_before_treatment.png")

    # After treatment
    fig, axes = plt.subplots(2, 2, figsize=(13, 8.5))
    sns.boxplot(x=train_after_df["price"], color="#1b9e77", ax=axes[0, 0])
    axes[0, 0].set_title(f"Price Boxplot — After Trimming (<= {price_upper:.0f} USD)")
    axes[0, 0].set_xlabel("Price (USD)")

    sns.histplot(train_after_df["price"], bins=40, kde=True, color="#1b9e77", ax=axes[0, 1])
    axes[0, 1].set_title("Price Histogram — After Trimming (Train)")
    axes[0, 1].set_xlabel("Price (USD)")

    sns.boxplot(x=train_after_df["minimum_nights"], color="#2b6cb0", ax=axes[1, 0])
    axes[1, 0].set_title(f"Minimum Nights Boxplot — After Trimming (<= {min_nights_upper:.0f} nights)")
    axes[1, 0].set_xlabel("Minimum Nights")

    sns.histplot(train_after_df["minimum_nights"], bins=30, color="#2b6cb0", ax=axes[1, 1])
    axes[1, 1].set_title("Minimum Nights Histogram — After Trimming (Train)")
    axes[1, 1].set_xlabel("Minimum Nights")

    fig.suptitle("Outlier Analysis — After 95th Percentile Treatment (Training Split)", fontsize=13.5, fontweight="bold", y=1.02)
    plt.tight_layout()
    _save(fig, "outliers_after_treatment.png")

    return saved


def generate_residual_plots(
    y_true: np.ndarray | pd.Series,
    y_pred: np.ndarray | pd.Series,
    output_dir: str | Path = EVAL_VIZ_DIR,
) -> list[Path]:
    """Generate and save Actual vs Predicted, Residuals vs Predicted, and Residual Distribution plots."""
    out_dir = Path(output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    sns.set_theme(style="whitegrid", context="notebook")

    actual = np.asarray(y_true, dtype=float)
    predicted = np.asarray(y_pred, dtype=float)
    residuals = actual - predicted
    saved: list[Path] = []

    def _save(fig: plt.Figure, filename: str) -> None:
        path = out_dir / filename
        fig.savefig(path, dpi=300, bbox_inches="tight")
        plt.close(fig)
        saved.append(path)

    # 1. Actual vs Predicted with 45-degree reference line
    fig, ax = plt.subplots(figsize=(8.5, 7))
    ax.scatter(actual, predicted, alpha=0.25, s=14, color="#2b6cb0", edgecolor="none", label="Test listings")
    min_val = min(float(actual.min()), float(predicted.min()))
    max_val = max(float(actual.max()), float(predicted.max()))
    ax.plot([min_val, max_val], [min_val, max_val], color="#dc2626", linestyle="--", linewidth=2, label="Perfect Prediction (y = x)")
    ax.set_title("Actual vs. Predicted Listing Price (Test Set)", fontsize=13, fontweight="bold")
    ax.set_xlabel("Actual Price (USD)")
    ax.set_ylabel("Predicted Price (USD)")
    ax.legend()
    plt.tight_layout()
    _save(fig, "actual_vs_predicted.png")

    # 2. Residuals vs Predicted Values
    fig, ax = plt.subplots(figsize=(9, 6))
    ax.scatter(predicted, residuals, alpha=0.25, s=14, color="#0f766e", edgecolor="none")
    ax.axhline(0, color="#dc2626", linestyle="--", linewidth=2, label="Zero Residual")
    ax.set_title("Residuals vs. Predicted Values (Test Set)", fontsize=13, fontweight="bold")
    ax.set_xlabel("Predicted Price (USD)")
    ax.set_ylabel("Residual: Actual - Predicted (USD)")
    ax.legend()
    plt.tight_layout()
    _save(fig, "residuals_vs_predicted.png")

    # 3. Residual distribution histogram
    fig, ax = plt.subplots(figsize=(9, 5.5))
    sns.histplot(residuals, bins=50, kde=True, color="#6d28d9", ax=ax)
    ax.axvline(0, color="#dc2626", linestyle="--", linewidth=1.8, label="Zero Error")
    ax.axvline(float(np.mean(residuals)), color="#f59e0b", linestyle="-", linewidth=1.6, label=f"Mean: {np.mean(residuals):.2f} USD")
    ax.set_title("Distribution of Prediction Residuals (Test Set)", fontsize=13, fontweight="bold")
    ax.set_xlabel("Residual: Actual - Predicted (USD)")
    ax.set_ylabel("Frequency")
    ax.legend()
    plt.tight_layout()
    _save(fig, "residual_distribution.png")

    return saved


def save_model_metadata(
    metadata: dict[str, Any],
    output_path: str | Path = MODEL_METADATA_PATH,
) -> Path:
    """Persist machine-readable model metadata JSON for the FastAPI backend."""
    out_path = Path(output_path)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    return out_path


def write_evaluation_report(
    metadata: dict[str, Any],
    output_path: str | Path = MODEL_EVAL_REPORT_PATH,
) -> Path:
    """Write a comprehensive human-readable evaluation report in Markdown."""
    metrics = metadata["metrics"]
    dataset = metadata["dataset"]
    outliers = metadata["outlier_treatment"]
    residuals = metadata["residuals"]
    coefs = metadata["coefficients"]

    tier_rows = "\n".join(
        f"| {row['tier']} | {row['count']:,} | \\${row['mae']:.2f} | {'-' if row['mean_residual'] < 0 else ''}\\${abs(row['mean_residual']):.2f} | \\${row['rmse']:.2f} |"
        for row in residuals["price_tier_breakdown"]
    )
    coef_rows = "\n".join(
        f"| `{name}` | {value:,.4f} |"
        for name, value in coefs.items()
    )

    lines = [
        "# Model Evaluation Report — Airbnb Price Predictor",
        "",
        "## Model Summary",
        f"- **Algorithm:** {metadata['algorithm']} (`scikit-learn`)",
        f"- **Target Variable:** `{metadata['target']}` (USD per night, historical 2019 NYC Airbnb snapshot)",
        f"- **Train/Test Split:** {int((1 - dataset['test_size']) * 100)}/{int(dataset['test_size'] * 100)} (`random_state={dataset['random_state']}`)",
        f"- **Final Encoded Feature Count:** {len(metadata['encoded_feature_names'])}",
        f"- **Intercept:** {metadata['intercept']:,.4f}",
        "",
        "## Dataset & Outlier Treatment Summary",
        f"- **Raw Dataset Rows:** {dataset['raw_rows']:,} ({dataset['raw_columns']} columns)",
        f"- **Cleaned Rows (after removing `price <= 0`):** {dataset['cleaned_rows']:,}",
        f"- **Initial Train / Test Split:** {dataset['train_rows_before_trim']:,} / {dataset['test_rows_before_trim']:,}",
        f"- **Training-Derived 95th Percentile Thresholds:** `price <= {outliers['thresholds']['price_upper']:.2f} USD`, `minimum_nights <= {outliers['thresholds']['minimum_nights_upper']:.0f}`",
        f"- **Train Rows Removed (Outliers):** {outliers['train']['rows_removed']:,} (`minimum_nights >= 365`: {outliers['train']['minimum_nights_ge_365_count']:,})",
        f"- **Test Rows Removed (Same Training Thresholds):** {outliers['test']['rows_removed']:,} (`minimum_nights >= 365`: {outliers['test']['minimum_nights_ge_365_count']:,})",
        f"- **Final Train / Test Rows:** {dataset['train_rows_after_trim']:,} / {dataset['test_rows_after_trim']:,}",
        "",
        "## Evaluation Metrics (Held-Out Test Set)",
        "| Metric | Value | Plain-Language Explanation |",
        "| --- | ---: | --- |",
        f"| **R² Score** | `{metrics['r2']:.4f}` | Explains **{metrics['r2'] * 100:.2f}%** of the variance in nightly listing prices within the trimmed test set. |",
        f"| **MAE** | `${metrics['mae']:.2f}` | On average, predictions differ from the actual nightly price by **\\${metrics['mae']:.2f}**. |",
        f"| **MSE** | `{metrics['mse']:,.2f}` | Average squared dollar error; penalizes large misses more heavily than small ones. |",
        f"| **RMSE** | `${metrics['rmse']:.2f}` | Square root of MSE — typical error magnitude in dollars (**\\${metrics['rmse']:.2f}**), sensitive to larger errors. |",
        "",
        "## Residual Diagnostics",
        f"- **Mean Residual (Actual - Predicted):** {'-' if residuals['mean_residual'] < 0 else ''}\\${abs(residuals['mean_residual']):.2f}",
        f"- **Residual Std. Dev.:** \\${residuals['std_residual']:.2f}",
        f"- **Median Residual:** {'-' if residuals['median_residual'] < 0 else ''}\\${abs(residuals['median_residual']):.2f}",
        f"- **Negative Predicted Values:** {residuals['negative_prediction_count']:,}",
        "",
        "### Error Breakdown by Actual Price Tier",
        "| Actual Price Tier | Test Listings | MAE | Mean Residual (Actual - Pred) | RMSE |",
        "| --- | ---: | ---: | ---: | ---: |",
        tier_rows,
        "",
        "## Fitted Linear Regression Coefficients",
        "| Encoded Feature | Coefficient (USD) |",
        "| --- | ---: |",
        coef_rows,
        "",
        "## Key Limitations",
        "- **Historical 2019 Data:** Predictions reflect NYC Airbnb pricing patterns from 2019 (`AB_NYC_2019.csv`), not live current-day market prices.",
        "- **Trimmed Range Scope:** Model was trained and evaluated after trimming above the training 95th percentile (`price` and `minimum_nights`); luxury listings above that threshold fall outside the training regime.",
        "- **Linear Assumptions:** Linear Regression cannot naturally capture nonlinear spatial hotspots, neighborhood micro-markets, or interactions (e.g., room type x borough).",
        "- **Unobserved Factors:** Important real-world drivers such as bedroom/bathroom count, capacity, amenities, interior quality, seasonality, and proximity to transit are absent from `AB_NYC_2019.csv`.",
        "",
    ]

    out_path = Path(output_path)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text("\n".join(lines), encoding="utf-8")
    return out_path
