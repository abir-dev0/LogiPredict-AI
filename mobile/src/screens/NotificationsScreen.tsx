import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { ApiError, mobileApi } from "../api/client";
import { RiskBadge } from "../components/RiskBadge";
import { COLORS } from "../theme/colors";
import type { NotificationItem } from "../types/api";

export function NotificationsScreen() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAlerts = useCallback(async () => {
    try {
      const data = await mobileApi.listNotifications(false);
      setItems(data);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load alerts.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  const handleMarkRead = async (id: number) => {
    try {
      await mobileApi.markNotificationRead(id);
      loadAlerts();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to mark notification read.");
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.blue} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <FlatList
        data={items}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            tintColor={COLORS.blue}
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadAlerts();
            }}
          />
        }
        renderItem={({ item }) => (
          <View style={[styles.card, !item.is_read && styles.unreadCard]}>
            <View style={styles.topRow}>
              <RiskBadge risk={item.severity} />
              <Text style={styles.timeText}>
                {new Date(item.created_at).toLocaleDateString()}
              </Text>
            </View>
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.message}>{item.message}</Text>
            {!item.is_read ? (
              <Pressable style={styles.readBtn} onPress={() => handleMarkRead(item.id)}>
                <Text style={styles.readBtnText}>Mark as Read</Text>
              </Pressable>
            ) : null}
          </View>
        )}
        ListEmptyComponent={<Text style={styles.emptyText}>No operational alerts.</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.bg },
  errorBox: { margin: 16, backgroundColor: COLORS.redBg, borderRadius: 12, padding: 12 },
  errorText: { color: COLORS.red, fontSize: 13 },
  listContent: { padding: 16, paddingBottom: 108, gap: 10 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 15,
    gap: 6,
  },
  unreadCard: { borderColor: COLORS.borderStrong, backgroundColor: "#101E3D" },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  timeText: { fontSize: 11, color: COLORS.textMuted },
  title: { fontSize: 14, fontWeight: "700", color: COLORS.text },
  message: { fontSize: 13, color: COLORS.textMuted },
  readBtn: {
    alignSelf: "flex-start",
    marginTop: 6,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  readBtnText: { fontSize: 12, fontWeight: "600", color: COLORS.blue },
  emptyText: { textAlign: "center", color: COLORS.textMuted, marginTop: 40 },
});
