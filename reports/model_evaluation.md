# Model Evaluation Report — Airbnb Price Predictor

## Model Summary
- **Algorithm:** LinearRegression (`scikit-learn`)
- **Target Variable:** `price` (USD per night, historical 2019 NYC Airbnb snapshot)
- **Train/Test Split:** 80/20 (`random_state=42`)
- **Final Encoded Feature Count:** 13
- **Intercept:** -18,601.1981

## Dataset & Outlier Treatment Summary
- **Raw Dataset Rows:** 48,895 (16 columns)
- **Cleaned Rows (after removing `price <= 0`):** 48,884
- **Initial Train / Test Split:** 39,107 / 9,777
- **Training-Derived 95th Percentile Thresholds:** `price <= 355.70 USD`, `minimum_nights <= 30`
- **Train Rows Removed (Outliers):** 2,523 (`minimum_nights >= 365`: 36)
- **Test Rows Removed (Same Training Thresholds):** 613 (`minimum_nights >= 365`: 7)
- **Final Train / Test Rows:** 36,584 / 9,164

## Evaluation Metrics (Held-Out Test Set)
| Metric | Value | Plain-Language Explanation |
| --- | ---: | --- |
| **R² Score** | `0.4654` | Explains **46.54%** of the variance in nightly listing prices within the trimmed test set. |
| **MAE** | `$38.60` | On average, predictions differ from the actual nightly price by **\$38.60**. |
| **MSE** | `2,815.34` | Average squared dollar error; penalizes large misses more heavily than small ones. |
| **RMSE** | `$53.06` | Square root of MSE — typical error magnitude in dollars (**\$53.06**), sensitive to larger errors. |

## Residual Diagnostics
- **Mean Residual (Actual - Predicted):** \$0.42
- **Residual Std. Dev.:** \$53.06
- **Median Residual:** -\$8.29
- **Negative Predicted Values:** 0

### Error Breakdown by Actual Price Tier
| Actual Price Tier | Test Listings | MAE | Mean Residual (Actual - Pred) | RMSE |
| --- | ---: | ---: | ---: | ---: |
| $1–$75 | 3,047 | \$26.08 | -\$21.93 | \$34.65 |
| $76–$150 | 3,633 | \$33.89 | -\$18.00 | \$41.45 |
| $151–$250 | 1,913 | \$40.71 | \$32.85 | \$52.76 |
| $251+ | 571 | \$128.22 | \$128.20 | \$136.08 |

## Fitted Linear Regression Coefficients
| Encoded Feature | Coefficient (USD) |
| --- | ---: |
| `neighbourhood_group_Brooklyn` | -6.3222 |
| `neighbourhood_group_Manhattan` | 25.3146 |
| `neighbourhood_group_Queens` | 6.4183 |
| `neighbourhood_group_Staten Island` | -81.5234 |
| `room_type_Private room` | -80.1063 |
| `room_type_Shared room` | -106.2324 |
| `latitude` | -68.2063 |
| `longitude` | -291.1921 |
| `minimum_nights` | -1.0798 |
| `number_of_reviews` | -0.0686 |
| `reviews_per_month` | -1.0903 |
| `calculated_host_listings_count` | 0.1344 |
| `availability_365` | 0.0760 |

## Key Limitations
- **Historical 2019 Data:** Predictions reflect NYC Airbnb pricing patterns from 2019 (`AB_NYC_2019.csv`), not live current-day market prices.
- **Trimmed Range Scope:** Model was trained and evaluated after trimming above the training 95th percentile (`price` and `minimum_nights`); luxury listings above that threshold fall outside the training regime.
- **Linear Assumptions:** Linear Regression cannot naturally capture nonlinear spatial hotspots, neighborhood micro-markets, or interactions (e.g., room type x borough).
- **Unobserved Factors:** Important real-world drivers such as bedroom/bathroom count, capacity, amenities, interior quality, seasonality, and proximity to transit are absent from `AB_NYC_2019.csv`.
