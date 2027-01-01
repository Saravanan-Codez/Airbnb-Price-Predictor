import type { HealthResponse, ModelInfoResponse, PredictionRequest, PredictionResponse } from "../types/api";

function resolveApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL?.trim();
  if (configured && configured !== "your_backend_api_url") {
    return configured.replace(/\/+$/, "");
  }
  // Same-origin /api works natively on Vercel (rewritten to api/index.py)
  // and locally via Vite's dev proxy to FastAPI on 127.0.0.1:8000.
  return "/api";
}

export const API_BASE_URL = resolveApiBaseUrl();

export class ApiError extends Error {
  status: number | null;
  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
    });
  } catch {
    throw new ApiError(
      `Unable to reach the backend API at ${API_BASE_URL}. Confirm the FastAPI server is running or check your Vercel deployment logs.`,
      null
    );
  }

  if (!response.ok) {
    let detail = `Request failed with status ${response.status}.`;
    try {
      const body = (await response.json()) as { detail?: string | Array<{ msg?: string; loc?: string[] }> };
      if (typeof body.detail === "string") {
        detail = body.detail;
      } else if (Array.isArray(body.detail) && body.detail.length > 0) {
        detail = body.detail
          .map((item) => {
            const loc = Array.isArray(item.loc) ? item.loc.slice(1).join(".") : "";
            return loc ? `${loc}: ${item.msg ?? "invalid value"}` : item.msg ?? "Invalid input";
          })
          .join(" • ");
      }
    } catch {
      // Keep fallback message
    }
    throw new ApiError(detail, response.status);
  }

  return (await response.json()) as T;
}

export function fetchHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>("/health");
}

export function fetchModelInfo(): Promise<ModelInfoResponse> {
  return requestJson<ModelInfoResponse>("/model-info");
}

export function predictListingPrice(payload: PredictionRequest): Promise<PredictionResponse> {
  return requestJson<PredictionResponse>("/predict", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
