"""Integration tests for the FastAPI backend endpoints."""

from __future__ import annotations

from fastapi.testclient import TestClient

from backend.app.main import app
from backend.app.services.predictor import PricePredictorService


def test_health_endpoint() -> None:
    with TestClient(app) as client:
        response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["model_loaded"] is True
    assert body["metadata_loaded"] is True
    assert body["algorithm"] == "LinearRegression"


def test_model_info_endpoint() -> None:
    with TestClient(app) as client:
        response = client.get("/model-info")
    assert response.status_code == 200
    body = response.json()
    assert body["algorithm"] == "LinearRegression"
    assert body["target"] == "price"
    assert set(body["metrics"].keys()) == {"r2", "mae", "mse", "rmse"}
    assert body["dataset"]["raw_rows"] == 48895
    assert len(body["encoded_feature_names"]) == 13


def test_predict_endpoint_valid_request() -> None:
    payload = {
        "neighbourhood_group": "Manhattan",
        "room_type": "Entire home/apt",
        "latitude": 40.758,
        "longitude": -73.9855,
        "minimum_nights": 2,
        "number_of_reviews": 24,
        "reviews_per_month": 1.25,
        "calculated_host_listings_count": 1,
        "availability_365": 180,
    }
    with TestClient(app) as client:
        response = client.post("/predict", json=payload)

    assert response.status_code == 200
    body = response.json()
    assert body["currency"] == "USD"
    assert body["algorithm"] == "LinearRegression"
    assert isinstance(body["estimated_price_usd"], float)
    assert body["estimated_price_usd"] > 0
    assert body["input_echo"]["neighbourhood_group"] == "Manhattan"


def test_predict_endpoint_warns_when_min_nights_exceeds_training_cap() -> None:
    payload = {
        "neighbourhood_group": "Brooklyn",
        "room_type": "Private room",
        "latitude": 40.6874,
        "longitude": -73.9515,
        "minimum_nights": 90,
        "number_of_reviews": 0,
        "reviews_per_month": 0.5,
        "calculated_host_listings_count": 1,
        "availability_365": 120,
    }
    with TestClient(app) as client:
        response = client.post("/predict", json=payload)

    assert response.status_code == 200
    body = response.json()
    joined = " ".join(body["warnings"])
    assert "minimum_nights" in joined
    assert "reviews_per_month" in joined
    assert body["raw_prediction_usd"] < 0
    assert body["estimated_price_usd"] == 0.0
    assert "negative" in joined


def test_predict_endpoint_rejects_invalid_requests() -> None:
    with TestClient(app) as client:
        # Invalid borough
        res_bad_borough = client.post(
            "/predict",
            json={
                "neighbourhood_group": "Atlantis",
                "room_type": "Entire home/apt",
                "latitude": 40.75,
                "longitude": -73.98,
                "minimum_nights": 2,
                "number_of_reviews": 5,
                "reviews_per_month": 0.4,
                "calculated_host_listings_count": 1,
                "availability_365": 100,
            },
        )
        assert res_bad_borough.status_code == 422

        # Out-of-bounds latitude
        res_bad_lat = client.post(
            "/predict",
            json={
                "neighbourhood_group": "Manhattan",
                "room_type": "Entire home/apt",
                "latitude": 12.34,
                "longitude": -73.98,
                "minimum_nights": 2,
                "number_of_reviews": 5,
                "reviews_per_month": 0.4,
                "calculated_host_listings_count": 1,
                "availability_365": 100,
            },
        )
        assert res_bad_lat.status_code == 422


def test_vercel_serverless_entrypoint_and_api_prefix() -> None:
    from api.index import app as vercel_app

    with TestClient(vercel_app) as client:
        health_res = client.get("/api/health")
        assert health_res.status_code == 200
        assert health_res.json()["status"] == "ok"
        assert health_res.json()["model_loaded"] is True

        info_res = client.get("/api/model-info")
        assert info_res.status_code == 200
        assert info_res.json()["algorithm"] == "LinearRegression"
        assert info_res.json()["dataset"]["raw_rows"] == 48895

        pred_res = client.post(
            "/api/predict",
            json={
                "neighbourhood_group": "Manhattan",
                "room_type": "Entire home/apt",
                "latitude": 40.758,
                "longitude": -73.9855,
                "minimum_nights": 2,
                "number_of_reviews": 24,
                "reviews_per_month": 1.25,
                "calculated_host_listings_count": 1,
                "availability_365": 180,
            },
        )
        assert pred_res.status_code == 200
        assert pred_res.json()["estimated_price_usd"] > 0


def test_predictor_handles_missing_artifact_gracefully() -> None:
    missing_service = PricePredictorService(
        artifact_path="nonexistent_model.joblib",
        metadata_path="nonexistent_meta.json",
    )
    missing_service.load()
    assert missing_service.is_ready is False
    assert missing_service.load_error is not None

    with TestClient(app) as client:
        original = app.state.predictor
        app.state.predictor = missing_service
        try:
            health_res = client.get("/health")
            assert health_res.status_code == 200
            assert health_res.json()["status"] == "degraded"
            assert health_res.json()["model_loaded"] is False

            info_res = client.get("/model-info")
            assert info_res.status_code == 503

            pred_res = client.post(
                "/predict",
                json={
                    "neighbourhood_group": "Manhattan",
                    "room_type": "Entire home/apt",
                    "latitude": 40.75,
                    "longitude": -73.98,
                    "minimum_nights": 2,
                    "number_of_reviews": 5,
                    "reviews_per_month": 0.4,
                    "calculated_host_listings_count": 1,
                    "availability_365": 100,
                },
            )
            assert pred_res.status_code == 503
        finally:
            app.state.predictor = original
