import { useState, type FormEvent } from "react";
import { AlertTriangle, CheckCircle2, Loader2, MapPin, RotateCcw, Sparkles } from "lucide-react";
import { predictListingPrice } from "../lib/api";
import type { Borough, ModelInfoResponse, PredictionRequest, PredictionResponse, RoomType } from "../types/api";

interface PredictViewProps {
  modelInfo: ModelInfoResponse | null;
}

const DEFAULT_BOROUGHS: Borough[] = ["Bronx", "Brooklyn", "Manhattan", "Queens", "Staten Island"];
const DEFAULT_ROOM_TYPES: RoomType[] = ["Entire home/apt", "Private room", "Shared room"];

const FALLBACK_COORDS: Record<Borough, { latitude: number; longitude: number }> = {
  Bronx: { latitude: 40.84721, longitude: -73.89134 },
  Brooklyn: { latitude: 40.68741, longitude: -73.95151 },
  Manhattan: { latitude: 40.76202, longitude: -73.97957 },
  Queens: { latitude: 40.74483, longitude: -73.89491 },
  "Staten Island": { latitude: 40.62084, longitude: -74.08867 },
};

const INITIAL_FORM: PredictionRequest = {
  neighbourhood_group: "Manhattan",
  room_type: "Entire home/apt",
  latitude: 40.76202,
  longitude: -73.97957,
  minimum_nights: 2,
  number_of_reviews: 24,
  reviews_per_month: 1.25,
  calculated_host_listings_count: 1,
  availability_365: 180,
};

