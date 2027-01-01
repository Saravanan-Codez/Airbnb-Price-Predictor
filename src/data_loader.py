"""Reusable data loading and integrity validation utilities for Airbnb Price Predictor."""

from __future__ import annotations

from pathlib import Path
from typing import Any, Sequence

import pandas as pd

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DATASET_PATH = PROJECT_ROOT / "data" / "raw" / "AB_NYC_2019.csv"

EXPECTED_COLUMNS: tuple[str, ...] = (
    "id",
    "name",
    "host_id",
    "host_name",
    "neighbourhood_group",
    "neighbourhood",
    "latitude",
    "longitude",
    "room_type",
    "price",
    "minimum_nights",
    "number_of_reviews",
    "last_review",
    "reviews_per_month",
    "calculated_host_listings_count",
    "availability_365",
)


def load_dataset(file_path: str | Path = DEFAULT_DATASET_PATH) -> pd.DataFrame:
    """Load a CSV dataset into a Pandas DataFrame without modifying the source file.

    Args:
        file_path: Path to the CSV file. Defaults to ``data/raw/AB_NYC_2019.csv``.

    Returns:
        A Pandas DataFrame containing the raw CSV contents.

    Raises:
        FileNotFoundError: If ``file_path`` does not exist or is not a file.
        ValueError: If the CSV file is empty or cannot be parsed.
        OSError: If the file cannot be read due to OS or permission errors.
    """
    path = Path(file_path)

    if not path.exists():
        raise FileNotFoundError(
            f"Dataset file not found at '{path}'. "
            "Please download 'AB_NYC_2019.csv' (New York City Airbnb Open Data from Kaggle) "
            f"and place it at '{DEFAULT_DATASET_PATH}'."
        )

    if not path.is_file():
        raise FileNotFoundError(f"Expected a file at '{path}', but found a directory or non-file.")

    try:
        return pd.read_csv(path)
    except pd.errors.EmptyDataError as exc:
        raise ValueError(f"The dataset file at '{path}' is empty.") from exc
    except pd.errors.ParserError as exc:
        raise ValueError(f"Failed to parse CSV file at '{path}': {exc}") from exc


def validate_required_columns(
    df: pd.DataFrame,
    required_columns: Sequence[str] = EXPECTED_COLUMNS,
    raise_on_missing: bool = False,
) -> tuple[bool, list[str]]:
    """Check whether all expected columns are present in the DataFrame.

    Args:
        df: Input DataFrame to inspect.
        required_columns: Column names required to be present.
        raise_on_missing: If True, raise ``ValueError`` when any required column is missing.

    Returns:
        A tuple ``(is_valid, missing_columns)`` where ``is_valid`` is True when
        all required columns exist and ``missing_columns`` lists any missing ones.

    Raises:
        TypeError: If ``df`` is not a Pandas DataFrame.
        ValueError: If ``raise_on_missing`` is True and columns are missing.
    """
    if not isinstance(df, pd.DataFrame):
        raise TypeError("Expected 'df' to be a pandas.DataFrame.")

    existing_columns = set(df.columns)
    missing_columns = [col for col in required_columns if col not in existing_columns]
    is_valid = len(missing_columns) == 0

    if not is_valid and raise_on_missing:
        raise ValueError(f"Missing required columns: {', '.join(missing_columns)}")

    return is_valid, missing_columns


def get_dataset_dimensions(df: pd.DataFrame) -> tuple[int, int]:
    """Return the ``(num_rows, num_columns)`` dimensions of a DataFrame.

    Args:
        df: Input DataFrame.

    Returns:
        Tuple containing ``(number_of_rows, number_of_columns)``.

    Raises:
        TypeError: If ``df`` is not a Pandas DataFrame.
    """
    if not isinstance(df, pd.DataFrame):
        raise TypeError("Expected 'df' to be a pandas.DataFrame.")

    return int(df.shape[0]), int(df.shape[1])


def collect_dataset_metadata(
    df: pd.DataFrame,
    file_path: str | Path | None = None,
) -> dict[str, Any]:
    """Collect non-mutating metadata and summary statistics from a DataFrame.

    Args:
        df: Input DataFrame.
        file_path: Optional path to the source CSV file for filename and size metadata.

    Returns:
        Dictionary with dimensions, columns, dtypes, duplicate count, missing counts,
        and basic numerical statistics.
    """
    rows, cols = get_dataset_dimensions(df)
    path = Path(file_path) if file_path is not None else None
    file_size_bytes = path.stat().st_size if path is not None and path.is_file() else None

    return {
        "filename": path.name if path is not None else None,
        "file_size_bytes": file_size_bytes,
        "num_rows": rows,
        "num_columns": cols,
        "columns": list(df.columns),
        "dtypes": df.dtypes.astype(str).to_dict(),
        "duplicate_count": int(df.duplicated().sum()),
        "missing_values": df.isna().sum().astype(int).to_dict(),
        "numerical_summary": df.describe(),
    }


