"""Evaluation metrics and diagnostic plotting for classification and regression models."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    confusion_matrix,
    f1_score,
    mean_absolute_error,
    precision_recall_curve,
    precision_score,
    r2_score,
    recall_score,
    roc_auc_score,
    roc_curve,
    root_mean_squared_error,
)


def compute_classification_metrics(
    y_true: np.ndarray,
    y_prob: np.ndarray,
    threshold: float = 0.5,
) -> dict[str, Any]:
    """Compute standard + imbalance-aware classification metrics."""
    y_pred = (y_prob >= threshold).astype(int)
    tn, fp, fn, tp = confusion_matrix(y_true, y_pred).ravel()
    return {
        "threshold": float(threshold),
        "accuracy": float(accuracy_score(y_true, y_pred)),
        "precision": float(precision_score(y_true, y_pred, zero_division=0)),
        "recall": float(recall_score(y_true, y_pred, zero_division=0)),
        "f1_score": float(f1_score(y_true, y_pred, zero_division=0)),
        "roc_auc": float(roc_auc_score(y_true, y_prob)),
        "pr_auc": float(average_precision_score(y_true, y_prob)),
        "confusion_matrix": {
            "tn": int(tn),
            "fp": int(fp),
            "fn": int(fn),
            "tp": int(tp),
        },
    }


def find_optimal_threshold(y_true: np.ndarray, y_prob: np.ndarray) -> float:
    """Find balanced operating threshold maximizing Youden's J (TPR - FPR) on validation data."""
    fpr, tpr, thresholds = roc_curve(y_true, y_prob)
    if len(thresholds) == 0:
        return 0.5
    # Exclude infinite sentinel threshold at index 0 when present
    valid = np.isfinite(thresholds)
    if not np.any(valid):
        return 0.5
    j_scores = tpr[valid] - fpr[valid]
    best_idx = int(np.argmax(j_scores))
    return float(thresholds[valid][best_idx])


def compute_regression_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> dict[str, float]:
    """Compute MAE, RMSE, and R2 for delivery duration estimation."""
    return {
        "mae": float(mean_absolute_error(y_true, y_pred)),
        "rmse": float(root_mean_squared_error(y_true, y_pred)),
        "r2": float(r2_score(y_true, y_pred)),
    }


def save_classification_diagnostics(
    results_by_model: dict[str, dict[str, Any]],
    y_test: np.ndarray,
    probs_by_model: dict[str, np.ndarray],
    best_model_name: str,
    best_threshold: float,
    output_dir: Path,
) -> None:
    """Save ROC curve, Precision-Recall curve, and Confusion Matrix plots."""
    output_dir.mkdir(parents=True, exist_ok=True)

    # 1. ROC & PR curves side-by-side
    fig, axes = plt.subplots(1, 2, figsize=(13, 5))
    for name, y_prob in probs_by_model.items():
        fpr, tpr, _ = roc_curve(y_test, y_prob)
        roc_auc = results_by_model[name]["test"]["roc_auc"]
        axes[0].plot(fpr, tpr, label=f"{name} (AUC={roc_auc:.4f})")

        prec, rec, _ = precision_recall_curve(y_test, y_prob)
        pr_auc = results_by_model[name]["test"]["pr_auc"]
        axes[1].plot(rec, prec, label=f"{name} (PR-AUC={pr_auc:.4f})")

    axes[0].plot([0, 1], [0, 1], "k--", alpha=0.5)
    axes[0].set_title("ROC Curves (Test Set)")
    axes[0].set_xlabel("False Positive Rate")
    axes[0].set_ylabel("True Positive Rate")
    axes[0].legend()

    axes[1].set_title("Precision-Recall Curves (Test Set)")
    axes[1].set_xlabel("Recall")
    axes[1].set_ylabel("Precision")
    axes[1].legend()

    plt.tight_layout()
    plt.savefig(output_dir / "classification_roc_pr_curves.png", dpi=150)
    plt.close(fig)

    # 2. Confusion matrix for best model
    best_probs = probs_by_model[best_model_name]
    cm = confusion_matrix(y_test, (best_probs >= best_threshold).astype(int))
    fig, ax = plt.subplots(figsize=(5.5, 4.5))
    im = ax.imshow(cm, cmap="Blues")
    ax.figure.colorbar(im, ax=ax)
    ax.set(
        xticks=[0, 1],
        yticks=[0, 1],
        xticklabels=["Not Late (0)", "Late (1)"],
        yticklabels=["Not Late (0)", "Late (1)"],
        xlabel="Predicted Label",
        ylabel="True Label",
        title=f"Confusion Matrix — {best_model_name} (thr={best_threshold:.2f})",
    )
    for i in range(2):
        for j in range(2):
            ax.text(
                j,
                i,
                f"{cm[i, j]:,}",
                ha="center",
                va="center",
                color="white" if cm[i, j] > cm.max() / 2 else "black",
            )
    plt.tight_layout()
    plt.savefig(output_dir / "best_model_confusion_matrix.png", dpi=150)
    plt.close(fig)
