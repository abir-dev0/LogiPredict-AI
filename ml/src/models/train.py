"""Train and compare Scikit-learn classification and duration regression models."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import (
    HistGradientBoostingClassifier,
    HistGradientBoostingRegressor,
    RandomForestClassifier,
    RandomForestRegressor,
)
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.pipeline import Pipeline

from ml.src.config import ALL_MODEL_INPUT_FEATURES, PROJECT_ROOT, load_params
from ml.src.data.preprocess import (
    DELIVERY_STATUS_COL,
    TARGET_CLASSIFICATION,
    TARGET_REGRESSION,
    assert_no_leakage_columns,
)
from ml.src.features.build_features import build_preprocessor, select_model_inputs
from ml.src.models.evaluate import (
    compute_classification_metrics,
    compute_regression_metrics,
    find_optimal_threshold,
    save_classification_diagnostics,
)


def _load_splits(processed_dir: Path) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    train_df = pd.read_parquet(processed_dir / "train.parquet")
    val_df = pd.read_parquet(processed_dir / "val.parquet")
    test_df = pd.read_parquet(processed_dir / "test.parquet")
    return train_df, val_df, test_df


def train_classification_models(
    train_df: pd.DataFrame,
    val_df: pd.DataFrame,
    test_df: pd.DataFrame,
    random_state: int = 42,
    n_jobs: int = -1,
) -> tuple[dict[str, Any], Pipeline, str, float]:
    """Train Logistic Regression, Random Forest, and Gradient Boosting classifiers."""
    assert_no_leakage_columns(ALL_MODEL_INPUT_FEATURES)

    X_train = select_model_inputs(train_df)
    y_train = train_df[TARGET_CLASSIFICATION].to_numpy(dtype=int)

    X_val = select_model_inputs(val_df)
    y_val = val_df[TARGET_CLASSIFICATION].to_numpy(dtype=int)

    X_test = select_model_inputs(test_df)
    y_test = test_df[TARGET_CLASSIFICATION].to_numpy(dtype=int)

    candidates: dict[str, tuple[bool, Any]] = {
        "logistic_regression": (
            True,
            LogisticRegression(
                max_iter=1000,
                class_weight="balanced",
                random_state=random_state,
            ),
        ),
        "random_forest": (
            False,
            RandomForestClassifier(
                n_estimators=100,
                max_depth=14,
                min_samples_leaf=10,
                max_samples=0.6,
                class_weight="balanced",
                n_jobs=n_jobs,
                random_state=random_state,
            ),
        ),
        "gradient_boosting": (
            False,
            HistGradientBoostingClassifier(
                max_iter=200,
                max_depth=8,
                learning_rate=0.08,
                min_samples_leaf=20,
                class_weight="balanced",
                random_state=random_state,
            ),
        ),
    }

    results: dict[str, Any] = {}
    trained_pipelines: dict[str, Pipeline] = {}
    test_probs: dict[str, np.ndarray] = {}
    best_thresholds: dict[str, float] = {}

    for name, (scale_num, estimator) in candidates.items():
        print(f"[classification] Training {name}...", flush=True)
        pipe = Pipeline(
            steps=[
                ("preprocessor", build_preprocessor(scale_numeric=scale_num)),
                ("model", estimator),
            ]
        )
        pipe.fit(X_train, y_train)

        val_prob = pipe.predict_proba(X_val)[:, 1]
        best_thr = find_optimal_threshold(y_val, val_prob)
        test_prob = pipe.predict_proba(X_test)[:, 1]

        results[name] = {
            "val_default_05": compute_classification_metrics(y_val, val_prob, threshold=0.5),
            "val_tuned": compute_classification_metrics(y_val, val_prob, threshold=best_thr),
            "test_default_05": compute_classification_metrics(y_test, test_prob, threshold=0.5),
            "test": compute_classification_metrics(y_test, test_prob, threshold=best_thr),
        }
        trained_pipelines[name] = pipe
        test_probs[name] = test_prob
        best_thresholds[name] = best_thr

    best_name = max(results.keys(), key=lambda k: results[k]["val_tuned"]["roc_auc"])
    best_threshold = best_thresholds[best_name]

    reports_dir = PROJECT_ROOT / "ml" / "reports"
    save_classification_diagnostics(
        results_by_model=results,
        y_test=y_test,
        probs_by_model=test_probs,
        best_model_name=best_name,
        best_threshold=best_threshold,
        output_dir=reports_dir,
    )

    return results, trained_pipelines[best_name], best_name, best_threshold


def train_duration_regression_models(
    train_df: pd.DataFrame,
    val_df: pd.DataFrame,
    test_df: pd.DataFrame,
    random_state: int = 42,
    n_jobs: int = -1,
) -> tuple[dict[str, Any], Pipeline, str]:
    """Train delivery duration regressors on non-canceled historical shipments."""
    def _filter_completed(df: pd.DataFrame) -> pd.DataFrame:
        if DELIVERY_STATUS_COL in df.columns:
            return df[df[DELIVERY_STATUS_COL] != "Shipping canceled"].reset_index(drop=True)
        return df

    tr = _filter_completed(train_df)
    va = _filter_completed(val_df)
    te = _filter_completed(test_df)

    X_train, y_train = select_model_inputs(tr), tr[TARGET_REGRESSION].to_numpy(dtype=float)
    X_val, y_val = select_model_inputs(va), va[TARGET_REGRESSION].to_numpy(dtype=float)
    X_test, y_test = select_model_inputs(te), te[TARGET_REGRESSION].to_numpy(dtype=float)

    candidates: dict[str, tuple[bool, Any]] = {
        "ridge": (True, Ridge(alpha=1.0)),
        "random_forest_regressor": (
            False,
            RandomForestRegressor(
                n_estimators=80,
                max_depth=12,
                min_samples_leaf=10,
                max_samples=0.6,
                n_jobs=n_jobs,
                random_state=random_state,
            ),
        ),
        "gradient_boosting_regressor": (
            False,
            HistGradientBoostingRegressor(
                max_iter=150,
                max_depth=8,
                learning_rate=0.08,
                min_samples_leaf=20,
                random_state=random_state,
            ),
        ),
    }

    results: dict[str, Any] = {}
    trained_pipelines: dict[str, Pipeline] = {}

    for name, (scale_num, estimator) in candidates.items():
        print(f"[regression] Training {name}...", flush=True)
        pipe = Pipeline(
            steps=[
                ("preprocessor", build_preprocessor(scale_numeric=scale_num)),
                ("model", estimator),
            ]
        )
        pipe.fit(X_train, y_train)
        results[name] = {
            "val": compute_regression_metrics(y_val, pipe.predict(X_val)),
            "test": compute_regression_metrics(y_test, pipe.predict(X_test)),
        }
        trained_pipelines[name] = pipe

    best_name = min(results.keys(), key=lambda k: results[k]["val"]["mae"])
    return results, trained_pipelines[best_name], best_name


def run_training() -> dict[str, Any]:
    """Run full Phase 1 model training, comparison, and artifact persistence."""
    params = load_params()
    processed_dir = PROJECT_ROOT / params["data"]["processed_dir"]
    models_dir = PROJECT_ROOT / "ml" / "models"
    reports_dir = PROJECT_ROOT / "ml" / "reports"
    models_dir.mkdir(parents=True, exist_ok=True)
    reports_dir.mkdir(parents=True, exist_ok=True)

    train_df, val_df, test_df = _load_splits(processed_dir)
    random_state = int(params["training"]["random_state"])
    n_jobs = int(params["training"]["n_jobs"])

    clf_results, best_clf, best_clf_name, best_thr = train_classification_models(
        train_df, val_df, test_df, random_state=random_state, n_jobs=n_jobs
    )
    reg_results, best_reg, best_reg_name = train_duration_regression_models(
        train_df, val_df, test_df, random_state=random_state, n_jobs=n_jobs
    )

    clf_artifact = {
        "pipeline": best_clf,
        "model_name": best_clf_name,
        "decision_threshold": best_thr,
        "feature_columns": list(ALL_MODEL_INPUT_FEATURES),
        "target": TARGET_CLASSIFICATION,
        "trained_at": datetime.now(timezone.utc).isoformat(),
    }
    reg_artifact = {
        "pipeline": best_reg,
        "model_name": best_reg_name,
        "feature_columns": list(ALL_MODEL_INPUT_FEATURES),
        "target": TARGET_REGRESSION,
        "trained_at": datetime.now(timezone.utc).isoformat(),
    }

    joblib.dump(clf_artifact, models_dir / "late_delivery_classifier.joblib", compress=3)
    joblib.dump(reg_artifact, models_dir / "delivery_duration_regressor.joblib", compress=3)

    summary = {
        "trained_at": clf_artifact["trained_at"],
        "splits": {
            "train_rows": int(len(train_df)),
            "val_rows": int(len(val_df)),
            "test_rows": int(len(test_df)),
        },
        "classification": {
            "best_model": best_clf_name,
            "decision_threshold": best_thr,
            "models": clf_results,
        },
        "regression": {
            "best_model": best_reg_name,
            "models": reg_results,
        },
    }
    with (reports_dir / "model_comparison.json").open("w", encoding="utf-8") as fh:
        json.dump(summary, fh, indent=2)

    return summary


if __name__ == "__main__":
    output = run_training()
    print(json.dumps(output, indent=2))
