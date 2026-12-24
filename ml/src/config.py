"""Configuration loader and schema constants for LogiPredict AI."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import yaml

PROJECT_ROOT = Path(__file__).resolve().parents[2]
PARAMS_PATH = PROJECT_ROOT / "params.yaml"

# Columns that reveal post-order/post-shipment outcomes, are 100% null/constant,
# carry PII, or are redundant identifier duplicates.
LEAKAGE_COLUMNS: tuple[str, ...] = (
    "Delivery Status",
    "Days for shipping (real)",
    "shipping date (DateOrders)",
    "Order Status",
)

DROP_NON_PREDICTIVE_COLUMNS: tuple[str, ...] = (
    "Product Description",
    "Order Zipcode",
    "Customer Email",
    "Customer Password",
    "Customer Fname",
    "Customer Lname",
    "Customer Street",
    "Product Image",
    "Product Status",
    "Customer Id",
    "Order Customer Id",
    "Order Id",
    "Order Item Id",
    "Order Item Cardprod Id",
    "Product Card Id",
    "Category Id",
    "Product Category Id",
    "Department Id",
    # Exact algebraic/value duplicates in DataCoSupplyChainDataset.csv:
    "Order Profit Per Order",
    "Order Item Total",
    "Order Item Product Price",
)

NUMERIC_RAW_FEATURES: tuple[str, ...] = (
    "Days for shipment (scheduled)",
    "Benefit per order",
    "Sales per customer",
    "Order Item Discount",
    "Order Item Discount Rate",
    "Order Item Profit Ratio",
    "Order Item Quantity",
    "Sales",
    "Product Price",
    "Latitude",
    "Longitude",
)

ENGINEERED_NUMERIC_FEATURES: tuple[str, ...] = (
    "order_month",
    "order_dayofweek",
    "order_hour",
    "order_is_weekend",
    "discount_to_sales_ratio",
    "unit_revenue",
)

CATEGORICAL_FEATURES: tuple[str, ...] = (
    "Type",
    "Shipping Mode",
    "Customer Segment",
    "Market",
    "Order Region",
    "Department Name",
    "Category Name",
    "Order Country",
    "Customer Country",
    "Customer State",
)

ALL_MODEL_INPUT_FEATURES: tuple[str, ...] = (
    *NUMERIC_RAW_FEATURES,
    *ENGINEERED_NUMERIC_FEATURES,
    *CATEGORICAL_FEATURES,
)


def load_params(params_path: Path | None = None) -> dict[str, Any]:
    """Load pipeline parameters from params.yaml."""
    path = params_path or PARAMS_PATH
    with path.open("r", encoding="utf-8") as fh:
        return yaml.safe_load(fh)
