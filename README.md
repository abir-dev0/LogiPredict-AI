# LogiPredict AI — Intelligent Logistics & Transportation Management Platform

**LogiPredict AI** is an integrated logistics and supply-chain intelligence platform combining **Data Science**, **Scikit-learn Machine Learning**, **SHAP Explainable AI**, **MLOps (DVC, MLflow, Prefect)**, **FastAPI + PostgreSQL**, **React + TypeScript + Recharts**, **React Native + Expo**, and **Node-RED** orchestrated with **Docker Compose**.

---

## 1. Architecture

```text
mlops project/
├── archive/                  # Raw Kaggle DataCo CSVs (tracked via DVC)
├── data/processed/           # Chronological Order-Id splits + Orange sample
├── notebooks/                # EDA, Baseline Modeling, SHAP, Orange guide
├── ml/                       # Preprocessing, training, SHAP, Prefect/MLflow, tests
├── backend/                  # FastAPI, Pydantic, SQLAlchemy, Alembic, pytest
├── frontend/                 # React + TypeScript + Vite + Tailwind + Recharts
├── mobile/                   # React Native + Expo SDK 58 + TypeScript
├── automation/node-red/      # Node-RED webhook & alert routing flows
├── docker-compose.yml        # Multi-service orchestration (6 services)
├── dvc.yaml                  # Reproducible DVC pipeline (preprocess -> train -> explain)
└── params.yaml               # Reproducible split & training configuration
```

---

## 2. Dataset & Leakage-Free ML

* **Primary Dataset**: DataCo Smart Supply Chain (`archive/DataCoSupplyChainDataset.csv`, `180,519` rows × `53` columns, `65,752` unique orders).
* **Prediction-Time Feature Boundary**: Post-outcome columns (`Delivery Status`, `Days for shipping (real)`, `shipping date (DateOrders)`, `Order Status`), 100%-null/constant fields, and PII are strictly excluded.
* **Chronological Order-Grouped Split**: `train.parquet` (`138,062`), `val.parquet` (`19,679`), `test.parquet` (`22,778`).

### Observed Test Set Performance
* **Late Delivery Classification (`Late_delivery_risk`)**:
  * **Gradient Boosting (`HistGradientBoostingClassifier`, selected)**: ROC-AUC `0.7742`, PR-AUC `0.8379`, Accuracy `0.7207`, Precision `0.8519`, Recall `0.5938`, F1 `0.6998` (threshold `0.5236`).
  * **Random Forest**: ROC-AUC `0.7760`, PR-AUC `0.8346`, F1 `0.7016`.
  * **Logistic Regression (baseline)**: ROC-AUC `0.7501`, PR-AUC `0.8195`, F1 `0.6850`.
* **Delivery Duration Regression (`Days for shipping (real)`, non-canceled)**:
  * **Random Forest Regressor (selected)**: MAE `0.9620` days, RMSE `1.2632` days, $R^2$ `0.3907`.
* **Top Global SHAP Drivers**: `Shipping Mode`, `Days for shipment (scheduled)`, `Type`, `order_hour`, `Order Country`.

---

## 3. Quick Start (Local Development)

### A. Python Environment (ML + Backend)
```powershell
python -m venv .venv --system-site-packages
.\.venv\Scripts\python.exe -m pip install -r ml/requirements.txt -r backend/requirements.txt
```

### B. Database Migration & Seed
Copy `.env.example` to `.env` and configure `DATABASE_URL` (defaults to local SQLite `logipredict_dev.db` if unset):
```powershell
cd backend
..\.venv\Scripts\python.exe -m alembic upgrade head
cd ..
.\.venv\Scripts\python.exe -m backend.scripts.seed_db
```
Default seeded accounts (override in `.env`):
* Admin: `admin@logipredict.ai` / `AdminLogi2026!`
* Operator: `operator@logipredict.ai` / `OperatorLogi2026!`
* Analyst: `analyst@logipredict.ai` / `AnalystLogi2026!`

### C. Run FastAPI Backend
```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --reload --host 0.0.0.0 --port 8000
```
Swagger UI: `http://localhost:8000/docs`

### D. Run React Web App
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` (or `http://127.0.0.1:5173`).

### E. Run Expo Mobile App
Set `EXPO_PUBLIC_API_BASE_URL` in `mobile/.env`:
```powershell
cd mobile
npm install
npx expo start --tunnel
```

### F. Run Node-RED Automation
```powershell
npx --yes node-red -u .\automation\node-red
```
Editor: `http://localhost:1880` (`POST /webhook/logipredict`).

---

## 4. Docker Compose Deployment

Start all 6 services (`postgres`, `mlflow`, `prefect`, `node-red`, `fastapi`, `react-web`):
```powershell
copy .env.example .env
docker compose up -d --build
```
Services:
* **React Web**: `http://localhost:3000`
* **FastAPI**: `http://localhost:8000/docs`
* **MLflow**: `http://localhost:5000`
* **Prefect**: `http://localhost:4200`
* **Node-RED**: `http://localhost:1880`
* **PostgreSQL**: `localhost:5432`

---

## 5. Running Tests

```powershell
# ML & MLOps tests
.\.venv\Scripts\python.exe -m pytest ml/tests -v

# FastAPI integration tests
.\.venv\Scripts\python.exe -m pytest backend/tests -v

# React Web build & tests
cd frontend && npm run build && npm test

# Mobile typecheck & tests
cd mobile && npm run typecheck && npm test
```
