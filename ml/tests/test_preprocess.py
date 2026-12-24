"""Tests for data preprocessing, leakage prevention, and order-grouped splitting."""

from __future__ import annotations

import pandas as pd
import pytest

from ml.src.config import ALL_MODEL_INPUT_FEATURES, LEAKAGE_COLUMNS
from ml.src.data.preprocess import (
    assert_no_leakage_columns,
    clean_dataset,
    engineer_prediction_time_features,
    split_by_chronological_order,
)
from ml.src.features.build_features import build_preprocessor, select_model_inputs


def _sample_raw_df() -> pd.DataFrame:
    rows = []
    for i in range(1, 21):
        order_id = (i - 1) // 2 + 1  # 10 distinct orders, 2 items each
        rows.append(
            {
                "Type": "DEBIT" if i % 2 == 0 else "TRANSFER",
                "Days for shipping (real)": 4 if i % 3 == 0 else 2,
                "Days for shipment (scheduled)": 2 if i % 2 == 0 else 4,
                "Benefit per order": 25.0 + i,
                "Sales per customer": 150.0 + i * 5,
                "Delivery Status": "Late delivery" if i % 2 == 0 else "Advance shipping",
                "Late_delivery_risk": 1 if i % 2 == 0 else 0,
                "Category Id": 17,
                "Category Name": "Cleats",
                "Customer City": "Caguas",
                "Customer Country": "Puerto Rico",
                "Customer Email": "XXXXXXXXX",
                "Customer Fname": "Mary",
                "Customer Id": 100 + order_id,
                "Customer Lname": "Smith",
                "Customer Password": "XXXXXXXXX",
                "Customer Segment": "Consumer",
                "Customer State": "PR",
                "Customer Street": "123 Main St",
                "Customer Zipcode": 725.0,
                "Department Id": 4,
                "Department Name": "Apparel",
                "Latitude": 18.23,
                "Longitude": -66.04,
                "Market": "LATAM" if i % 2 == 0 else "Europe",
                "Order City": "Mexico City",
                "Order Country": "Mexico" if i % 2 == 0 else "France",
                "Order Customer Id": 100 + order_id,
                "order date (DateOrders)": f"2017-01-{order_id:02d} 10:30:00",
                "Order Id": order_id,
                "Order Item Cardprod Id": 365,
                "Order Item Discount": 10.0,
                "Order Item Discount Rate": 0.05,
                "Order Item Id": i,
                "Order Item Product Price": 100.0,
                "Order Item Profit Ratio": 0.2,
                "Order Item Quantity": 2,
                "Sales": 200.0,
                "Order Item Total": 150.0 + i * 5,
                "Order Profit Per Order": 25.0 + i,
                "Order Region": "Central America" if i % 2 == 0 else "Western Europe",
                "Order State": "CDMX",
                "Order Status": "COMPLETE",
                "Order Zipcode": float("nan"),
                "Product Card Id": 365,
                "Product Category Id": 17,
                "Product Description": float("nan"),
                "Product Image": "http://example.com/img.jpg",
                "Product Name": "Shoe",
                "Product Price": 100.0,
                "Product Status": 0,
                "shipping date (DateOrders)": f"2017-01-{order_id + 2:02d} 10:30:00",
                "Shipping Mode": "Second Class" if i % 2 == 0 else "Standard Class",
            }
        )
    return pd.DataFrame(rows)


def test_no_leakage_in_model_features():
    assert_no_leakage_columns(ALL_MODEL_INPUT_FEATURES)
    for col in LEAKAGE_COLUMNS:
        assert col not in ALL_MODEL_INPUT_FEATURES


def test_leakage_guard_raises_on_forbidden_column():
    with pytest.raises(AssertionError):
        assert_no_leakage_columns(["Shipping Mode", "Delivery Status"])


def test_clean_and_chronological_order_split_disjoint():
    raw = _sample_raw_df()
    cleaned = clean_dataset(raw)
    train_df, val_df, test_df = split_by_chronological_order(cleaned, val_size=0.2, test_size=0.2)

    assert len(train_df) + len(val_df) + len(test_df) == len(cleaned)
    train_orders = set(train_df["Order Id"])
    val_orders = set(val_df["Order Id"])
    test_orders = set(test_df["Order Id"])
    assert train_orders.isdisjoint(val_orders)
    assert train_orders.isdisjoint(test_orders)
    assert val_orders.isdisjoint(test_orders)


def test_single_row_inference_feature_engineering_and_preprocessor():
    raw = _sample_raw_df()
    cleaned = clean_dataset(raw)
    preprocessor = build_preprocessor(scale_numeric=True, min_category_frequency=1)
    X_train = select_model_inputs(cleaned)
    preprocessor.fit(X_train)

    # Single-row payload without Order Id or leakage columns
    single = pd.DataFrame(
        [
            {
                "Days for shipment (scheduled)": 1,
                "Benefit per order": 20.0,
                "Sales per customer": 180.0,
                "Order Item Discount": 20.0,
                "Order Item Discount Rate": 0.1,
                "Order Item Profit Ratio": 0.15,
                "Order Item Quantity": 2,
                "Sales": 200.0,
                "Product Price": 100.0,
                "Latitude": 18.23,
                "Longitude": -66.04,
                "order date (DateOrders)": "2026-12-07 14:00:00",
                "Type": "DEBIT",
                "Shipping Mode": "First Class",
                "Customer Segment": "Consumer",
                "Market": "Europe",
                "Order Region": "Western Europe",
                "Department Name": "Apparel",
                "Category Name": "Cleats",
                "Order Country": "France",
                "Customer Country": "Puerto Rico",
                "Customer State": "PR",
            }
        ]
    )
    engineered = engineer_prediction_time_features(single)
    transformed = preprocessor.transform(select_model_inputs(engineered))
    assert transformed.shape[0] == 1
    assert transformed.shape[1] > 10
