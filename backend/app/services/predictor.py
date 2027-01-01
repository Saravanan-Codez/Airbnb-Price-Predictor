"""Model loading and inference service for the Airbnb Price Predictor API."""

from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any

import joblib
import pandas as pd

from backend.app.schemas import PredictionRequest, PredictionResponse

logger = logging.getLogger(__name__)

APP_DIR = Path(__file__).resolve().parent.parent
DEFAULT_ARTIFACT_PATH = APP_DIR / "artifacts" / "airbnb_price_pipeline.joblib"
DEFAULT_METADATA_PATH = APP_DIR / "artifacts" / "model_metadata.json"


class ModelNotReadyError(RuntimeError):
    """Raised when the trained pipeline or metadata failed to load."""


class PricePredictorService:
    """Loads the serialized Scikit-learn pipeline once and serves predictions."""

    def __init__(
        self,
        artifact_path: str | Path = DEFAULT_ARTIFACT_PATH,
        metadata_path: str | Path = DEFAULT_METADATA_PATH,
    ) -> None:
        self.artifact_path = Path(artifact_path)
        self.metadata_path = Path(metadata_path)
        self.pipeline: Any | None = None
        self.metadata: dict[str, Any] | None = None
        self.load_error: str | None = None

    def load(self) -> None:
        """Load the trained joblib pipeline and JSON metadata into memory."""
        self.pipeline = None
        self.metadata = None
        self.load_error = None

        try:
            if not self.artifact_path.is_file():
                raise FileNotFoundError(f"Model artifact not found: {self.artifact_path}")
            if not self.metadata_path.is_file():
                raise FileNotFoundError(f"Model metadata not found: {self.metadata_path}")

            self.pipeline = joblib.load(self.artifact_path)
            self.metadata = json.loads(self.metadata_path.read_text(encoding="utf-8"))
            logger.info("Loaded model artifact from %s", self.artifact_path)
        except Exception as exc:
            self.load_error = f"{type(exc).__name__}: {exc}"
            logger.exception("Failed to load model artifacts: %s", self.load_error)

    @property
    def is_ready(self) -> bool:
        return self.pipeline is not None and self.metadata is not None

    def get_model_info(self) -> dict[str, Any]:
        """Return loaded model metadata and evaluation metrics."""
        if self.metadata is None:
            raise ModelNotReadyError(self.load_error or "Model metadata is not loaded.")
        return self.metadata

    def predict(self, payload: PredictionRequest) -> PredictionResponse:
        """Run inference through the fitted Scikit-learn preprocessing + regression pipeline."""
        if not self.is_ready or self.pipeline is None or self.metadata is None:
            raise ModelNotReadyError(self.load_error or "Model artifact is not loaded.")

        input_order: list[str] = self.metadata["input_features"]
        input_dict = payload.model_dump()
        input_df = pd.DataFrame([{col: input_dict[col] for col in input_order}])

        raw_prediction = float(self.pipeline.predict(input_df)[0])
        warnings: list[str] = []

        # Flag out-of-distribution inputs transparently without distorting the raw prediction
        min_nights_cap = float(self.metadata["outlier_treatment"]["thresholds"]["minimum_nights_upper"])
        if payload.minimum_nights > min_nights_cap:
            warnings.append(
                f"minimum_nights ({payload.minimum_nights}) exceeds the training 95th percentile "
                f"threshold ({min_nights_cap:.0f} nights); prediction is extrapolated."
            )

        if payload.number_of_reviews == 0 and payload.reviews_per_month > 0:
            warnings.append(
                "reviews_per_month is greater than 0 while number_of_reviews is 0; "
                "in training data, listings with 0 reviews have reviews_per_month = 0."
            )

        estimated_price = raw_prediction
        if raw_prediction < 0:
            estimated_price = 0.0
            warnings.append(
                f"The unconstrained Linear Regression model output was negative ({raw_prediction:.2f} USD) "
                "for this input combination; display price is floored at 0.00 USD."
            )

        return PredictionResponse(
            estimated_price_usd=round(estimated_price, 2),
            raw_prediction_usd=round(raw_prediction, 2),
            currency="USD",
            model_name=self.metadata["model_name"],
            algorithm=self.metadata["algorithm"],
            historical_data_notice=self.metadata["historical_data_notice"],
            warnings=warnings,
            input_echo=payload,
        )