def display_dataset_info(
    df: pd.DataFrame,
    file_path: str | Path | None = None,
) -> dict[str, Any]:
    """Print dataset inspection details to stdout without modifying the DataFrame.

    Args:
        df: Input DataFrame.
        file_path: Optional path to the source CSV file.

    Returns:
        The collected metadata dictionary from :func:`collect_dataset_metadata`.
    """
    metadata = collect_dataset_metadata(df, file_path=file_path)
    is_valid, missing_columns = validate_required_columns(df)

    print("=== Dataset Inspection Summary ===")
    if metadata["filename"] is not None:
        size_mb = (
            f"{metadata['file_size_bytes'] / (1024 * 1024):.2f} MB ({metadata['file_size_bytes']:,} bytes)"
            if metadata["file_size_bytes"] is not None
            else "Unknown"
        )
        print(f"Filename: {metadata['filename']}")
        print(f"File Size: {size_mb}")

    print(f"Dimensions: {metadata['num_rows']:,} rows x {metadata['num_columns']} columns")
    print(f"Required Columns Present: {is_valid}")
    if missing_columns:
        print(f"Missing Required Columns: {', '.join(missing_columns)}")
    print(f"Duplicate Records: {metadata['duplicate_count']:,}")

    print("\n--- Column Names & Data Types ---")
    for col, dtype in metadata["dtypes"].items():
        missing = metadata["missing_values"][col]
        print(f"  - {col}: {dtype} (missing: {missing:,})")

    print("\n--- First 5 Rows ---")
    print(df.head(5))

    print("\n--- Last 5 Rows ---")
    print(df.tail(5))

    print("\n--- Basic Numerical Statistics ---")
    print(metadata["numerical_summary"])

    return metadata


def generate_inspection_report(
    df: pd.DataFrame,
    dataset_path: str | Path = DEFAULT_DATASET_PATH,
    output_path: str | Path = PROJECT_ROOT / "reports" / "dataset_inspection.md",
) -> Path:
    """Write a Markdown dataset inspection report from the loaded DataFrame.

    Args:
        df: Loaded raw DataFrame.
        dataset_path: Path to the source CSV file.
        output_path: Destination Markdown file path.

    Returns:
        Path to the generated report file.
    """
    metadata = collect_dataset_metadata(df, file_path=dataset_path)
    is_valid, missing_columns = validate_required_columns(df)
    size_bytes = metadata["file_size_bytes"] or 0
    size_mb = size_bytes / (1024 * 1024)

    schema_rows = "\n".join(
        f"| `{col}` | `{metadata['dtypes'][col]}` | {metadata['missing_values'][col]:,} |"
        for col in metadata["columns"]
    )
    stats_md = metadata["numerical_summary"].round(4).to_string()

    report_lines = [
        "# Dataset Inspection Report",
        "",
        "## Overview",
        f"- **Dataset Filename:** `{metadata['filename'] or 'Unknown'}`",
        f"- **File Size:** {size_mb:.2f} MB ({size_bytes:,} bytes)",
        f"- **Number of Records:** {metadata['num_rows']:,}",
        f"- **Number of Features:** {metadata['num_columns']}",
        f"- **Duplicate Record Count:** {metadata['duplicate_count']:,}",
        f"- **All Expected Columns Present:** {'Yes' if is_valid else 'No'}",
    ]

    if missing_columns:
        report_lines.append(f"- **Missing Expected Columns:** {', '.join(missing_columns)}")

    report_lines.extend(
        [
            "",
            "## Column Names, Data Types & Missing Values",
            "| Column Name | Data Type | Missing Value Count |",
            "| --- | --- | ---: |",
            schema_rows,
            "",
            "## Basic Numerical Statistics",
            "```text",
            stats_md,
            "```",
            "",
            "## First 5 Rows",
            "```text",
            df.head(5).to_string(),
            "```",
            "",
            "## Last 5 Rows",
            "```text",
            df.tail(5).to_string(),
            "```",
            "",
        ]
    )

    out_path = Path(output_path)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text("\n".join(report_lines), encoding="utf-8")
    return out_path


def main() -> int:
    """Run dataset loading, validation, and report generation from the CLI."""
    try:
        df = load_dataset(DEFAULT_DATASET_PATH)
    except FileNotFoundError as exc:
        print(f"[ERROR] {exc}")
        return 1
    except (ValueError, OSError) as exc:
        print(f"[ERROR] Unable to read dataset: {exc}")
        return 1

    display_dataset_info(df, file_path=DEFAULT_DATASET_PATH)
    is_valid, missing_columns = validate_required_columns(df)
    if not is_valid:
        print(f"\n[WARNING] Missing required columns: {', '.join(missing_columns)}")
        return 1

    report_path = generate_inspection_report(df, dataset_path=DEFAULT_DATASET_PATH)
    print(f"\nInspection report written to: {report_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
