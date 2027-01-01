export type Borough = "Bronx" | "Brooklyn" | "Manhattan" | "Queens" | "Staten Island";
export type RoomType = "Entire home/apt" | "Private room" | "Shared room";

export interface HealthResponse {
  status: "ok" | "degraded";
  model_loaded: boolean;
  metadata_loaded: boolean;
  algorithm: string | null;
  error: string | null;
}

export interface PriceTierStat {
  tier: string;
  count: number;
  mae: number;
  mean_residual: number;
  rmse: number;
}

export interface ModelInfoResponse {
  model_name: string;
  algorithm: string;
  library: string;
  target: string;
  trained_at_utc: string;
  historical_data_notice: string;
  dataset: {
    name: string;
    source: string;
    raw_rows: number;
    raw_columns: number;
    cleaned_rows: number;
    cleaned_columns: number;
    duplicate_rows: number;
    test_size: number;
    random_state: number;
    train_rows_before_trim: number;
    test_rows_before_trim: number;
    train_rows_after_trim: number;
    test_rows_after_trim: number;
    total_rows_after_trim: number;
    unique_neighbourhoods_raw: number;
  };
  cleaning: {
    initial_rows: number;
    initial_columns: number;
    missing_before_cleaning: Record<string, number>;
    reviews_per_month_imputed_zero: number;
    dropped_columns: string[];
    invalid_price_rows_removed: number;
    remaining_na_rows_removed: number;
    cleaned_rows: number;
    missing_after_cleaning: number;
  };
  outlier_treatment: {
    strategy: string;
    thresholds: {
      percentile: number;
      price_upper: number;
      minimum_nights_upper: number;
    };
    train: {
      rows_before: number;
      rows_after: number;
      rows_removed: number;
      price_outliers_count: number;
      minimum_nights_outliers_count: number;
      minimum_nights_ge_365_count: number;
      both_outliers_overlap_count: number;
    };
    test: {
      rows_before: number;
      rows_after: number;
      rows_removed: number;
      price_outliers_count: number;
      minimum_nights_outliers_count: number;
      minimum_nights_ge_365_count: number;
      both_outliers_overlap_count: number;
    };
    total_rows_removed: number;
  };
  input_features: string[];
  categorical_features: string[];
  numerical_features: string[];
  supported_categories: {
    neighbourhood_group: Borough[];
    room_type: RoomType[];
  };
  reference_categories_dropped: Record<string, string>;
  feature_ranges: Record<string, { min: number; median: number; max: number }>;
  borough_defaults: Record<Borough, { latitude: number; longitude: number }>;
  encoded_feature_names: string[];
  intercept: number;
  coefficients: Record<string, number>;
  metrics: {
    r2: number;
    mae: number;
    mse: number;
    rmse: number;
  };
  residuals: {
    mean_residual: number;
    std_residual: number;
    median_residual: number;
    min_residual: number;
    max_residual: number;
    negative_prediction_count: number;
    price_tier_breakdown: PriceTierStat[];
  };
  artifact_filename: string;
}

export interface PredictionRequest {
  neighbourhood_group: Borough;
  room_type: RoomType;
  latitude: number;
  longitude: number;
  minimum_nights: number;
  number_of_reviews: number;
  reviews_per_month: number;
  calculated_host_listings_count: number;
  availability_365: number;
}

export interface PredictionResponse {
  estimated_price_usd: number;
  raw_prediction_usd: number;
  currency: string;
  model_name: string;
  algorithm: string;
  historical_data_notice: string;
  warnings: string[];
  input_echo: PredictionRequest;
}
