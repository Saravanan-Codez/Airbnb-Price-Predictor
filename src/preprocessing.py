"""Reusable data cleaning, outlier treatment, and feature-encoding utilities.

All transformations operate on copies of input DataFrames and never modify the
original raw dataset stored under ``data/raw/AB_NYC_2019.csv``.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder

PROJECT_ROOT = Path(__file__).resolve().parent.parent
PROCESSED_DATA_DIR = PROJECT_ROOT / "data" / "processed"

TARGET_COLUMN = "price"

IRRELEVANT_IDENTIFIER_COLUMNS: tuple[str, ...] = (
    "id",
    "name",
    "host_id",
    "host_name",
)

DROPPED_DATE_COLUMNS: tuple[str, ...] = ("last_review",)
HIGH_CARDINALITY_COLUMNS: tuple[str, ...] = ("neighbourhood",)

CATEGORICAL_FEATURES: tuple[str, ...] = (
    "neighbourhood_group",
    "room_type",
)

NUMERICAL_FEATURES: tuple[str, ...] = (
    "latitude",
    "longitude",
    "minimum_nights",
    "number_of_reviews",
    "reviews_per_month",
    "calculated_host_listings_count",
    "availability_365",
)

MODEL_INPUT_FEATURES: tuple[str, ...] = CATEGORICAL_FEATURES + NUMERICAL_FEATURES

DEFAULT_TEST_SIZE = 0.2
DEFAULT_RANDOM_STATE = 42
DEFAULT_OUTLIER_PERCENTILE = 0.95

URL_PATTERN = r"https?://|www\."


@dataclass(frozen=True)
class OutlierThresholds:
    """Upper-bound trimming thresholds learned strictly from training data."""

    percentile: float
    price_upper: float
    minimum_nights_upper: float

    def to_dict(self) -> dict[str, float]:
        return asdict(self)


def audit_url_fields(df: pd.DataFrame) -> dict[str, int]:
    """Count URL-like patterns across text columns before dropping them."""
    counts: dict[str, int] = {}
    for col in ("name", "host_name", "neighbourhood_group", "neighbourhood", "room_type"):
        if col in df.columns:
            counts[col] = int(
                df[col].dropna().astype(str).str.contains(URL_PATTERN, case=False, regex=True).sum()
            )
    return counts


def clean_dataset(raw_df: pd.DataFrame) -> tuple[pd.DataFrame, dict[str, Any]]:
    """Clean raw AB_NYC_2019 data without modifying the caller's DataFrame.

    Cleaning steps:
    1. Copy the raw DataFrame to keep original data immutable.
    2. Audit URL-like strings inside text fields.
    3. Remove irrelevant identifier/text columns (``id``, ``name``, ``host_id``, ``host_name``).
    4. Drop ``last_review`` (20.56% missing for listings with zero reviews; snapshot date).
    5. Drop high-cardinality ``neighbourhood`` (221 levels), retaining ``neighbourhood_group``.
    6. Fill ``reviews_per_month`` with ``0.0`` when ``number_of_reviews == 0`` (and verify no
       remaining missing values in ``reviews_per_month`` for reviewed listings).
    7. Remove invalid target rows where ``price <= 0``.
    8. Drop any remaining rows with missing target or missing core features.

    Returns:
        Tuple of ``(cleaned_dataframe, cleaning_report_dict)``.
    """
    df = raw_df.copy()
    initial_rows = len(df)
    initial_cols = df.shape[1]

    url_counts = audit_url_fields(df)

    # Track missing counts prior to cleaning
    missing_before = {col: int(cnt) for col, cnt in df.isna().sum().items() if cnt > 0}
    reviews_zero_missing_rpm = int(
        ((df["number_of_reviews"] == 0) & df["reviews_per_month"].isna()).sum()
    ) if {"number_of_reviews", "reviews_per_month"}.issubset(df.columns) else 0
    reviews_pos_missing_rpm = int(
        ((df["number_of_reviews"] > 0) & df["reviews_per_month"].isna()).sum()
    ) if {"number_of_reviews", "reviews_per_month"}.issubset(df.columns) else 0

    # 1. Remove irrelevant identifiers, text metadata, last_review, and high-cardinality neighbourhood
    columns_to_drop = [
        col
        for col in (*IRRELEVANT_IDENTIFIER_COLUMNS, *DROPPED_DATE_COLUMNS, *HIGH_CARDINALITY_COLUMNS)
        if col in df.columns
    ]
    df = df.drop(columns=columns_to_drop)

    # 2. Fill reviews_per_month = 0.0 when number_of_reviews == 0
    if "reviews_per_month" in df.columns and "number_of_reviews" in df.columns:
        no_review_mask = df["number_of_reviews"] == 0
        df.loc[no_review_mask, "reviews_per_month"] = df.loc[
            no_review_mask, "reviews_per_month"
        ].fillna(0.0)

    # 3. Remove invalid target prices (<= 0)
    invalid_price_count = int((df[TARGET_COLUMN] <= 0).sum())
    df = df[df[TARGET_COLUMN] > 0].copy()

    # 4. Handle any remaining missing values in retained columns
    rows_before_dropna = len(df)
    remaining_missing_before_drop = int(df.isna().sum().sum())
    if remaining_missing_before_drop > 0:
        df = df.dropna().copy()
    rows_dropped_remaining_na = rows_before_dropna - len(df)

    # Ensure clean index
    df = df.reset_index(drop=True)

    report: dict[str, Any] = {
        "initial_rows": initial_rows,
        "initial_columns": initial_cols,
        "url_pattern_counts": url_counts,
        "missing_before_cleaning": missing_before,
        "reviews_per_month_imputed_zero": reviews_zero_missing_rpm,
        "reviews_per_month_missing_with_reviews": reviews_pos_missing_rpm,
        "dropped_columns": columns_to_drop,
        "invalid_price_rows_removed": invalid_price_count,
        "remaining_na_rows_removed": rows_dropped_remaining_na,
        "cleaned_rows": len(df),
        "cleaned_columns": df.shape[1],
        "retained_columns": list(df.columns),
        "missing_after_cleaning": int(df.isna().sum().sum()),
    }
    return df, report


def split_features_and_target(df: pd.DataFrame) -> tuple[pd.DataFrame, pd.Series]:
    """Separate the DataFrame into model input features ``X`` and target ``y`` (price)."""
    missing_cols = [col for col in (*MODEL_INPUT_FEATURES, TARGET_COLUMN) if col not in df.columns]
    if missing_cols:
        raise ValueError(f"Missing required modeling columns: {', '.join(missing_cols)}")

    X = df[list(MODEL_INPUT_FEATURES)].copy()
    y = df[TARGET_COLUMN].astype(float).copy()
    return X, y


def train_test_split_dataset(
    cleaned_df: pd.DataFrame,
    test_size: float = DEFAULT_TEST_SIZE,
    random_state: int = DEFAULT_RANDOM_STATE,
) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Split the cleaned DataFrame into 80/20 train and test DataFrames prior to fitting thresholds."""
    train_df, test_df = train_test_split(
        cleaned_df,
        test_size=test_size,
        random_state=random_state,
    )
    return train_df.reset_index(drop=True), test_df.reset_index(drop=True)


