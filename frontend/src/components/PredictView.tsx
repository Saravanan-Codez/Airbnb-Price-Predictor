import { useMemo, useRef, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  BedDouble,
  CalendarCheck2,
  CheckCircle2,
  ChevronDown,
  Home,
  Loader2,
  MapPin,
  MessageSquareText,
  MoonStar,
  RotateCcw,
  Sparkles,
  Star,
} from "lucide-react";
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

const PRESET_PROFILES: Array<{ label: string; values: PredictionRequest }> = [
  { label: "Manhattan Entire Home", values: INITIAL_FORM },
  {
    label: "Brooklyn Private Room",
    values: {
      neighbourhood_group: "Brooklyn",
      room_type: "Private room",
      latitude: 40.68741,
      longitude: -73.95151,
      minimum_nights: 3,
      number_of_reviews: 18,
      reviews_per_month: 0.9,
      calculated_host_listings_count: 1,
      availability_365: 120,
    },
  },
  {
    label: "Queens Shared Room",
    values: {
      neighbourhood_group: "Queens",
      room_type: "Shared room",
      latitude: 40.74483,
      longitude: -73.89491,
      minimum_nights: 1,
      number_of_reviews: 6,
      reviews_per_month: 0.5,
      calculated_host_listings_count: 2,
      availability_365: 90,
    },
  },
];

/** Numeric fields are edited as strings so users can clear and retype freely. */
type NumericField =
  | "latitude"
  | "longitude"
  | "minimum_nights"
  | "number_of_reviews"
  | "reviews_per_month"
  | "calculated_host_listings_count"
  | "availability_365";

type NumericStrings = Record<NumericField, string>;

const NUMERIC_FIELDS: NumericField[] = [
  "latitude",
  "longitude",
  "minimum_nights",
  "number_of_reviews",
  "reviews_per_month",
  "calculated_host_listings_count",
  "availability_365",
];

function toStrings(req: PredictionRequest): NumericStrings {
  return {
    latitude: String(req.latitude),
    longitude: String(req.longitude),
    minimum_nights: String(req.minimum_nights),
    number_of_reviews: String(req.number_of_reviews),
    reviews_per_month: String(req.reviews_per_month),
    calculated_host_listings_count: String(req.calculated_host_listings_count),
    availability_365: String(req.availability_365),
  };
}

const FIELD_META: Record<
  NumericField,
  { label: string; hint: string; step: string; inputMode: "decimal" | "numeric" }
> = {
  latitude: { label: "Latitude", hint: "NYC range: 40.45 – 40.95", step: "0.0001", inputMode: "decimal" },
  longitude: { label: "Longitude", hint: "NYC range: −74.30 – −73.65", step: "0.0001", inputMode: "decimal" },
  minimum_nights: { label: "Minimum Nights", hint: "Whole number, 1 – 365", step: "1", inputMode: "numeric" },
  number_of_reviews: { label: "Number of Reviews", hint: "Whole number, 0 – 2,000", step: "1", inputMode: "numeric" },
  reviews_per_month: { label: "Reviews per Month", hint: "0 – 100 · auto 0 when reviews = 0", step: "0.01", inputMode: "decimal" },
  calculated_host_listings_count: { label: "Host Listing Count", hint: "Whole number, 1 – 1,000", step: "1", inputMode: "numeric" },
  availability_365: { label: "Availability (days / year)", hint: "Whole number, 0 – 365", step: "1", inputMode: "numeric" },
};

function validateField(field: NumericField, raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed === "") return "This field is required.";
  const value = Number(trimmed);
  if (Number.isNaN(value)) return "Enter a valid number.";
  switch (field) {
    case "latitude":
      return value < 40.45 || value > 40.95 ? "Latitude must be between 40.45 and 40.95." : null;
    case "longitude":
      return value < -74.3 || value > -73.65 ? "Longitude must be between −74.30 and −73.65." : null;
    case "minimum_nights":
      return !Number.isInteger(value) || value < 1 || value > 365
        ? "Enter a whole number between 1 and 365."
        : null;
    case "number_of_reviews":
      return !Number.isInteger(value) || value < 0 || value > 2000
        ? "Enter a whole number between 0 and 2,000."
        : null;
    case "reviews_per_month":
      return value < 0 || value > 100 ? "Enter a value between 0 and 100." : null;
    case "calculated_host_listings_count":
      return !Number.isInteger(value) || value < 1 || value > 1000
        ? "Enter a whole number between 1 and 1,000."
        : null;
    case "availability_365":
      return !Number.isInteger(value) || value < 0 || value > 365
        ? "Enter a whole number between 0 and 365."
        : null;
  }
}

