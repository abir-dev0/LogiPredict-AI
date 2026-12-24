# Node-RED Operational Notifications

`flows.json` exposes `POST /webhook/logipredict` on port `1880` and routes incoming FastAPI events (`NODE_RED_WEBHOOK_URL`) into three branches:

1. `high_risk_shipment`: Triggered by `POST /predict/delay` or `POST /predict/batch` when `late_probability >= HIGH_RISK_THRESHOLD`.
2. `pipeline_failed`: Triggered by `POST /mlops/pipelines/event` when a Prefect run fails.
3. `model_performance_warning`: Triggered when a candidate model fails promotion criteria (`min_roc_auc` / `min_f1`).

Open the Node-RED editor at `http://localhost:1880` when running via Docker Compose.
