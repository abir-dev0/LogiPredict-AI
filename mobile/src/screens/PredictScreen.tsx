import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { ApiError, mobileApi } from "../api/client";
import { FadeInView } from "../components/FadeInView";
import type { RootStackParamList } from "../navigation/types";
import { COLORS } from "../theme/colors";
import { triggerLocalRiskNotification } from "../utils/notifications";

const SHIPPING_MODES = [
  { label: "First Class", days: 1 },
  { label: "Same Day", days: 0 },
  { label: "Second Class", days: 2 },
  { label: "Standard Class", days: 4 },
];

export function PredictScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [shippingMode, setShippingMode] = useState("First Class");
  const [scheduledDays, setScheduledDays] = useState("1");
  const [market, setMarket] = useState("Europe");
  const [orderRegion, setOrderRegion] = useState("Western Europe");
  const [orderCountry, setOrderCountry] = useState("France");
  const [price, setPrice] = useState("120");
  const [quantity, setQuantity] = useState("2");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const applyPreset = (preset: "high" | "low") => {
    if (preset === "high") {
      setShippingMode("First Class");
      setScheduledDays("1");
      setMarket("Europe");
      setOrderRegion("Western Europe");
      setOrderCountry("France");
    } else {
      setShippingMode("Standard Class");
      setScheduledDays("4");
      setMarket("USCA");
      setOrderRegion("West of USA");
      setOrderCountry("Estados Unidos");
    }
  };

  const handlePredict = async () => {
    setLoading(true);
    setError(null);
    const p = Math.max(1, Number(price) || 100);
    const q = Math.max(1, Number(quantity) || 1);
    const sales = p * q;

    try {
      const pred = await mobileApi.predictDelay({
        type: "DEBIT",
        shipping_mode: shippingMode,
        days_for_shipment_scheduled: Number(scheduledDays) || 1,
        customer_segment: "Consumer",
        market,
        order_region: orderRegion,
        order_country: orderCountry,
        department_name: "Apparel",
        category_name: "Cleats",
        product_price: p,
        order_item_quantity: q,
        order_item_discount: sales * 0.05,
        order_item_discount_rate: 0.05,
        order_item_profit_ratio: 0.18,
        sales,
        sales_per_customer: sales * 0.95,
        benefit_per_order: sales * 0.15,
      });

      if (pred.risk_level === "high") {
        await triggerLocalRiskNotification(
          "High Delay Risk Predicted",
          `${shippingMode} to ${orderCountry}: ${(pred.late_probability * 100).toFixed(1)}% late risk.`
        );
      }

      navigation.navigate("PredictionResult", { prediction: pred });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Prediction failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <FadeInView delay={0}>
        <View style={styles.presetRow}>
          <Pressable style={styles.presetBtn} onPress={() => applyPreset("high")}>
            <Text style={styles.presetText}>Preset: First Class EU</Text>
          </Pressable>
          <Pressable style={styles.presetBtn} onPress={() => applyPreset("low")}>
            <Text style={styles.presetText}>Preset: Standard USCA</Text>
          </Pressable>
        </View>
      </FadeInView>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <FadeInView delay={70}>
        <View style={styles.card}>
          <Text style={styles.label}>Shipping Mode</Text>
          <View style={styles.chipGrid}>
            {SHIPPING_MODES.map((m) => {
              const active = shippingMode === m.label;
              return (
                <Pressable
                  key={m.label}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => {
                    setShippingMode(m.label);
                    setScheduledDays(String(m.days));
                  }}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {m.label} ({m.days}d)
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.label}>Scheduled Days</Text>
          <TextInput
            style={styles.input}
            keyboardType="numeric"
            placeholderTextColor={COLORS.textLight}
            value={scheduledDays}
            onChangeText={setScheduledDays}
          />

          <Text style={styles.label}>Market</Text>
          <TextInput
            style={styles.input}
            placeholderTextColor={COLORS.textLight}
            value={market}
            onChangeText={setMarket}
          />

          <Text style={styles.label}>Order Region</Text>
          <TextInput
            style={styles.input}
            placeholderTextColor={COLORS.textLight}
            value={orderRegion}
            onChangeText={setOrderRegion}
          />

          <Text style={styles.label}>Order Country</Text>
          <TextInput
            style={styles.input}
            placeholderTextColor={COLORS.textLight}
            value={orderCountry}
            onChangeText={setOrderCountry}
          />

          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Unit Price ($)</Text>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                placeholderTextColor={COLORS.textLight}
                value={price}
                onChangeText={setPrice}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Quantity</Text>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                placeholderTextColor={COLORS.textLight}
                value={quantity}
                onChangeText={setQuantity}
              />
            </View>
          </View>

          <Pressable style={styles.submitBtn} onPress={handlePredict} disabled={loading}>
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="sparkles" size={16} color="#FFFFFF" />
                <Text style={styles.submitText}>Run Prediction</Text>
              </>
            )}
          </Pressable>
        </View>
      </FadeInView>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, paddingBottom: 108, gap: 12 },
  presetRow: { flexDirection: "row", gap: 8 },
  presetBtn: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 10,
    alignItems: "center",
  },
  presetText: { fontSize: 12, fontWeight: "600", color: COLORS.blue },
  errorBox: { backgroundColor: COLORS.redBg, borderRadius: 12, padding: 12 },
  errorText: { color: COLORS.red, fontSize: 13 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 8,
  },
  label: { fontSize: 12, fontWeight: "600", color: COLORS.textMuted, marginTop: 4 },
  chipGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 4 },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 13,
    paddingVertical: 8,
    backgroundColor: COLORS.inputBg,
  },
  chipActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  chipText: { fontSize: 12, fontWeight: "600", color: COLORS.textMuted },
  chipTextActive: { color: "#FFFFFF" },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: COLORS.inputBg,
  },
  row: { flexDirection: "row", gap: 10 },
  submitBtn: {
    flexDirection: "row",
    gap: 8,
    backgroundColor: COLORS.navy,
    borderRadius: 999,
    paddingVertical: 15,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
  },
  submitText: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" },
});
