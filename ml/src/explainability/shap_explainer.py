"""SHAP global and individual prediction explainability for LogiPredict AI."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import shap

from ml.src.config import ALL_MODEL_INPUT_FEATURES, CATEGORICAL_FEATURES, PROJECT_ROOT
from ml.src.data.preprocess import engineer_prediction_time_features
from ml.src.features.build_features import select_model_inputs

DEFAULT_MODEL_PATH = PROJECT_ROOT / "ml" / "models" / "late_delivery_classifier.joblib"
DEFAULT_TEST_PATH = PROJECT_ROOT / "data" / "processed" / "test.parquet"
DEFAULT_REPORTS_DIR = PROJECT_ROOT / "ml" / "reports"


def _extract_positive_class_shap(raw_values: Any, expected_value: Any) -> tuple[np.ndarray, float]:
    """Normalize SHAP output across binary Tree/Linear/Kernel explainers."""
    if isinstance(raw_values, list):
        values = np.asarray(raw_values[1], dtype=float)
        base = float(np.asarray(expected_value).ravel()[-1])
    else:
        arr = np.asarray(raw_values, dtype=float)
        if arr.ndim == 3:
            values = arr[:, :, 1]
            exp_arr = np.asarray(expected_value, dtype=float).ravel()
            base = float(exp_arr[1] if len(exp_arr) > 1 else exp_arr[0])
        else:
            values = arr
            exp_arr = np.asarray(expected_value, dtype=float).ravel()
            base = float(exp_arr[-1])
    return values, base


def _map_encoded_feature_to_group(encoded_name: str) -> str:
    """Map one-hot encoded column name back to its original input feature name."""
    for cat_col in CATEGORICAL_FEATURES:
        prefix = f"{cat_col}_"
        if encoded_name.startswith(prefix):
            return cat_col
    return encoded_name


class ShapDelayExplainer:
    """Computes global and single-shipment SHAP explanations from the trained pipeline."""

    def __init__(self, model_path: Path | None = None) -> None:
        path = model_path or DEFAULT_MODEL_PATH
        artifact = joblib.load(path)
        self.pipeline = artifact["pipeline"]
        self.model_name: str = artifact.get("model_name", "unknown")
        self.threshold: float = float(artifact.get("decision_threshold", 0.5))
        self.preprocessor = self.pipeline.named_steps["preprocessor"]
        self.estimator = self.pipeline.named_steps["model"]
        self.encoded_feature_names: list[str] = list(self.preprocessor.get_feature_names_out())
        self.explainer = self._build_explainer()

    def _build_explainer(self) -> Any:
        if hasattr(self.estimator, "estimators_") or "GradientBoosting" in type(self.estimator).__name__:
            return shap.TreeExplainer(self.estimator)
        return shap.LinearExplainer(
            self.estimator,
            np.zeros((1, len(self.encoded_feature_names))),
        )

    def _prepare_encoded_matrix(self, df: pd.DataFrame) -> tuple[pd.DataFrame, np.ndarray]:
        engineered = engineer_prediction_time_features(df)
        X_raw = select_model_inputs(engineered)
        X_enc = self.preprocessor.transform(X_raw)
        if hasattr(X_enc, "toarray"):
            X_enc = X_enc.toarray()
        return X_raw, np.asarray(X_enc, dtype=float)

    def generate_global_report(
        self,
        test_path: Path | None = None,
        reports_dir: Path | None = None,
        sample_size: int = 1500,
        random_state: int = 42,
    ) -> dict[str, Any]:
        """Compute global SHAP importance, beeswarm plot, and summary JSON."""
        data_path = test_path or DEFAULT_TEST_PATH
        out_dir = reports_dir or DEFAULT_REPORTS_DIR
        out_dir.mkdir(parents=True, exist_ok=True)

        df = pd.read_parquet(data_path)
        sample_df = df.sample(n=min(sample_size, len(df)), random_state=random_state).reset_index(drop=True)
        _, X_enc = self._prepare_encoded_matrix(sample_df)

        raw_shap = self.explainer.shap_values(X_enc)
        shap_matrix, base_value = _extract_positive_class_shap(raw_shap, self.explainer.expected_value)

        mean_abs = np.mean(np.abs(shap_matrix), axis=0)
        encoded_ranking = sorted(
            [
                {"feature": name, "mean_abs_shap": float(val)}
                for name, val in zip(self.encoded_feature_names, mean_abs)
            ],
            key=lambda x: x["mean_abs_shap"],
            reverse=True,
        )

        # Aggregate one-hot encoded contributions back to the 27 business input features
        grouped_scores: dict[str, float] = {col: 0.0 for col in ALL_MODEL_INPUT_FEATURES}
        for idx, enc_name in enumerate(self.encoded_feature_names):
            grp = _map_encoded_feature_to_group(enc_name)
            grouped_scores[grp] = grouped_scores.get(grp, 0.0) + float(mean_abs[idx])
        grouped_ranking = sorted(
            [{"feature": k, "mean_abs_shap": float(v)} for k, v in grouped_scores.items()],
            key=lambda x: x["mean_abs_shap"],
            reverse=True,
        )

        explanation = shap.Explanation(
            values=shap_matrix,
            base_values=np.full(len(sample_df), base_value),
            data=X_enc,
            feature_names=self.encoded_feature_names,
        )

        # 1. Global bar plot
        plt.figure(figsize=(10, 6))
        shap.plots.bar(explanation, max_display=15, show=False)
        plt.title("Global SHAP Feature Importance (Top 15 Encoded Features)")
        plt.tight_layout()
        bar_path = out_dir / "shap_global_importance.png"
        plt.savefig(bar_path, dpi=150, bbox_inches="tight")
        plt.close("all")

        # 2. Beeswarm plot
        plt.figure(figsize=(10, 6))
        shap.plots.beeswarm(explanation, max_display=15, show=False)
        plt.title("SHAP Beeswarm Plot (Late Delivery Impact)")
        plt.tight_layout()
        beeswarm_path = out_dir / "shap_beeswarm.png"
        plt.savefig(beeswarm_path, dpi=150, bbox_inches="tight")
        plt.close("all")

        summary = {
            "model_name": self.model_name,
            "sample_size": int(len(sample_df)),
            "base_value": float(base_value),
            "top_business_features": grouped_ranking[:15],
            "top_encoded_features": encoded_ranking[:20],
            "figures": {
                "global_importance": str(bar_path.relative_to(PROJECT_ROOT)),
                "beeswarm": str(beeswarm_path.relative_to(PROJECT_ROOT)),
            },
        }
        with (out_dir / "shap_global_summary.json").open("w", encoding="utf-8") as fh:
            json.dump(summary, fh, indent=2)

        return summary

    def explain_record(
        self,
        record: dict[str, Any] | pd.DataFrame,
        top_k: int = 10,
        waterfall_path: Path | None = None,
    ) -> dict[str, Any]:
        """Compute local SHAP explanation + optional waterfall plot for one shipment."""
        df = record if isinstance(record, pd.DataFrame) else pd.DataFrame([record])
        if len(df) != 1:
            raise ValueError("explain_record expects exactly one shipment row.")

        X_raw, X_enc = self._prepare_encoded_matrix(df)
        prob = float(self.pipeline.predict_proba(X_raw)[0, 1])

        raw_shap = self.explainer.shap_values(X_enc)
        shap_matrix, base_value = _extract_positive_class_shap(raw_shap, self.explainer.expected_value)
        row_shap = shap_matrix[0]

        # Aggregate back to original 27 business features for clear API & UI waterfall
        grouped_contrib: dict[str, float] = {col: 0.0 for col in ALL_MODEL_INPUT_FEATURES}
        for idx, enc_name in enumerate(self.encoded_feature_names):
            grp = _map_encoded_feature_to_group(enc_name)
            grouped_contrib[grp] = grouped_contrib.get(grp, 0.0) + float(row_shap[idx])

        raw_row = X_raw.iloc[0].to_dict()
        contributions = sorted(
            [
                {
                    "feature": feat,
                    "value": raw_row.get(feat)
                    if not isinstance(raw_row.get(feat), (np.integer, np.floating))
                    else float(raw_row.get(feat)),
                    "shap_value": float(val),
                    "abs_shap": float(abs(val)),
                    "direction": "increases_delay_risk" if val >= 0 else "reduces_delay_risk",
                }
                for feat, val in grouped_contrib.items()
            ],
            key=lambda x: x["abs_shap"],
            reverse=True,
        )

        if waterfall_path is not None:
            waterfall_path.parent.mkdir(parents=True, exist_ok=True)
            exp = shap.Explanation(
                values=row_shap,
                base_values=base_value,
                data=X_enc[0],
                feature_names=self.encoded_feature_names,
            )
            plt.figure(figsize=(10, 6))
            shap.plots.waterfall(exp, max_display=12, show=False)
            plt.tight_layout()
            plt.savefig(waterfall_path, dpi=150, bbox_inches="tight")
            plt.close("all")

        return {
            "model_name": self.model_name,
            "predicted_probability": prob,
            "decision_threshold": self.threshold,
            "predicted_late": prob >= self.threshold,
            "base_value": float(base_value),
            "shap_sum": float(np.sum(row_shap)),
            "top_contributors": contributions[:top_k],
            "all_contributors": contributions,
        }


if __name__ == "__main__":
    explainer = ShapDelayExplainer()
    global_summary = explainer.generate_global_report()
    print(json.dumps(global_summary, indent=2))
