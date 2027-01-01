"""Unit tests for data loading, preprocessing, encoding, metrics, and trained artifact."""

from __future__ import annotations

from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import pytest

from src.data_loader import (
    EXPECTED_COLUMNS,
    get_dataset_dimensions,
    load_dataset,
    validate_required_columns,
)
from src.evaluate import compute_regression_metrics, compute_residual_summary
from src.preprocessing import (
    MODEL_INPUT_FEATURES,
    OutlierThresholds,
    apply_outlier_trimming,
    build_preprocessor,
    clean_dataset,
    fit_outlier_thresholds,
    split_features_and_target,
)

ARTIFACT_PATH = Path(__file__).resolve().parent.parent / "backend" / "app" / "artifacts" / "airbnb_price_pipeline.joblib"


def test_load_dataset_reads_valid_csv(tmp_path: Path, sample_raw_df: pd.DataFrame) -> None:
    csv_path = tmp_path / "sample.csv"
    sample_raw_df.to_csv(csv_path, index=False)

    loaded = load_dataset(csv_path)
    assert get_dataset_dimensions(loaded) == sample_raw_df.shape
    is_valid, missing = validate_required_columns(loaded)
    assert is_valid is True
    assert missing == []


def test_load_dataset_missing_file_raises(tmp_path: Path) -> None:
    with pytest.raises(FileNotFoundError):
        load_dataset(tmp_path / "does_not_exist.csv")


def test_load_dataset_empty_file_raises(tmp_path: Path) -> None:
    empty_file = tmp_path / "empty.csv"
    empty_file.write_text("", encoding="utf-8")
    with pytest.raises(ValueError, match="empty"):
        load_dataset(empty_file)


def test_validate_required_columns_detects_missing(sample_raw_df: pd.DataFrame) -> None:
    incomplete = sample_raw_df.drop(columns=["price", "room_type"])
    is_valid, missing = validate_required_columns(incomplete)
    assert is_valid is False
    assert missing == ["room_type", "price"]

    with pytest.raises(ValueError, match="room_type"):
        validate_required_columns(incomplete, raise_on_missing=True)

    assert len(EXPECTED_COLUMNS) == 16


def test_clean_dataset_handles_missing_and_invalid_prices(sample_raw_df: pd.DataFrame) -> None:
    original_copy = sample_raw_df.copy()
    cleaned, report = clean_dataset(sample_raw_df)

    # Original DataFrame must remain untouched
    pd.testing.assert_frame_equal(sample_raw_df, original_copy)

    # Zero-price row removed
    assert report["invalid_price_rows_removed"] == 1
    assert (cleaned["price"] > 0).all()

    # reviews_per_month filled with 0 where number_of_reviews == 0
    zero_review_rows = cleaned[cleaned["number_of_reviews"] == 0]
    assert len(zero_review_rows) == 1
    assert float(zero_review_rows["reviews_per_month"].iloc[0]) == 0.0
    assert report["missing_after_cleaning"] == 0

    # Irrelevant columns dropped
    for col in ("id", "name", "host_id", "host_name", "last_review", "neighbourhood"):
        assert col not in cleaned.columns


def test_outlier_thresholds_and_trimming(sample_raw_df: pd.DataFrame) -> None:
    cleaned, _ = clean_dataset(sample_raw_df)
    thresholds = fit_outlier_thresholds(cleaned, percentile=0.80)
    assert isinstance(thresholds, OutlierThresholds)

    trimmed, summary = apply_outlier_trimming(cleaned, thresholds)
    assert summary["rows_removed"] >= 1
    assert summary["minimum_nights_ge_365_count"] == 1
    assert (trimmed["price"] <= thresholds.price_upper).all()
    assert (trimmed["minimum_nights"] <= thresholds.minimum_nights_upper).all()


def test_preprocessor_drop_first_and_unknown_category(sample_raw_df: pd.DataFrame) -> None:
    cleaned, _ = clean_dataset(sample_raw_df)
    X, y = split_features_and_target(cleaned)
    assert list(X.columns) == list(MODEL_INPUT_FEATURES)
    assert len(y) == len(X)

    preprocessor = build_preprocessor()
    X_encoded = preprocessor.fit_transform(X)
    feature_names = list(preprocessor.get_feature_names_out())

    # drop='first': 5 boroughs -> 4 cols, 3 room types -> 2 cols, 7 numeric -> 13 total
    assert X_encoded.shape == (len(X), 13)
    assert len(feature_names) == 13
    assert "neighbourhood_group_Bronx" not in feature_names
    assert "room_type_Entire home/apt" not in feature_names

    # Unknown category handled safely without exception
    unseen_row = X.iloc[[0]].copy()
    unseen_row["neighbourhood_group"] = "UnknownBorough"
    transformed_unseen = preprocessor.transform(unseen_row)
    assert transformed_unseen.shape == (1, 13)
    assert np.isfinite(transformed_unseen).all()


def test_compute_regression_metrics_exact() -> None:
    y_true = np.array([100.0, 200.0, 300.0])
    y_pred = np.array([110.0, 190.0, 300.0])
    metrics = compute_regression_metrics(y_true, y_pred)

    assert metrics["mae"] == pytest.approx(20.0 / 3.0, abs=1e-4)
    assert metrics["mse"] == pytest.approx(200.0 / 3.0, abs=1e-4)
    assert metrics["rmse"] == pytest.approx(np.sqrt(200.0 / 3.0), abs=1e-4)
    assert metrics["r2"] == pytest.approx(1.0 - (200.0 / 20000.0), abs=1e-4)

    res_summary = compute_residual_summary(y_true, y_pred)
    assert res_summary["negative_prediction_count"] == 0
    assert len(res_summary["price_tier_breakdown"]) >= 1


def test_saved_model_artifact_loads_and_predicts() -> None:
    assert ARTIFACT_PATH.is_file(), f"Missing trained artifact at {ARTIFACT_PATH}"
    pipeline = joblib.load(ARTIFACT_PATH)

    sample = pd.DataFrame(
        [
            {
                "neighbourhood_group": "Manhattan",
                "room_type": "Entire home/apt",
                "latitude": 40.758,
                "longitude": -73.985,
                "minimum_nights": 2,
                "number_of_reviews": 20,
                "reviews_per_month": 1.1,
                "calculated_host_listings_count": 1,
                "availability_365": 150,
            }
        ]
    )
    prediction = float(pipeline.predict(sample)[0])
    assert np.isfinite(prediction)
    assert 0 < prediction < 500