def fit_outlier_thresholds(
    train_df: pd.DataFrame,
    percentile: float = DEFAULT_OUTLIER_PERCENTILE,
) -> OutlierThresholds:
    """Calculate upper-bound percentile thresholds strictly from the training split."""
    if not (0.5 < percentile < 1.0):
        raise ValueError("percentile must be strictly between 0.5 and 1.0.")

    price_upper = float(train_df[TARGET_COLUMN].quantile(percentile))
    minimum_nights_upper = float(train_df["minimum_nights"].quantile(percentile))
    return OutlierThresholds(
        percentile=percentile,
        price_upper=price_upper,
        minimum_nights_upper=minimum_nights_upper,
    )


def apply_outlier_trimming(
    df: pd.DataFrame,
    thresholds: OutlierThresholds,
) -> tuple[pd.DataFrame, dict[str, int]]:
    """Trim extreme ``price`` and ``minimum_nights`` observations using pre-fitted thresholds."""
    working = df.copy()
    initial_rows = len(working)

    price_outlier_mask = working[TARGET_COLUMN] > thresholds.price_upper
    min_nights_outlier_mask = working["minimum_nights"] > thresholds.minimum_nights_upper
    min_nights_ge_365_mask = working["minimum_nights"] >= 365
    both_mask = price_outlier_mask & min_nights_outlier_mask

    trimmed = working[~(price_outlier_mask | min_nights_outlier_mask)].reset_index(drop=True)
    removed_rows = initial_rows - len(trimmed)

    summary = {
        "rows_before": initial_rows,
        "rows_after": len(trimmed),
        "rows_removed": removed_rows,
        "price_outliers_count": int(price_outlier_mask.sum()),
        "minimum_nights_outliers_count": int(min_nights_outlier_mask.sum()),
        "minimum_nights_ge_365_count": int(min_nights_ge_365_mask.sum()),
        "both_outliers_overlap_count": int(both_mask.sum()),
    }
    return trimmed, summary


def build_preprocessor() -> ColumnTransformer:
    """Build a Scikit-learn ColumnTransformer for categorical OHE and numeric imputation.

    - Categorical columns (``neighbourhood_group``, ``room_type``): most-frequent imputation +
      One-Hot Encoding with ``drop='first'`` (avoids dummy variable trap) and
      ``handle_unknown='ignore'`` (safe inference for unseen categories).
    - Numerical columns: median imputation (keeps raw interpretable units for Linear Regression).
    """
    categorical_pipeline = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="most_frequent")),
            (
                "onehot",
                OneHotEncoder(
                    drop="first",
                    handle_unknown="ignore",
                    sparse_output=False,
                ),
            ),
        ]
    )

    numerical_pipeline = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="median")),
        ]
    )

    return ColumnTransformer(
        transformers=[
            ("categorical", categorical_pipeline, list(CATEGORICAL_FEATURES)),
            ("numerical", numerical_pipeline, list(NUMERICAL_FEATURES)),
        ],
        remainder="drop",
        verbose_feature_names_out=False,
    )


def save_processed_datasets(
    cleaned_df: pd.DataFrame,
    train_trimmed_df: pd.DataFrame,
    test_trimmed_df: pd.DataFrame,
    output_dir: str | Path = PROCESSED_DATA_DIR,
) -> dict[str, Path]:
    """Persist cleaned and trimmed train/test datasets under ``data/processed/``."""
    out_dir = Path(output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    paths = {
        "cleaned": out_dir / "airbnb_cleaned.csv",
        "train_trimmed": out_dir / "train_trimmed.csv",
        "test_trimmed": out_dir / "test_trimmed.csv",
        "combined_trimmed": out_dir / "airbnb_processed.csv",
    }

    cleaned_df.to_csv(paths["cleaned"], index=False)
    train_trimmed_df.to_csv(paths["train_trimmed"], index=False)
    test_trimmed_df.to_csv(paths["test_trimmed"], index=False)
    pd.concat([train_trimmed_df, test_trimmed_df], ignore_index=True).to_csv(
        paths["combined_trimmed"], index=False
    )
    return paths
