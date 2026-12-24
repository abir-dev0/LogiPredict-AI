"""Data ingestion, validation, cleaning, and chronological order-grouped splitting."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

from ml.src.config import (
    ALL_MODEL_INPUT_FEATURES,
    CATEGORICAL_FEATURES,
    DROP_NON_PREDICTIVE_COLUMNS,
    LEAKAGE_COLUMNS,
    NUMERIC_RAW_FEATURES,
    PROJECT_ROOT,
    load_params,
)

TARGET_CLASSIFICATION = "Late_delivery_risk"
TARGET_REGRESSION = "Days for shipping (real)"
ORDER_DATE_COL = "order date (DateOrders)"
ORDER_ID_COL = "Order Id"
DELIVERY_STATUS_COL = "Delivery Status"


def load_raw_dataset(raw_path: Path | None = None, encoding: str = "latin1") -> pd.DataFrame:
    """Load the raw DataCo Supply Chain CSV dataset."""
    params = load_params()
    path = raw_path or (PROJECT_ROOT / params["data"]["raw_path"])
    if not path.exists():
        raise FileNotFoundError(f"Raw dataset not found at {path}")
    return pd.read_csv(path, encoding=encoding)


def engineer_prediction_time_features(df: pd.DataFrame) -> pd.DataFrame:
    """Create strictly pre-shipment features usable at both training and API inference time.

    Works identically for full historical DataFrames and single-row API payloads.
    """
    out = df.copy()

    # Parse order timestamp if present; fall back to existing engineered columns if passed directly.
    if ORDER_DATE_COL in out.columns:
        order_dt = pd.to_datetime(out[ORDER_DATE_COL], errors="coerce")
        out["order_month"] = order_dt.dt.month.fillna(1).astype(int)
        out["order_dayofweek"] = order_dt.dt.dayofweek.fillna(0).astype(int)
        out["order_hour"] = order_dt.dt.hour.fillna(12).astype(int)
        out["order_is_weekend"] = (out["order_dayofweek"] >= 5).astype(int)
    else:
        for col, default in (
            ("order_month", 1),
            ("order_dayofweek", 0),
            ("order_hour", 12),
            ("order_is_weekend", 0),
        ):
            if col not in out.columns:
                out[col] = default

    sales = pd.to_numeric(out["Sales"], errors="coerce").replace(0, np.nan)
    qty = pd.to_numeric(out["Order Item Quantity"], errors="coerce").replace(0, np.nan)
    discount = pd.to_numeric(out["Order Item Discount"], errors="coerce").fillna(0.0)
    sales_per_cust = pd.to_numeric(out["Sales per customer"], errors="coerce").fillna(0.0)

    out["discount_to_sales_ratio"] = (discount / sales).fillna(0.0).clip(0.0, 1.0)
    out["unit_revenue"] = (sales_per_cust / qty).fillna(0.0)

    # Clean whitespace in categorical columns
    for col in CATEGORICAL_FEATURES:
        if col in out.columns:
            out[col] = out[col].astype("string").str.strip().fillna("Unknown")

    return out


def clean_dataset(df: pd.DataFrame) -> pd.DataFrame:
    """Clean raw records while preserving targets and grouping keys for split/evaluation."""
    cleaned = df.drop_duplicates().copy()

    # Validate required columns exist
    required = set(NUMERIC_RAW_FEATURES) | set(CATEGORICAL_FEATURES) | {TARGET_CLASSIFICATION}
    missing = required - set(cleaned.columns)
    if missing:
        raise ValueError(f"Missing required columns in dataset: {sorted(missing)}")

    # Drop 100%-null / PII / redundant non-predictive columns, keeping Order Id and order date for splitting
    cols_to_drop = [
        c
        for c in DROP_NON_PREDICTIVE_COLUMNS
        if c in cleaned.columns and c not in {ORDER_ID_COL, ORDER_DATE_COL}
    ]
    cleaned = cleaned.drop(columns=cols_to_drop)
    cleaned = engineer_prediction_time_features(cleaned)

    # Ensure numeric raw features are numeric
    for col in NUMERIC_RAW_FEATURES:
        cleaned[col] = pd.to_numeric(cleaned[col], errors="coerce")

    return cleaned


def split_by_chronological_order(
    df: pd.DataFrame,
    val_size: float = 0.1,
    test_size: float = 0.2,
) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    """Split dataset chronologically by order timestamp and Order Id so no order spans splits."""
    if not (0 < val_size < 0.5 and 0 < test_size < 0.5 and (val_size + test_size) < 0.8):
        raise ValueError("Invalid val_size / test_size proportions.")

    order_meta = (
        df[[ORDER_ID_COL, ORDER_DATE_COL]]
        .assign(_order_dt=lambda d: pd.to_datetime(d[ORDER_DATE_COL]))
        .groupby(ORDER_ID_COL, as_index=False)["_order_dt"]
        .min()
        .sort_values(["_order_dt", ORDER_ID_COL], kind="mergesort")
        .reset_index(drop=True)
    )

    n_orders = len(order_meta)
    train_end = int(n_orders * (1.0 - val_size - test_size))
    val_end = int(n_orders * (1.0 - test_size))

    train_ids = set(order_meta.iloc[:train_end][ORDER_ID_COL])
    val_ids = set(order_meta.iloc[train_end:val_end][ORDER_ID_COL])
    test_ids = set(order_meta.iloc[val_end:][ORDER_ID_COL])

    train_df = df[df[ORDER_ID_COL].isin(train_ids)].reset_index(drop=True)
    val_df = df[df[ORDER_ID_COL].isin(val_ids)].reset_index(drop=True)
    test_df = df[df[ORDER_ID_COL].isin(test_ids)].reset_index(drop=True)

    return train_df, val_df, test_df


def assert_no_leakage_columns(feature_columns: list[str] | tuple[str, ...]) -> None:
    """Guardrail ensuring no post-outcome leakage column enters model inputs."""
    forbidden = set(LEAKAGE_COLUMNS) | set(DROP_NON_PREDICTIVE_COLUMNS) | {TARGET_CLASSIFICATION}
    overlap = forbidden.intersection(feature_columns)
    if overlap:
        raise AssertionError(f"Leakage or forbidden columns detected in features: {sorted(overlap)}")


def run_preprocessing(output_dir: Path | None = None) -> dict[str, Any]:
    """Execute end-to-end preprocessing and persist splits + Orange sample."""
    params = load_params()
    out_dir = output_dir or (PROJECT_ROOT / params["data"]["processed_dir"])
    out_dir.mkdir(parents=True, exist_ok=True)

    raw_df = load_raw_dataset()
    cleaned_df = clean_dataset(raw_df)

    train_df, val_df, test_df = split_by_chronological_order(
        cleaned_df,
        val_size=float(params["data"]["val_size"]),
        test_size=float(params["data"]["test_size"]),
    )

    # Verify strict prediction-time feature list
    assert_no_leakage_columns(ALL_MODEL_INPUT_FEATURES)

    train_df.to_parquet(out_dir / "train.parquet", index=False)
    val_df.to_parquet(out_dir / "val.parquet", index=False)
    test_df.to_parquet(out_dir / "test.parquet", index=False)

    # Export a stratified 20k prediction-time sample CSV for Orange Data Mining visual exploration
    orange_cols = [*ALL_MODEL_INPUT_FEATURES, TARGET_CLASSIFICATION, TARGET_REGRESSION]
    orange_sample = (
        cleaned_df[orange_cols]
        .sample(n=min(20000, len(cleaned_df)), random_state=int(params["training"]["random_state"]))
        .reset_index(drop=True)
    )
    orange_sample.to_csv(out_dir / "orange_sample.csv", index=False)

    summary = {
        "raw_rows": int(len(raw_df)),
        "cleaned_rows": int(len(cleaned_df)),
        "train_rows": int(len(train_df)),
        "val_rows": int(len(val_df)),
        "test_rows": int(len(test_df)),
        "train_late_rate": float(train_df[TARGET_CLASSIFICATION].mean()),
        "val_late_rate": float(val_df[TARGET_CLASSIFICATION].mean()),
        "test_late_rate": float(test_df[TARGET_CLASSIFICATION].mean()),
        "n_model_input_features": len(ALL_MODEL_INPUT_FEATURES),
    }
    with (out_dir / "preprocess_summary.json").open("w", encoding="utf-8") as fh:
        json.dump(summary, fh, indent=2)

    return summary


if __name__ == "__main__":
    result = run_preprocessing()
    print(json.dumps(result, indent=2))
