import type { Prediction } from "../types/api";

export type RootStackParamList = {
  MainTabs: undefined;
  ShipmentDetails: { shipmentId: number };
  PredictionResult: { prediction: Prediction };
};

export type MainTabParamList = {
  Home: undefined;
  Shipments: undefined;
  Predict: undefined;
  Alerts: undefined;
  Profile: undefined;
};
