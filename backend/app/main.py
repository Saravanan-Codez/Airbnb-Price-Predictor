"""FastAPI entrypoint for the Airbnb Price Predictor backend service.

Supports both standalone execution (``uvicorn backend.app.main:app``) and
Vercel Serverless Function hosting via ``api/index.py`` (routes mounted at
both root and ``/api``).
"""

from __future__ import annotations

import logging
import os
from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import APIRouter, FastAPI, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware

from backend.app.schemas import (
    HealthResponse,
    ModelInfoResponse,
    PredictionRequest,
    PredictionResponse,
)
from backend.app.services.predictor import ModelNotReadyError, PricePredictorService

logging.basicConfig(
    level=os.getenv("LOG_LEVEL", "INFO"),
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger(__name__)


def parse_allowed_origins() -> list[str]:
    """Read comma-separated CORS origins from ALLOWED_ORIGINS env var."""
    raw = os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173",
    )
    origins = [origin.strip() for origin in raw.split(",") if origin.strip()]
    return origins or ["http://localhost:5173"]


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """Load the serialized ML pipeline once when the application starts."""
    service = PricePredictorService()
    service.load()
    app.state.predictor = service
    yield


app = FastAPI(
    title="Airbnb Price Predictor API",
    description=(
        "REST API serving nightly price estimates for New York City Airbnb listings "
        "using a Scikit-learn Linear Regression pipeline trained on AB_NYC_2019.csv "
        "(historical 2019 dataset)."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

allowed_origins = parse_allowed_origins()
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)
logger.info("Configured CORS allowed origins: %s", allowed_origins)


def get_predictor(request: Request) -> PricePredictorService:
    """Retrieve the singleton PricePredictorService from application state."""
    service: PricePredictorService | None = getattr(request.app.state, "predictor", None)
    if service is None:
        service = PricePredictorService()
        service.load()
        request.app.state.predictor = service
    return service


api_router = APIRouter()


@api_router.get("/", tags=["General"])
def root() -> dict[str, str]:
    """Service banner with links to interactive OpenAPI documentation."""
    return {
        "service": "Airbnb Price Predictor API",
        "status": "running",
        "docs": "/docs",
        "health": "/api/health",
        "model_info": "/api/model-info",
    }


@api_router.get("/health", response_model=HealthResponse, tags=["Health"])
def health_check(request: Request) -> HealthResponse:
    """Return service health and model artifact loading status."""
    service = get_predictor(request)
    is_ready = service.is_ready
    algorithm = service.metadata.get("algorithm") if service.metadata else None
    return HealthResponse(
        status="ok" if is_ready else "degraded",
        model_loaded=service.pipeline is not None,
        metadata_loaded=service.metadata is not None,
        algorithm=algorithm,
        error=service.load_error,
    )


@api_router.get("/model-info", response_model=ModelInfoResponse, tags=["Model"])
def model_info(request: Request) -> ModelInfoResponse:
    """Return actual training metadata, evaluation metrics, and feature configuration."""
    service = get_predictor(request)
    try:
        metadata = service.get_model_info()
    except ModelNotReadyError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Model metadata is unavailable: {exc}",
        ) from exc
    return ModelInfoResponse(**metadata)


@api_router.post("/predict", response_model=PredictionResponse, tags=["Prediction"])
def predict_price(payload: PredictionRequest, request: Request) -> PredictionResponse:
    """Estimate nightly Airbnb listing price in USD from validated listing features."""
    service = get_predictor(request)
    try:
        result = service.predict(payload)
        logger.info(
            "Prediction served | borough=%s room_type=%s est_usd=%.2f",
            payload.neighbourhood_group,
            payload.room_type,
            result.estimated_price_usd,
        )
        return result
    except ModelNotReadyError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Prediction model is unavailable: {exc}",
        ) from exc
    except Exception as exc:
        logger.exception("Unexpected error during prediction")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to compute prediction: {type(exc).__name__}",
        ) from exc


# Mount at /api (Vercel Serverless Function rewrites) and at root (direct local calls)
app.include_router(api_router, prefix="/api")
app.include_router(api_router, include_in_schema=False)