export function PredictView({ modelInfo }: PredictViewProps) {
  const boroughs = modelInfo?.supported_categories.neighbourhood_group ?? DEFAULT_BOROUGHS;
  const roomTypes = modelInfo?.supported_categories.room_type ?? DEFAULT_ROOM_TYPES;
  const boroughDefaults = modelInfo?.borough_defaults ?? FALLBACK_COORDS;

  const [form, setForm] = useState<PredictionRequest>(INITIAL_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PredictionResponse | null>(null);

  const handleBoroughChange = (borough: Borough) => {
    const centroid = boroughDefaults[borough];
    setForm((prev) => ({
      ...prev,
      neighbourhood_group: borough,
      latitude: centroid ? centroid.latitude : prev.latitude,
      longitude: centroid ? centroid.longitude : prev.longitude,
    }));
  };

  const handleNumericChange = (field: keyof PredictionRequest, raw: string) => {
    const value = Number(raw);
    setForm((prev) => {
      const next = { ...prev, [field]: Number.isNaN(value) ? 0 : value };
      if (field === "number_of_reviews" && value === 0) {
        next.reviews_per_month = 0;
      }
      return next;
    });
  };

  const validate = (data: PredictionRequest): string | null => {
    if (data.latitude < 40.45 || data.latitude > 40.95) {
      return "Latitude must fall within NYC bounds (40.45 to 40.95).";
    }
    if (data.longitude < -74.3 || data.longitude > -73.65) {
      return "Longitude must fall within NYC bounds (-74.30 to -73.65).";
    }
    if (!Number.isInteger(data.minimum_nights) || data.minimum_nights < 1 || data.minimum_nights > 365) {
      return "Minimum nights must be a whole number between 1 and 365.";
    }
    if (!Number.isInteger(data.number_of_reviews) || data.number_of_reviews < 0 || data.number_of_reviews > 2000) {
      return "Number of reviews must be a whole number between 0 and 2,000.";
    }
    if (data.reviews_per_month < 0 || data.reviews_per_month > 100) {
      return "Reviews per month must be between 0 and 100.";
    }
    if (
      !Number.isInteger(data.calculated_host_listings_count) ||
      data.calculated_host_listings_count < 1 ||
      data.calculated_host_listings_count > 1000
    ) {
      return "Host listing count must be a whole number between 1 and 1,000.";
    }
    if (!Number.isInteger(data.availability_365) || data.availability_365 < 0 || data.availability_365 > 365) {
      return "Availability must be a whole number between 0 and 365 days.";
    }
    return null;
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    setApiError(null);

    const validationError = validate(form);
    if (validationError) {
      setFormError(validationError);
      return;
    }

    setLoading(true);
    try {
      const response = await predictListingPrice(form);
      setResult(response);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : "Prediction request failed.");
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setForm(INITIAL_FORM);
    setFormError(null);
    setApiError(null);
    setResult(null);
  };

  const priceCap = modelInfo?.outlier_treatment.thresholds.price_upper;
  const minNightsCap = modelInfo?.outlier_treatment.thresholds.minimum_nights_upper ?? 30;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">Price Estimator</h1>
          <p className="mt-1 text-sm text-[#52606d]">
            Submit listing attributes to the FastAPI backend to generate a real Linear Regression estimate.
          </p>
        </div>
        <span className="text-xs text-[#52606d] font-mono">
          POST /api/predict • Live inference
        </span>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Form Card */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="xl:col-span-7 rounded-2xl border border-[#e4e7ec] bg-white p-6 shadow-xs space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="neighbourhood_group" className="block text-xs font-semibold uppercase tracking-wide text-[#52606d] mb-1.5">
                Neighbourhood Group
              </label>
              <select
                id="neighbourhood_group"
                value={form.neighbourhood_group}
                onChange={(e) => handleBoroughChange(e.target.value as Borough)}
                className="w-full rounded-lg border border-[#e4e7ec] bg-[#fafbfc] px-3 py-2.5 text-sm text-[#111827] focus:border-[#e14950] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#e14950]/15"
              >
                {boroughs.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-[#52606d]">
                Updates coordinates to borough median.
              </p>
            </div>

            <div>
              <label htmlFor="room_type" className="block text-xs font-semibold uppercase tracking-wide text-[#52606d] mb-1.5">
                Room Type
              </label>
              <select
                id="room_type"
                value={form.room_type}
                onChange={(e) => setForm((prev) => ({ ...prev, room_type: e.target.value as RoomType }))}
                className="w-full rounded-lg border border-[#e4e7ec] bg-[#fafbfc] px-3 py-2.5 text-sm text-[#111827] focus:border-[#e14950] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#e14950]/15"
              >
                {roomTypes.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Coordinates */}
          <div className="rounded-xl border border-[#e4e7ec] bg-[#fafbfc] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#52606d]">
                <MapPin className="h-3.5 w-3.5 text-[#e14950]" />
                Geographic Coordinates (NYC Bounds)
              </div>
              <button
                type="button"
                onClick={() => handleBoroughChange(form.neighbourhood_group)}
                className="text-xs font-medium text-[#e14950] hover:underline cursor-pointer"
              >
                Reset to {form.neighbourhood_group} center
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="latitude" className="block text-xs font-medium text-[#111827] mb-1">
                  Latitude (40.45 – 40.95)
                </label>
                <input
                  id="latitude"
                  type="number"
                  step="0.0001"
                  min={40.45}
                  max={40.95}
                  value={form.latitude}
                  onChange={(e) => handleNumericChange("latitude", e.target.value)}
                  className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 font-mono text-sm text-[#111827] tabular-nums focus:border-[#e14950] focus:outline-none focus:ring-2 focus:ring-[#e14950]/15"
                />
              </div>
              <div>
                <label htmlFor="longitude" className="block text-xs font-medium text-[#111827] mb-1">
                  Longitude (-74.30 – -73.65)
                </label>
                <input
                  id="longitude"
                  type="number"
                  step="0.0001"
                  min={-74.3}
                  max={-73.65}
                  value={form.longitude}
                  onChange={(e) => handleNumericChange("longitude", e.target.value)}
                  className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 font-mono text-sm text-[#111827] tabular-nums focus:border-[#e14950] focus:outline-none focus:ring-2 focus:ring-[#e14950]/15"
                />
              </div>
            </div>
          </div>

          {/* Numeric Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="minimum_nights" className="block text-xs font-semibold uppercase tracking-wide text-[#52606d] mb-1.5">
                Minimum Nights
              </label>
              <input
                id="minimum_nights"
                type="number"
                step="1"
                min={1}
                max={365}
                value={form.minimum_nights}
                onChange={(e) => handleNumericChange("minimum_nights", e.target.value)}
                className="w-full rounded-lg border border-[#e4e7ec] bg-[#fafbfc] px-3 py-2.5 font-mono text-sm text-[#111827] tabular-nums focus:border-[#e14950] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#e14950]/15"
              />
              <p className="mt-1 text-[11px] text-[#52606d]">
                Training 95th percentile cap: {minNightsCap.toFixed(0)} nights.
              </p>
            </div>

            <div>
              <label htmlFor="availability_365" className="block text-xs font-semibold uppercase tracking-wide text-[#52606d] mb-1.5">
                Availability (days / year)
              </label>
              <input
                id="availability_365"
                type="number"
                step="1"
                min={0}
                max={365}
                value={form.availability_365}
                onChange={(e) => handleNumericChange("availability_365", e.target.value)}
                className="w-full rounded-lg border border-[#e4e7ec] bg-[#fafbfc] px-3 py-2.5 font-mono text-sm text-[#111827] tabular-nums focus:border-[#e14950] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#e14950]/15"
              />
            </div>

            <div>
              <label htmlFor="number_of_reviews" className="block text-xs font-semibold uppercase tracking-wide text-[#52606d] mb-1.5">
                Number of Reviews
              </label>
              <input
                id="number_of_reviews"
                type="number"
                step="1"
                min={0}
                max={2000}
                value={form.number_of_reviews}
                onChange={(e) => handleNumericChange("number_of_reviews", e.target.value)}
                className="w-full rounded-lg border border-[#e4e7ec] bg-[#fafbfc] px-3 py-2.5 font-mono text-sm text-[#111827] tabular-nums focus:border-[#e14950] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#e14950]/15"
              />
            </div>

            <div>
              <label htmlFor="reviews_per_month" className="block text-xs font-semibold uppercase tracking-wide text-[#52606d] mb-1.5">
                Reviews per Month
              </label>
              <input
                id="reviews_per_month"
                type="number"
                step="0.01"
                min={0}
                max={100}
                value={form.reviews_per_month}
                onChange={(e) => handleNumericChange("reviews_per_month", e.target.value)}
                className="w-full rounded-lg border border-[#e4e7ec] bg-[#fafbfc] px-3 py-2.5 font-mono text-sm text-[#111827] tabular-nums focus:border-[#e14950] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#e14950]/15"
              />
              <p className="mt-1 text-[11px] text-[#52606d]">Auto-resets to 0 when total reviews = 0.</p>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="calculated_host_listings_count" className="block text-xs font-semibold uppercase tracking-wide text-[#52606d] mb-1.5">
                Host Listing Count
              </label>
              <input
                id="calculated_host_listings_count"
                type="number"
                step="1"
                min={1}
                max={1000}
                value={form.calculated_host_listings_count}
                onChange={(e) => handleNumericChange("calculated_host_listings_count", e.target.value)}
                className="w-full rounded-lg border border-[#e4e7ec] bg-[#fafbfc] px-3 py-2.5 font-mono text-sm text-[#111827] tabular-nums focus:border-[#e14950] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#e14950]/15"
              />
            </div>
          </div>

          {formError && (
            <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
              <span>{formError}</span>
            </div>
          )}

          {apiError && (
            <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
              <span>{apiError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-xl bg-[#e14950] px-6 py-3 text-sm font-semibold text-white shadow-xs hover:bg-[#c93b42] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Estimating...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Predict Price
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#e4e7ec] bg-white px-4 py-3 text-sm font-medium text-[#52606d] hover:bg-[#f6f7f9] hover:text-[#111827] transition-colors cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Reset
            </button>
          </div>
        </form>

        {/* Prediction Result Panel */}
        <div className="xl:col-span-5 space-y-4">
          <div className="rounded-2xl border border-[#e4e7ec] bg-white p-6 shadow-xs">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#52606d]">
              Estimated Nightly Rate
            </h2>

            {!result && !loading && (
              <div className="mt-6 rounded-xl border border-dashed border-[#d0d5dd] bg-[#fafbfc] px-6 py-12 text-center">
                <Sparkles className="mx-auto h-7 w-7 text-slate-300" />
                <p className="mt-3 text-sm font-medium text-[#111827]">No estimate generated yet</p>
                <p className="mt-1 text-xs text-[#52606d] max-w-xs mx-auto">
                  Adjust the listing parameters on the left and click <strong>Predict Price</strong> to invoke the trained model.
                </p>
              </div>
            )}

            {loading && (
              <div className="mt-6 rounded-xl border border-[#e4e7ec] bg-[#fafbfc] px-6 py-12 text-center">
                <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#e14950]" />
                <p className="mt-3 text-sm font-medium text-[#111827]">Running inference pipeline…</p>
                <p className="mt-1 text-xs text-[#52606d]">Applying preprocessing and Linear Regression coefficients</p>
              </div>
            )}

            {result && !loading && (
              <div className="mt-5 space-y-5 animate-fade-in">
                <div className="rounded-xl bg-[#111827] p-6 text-white">
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span>Estimated Price ({result.currency} / night)</span>
                    <span className="inline-flex items-center gap-1 text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Model Output
                    </span>
                  </div>
                  <p className="mt-2 font-mono text-4xl sm:text-5xl font-semibold tracking-tight tabular-nums">
                    ${result.estimated_price_usd.toFixed(2)}
                  </p>
                  <p className="mt-2 text-xs text-slate-300">
                    Raw Linear Regression output:{" "}
                    <span className="font-mono text-white">${result.raw_prediction_usd.toFixed(2)}</span>
                    {priceCap ? ` • Training upper bound: $${priceCap.toFixed(2)}` : ""}
                  </p>
                </div>

                {result.warnings.length > 0 && (
                  <div className="space-y-2">
                    {result.warnings.map((w, idx) => (
                      <div key={idx} className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
                        <span>{w}</span>
                      </div>
                    ))}
                  </div>
                )}

                <dl className="divide-y divide-[#e4e7ec] text-xs">
                  <div className="flex justify-between py-2">
                    <dt className="text-[#52606d]">Algorithm</dt>
                    <dd className="font-mono font-medium text-[#111827]">{result.algorithm}</dd>
                  </div>
                  <div className="flex justify-between py-2">
                    <dt className="text-[#52606d]">Location</dt>
                    <dd className="font-medium text-[#111827]">
                      {result.input_echo.neighbourhood_group} ({result.input_echo.latitude.toFixed(4)}, {result.input_echo.longitude.toFixed(4)})
                    </dd>
                  </div>
                  <div className="flex justify-between py-2">
                    <dt className="text-[#52606d]">Room Type</dt>
                    <dd className="font-medium text-[#111827]">{result.input_echo.room_type}</dd>
                  </div>
                  <div className="flex justify-between py-2">
                    <dt className="text-[#52606d]">Stay &amp; Availability</dt>
                    <dd className="font-mono text-[#111827] tabular-nums">
                      min {result.input_echo.minimum_nights}n • {result.input_echo.availability_365}d/yr
                    </dd>
                  </div>
                </dl>

                <p className="rounded-lg border border-[#e4e7ec] bg-[#fafbfc] p-3 text-[11px] text-[#52606d] leading-relaxed">
                  <strong className="text-[#111827]">Disclaimer:</strong> {result.historical_data_notice}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
