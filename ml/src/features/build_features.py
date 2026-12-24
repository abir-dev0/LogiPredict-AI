"""Scikit-learn preprocessing pipeline builder for LogiPredict AI."""

from __future__ import annotations

from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from ml.src.config import (
    ALL_MODEL_INPUT_FEATURES,
    CATEGORICAL_FEATURES,
    ENGINEERED_NUMERIC_FEATURES,
    NUMERIC_RAW_FEATURES,
)


def get_feature_groups() -> tuple[list[str], list[str]]:
    """Return numeric and categorical feature column lists used by ML models."""
    numeric_features = [*NUMERIC_RAW_FEATURES, *ENGINEERED_NUMERIC_FEATURES]
    categorical_features = list(CATEGORICAL_FEATURES)
    return numeric_features, categorical_features


def build_preprocessor(
    scale_numeric: bool = True,
    sparse_output: bool = False,
    min_category_frequency: int = 100,
) -> ColumnTransformer:
    """Build a leakage-free ColumnTransformer compatible with linear, tree, and SHAP models.

    Args:
        scale_numeric: Whether to apply StandardScaler to numeric columns.
        sparse_output: Whether OneHotEncoder outputs sparse matrices.
        min_category_frequency: Group rare high-cardinality categories (e.g. Order Country).
    """
    numeric_features, categorical_features = get_feature_groups()

    numeric_steps: list[tuple[str, object]] = [
        ("imputer", SimpleImputer(strategy="median")),
    ]
    if scale_numeric:
        numeric_steps.append(("scaler", StandardScaler()))

    categorical_steps: list[tuple[str, object]] = [
        ("imputer", SimpleImputer(strategy="constant", fill_value="Unknown")),
        (
            "encoder",
            OneHotEncoder(
                handle_unknown="infrequent_if_exist",
                min_frequency=min_category_frequency,
                sparse_output=sparse_output,
            ),
        ),
    ]

    return ColumnTransformer(
        transformers=[
            ("num", Pipeline(numeric_steps), numeric_features),
            ("cat", Pipeline(categorical_steps), categorical_features),
        ],
        remainder="drop",
        verbose_feature_names_out=False,
    )


def select_model_inputs(df):
    """Select ordered model input columns, verifying all exist."""
    missing = [c for c in ALL_MODEL_INPUT_FEATURES if c not in df.columns]
    if missing:
        raise ValueError(f"Missing model input columns: {missing}")
    return df[list(ALL_MODEL_INPUT_FEATURES)].copy()
