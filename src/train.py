"""End-to-end training script for Airbnb Price Predictor (Linear Regression)."""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import pandas as pd
import sklearn
from sklearn.linear_model import LinearRegression
from sklearn.pipeline import Pipeline

from src.data_loader import DEFAULT_DATASET_PATH, load_dataset, validate_required_columns
from src.evaluate import (
    MODEL_EVAL_REPORT_PATH,
    MODEL_METADATA_PATH,
    compute_regression_metrics,
    compute_residual_summary,
    generate_outlier_treatment_plots,
    generate_residual_plots,
    save_model_metadata,
    write_evaluation_report,
)
from src.preprocessing import (
    CATEGORICAL_FEATURES,
    DEFAULT_OUTLIER_PERCENTILE,
    DEFAULT_RANDOM_STATE,
    DEFAULT_TEST_SIZE,
    MODEL_INPUT_FEATURES,
    NUMERICAL_FEATURES,
    TARGET_COLUMN,
    apply_outlier_trimming,
    build_preprocessor,
    clean_dataset,
    fit_outlier_thresholds,
    save_processed_datasets,
    split_features_and_target,
    train_test_split_dataset,
)

PROJECT_ROOT = Path(__file__).resolve().parent.parent
ARTIFACT_PATH = PROJECT_ROOT / "backend" / "app" / "artifacts" / "airbnb_price_pipeline.joblib"


def build_training_pipeline() -> Pipeline:
    """Create the complete Scikit-learn preprocessing + LinearRegression pipeline."""
    return Pipeline(
        steps=[
            ("preprocessor", build_preprocessor()),
            ("regressor", LinearRegression()),
        ]
    )


