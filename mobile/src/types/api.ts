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
  customer_segment: string;
  market: string;
  order_region: string;
  order_country: string;
  order_city: string | null;
  department_name: string;
  category_name: string;
  product_price: number;
  order_item_quantity: number;
  sales: number;
  benefit_per_order: number;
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
  direction: string;
}

export interface Prediction {
  id: number;
  shipment_id: number | null;
  predicted_late: boolean;
  late_probability: number;
  risk_level: "low" | "medium" | "high" | string;
  estimated_duration_days: number | null;
  decision_threshold: number;
  created_at: string;
  top_contributors: ShapContributor[];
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

export interface NotificationItem {
  id: number;
  shipment_id: number | null;
  prediction_id: number | null;
  event_type: string;
  severity: "info" | "warning" | "critical" | string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}
