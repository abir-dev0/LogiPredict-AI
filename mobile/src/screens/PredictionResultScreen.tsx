import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRoute, type RouteProp } from "@react-navigation/native";
import { FadeInView } from "../components/FadeInView";
import { RiskBadge } from "../components/RiskBadge";
import type { RootStackParamList } from "../navigation/types";
import { COLORS } from "../theme/colors";

export function PredictionResultScreen() {
  const route = useRoute<RouteProp<RootStackParamList, "PredictionResult">>();
  const { prediction } = route.params;
  const pctNum = Math.max(0, Math.min(100, prediction.late_probability * 100));
  const pct = pctNum.toFixed(1);

  const verdictColor =
    prediction.risk_level === "high"
      ? COLORS.red
      : prediction.risk_level === "medium"
      ? COLORS.orange
      : COLORS.green;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <FadeInView delay={0}>
        <View style={styles.heroCard}>
          <View style={styles.heroTop}>
            <Text style={styles.predId}>Prediction #{prediction.id}</Text>
            <RiskBadge risk={prediction.risk_level} />
          </View>
          <Text style={[styles.probText, { color: verdictColor }]}>{pct}%</Text>
          <Text style={styles.probLabel}>
            {prediction.predicted_late ? "Late Delivery Expected" : "On-Time Expected"}
          </Text>

          <View style={styles.probBarTrack}>
            <View style={[styles.probBarFill, { width: `${pctNum}%`, backgroundColor: verdictColor }]} />
          </View>

          <View style={styles.metaRow}>
            <View style={styles.metaPill}>
              <Ionicons name="speedometer-outline" size={14} color={COLORS.blue} />
              <Text style={styles.metaText}>
                Threshold {(prediction.decision_threshold * 100).toFixed(1)}%
              </Text>
            </View>
            <View style={styles.metaPill}>
              <Ionicons name="time-outline" size={14} color={COLORS.blue} />
              <Text style={styles.metaText}>
                Est. {prediction.estimated_duration_days ?? "—"} days
              </Text>
            </View>
          </View>
        </View>
      </FadeInView>

      <FadeInView delay={90}>
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Top SHAP Feature Drivers</Text>
          {prediction.top_contributors.map((c) => {
            const isRisk = c.shap_value >= 0;
            const barWidth = Math.min(100, Math.max(8, Math.round(c.abs_shap * 75)));
            return (
              <View key={c.feature} style={styles.shapRow}>
                <View style={styles.shapHeader}>
                  <View style={styles.shapTitleWrap}>
                    <Ionicons
                      name={isRisk ? "arrow-up-circle" : "arrow-down-circle"}
                      size={16}
                      color={isRisk ? COLORS.red : COLORS.green}
                    />
                    <Text style={styles.featureName}>{c.feature}</Text>
                  </View>
                  <Text style={[styles.shapVal, { color: isRisk ? COLORS.red : COLORS.green }]}>
                    {isRisk ? `+${c.shap_value.toFixed(3)}` : c.shap_value.toFixed(3)}
                  </Text>
                </View>
                <Text style={styles.featureVal}>Input: {String(c.value ?? "—")}</Text>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        width: `${barWidth}%`,
                        backgroundColor: isRisk ? COLORS.red : COLORS.green,
                      },
                    ]}
                  />
                </View>
              </View>
            );
          })}
        </View>
      </FadeInView>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 14 },
  heroCard: {
    backgroundColor: "#0F1E42",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: 20,
    alignItems: "center",
    gap: 8,
  },
  heroTop: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  predId: { fontSize: 12, fontWeight: "600", color: COLORS.textMuted },
  probText: { fontSize: 44, fontWeight: "800", marginTop: 4 },
  probLabel: { fontSize: 15, fontWeight: "700", color: COLORS.text },
  probBarTrack: {
    width: "100%",
    height: 8,
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: 999,
    overflow: "hidden",
    marginTop: 4,
  },
  probBarFill: { height: "100%", borderRadius: 999 },
  metaRow: { flexDirection: "row", gap: 8, marginTop: 6 },
  metaPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(255,255,255,0.07)",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  metaText: { fontSize: 12, fontWeight: "600", color: "#CBD5E1" },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 12,
  },
  sectionTitle: { fontSize: 14, fontWeight: "700", color: COLORS.text },
  shapRow: {
    backgroundColor: COLORS.inputBg,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    gap: 5,
  },
  shapHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  shapTitleWrap: { flexDirection: "row", alignItems: "center", gap: 6 },
  featureName: { fontSize: 13, fontWeight: "700", color: COLORS.text },
  shapVal: { fontSize: 13, fontWeight: "700" },
  featureVal: { fontSize: 11, color: COLORS.textMuted },
  barTrack: {
    height: 6,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 999,
    overflow: "hidden",
  },
  barFill: { height: "100%", borderRadius: 999 },
});
