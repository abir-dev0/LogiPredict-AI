import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { ApiError, mobileApi } from "../api/client";
import { FadeInView } from "../components/FadeInView";
import type { RootStackParamList } from "../navigation/types";
import { COLORS } from "../theme/colors";
import type { Shipment } from "../types/api";
import { triggerLocalRiskNotification } from "../utils/notifications";

export function ShipmentDetailScreen() {
  const route = useRoute<RouteProp<RootStackParamList, "ShipmentDetails">>();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { shipmentId } = route.params;

  const [shipment, setShipment] = useState<Shipment | null>(null);
  const [loading, setLoading] = useState(true);
  const [scoring, setScoring] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    mobileApi
      .getShipment(shipmentId)
      .then(setShipment)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Failed to load shipment."))
      .finally(() => setLoading(false));
  }, [shipmentId]);

  const handlePredict = async () => {
    setScoring(true);
    setError(null);
    try {
      const pred = await mobileApi.predictDelay({ shipment_id: shipmentId });
      if (pred.risk_level === "high") {
        await triggerLocalRiskNotification(
          `High Delay Risk: Shipment #${shipmentId}`,
          `${(pred.late_probability * 100).toFixed(1)}% late probability detected.`
        );
      }
      navigation.navigate("PredictionResult", { prediction: pred });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Prediction failed.");
    } finally {
      setScoring(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.blue} />
      </View>
    );
  }

  if (!shipment) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{error || "Shipment not found."}</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <FadeInView delay={0}>
        <View style={styles.routeHero}>
          <Text style={styles.routeEyebrow}>SHIPMENT #{shipment.id}</Text>
          <Text style={styles.routeTitle}>
            {shipment.market} → {shipment.order_country}
          </Text>
          <Text style={styles.routeSub}>
            {shipment.order_region}{shipment.order_city ? ` · ${shipment.order_city}` : ""}
          </Text>
          <View style={styles.timelineRow}>
            <View style={styles.timelineItem}>
              <Text style={styles.timelineVal}>{shipment.shipping_mode}</Text>
              <Text style={styles.timelineLbl}>Mode</Text>
            </View>
            <View style={styles.timelineItem}>
              <Text style={styles.timelineVal}>{shipment.days_for_shipment_scheduled}d</Text>
              <Text style={styles.timelineLbl}>Scheduled</Text>
            </View>
            <View style={styles.timelineItem}>
              <Text style={styles.timelineVal}>
                {shipment.days_for_shipping_real !== null ? `${shipment.days_for_shipping_real}d` : "—"}
              </Text>
              <Text style={styles.timelineLbl}>Actual</Text>
            </View>
          </View>
        </View>
      </FadeInView>

      <FadeInView delay={80}>
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Order &amp; Economics</Text>
          <Row label="Order Reference" value={shipment.external_order_id || "Manual"} />
          <Row label="Delivery Status" value={shipment.delivery_status} />
          <Row label="Department / Category" value={`${shipment.department_name} / ${shipment.category_name}`} />
          <Row label="Sales" value={`$${shipment.sales.toFixed(2)} (Qty ${shipment.order_item_quantity})`} />
          <Row label="Customer Segment" value={shipment.customer_segment} />
        </View>
      </FadeInView>

      <FadeInView delay={140}>
        <Pressable style={styles.predictBtn} onPress={handlePredict} disabled={scoring}>
          {scoring ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Ionicons name="sparkles" size={18} color="#FFFFFF" />
              <Text style={styles.predictBtnText}>Score Delay Risk with ML + SHAP</Text>
            </>
          )}
        </Pressable>
      </FadeInView>
    </ScrollView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 14 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 20, backgroundColor: COLORS.bg },
  errorBox: { backgroundColor: COLORS.redBg, borderRadius: 12, padding: 12 },
  errorText: { color: COLORS.red, fontSize: 13 },
  routeHero: {
    backgroundColor: "#0F1E42",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: 20,
    gap: 6,
  },
  routeEyebrow: { color: "#93C5FD", fontSize: 11, fontWeight: "700", letterSpacing: 1 },
  routeTitle: { color: "#FFFFFF", fontSize: 22, fontWeight: "800" },
  routeSub: { color: "#CBD5E1", fontSize: 13 },
  timelineRow: {
    flexDirection: "row",
    marginTop: 12,
    backgroundColor: "rgba(255,255,255,0.07)",
    borderRadius: 14,
    padding: 12,
  },
  timelineItem: { flex: 1, alignItems: "center" },
  timelineVal: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
  timelineLbl: { color: "#94A3B8", fontSize: 11, marginTop: 2 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 10,
  },
  sectionTitle: { fontSize: 13, fontWeight: "700", color: COLORS.blue },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  rowLabel: { fontSize: 13, color: COLORS.textMuted },
  rowValue: { fontSize: 13, fontWeight: "600", color: COLORS.text, flexShrink: 1, textAlign: "right" },
  predictBtn: {
    flexDirection: "row",
    gap: 8,
    backgroundColor: COLORS.navy,
    borderRadius: 999,
    paddingVertical: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  predictBtnText: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" },
});
