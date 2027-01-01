"""Reusable Exploratory Data Analysis (EDA) helpers for AB_NYC_2019.csv."""

from __future__ import annotations

from pathlib import Path
from typing import Sequence

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns

PROJECT_ROOT = Path(__file__).resolve().parent.parent
EDA_VIZ_DIR = PROJECT_ROOT / "visualizations" / "eda"

NUMERICAL_ANALYSIS_COLUMNS: tuple[str, ...] = (
    "price",
    "minimum_nights",
    "number_of_reviews",
    "reviews_per_month",
    "calculated_host_listings_count",
    "availability_365",
    "latitude",
    "longitude",
)

CATEGORICAL_ANALYSIS_COLUMNS: tuple[str, ...] = (
    "neighbourhood_group",
    "neighbourhood",
    "room_type",
)


def summarize_missing_values(df: pd.DataFrame) -> pd.DataFrame:
    """Return missing count, missing percentage, and non-missing count per column."""
    total_rows = len(df)
    missing_count = df.isna().sum()
    missing_pct = (missing_count / total_rows * 100).round(2) if total_rows > 0 else 0.0
    non_missing_count = total_rows - missing_count

    return pd.DataFrame(
        {
            "missing_count": missing_count,
            "missing_percentage": missing_pct,
            "non_missing_count": non_missing_count,
        }
    ).sort_values(by=["missing_percentage", "missing_count"], ascending=False)


def summarize_numerical_features(
    df: pd.DataFrame,
    columns: Sequence[str] = NUMERICAL_ANALYSIS_COLUMNS,
) -> pd.DataFrame:
    """Compute descriptive statistics and skewness for selected numerical columns."""
    available = [col for col in columns if col in df.columns]
    return df[available].agg(["count", "mean", "median", "std", "min", "max", "skew"]).T.round(4)


def summarize_categorical_feature(
    df: pd.DataFrame,
    column: str,
    top_n: int | None = None,
) -> pd.DataFrame:
    """Return frequency counts and percentage distribution for a categorical feature."""
    counts = df[column].value_counts(dropna=False)
    percentages = (df[column].value_counts(normalize=True, dropna=False) * 100).round(2)
    table = pd.DataFrame({"count": counts, "percentage": percentages})
    return table.head(top_n) if top_n is not None else table


def compute_correlation_matrix(
    df: pd.DataFrame,
    columns: Sequence[str] = NUMERICAL_ANALYSIS_COLUMNS,
    method: str = "pearson",
) -> pd.DataFrame:
    """Return correlation matrix for numerical analysis features."""
    available = [col for col in columns if col in df.columns]
    return df[available].corr(method=method)


