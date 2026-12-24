import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { API_BASE_URL } from "../api/client";
import { FadeInView } from "../components/FadeInView";
import { useAuth } from "../context/AuthContext";
import { COLORS } from "../theme/colors";
import {
  registerForPushNotificationsAsync,
  triggerLocalRiskNotification,
} from "../utils/notifications";

export function ProfileScreen() {
  const { user, logout } = useAuth();
  const [pushStatus, setPushStatus] = useState<string>("Not checked yet");

  const handleEnablePush = async () => {
    const res = await registerForPushNotificationsAsync();
    if (!res.granted) {
      setPushStatus("Permissions denied or unsupported on web");
      return;
    }
    await triggerLocalRiskNotification(
      "LogiPredict Alerts Enabled",
      "You will receive alerts for high-risk shipment predictions."
    );
    setPushStatus(res.expoPushToken ? `Token ready (${res.expoPushToken.slice(0, 18)}...)` : "Local alerts enabled");
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <FadeInView delay={0}>
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>User Account</Text>
          <Row label="Name" value={user?.full_name || "—"} />
          <Row label="Email" value={user?.email || "—"} />
          <Row label="Role" value={(user?.role || "—").toUpperCase()} />
        </View>
      </FadeInView>

      <FadeInView delay={70}>
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Backend &amp; Notifications</Text>
          <Row label="API URL" value={API_BASE_URL} />
          <Row label="Push Alerts" value={pushStatus} />
          <Pressable style={styles.pushBtn} onPress={handleEnablePush}>
            <Text style={styles.pushBtnText}>Enable &amp; Test Alert Notification</Text>
          </Pressable>
        </View>
      </FadeInView>

      <FadeInView delay={140}>
        <Pressable style={styles.logoutBtn} onPress={logout}>
          <Text style={styles.logoutText}>Sign Out</Text>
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
  content: { padding: 16, paddingBottom: 108, gap: 14 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 10,
  },
  sectionTitle: { fontSize: 14, fontWeight: "700", color: COLORS.blue },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 10 },
  rowLabel: { fontSize: 13, color: COLORS.textMuted },
  rowValue: { fontSize: 13, fontWeight: "600", color: COLORS.text, flexShrink: 1, textAlign: "right" },
  pushBtn: {
    marginTop: 6,
    backgroundColor: COLORS.blueBg,
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: "center",
  },
  pushBtnText: { color: COLORS.blue, fontWeight: "700", fontSize: 13 },
  logoutBtn: {
    backgroundColor: COLORS.redBg,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(248, 113, 113, 0.3)",
    paddingVertical: 14,
    alignItems: "center",
  },
  logoutText: { color: COLORS.red, fontWeight: "700", fontSize: 14 },
});