function fmtUSD(value: number): string {
  return value.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const ROOM_ICONS: Record<RoomType, typeof Home> = {
  "Entire home/apt": Home,
  "Private room": BedDouble,
  "Shared room": MoonStar,
};

export function PredictView({ modelInfo }: PredictViewProps) {
  const boroughs = modelInfo?.supported_categories.neighbourhood_group ?? DEFAULT_BOROUGHS;
  const roomTypes = modelInfo?.supported_categories.room_type ?? DEFAULT_ROOM_TYPES;
  const boroughDefaults = modelInfo?.borough_defaults ?? FALLBACK_COORDS;

  const [borough, setBorough] = useState<Borough>(INITIAL_FORM.neighbourhood_group);
  const [roomType, setRoomType] = useState<RoomType>(INITIAL_FORM.room_type);
  const [strings, setStrings] = useState<NumericStrings>(() => toStrings(INITIAL_FORM));
  const [touched, setTouched] = useState<Partial<Record<NumericField, boolean>>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PredictionResponse | null>(null);
  const [resultSnapshot, setResultSnapshot] = useState<string | null>(null);
  const inputRefs = useRef<Partial<Record<NumericField, HTMLInputElement | null>>>({});

  const errors = useMemo(() => {
    const map = {} as Record<NumericField, string | null>;
    for (const field of NUMERIC_FIELDS) map[field] = validateField(field, strings[field]);
    return map;
  }, [strings]);

  const visibleError = (field: NumericField): string | null =>
    touched[field] || submitAttempted ? errors[field] : null;

  const hasAnyError = NUMERIC_FIELDS.some((f) => errors[f] !== null);
  const reviewsIsZero = Number(strings.number_of_reviews) === 0;

  /** Parsed request built from current form state (null while any field is invalid). */
  const currentRequest = useMemo<PredictionRequest | null>(() => {
    if (hasAnyError) return null;
    return {
      neighbourhood_group: borough,
      room_type: roomType,
      latitude: Number(strings.latitude),
      longitude: Number(strings.longitude),
      minimum_nights: Number(strings.minimum_nights),
      number_of_reviews: Number(strings.number_of_reviews),
      reviews_per_month: Number(strings.reviews_per_month),
      calculated_host_listings_count: Number(strings.calculated_host_listings_count),
      availability_365: Number(strings.availability_365),
    };
  }, [borough, roomType, strings, hasAnyError]);

  const isStale =
    result !== null &&
    resultSnapshot !== null &&
    (currentRequest === null || JSON.stringify(currentRequest) !== resultSnapshot);

  const applyRequest = (req: PredictionRequest) => {
    setBorough(req.neighbourhood_group);
    setRoomType(req.room_type);
    setStrings(toStrings(req));
    setTouched({});
    setSubmitAttempted(false);
  };

  const handleBoroughChange = (next: Borough) => {
    setBorough(next);
    const centroid = boroughDefaults[next];
    if (centroid) {
      setStrings((prev) => ({
        ...prev,
        latitude: String(centroid.latitude),
        longitude: String(centroid.longitude),
      }));
    }
  };

  const handleNumericChange = (field: NumericField, raw: string) => {
    setStrings((prev) => {
      const next = { ...prev, [field]: raw };
      if (field === "number_of_reviews" && Number(raw) === 0) {
        next.reviews_per_month = "0";
      }
      return next;
    });
  };

  const handleSlider = (field: NumericField, raw: string) => {
    handleNumericChange(field, raw);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitAttempted(true);
    setApiError(null);

    const firstInvalid = NUMERIC_FIELDS.find((f) => errors[f] !== null);
    if (firstInvalid || !currentRequest) {
      inputRefs.current[firstInvalid ?? "latitude"]?.focus();
      return;
    }

    setLoading(true);
    try {
      const response = await predictListingPrice(currentRequest);
      setResult(response);
      setResultSnapshot(JSON.stringify(currentRequest));
    } catch (err) {
      setApiError(err instanceof Error ? err.message : "Prediction request failed.");
      setResult(null);
      setResultSnapshot(null);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    applyRequest(INITIAL_FORM);
    setApiError(null);
    setResult(null);
    setResultSnapshot(null);
  };

  const priceCap = modelInfo?.outlier_treatment.thresholds.price_upper ?? 355.7;
  const minNightsCap = modelInfo?.outlier_treatment.thresholds.minimum_nights_upper ?? 30;
  const mae = modelInfo?.metrics.mae;
  const priceGaugePct = result ? Math.min(100, Math.max(3, (result.estimated_price_usd / priceCap) * 100)) : 0;

  const renderField = (
    field: NumericField,
    options: { icon?: typeof Star; disabled?: boolean; slider?: { min: number; max: number } } = {}
  ) => {
    const meta = FIELD_META[field];
    const error = visibleError(field);
    const Icon = options.icon;
    const sliderValue = Number(strings[field]);
    return (
      <div>
        <label
          htmlFor={field}
          className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]"
        >
          {Icon && <Icon className="h-3.5 w-3.5 text-[var(--text-primary)]" aria-hidden="true" />}
          {meta.label}
        </label>
        <input
          ref={(el) => {
            inputRefs.current[field] = el;
          }}
          id={field}
          type="number"
          inputMode={meta.inputMode}
          autoComplete="off"
          step={meta.step}
          disabled={options.disabled}
          value={strings[field]}
          onChange={(e) => handleNumericChange(field, e.target.value)}
          onBlur={() => setTouched((prev) => ({ ...prev, [field]: true }))}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${field}-hint ${error ? `${field}-error` : ""}`.trim()}
          className="glass-input w-full rounded-xl px-3.5 py-2.5 font-mono text-sm tabular-nums disabled:opacity-50"
        />
        {options.slider && !options.disabled && (
          <input
            type="range"
            aria-label={`${meta.label} slider`}
            min={options.slider.min}
            max={options.slider.max}
            step="1"
            value={Number.isNaN(sliderValue) ? options.slider.min : Math.min(options.slider.max, Math.max(options.slider.min, sliderValue))}
            onChange={(e) => handleSlider(field, e.target.value)}
            className="mt-2 w-full accent-[var(--text-primary)] cursor-pointer"
          />
        )}
        <p id={`${field}-hint`} className="mt-1 text-[11px] text-[var(--text-muted)]">
          {meta.hint}
        </p>
        {error && (
          <p id={`${field}-error`} role="alert" className="mt-1 flex items-center gap-1 text-[11px] font-medium text-[var(--error-text)]">
            <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
            {error}
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="animate-fade-in space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-[-0.02em] text-[var(--text-primary)]">Price Estimator</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Configure listing attributes and submit to the FastAPI model for real-time Linear Regression inference.
          </p>
        </div>
        <span className="glass-surface-subtle inline-flex items-center gap-1.5 self-start rounded-full px-3 py-1 font-mono text-[11px] whitespace-nowrap text-[var(--text-secondary)] sm:self-auto">
          <span className="rounded bg-[var(--btn-primary-bg)] px-1.5 py-px text-[10px] font-bold text-[var(--btn-primary-text)]">POST</span>
          /api/predict
        </span>
      </div>

      {/* Quick Presets */}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Preset listing profiles">
        <span className="mr-1 text-xs font-semibold text-[var(--text-muted)]">Quick presets:</span>
        {PRESET_PROFILES.map((preset) => {
          const active =
            borough === preset.values.neighbourhood_group &&
            roomType === preset.values.room_type &&
            strings.latitude === String(preset.values.latitude) &&
            strings.minimum_nights === String(preset.values.minimum_nights);
          return (
            <button
              key={preset.label}
              type="button"
              aria-pressed={active}
              onClick={() => applyRequest(preset.values)}
              className={`glass-surface-subtle cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors hover:border-[var(--glass-border-hover)] ${
                active ? "text-[var(--text-primary)]" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        {/* Glass Form Card */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="liquid-glass space-y-5 rounded-[28px] p-5 sm:p-6 xl:col-span-7"
        >
          {/* Borough & Room Type */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="neighbourhood_group" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Neighbourhood Group
              </label>
              <div className="relative">
                <select
                  id="neighbourhood_group"
                  value={borough}
                  onChange={(e) => handleBoroughChange(e.target.value as Borough)}
                  className="glass-input w-full appearance-none rounded-xl px-3.5 py-2.5 pr-10 text-sm font-medium"
                >
                  {boroughs.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
              </div>
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">Selecting a borough sets coordinates to its median location.</p>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">Room Type</span>
              <div className="grid grid-cols-3 gap-2" role="group" aria-label="Room Type">
                {roomTypes.map((r) => {
                  const selected = roomType === r;
                  const Icon = ROOM_ICONS[r] ?? Home;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRoomType(r)}
                      aria-pressed={selected}
                      className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-[11px] font-semibold transition-all sm:flex-row sm:justify-center sm:text-xs ${
                        selected
                          ? "text-[var(--nav-active-text)]"
                          : "border-[var(--glass-border)] bg-[var(--glass-subtle)] text-[var(--text-secondary)] hover:border-[var(--glass-border-hover)] hover:text-[var(--text-primary)]"
                      }`}
                      style={
                        selected
                          ? {
                              background: "var(--nav-active-bg)",
                              borderColor: "var(--nav-active-border)",
                              boxShadow: "inset 0 1px 0 var(--glass-highlight)",
                            }
                          : undefined
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {r}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Coordinates */}
          <div className="glass-surface-subtle space-y-3 rounded-xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-[var(--text-secondary)] uppercase">
                <MapPin className="h-3.5 w-3.5 text-[var(--text-primary)]" aria-hidden="true" />
                Geographic Coordinates (NYC Bounds)
              </div>
              <button
                type="button"
                onClick={() => handleBoroughChange(borough)}
                className="cursor-pointer text-xs font-semibold text-[var(--text-primary)] hover:underline"
              >
                Reset to {borough} center
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {renderField("latitude")}
              {renderField("longitude")}
            </div>
          </div>

          {/* Numeric Inputs */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              {renderField("minimum_nights", { icon: MoonStar, slider: { min: 1, max: 365 } })}
              <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                Training 95th percentile cap: {minNightsCap.toFixed(0)} nights — values above this are extrapolated.
              </p>
            </div>
            <div>{renderField("availability_365", { icon: CalendarCheck2, slider: { min: 0, max: 365 } })}</div>
            <div>{renderField("number_of_reviews", { icon: MessageSquareText })}</div>
            <div>{renderField("reviews_per_month", { disabled: reviewsIsZero })}</div>
            <div className="sm:col-span-2">{renderField("calculated_host_listings_count", { icon: BedDouble })}</div>
          </div>

          {apiError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border p-3 text-xs"
              style={{ background: "var(--error-bg)", borderColor: "var(--error-border)", color: "var(--error-text)" }}
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{apiError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={loading}
              aria-busy={loading}
              className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold shadow-sm transition-all hover:opacity-90 disabled:cursor-wait disabled:opacity-60 sm:flex-none"
              style={{ background: "var(--btn-primary-bg)", color: "var(--btn-primary-text)" }}
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Estimating…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  {result ? "Re-run Prediction" : "Predict Price"}
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="glass-surface-subtle inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full px-5 py-3 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--glass-border-hover)] hover:text-[var(--text-primary)]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset
            </button>
            {submitAttempted && hasAnyError && (
              <span className="text-xs font-medium text-[var(--error-text)]" role="alert">
                Fix the highlighted fields above.
              </span>
            )}
          </div>
        </form>

        {/* Sticky Result Panel */}
        <div className="space-y-4 xl:sticky xl:top-24 xl:col-span-5">
          <div className="liquid-glass rounded-[28px] p-6" aria-live="polite">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">Estimated Nightly Rate</h2>
              {result && !loading && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    isStale ? "text-[var(--callout-text)]" : "text-[var(--text-primary)]"
                  }`}
                  style={
                    isStale
                      ? { background: "var(--callout-bg)", border: "1px solid var(--callout-border)" }
                      : { background: "var(--status-ok-bg)", border: "1px solid var(--status-ok-border)" }
                  }
                >
                  {isStale ? (
                    <>
                      <RotateCcw className="h-3 w-3" aria-hidden="true" /> Inputs changed — re-run
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Up to date
                    </>
                  )}
                </span>
              )}
            </div>

            {!result && !loading && (
              <div
                className="mt-5 rounded-xl border border-dashed px-6 py-12 text-center"
                style={{ borderColor: "var(--glass-border)", background: "var(--glass-subtle)" }}
              >
                <div className="glass-surface-subtle mx-auto flex h-11 w-11 items-center justify-center rounded-full">
                  <Sparkles className="h-5 w-5 text-[var(--text-primary)]" aria-hidden="true" />
                </div>
                <p className="mt-3 text-sm font-semibold text-[var(--text-primary)]">Ready for Inference</p>
                <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-[var(--text-secondary)]">
                  Adjust the listing attributes in the form and click <strong>Predict Price</strong> to invoke the trained model.
                </p>
              </div>
            )}

            {loading && (
              <div className="glass-surface-subtle mt-5 rounded-xl px-6 py-12 text-center">
                <Loader2 className="mx-auto h-7 w-7 animate-spin text-[var(--text-primary)]" aria-hidden="true" />
                <p className="mt-3 text-sm font-semibold text-[var(--text-primary)]">Running inference pipeline…</p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">Applying preprocessing and Linear Regression coefficients</p>
              </div>
            )}

            {result && !loading && (
              <div className={`mt-5 space-y-5 transition-opacity duration-200 ${isStale ? "opacity-60" : ""}`}>
                <div
                  key={`${result.estimated_price_usd}-${resultSnapshot ?? ""}`}
                  className="animate-result-pop relative overflow-hidden rounded-[22px] border border-white/25 bg-gradient-to-br from-white/14 to-white/[0.04] p-6 text-[var(--text-primary)] shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_12px_32px_rgba(0,0,0,0.28)]"
                >
                  <div className="pointer-events-none absolute -top-10 -right-10 h-32 w-32 rounded-full bg-white/10 blur-2xl" aria-hidden="true" />
                  <div className="relative flex items-center justify-between text-xs text-[var(--text-secondary)]">
                    <span>Estimated Price ({result.currency} / night)</span>
                    <span className="glass-surface-subtle inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-primary)]">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      Model Output
                    </span>
                  </div>
                  <p className="relative mt-2.5 font-mono text-4xl font-bold tracking-tight text-[var(--text-primary)] tabular-nums sm:text-5xl">
                    {fmtUSD(result.estimated_price_usd)}
                  </p>
                  <p className="relative mt-2 text-xs text-[var(--text-secondary)]">
                    Raw Linear Regression output:{" "}
                    <span className="font-mono font-medium text-[var(--text-primary)]">{fmtUSD(result.raw_prediction_usd)}</span>
                  </p>

                  <div className="relative mt-4 border-t pt-3" style={{ borderColor: "var(--divider)" }}>
                    <div className="mb-1.5 flex justify-between text-[10px] font-mono text-[var(--text-secondary)]">
                      <span>$0</span>
                      <span>Training 95th pct cap: {fmtUSD(priceCap)}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full" style={{ background: "var(--bar-track)" }}>
                      <div
                        key={priceGaugePct}
                        className="animate-bar-grow h-full rounded-full"
                        style={{ width: `${priceGaugePct}%`, background: "var(--bar-positive)" }}
                      />
                    </div>
                    {mae !== undefined && (
                      <p className="mt-2 text-[11px] text-[var(--text-secondary)]">
                        Typical error on held-out test listings: <span className="font-mono font-medium text-[var(--text-primary)]">±{fmtUSD(mae)}</span>
                      </p>
                    )}
                  </div>
                </div>

                {result.warnings.length > 0 && (
                  <div className="space-y-2">
                    {result.warnings.map((w, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-2 rounded-xl border p-3 text-xs"
                        style={{ background: "var(--callout-bg)", borderColor: "var(--callout-border)", color: "var(--callout-text)" }}
                      >
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{w}</span>
                      </div>
                    ))}
                  </div>
                )}

                <dl className="divide-y text-xs" style={{ borderColor: "var(--divider)" }}>
                  <div className="flex justify-between py-2.5" style={{ borderColor: "var(--divider)" }}>
                    <dt className="text-[var(--text-secondary)]">Algorithm</dt>
                    <dd className="font-mono font-medium text-[var(--text-primary)]">{result.algorithm}</dd>
                  </div>
                  <div className="flex justify-between gap-2 py-2.5" style={{ borderColor: "var(--divider)" }}>
                    <dt className="text-[var(--text-secondary)]">Location</dt>
                    <dd className="text-right font-medium text-[var(--text-primary)]">
                      {result.input_echo.neighbourhood_group} ({result.input_echo.latitude.toFixed(4)},{" "}
                      {result.input_echo.longitude.toFixed(4)})
                    </dd>
                  </div>
                  <div className="flex justify-between py-2.5" style={{ borderColor: "var(--divider)" }}>
                    <dt className="text-[var(--text-secondary)]">Room Type</dt>
                    <dd className="font-medium text-[var(--text-primary)]">{result.input_echo.room_type}</dd>
                  </div>
                  <div className="flex justify-between py-2.5" style={{ borderColor: "var(--divider)" }}>
                    <dt className="text-[var(--text-secondary)]">Stay &amp; Availability</dt>
                    <dd className="font-mono text-[var(--text-primary)] tabular-nums">
                      min {result.input_echo.minimum_nights}n • {result.input_echo.availability_365}d/yr
                    </dd>
                  </div>
                </dl>

                <p className="glass-surface-subtle rounded-xl p-3 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  <strong className="text-[var(--text-primary)]">Disclaimer:</strong> {result.historical_data_notice}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