def generate_eda_visualizations(
    df: pd.DataFrame,
    output_dir: str | Path = EDA_VIZ_DIR,
) -> list[Path]:
    """Generate and save core read-only EDA visualizations as high-resolution PNG files."""
    out_dir = Path(output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    sns.set_theme(style="whitegrid", context="notebook")
    saved_paths: list[Path] = []

    def _save(fig: plt.Figure, filename: str) -> None:
        path = out_dir / filename
        fig.savefig(path, dpi=300, bbox_inches="tight")
        plt.close(fig)
        saved_paths.append(path)

    # 1. Missing values summary
    missing_summary = summarize_missing_values(df)
    missing_nonzero = missing_summary[missing_summary["missing_count"] > 0]
    if not missing_nonzero.empty:
        fig, axes = plt.subplots(1, 2, figsize=(13, 4.8))
        sns.barplot(
            x=missing_nonzero["missing_percentage"],
            y=missing_nonzero.index,
            hue=missing_nonzero.index,
            palette="Reds_r",
            legend=False,
            ax=axes[0],
        )
        axes[0].set_title("Missing Value Percentage (Affected Columns)")
        axes[0].set_xlabel("Missing Percentage (%)")
        axes[0].set_ylabel("Column")
        for i, (pct, cnt) in enumerate(
            zip(missing_nonzero["missing_percentage"], missing_nonzero["missing_count"])
        ):
            axes[0].text(pct + 0.3, i, f"{pct:.2f}% ({cnt:,})", va="center", fontsize=9)
        axes[0].set_xlim(0, missing_nonzero["missing_percentage"].max() + 6)

        completeness = (100 - missing_summary["missing_percentage"]).sort_values()
        sns.barplot(x=completeness.values, y=completeness.index, color="#2b6cb0", ax=axes[1])
        axes[1].set_title("Data Completeness Across All Columns")
        axes[1].set_xlabel("Non-Missing Percentage (%)")
        axes[1].set_ylabel("")
        axes[1].set_xlim(0, 105)
        fig.suptitle("NYC Airbnb Dataset — Missing-Value Profile", fontsize=13, fontweight="bold", y=1.02)
        plt.tight_layout()
        _save(fig, "missing_values_summary.png")

    # 2. Numerical distributions
    fig, axes = plt.subplots(4, 2, figsize=(14, 16))
    for ax, col in zip(axes.flatten(), NUMERICAL_ANALYSIS_COLUMNS):
        series = df[col].dropna()
        sns.histplot(series, bins=40, kde=False, color="#2c7fb8", edgecolor="white", ax=ax)
        ax.axvline(series.mean(), color="#d95f02", linestyle="--", linewidth=1.4, label=f"Mean: {series.mean():.2f}")
        ax.axvline(series.median(), color="#1b9e77", linestyle="-", linewidth=1.4, label=f"Median: {series.median():.2f}")
        ax.set_title(f"{col} (Skewness: {series.skew():.2f})", fontsize=11, fontweight="bold")
        ax.set_xlabel(col)
        ax.set_ylabel("Count")
        ax.legend(fontsize=8)
    fig.suptitle("Distributions of Numerical Features (Full Range)", fontsize=14, fontweight="bold", y=1.01)
    plt.tight_layout()
    _save(fig, "numerical_distributions.png")

    # 3. Price and minimum nights focus
    fig, axes = plt.subplots(2, 2, figsize=(13, 9))
    sns.histplot(df.loc[df["price"] <= 600, "price"], bins=50, kde=True, color="#1f77b4", ax=axes[0, 0])
    axes[0, 0].set_title("Price Distribution (Zoomed: 0 to 600 USD)")
    axes[0, 0].set_xlabel("Price (USD)")
    axes[0, 0].set_ylabel("Count")

    sns.histplot(np.log1p(df["price"].clip(lower=0)), bins=45, kde=True, color="#2ca02c", ax=axes[0, 1])
    axes[0, 1].set_title("Log-Transformed Price Distribution: log(1 + price)")
    axes[0, 1].set_xlabel("log(1 + price)")
    axes[0, 1].set_ylabel("Count")

    sns.histplot(df.loc[df["minimum_nights"] <= 45, "minimum_nights"], bins=45, color="#ff7f0e", ax=axes[1, 0])
    axes[1, 0].set_title("Minimum Nights Distribution (Zoomed: 1 to 45 Nights)")
    axes[1, 0].set_xlabel("Minimum Nights")
    axes[1, 0].set_ylabel("Count")

    sns.boxplot(x=df["price"], color="#d62728", ax=axes[1, 1])
    axes[1, 1].set_title("Price Boxplot (Full Range Highlighting Extreme Outliers)")
    axes[1, 1].set_xlabel("Price (USD)")
    fig.suptitle("Focused Inspection: Price and Minimum Nights Skewness & Outliers", fontsize=13, fontweight="bold", y=1.02)
    plt.tight_layout()
    _save(fig, "price_and_minimum_nights_focus.png")

    # 4. Categorical distributions
    ng_summary = summarize_categorical_feature(df, "neighbourhood_group")
    rt_summary = summarize_categorical_feature(df, "room_type")
    top_nb_summary = summarize_categorical_feature(df, "neighbourhood", top_n=15)
    ng_order = ng_summary.index.tolist()
    rt_order = rt_summary.index.tolist()

    fig, axes = plt.subplots(1, 3, figsize=(17, 5.2))
    sns.barplot(x=ng_summary.index, y=ng_summary["count"], hue=ng_summary.index, hue_order=ng_order, palette="viridis", legend=False, ax=axes[0])
    axes[0].set_title("Listings by Neighbourhood Group")
    axes[0].set_xlabel("Neighbourhood Group")
    axes[0].set_ylabel("Listing Count")
    axes[0].tick_params(axis="x", rotation=20)
    for idx, (_, row) in enumerate(ng_summary.iterrows()):
        axes[0].annotate(f"{int(row['count']):,}\n({row['percentage']:.1f}%)", (idx, row["count"]), ha="center", va="bottom", fontsize=8)
    axes[0].set_ylim(0, ng_summary["count"].max() * 1.18)

    sns.barplot(x=rt_summary.index, y=rt_summary["count"], hue=rt_summary.index, hue_order=rt_order, palette="Set2", legend=False, ax=axes[1])
    axes[1].set_title("Listings by Room Type")
    axes[1].set_xlabel("Room Type")
    axes[1].set_ylabel("Listing Count")
    axes[1].tick_params(axis="x", rotation=15)
    for idx, (_, row) in enumerate(rt_summary.iterrows()):
        axes[1].annotate(f"{int(row['count']):,}\n({row['percentage']:.1f}%)", (idx, row["count"]), ha="center", va="bottom", fontsize=8)
    axes[1].set_ylim(0, rt_summary["count"].max() * 1.18)

    sns.barplot(x=top_nb_summary["count"], y=top_nb_summary.index, hue=top_nb_summary.index, palette="crest", legend=False, ax=axes[2])
    axes[2].set_title("Top 15 Neighbourhoods")
    axes[2].set_xlabel("Listing Count")
    axes[2].set_ylabel("Neighbourhood")
    fig.suptitle("Categorical Feature Distributions", fontsize=14, fontweight="bold", y=1.03)
    plt.tight_layout()
    _save(fig, "categorical_distributions.png")

    # 5. Geographic scatter
    fig, ax = plt.subplots(figsize=(10.5, 8.5))
    sns.scatterplot(
        data=df,
        x="longitude",
        y="latitude",
        hue="neighbourhood_group",
        hue_order=ng_order,
        palette="tab10",
        alpha=0.35,
        s=12,
        linewidth=0,
        ax=ax,
    )
    ax.set_title("Geographic Distribution of NYC Airbnb Listings by Neighbourhood Group", fontsize=13, fontweight="bold")
    ax.set_xlabel("Longitude")
    ax.set_ylabel("Latitude")
    ax.legend(title="Neighbourhood Group", markerscale=2.2, frameon=True)
    plt.tight_layout()
    _save(fig, "nyc_listings_geographic_scatter.png")

    # 6. Correlation heatmap
    corr_matrix = compute_correlation_matrix(df)
    fig, ax = plt.subplots(figsize=(10, 8))
    sns.heatmap(
        corr_matrix,
        annot=True,
        fmt=".2f",
        cmap="coolwarm",
        center=0,
        vmin=-1,
        vmax=1,
        square=True,
        linewidths=0.5,
        ax=ax,
    )
    ax.set_title("Pearson Correlation Heatmap — Numerical Features", fontsize=13, fontweight="bold")
    plt.tight_layout()
    _save(fig, "numerical_correlation_heatmap.png")

    return saved_paths
