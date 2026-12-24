export type UserRole = "admin" | "operator" | "analyst";

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface Shipment {
  id: number;
  external_order_id: string | null;
  order_date: string;
  type: "DEBIT" | "TRANSFER" | "CASH" | "PAYMENT";
  shipping_mode: "Standard Class" | "First Class" | "Second Class" | "Same Day";
  days_for_shipment_scheduled: number;
  days_for_shipping_real: number | null;
  delivery_status: string;
  late_delivery_risk_actual: number | null;
  customer_segment: string;
  customer_country: string;
  customer_state: string;
  market: string;
  order_region: string;
  order_country: string;
  order_city: string | null;
  department_name: string;
  category_name: string;
  product_name: string | null;
  product_price: number;
  order_item_quantity: number;
  order_item_discount: number;
  order_item_discount_rate: number;
  order_item_profit_ratio: number;
  sales: number;
  sales_per_customer: number;
  benefit_per_order: number;
  latitude: number;
  longitude: number;
  created_by_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface PaginatedShipments {
  items: Shipment[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
}

export interface ShapContributor {
  feature: string;
  value: string | number | null;
  shap_value: number;
  abs_shap: number;
  direction: "increases_delay_risk" | "reduces_delay_risk" | string;
}

export interface Prediction {
  id: number;
  shipment_id: number | null;
  model_version_id: number | null;
  predicted_late: boolean;
  late_probability: number;
  risk_level: "low" | "medium" | "high" | string;
  estimated_duration_days: number | null;
  decision_threshold: number;
  created_at: string;
  top_contributors: ShapContributor[];
}

export interface PaginatedPredictions {
  items: Prediction[];
  total: number;
  page: number;
  page_size: number;
}

export interface PredictionExplanation {
  id: number;
  prediction_id: number;
  base_value: number;
  shap_sum: number;
  top_contributors: ShapContributor[];
  all_contributors: ShapContributor[];
  created_at: string;
}

export interface DashboardKpis {
  total_shipments: number;
  delivered_shipments: number;
  delayed_shipments: number;
  on_time_delivery_rate: number;
  predicted_high_risk_shipments: number;
  total_predictions: number;
  average_shipping_duration: number;
  unread_notifications: number;
}

export interface DelayAnalytics {
  by_delivery_status: { delivery_status: string; count: number }[];
  monthly_trend: {
    month: string;
    shipments: number;
    delayed: number;
    late_rate: number;
    total_sales: number;
  }[];
}

export interface RegionAnalytics {
  by_market: {
    market: string;
    shipments: number;
    delayed: number;
    late_rate: number;
    total_sales: number;
  }[];
  by_region: {
    order_region: string;
    shipments: number;
    delayed: number;
    late_rate: number;
    avg_shipping_days: number;
  }[];
}

export interface ShippingModeAnalytics {
  shipping_modes: {
    shipping_mode: string;
    shipments: number;
    delayed: number;
    late_rate: number;
    avg_scheduled_days: number;
    avg_real_days: number;
  }[];
}

export interface NotificationItem {
  id: number;
  user_id: number | null;
  shipment_id: number | null;
  prediction_id: number | null;
  event_type: string;
  severity: "info" | "warning" | "critical" | string;
  title: string;
  message: string;
  is_read: boolean;
  read_at: string | null;
  extra_data: Record<string, unknown> | null;
  created_at: string;
}

export interface ModelVersionRecord {
  id: number;
  model_name: string;
  version: string;
  algorithm: string;
  decision_threshold: number;
  status: string;
  mlflow_run_id: string | null;
  metrics: Record<string, unknown>;
  trained_at: string;
}

export interface MLOpsModelsOverview {
  models: ModelVersionRecord[];
  registry_status: Record<string, unknown>;
  model_comparison: {
    trained_at?: string;
    classification?: {
      best_model: string;
      decision_threshold: number;
      models: Record<string, { test: Record<string, unknown> }>;
    };
    regression?: {
      best_model: string;
      models: Record<string, { test: Record<string, number> }>;
    };
  };
  global_shap: {
    model_name?: string;
    sample_size?: number;
    base_value?: number;
    top_business_features?: { feature: string; mean_abs_shap: number }[];
  };
}

export interface MLOpsExperimentsOverview {
  current_model: Record<string, unknown>;
  experiment_history: {
    run_id: string;
    status: string;
    start_time: string;
    params: Record<string, string>;
    metrics: Record<string, number>;
    tags: Record<string, string>;
  }[];
}

export interface MLOpsPipelinesOverview {
  pipeline_runs: {
    id: number;
    pipeline_name: string;
    status: string;
    trigger_source: string;
    mlflow_run_id: string | null;
    model_version: string | null;
    metrics: Record<string, unknown> | null;
    error_message: string | null;
    started_at: string;
    completed_at: string | null;
  }[];
  latest_prefect_run: Record<string, unknown>;
}