def run_training_pipeline(
    dataset_path: str | Path = DEFAULT_DATASET_PATH,
    artifact_path: str | Path = ARTIFACT_PATH,
    metadata_path: str | Path = MODEL_METADATA_PATH,
    report_path: str | Path = MODEL_EVAL_REPORT_PATH,
    test_size: float = DEFAULT_TEST_SIZE,
    random_state: int = DEFAULT_RANDOM_STATE,
    outlier_percentile: float = DEFAULT_OUTLIER_PERCENTILE,
    save_artifacts: bool = True,
) -> dict[str, Any]:
    """Execute cleaning, leak-free splitting, outlier trimming, training, and evaluation."""
    # 1. Load raw data (read-only) and validate schema
    raw_df = load_dataset(dataset_path)
    validate_required_columns(raw_df, raise_on_missing=True)

    # 2. Clean dataset on a copy
    cleaned_df, cleaning_report = clean_dataset(raw_df)

    # 3. Split 80/20 BEFORE computing outlier thresholds or fitting encoders
    train_before_df, test_before_df = train_test_split_dataset(
        cleaned_df,
        test_size=test_size,
        random_state=random_state,
    )

    # 4. Fit 95th percentile outlier thresholds on TRAINING DATA ONLY, apply to both splits
    thresholds = fit_outlier_thresholds(train_before_df, percentile=outlier_percentile)
    train_trimmed_df, train_trim_summary = apply_outlier_trimming(train_before_df, thresholds)
    test_trimmed_df, test_trim_summary = apply_outlier_trimming(test_before_df, thresholds)

    # 5. Separate X and y
    X_train, y_train = split_features_and_target(train_trimmed_df)
    X_test, y_test = split_features_and_target(test_trimmed_df)

    # 6. Fit complete preprocessing + LinearRegression pipeline on TRAINING DATA ONLY
    pipeline = build_training_pipeline()
    pipeline.fit(X_train, y_train)

    # 7. Predict on held-out test set
    y_pred = pipeline.predict(X_test)
    metrics = compute_regression_metrics(y_test, y_pred)
    residual_summary = compute_residual_summary(y_test, y_pred)

    # 8. Extract encoded feature names, coefficients, and reference categories
    preprocessor = pipeline.named_steps["preprocessor"]
    regressor: LinearRegression = pipeline.named_steps["regressor"]
    encoded_feature_names = [str(name) for name in preprocessor.get_feature_names_out()]
    coefficients = {
        name: round(float(coef), 4)
        for name, coef in zip(encoded_feature_names, regressor.coef_)
    }

    cat_encoder = preprocessor.named_transformers_["categorical"].named_steps["onehot"]
    supported_categories = {
        col: [str(v) for v in vals]
        for col, vals in zip(CATEGORICAL_FEATURES, cat_encoder.categories_)
    }
    dropped_categories = {
        col: str(vals[0])
        for col, vals in zip(CATEGORICAL_FEATURES, cat_encoder.categories_)
    }

    feature_ranges = {
        col: {
            "min": round(float(X_train[col].min()), 5),
            "median": round(float(X_train[col].median()), 5),
            "max": round(float(X_train[col].max()), 5),
        }
        for col in NUMERICAL_FEATURES
    }

    # Precompute borough centroid coordinates from training data for sensible frontend defaults
    borough_defaults: dict[str, dict[str, float]] = {}
    for borough in supported_categories["neighbourhood_group"]:
        subset = train_trimmed_df[train_trimmed_df["neighbourhood_group"] == borough]
        borough_defaults[borough] = {
            "latitude": round(float(subset["latitude"].median()), 5),
            "longitude": round(float(subset["longitude"].median()), 5),
        }

    metadata: dict[str, Any] = {
        "model_name": "Airbnb NYC Price Predictor — Linear Regression",
        "algorithm": "LinearRegression",
        "library": f"scikit-learn {sklearn.__version__}",
        "target": TARGET_COLUMN,
        "trained_at_utc": datetime.now(timezone.utc).isoformat(),
        "historical_data_notice": (
            "Model trained on the historical 2019 New York City Airbnb Open Data snapshot "
            "(AB_NYC_2019.csv). Estimates reflect 2019 market patterns, not current live prices."
        ),
        "dataset": {
            "name": "New York City Airbnb Open Data (AB_NYC_2019)",
            "source": "Kaggle (dgomonov/new-york-city-airbnb-open-data)",
            "raw_rows": cleaning_report["initial_rows"],
            "raw_columns": cleaning_report["initial_columns"],
            "cleaned_rows": cleaning_report["cleaned_rows"],
            "cleaned_columns": cleaning_report["cleaned_columns"],
            "duplicate_rows": int(raw_df.duplicated().sum()),
            "test_size": test_size,
            "random_state": random_state,
            "train_rows_before_trim": len(train_before_df),
            "test_rows_before_trim": len(test_before_df),
            "train_rows_after_trim": len(train_trimmed_df),
            "test_rows_after_trim": len(test_trimmed_df),
            "total_rows_after_trim": len(train_trimmed_df) + len(test_trimmed_df),
            "unique_neighbourhoods_raw": int(raw_df["neighbourhood"].nunique()),
        },
        "cleaning": cleaning_report,
        "outlier_treatment": {
            "strategy": "95th percentile upper-bound trimming (thresholds learned on training split only)",
            "thresholds": thresholds.to_dict(),
            "train": train_trim_summary,
            "test": test_trim_summary,
            "total_rows_removed": train_trim_summary["rows_removed"] + test_trim_summary["rows_removed"],
        },
        "input_features": list(MODEL_INPUT_FEATURES),
        "categorical_features": list(CATEGORICAL_FEATURES),
        "numerical_features": list(NUMERICAL_FEATURES),
        "supported_categories": supported_categories,
        "reference_categories_dropped": dropped_categories,
        "feature_ranges": feature_ranges,
        "borough_defaults": borough_defaults,
        "encoded_feature_names": encoded_feature_names,
        "intercept": round(float(regressor.intercept_), 4),
        "coefficients": coefficients,
        "metrics": metrics,
        "residuals": residual_summary,
        "artifact_filename": Path(artifact_path).name,
    }

    if save_artifacts:
        save_processed_datasets(cleaned_df, train_trimmed_df, test_trimmed_df)

        out_artifact = Path(artifact_path)
        out_artifact.parent.mkdir(parents=True, exist_ok=True)
        joblib.dump(pipeline, out_artifact)

        generate_outlier_treatment_plots(
            train_before_df=train_before_df,
            train_after_df=train_trimmed_df,
            price_upper=thresholds.price_upper,
            min_nights_upper=thresholds.minimum_nights_upper,
        )
        generate_residual_plots(y_test, y_pred)
        save_model_metadata(metadata, output_path=metadata_path)
        write_evaluation_report(metadata, output_path=report_path)

    return metadata


def main() -> int:
    metadata = run_training_pipeline()
    metrics = metadata["metrics"]
    outliers = metadata["outlier_treatment"]
    ds = metadata["dataset"]

    print("=== Training Complete ===")
    print(f"Raw rows: {ds['raw_rows']:,} | Cleaned: {ds['cleaned_rows']:,}")
    print(
        f"Thresholds (train-only 95th pct): price <= ${outliers['thresholds']['price_upper']:.2f}, "
        f"minimum_nights <= {outliers['thresholds']['minimum_nights_upper']:.0f}"
    )
    print(
        f"Train rows: {ds['train_rows_before_trim']:,} -> {ds['train_rows_after_trim']:,} | "
        f"Test rows: {ds['test_rows_before_trim']:,} -> {ds['test_rows_after_trim']:,}"
    )
    print(f"Encoded features ({len(metadata['encoded_feature_names'])}): {metadata['encoded_feature_names']}")
    print(f"R² Score: {metrics['r2']:.4f}")
    print(f"MAE:      ${metrics['mae']:.2f}")
    print(f"MSE:      {metrics['mse']:,.2f}")
    print(f"RMSE:     ${metrics['rmse']:.2f}")
    print(f"Artifact saved to: {ARTIFACT_PATH}")
    print(f"Metadata saved to: {MODEL_METADATA_PATH}")
    print(f"Report saved to:   {MODEL_EVAL_REPORT_PATH}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
