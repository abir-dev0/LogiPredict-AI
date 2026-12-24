import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { CompositeNavigationProp } from "@react-navigation/native";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { ApiError, mobileApi } from "../api/client";
import { FadeInView } from "../components/FadeInView";
import { RiskBadge } from "../components/RiskBadge";
import { StatCard } from "../components/StatCard";
import type { MainTabParamList, RootStackParamList } from "../navigation/types";
import { COLORS } from "../theme/colors";
import type { DashboardKpis, Prediction } from "../types/api";

type HomeNav = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, "Home">,
  NativeStackNavigationProp<RootStackParamList>
>;

export function HomeScreen() {
  const navigation = useNavigation<HomeNav>();
  const [kpis, setKpis] = useState<DashboardKpis | null>(null);
  const [highRisk, setHighRisk] = useState<Prediction[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [data, preds] = await Promise.all([
        mobileApi.getDashboardKpis(),
        mobileApi.listPredictions("high", 4),
      ]);
      setKpis(data);
      setHighRisk(preds.items);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load dashboard.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.blue} />
      </View>
    );
  }

  const onTimePct = kpis ? Math.round(kpis.on_time_delivery_rate * 100) : 0;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          tintColor={COLORS.blue}
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadData();
          }}
        />
      }
    >
      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {kpis ? (
        <>
          <FadeInView delay={0}>
            <View style={styles.heroCard}>
              <View style={styles.heroHeader}>
                <Text style={styles.heroEyebrow}>ON-TIME DELIVERY SLA</Text>
                <Pressable
                  style={styles.heroCta}
                  onPress={() => navigation.navigate("Predict")}
                >
                  <Ionicons name="sparkles" size={12} color="#38BDF8" />
                  <Text style={styles.heroCtaText}>Score</Text>
                </Pressable>
              </View>
              <Text style={styles.heroMetric}>{(kpis.on_time_delivery_rate * 100).toFixed(1)}%</Text>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${Math.min(100, onTimePct)}%` }]} />
              </View>
              <View style={styles.heroFooter}>
                <Text style={styles.heroStat}>{kpis.delivered_shipments} delivered</Text>
                <Text style={styles.heroStat}>{kpis.average_shipping_duration.toFixed(1)}d avg transit</Text>
              </View>
            </View>
          </FadeInView>

          {kpis.unread_notifications > 0 ? (
            <FadeInView delay={60}>
              <Pressable style={styles.alertBanner} onPress={() => navigation.navigate("Alerts")}>
                <View style={styles.alertLeft}>
                  <Ionicons name="warning" size={18} color={COLORS.red} />
                  <Text style={styles.alertTitle}>
                    {kpis.unread_notifications} Unread High-Risk Alert
                    {kpis.unread_notifications > 1 ? "s" : ""}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={COLORS.red} />
              </Pressable>
            </FadeInView>
          ) : null}

          <FadeInView delay={110}>
            <View style={styles.grid}>
              <StatCard
                label="Total Shipments"
                value={kpis.total_shipments.toLocaleString()}
                sublabel={`${kpis.total_predictions} scored`}
                accentColor={COLORS.blue}
                tintBg={COLORS.blueBg}
                iconName="cube-outline"
              />
              <StatCard
                label="High-Risk Queue"
                value={kpis.predicted_high_risk_shipments.toLocaleString()}
                sublabel="ML flagged"
                accentColor={COLORS.red}
                tintBg={COLORS.redBg}
                iconName="shield-half-outline"
              />
              <StatCard
                label="Delayed Orders"
                value={kpis.delayed_shipments.toLocaleString()}
                sublabel="Historical late"
                accentColor={COLORS.orange}
                tintBg={COLORS.orangeBg}
                iconName="time-outline"
              />
              <StatCard
                label="Avg Duration"
                value={`${kpis.average_shipping_duration.toFixed(1)}d`}
                sublabel="Transit days"
                accentColor={COLORS.green}
                tintBg={COLORS.greenBg}
                iconName="speedometer-outline"
              />
            </View>
          </FadeInView>

          {highRisk.length > 0 ? (
            <FadeInView delay={170} style={styles.feedSection}>
              <Text style={styles.sectionHeading}>Recent High-Risk Predictions</Text>
              {highRisk.map((p) => (
                <Pressable
                  key={p.id}
                  style={styles.feedCard}
                  onPress={() => navigation.navigate("PredictionResult", { prediction: p })}
                >
                  <View style={styles.feedLeft}>
                    <Text style={styles.feedTitle}>
                      {p.shipment_id ? `Shipment #${p.shipment_id}` : `Prediction #${p.id}`}
                    </Text>
                    <Text style={styles.feedSub}>
                      Est. {p.estimated_duration_days ?? "—"}d · Tap to view SHAP
                    </Text>
                  </View>
                  <View style={styles.feedRight}>
                    <Text style={styles.feedProb}>{(p.late_probability * 100).toFixed(0)}%</Text>
                    <RiskBadge risk={p.risk_level} />
                  </View>
                </Pressable>
              ))}
            </FadeInView>
          ) : null}
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, paddingBottom: 108, gap: 14 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.bg },
  errorBox: { backgroundColor: COLORS.redBg, borderRadius: 14, padding: 12 },
  errorText: { color: COLORS.red, fontSize: 13 },
  heroCard: {
    backgroundColor: "#0F1E42",
    borderRadius: 26,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: 22,
    gap: 10,
  },
  heroHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  heroEyebrow: { color: "#93C5FD", fontSize: 11, fontWeight: "700", letterSpacing: 1 },
  heroCta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(255,255,255,0.1)",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  heroCtaText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  heroMetric: { color: "#FFFFFF", fontSize: 38, fontWeight: "800" },
  progressTrack: {
    height: 8,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderRadius: 999,
    overflow: "hidden",
  },
  progressFill: { height: "100%", backgroundColor: "#38BDF8", borderRadius: 999 },
  heroFooter: { flexDirection: "row", justifyContent: "space-between", marginTop: 2 },
  heroStat: { color: "#CBD5E1", fontSize: 12, fontWeight: "500" },
  alertBanner: {
    backgroundColor: COLORS.redBg,
    borderColor: "rgba(248, 113, 113, 0.35)",
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  alertLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  alertTitle: { color: COLORS.red, fontSize: 13, fontWeight: "700" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  feedSection: { gap: 10, marginTop: 4 },
  sectionHeading: { fontSize: 15, fontWeight: "700", color: COLORS.text },
  feedCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
  },
  feedLeft: { gap: 3 },
  feedTitle: { fontSize: 14, fontWeight: "700", color: COLORS.text },
  feedSub: { fontSize: 12, color: COLORS.textMuted },
  feedRight: { alignItems: "flex-end", gap: 4 },
  feedProb: { fontSize: 16, fontWeight: "800", color: COLORS.red },
});
