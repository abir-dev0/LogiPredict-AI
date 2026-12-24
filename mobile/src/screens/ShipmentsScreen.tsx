import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { ApiError, mobileApi } from "../api/client";
import type { RootStackParamList } from "../navigation/types";
import { COLORS } from "../theme/colors";
import type { Shipment } from "../types/api";

const MODES = ["", "First Class", "Second Class", "Standard Class", "Same Day"];

export function ShipmentsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [items, setItems] = useState<Shipment[]>([]);
  const [search, setSearch] = useState("");
  const [mode, setMode] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadShipments = useCallback(async () => {
    try {
      const res = await mobileApi.listShipments({
        page: 1,
        page_size: 30,
        search: search.trim() || undefined,
        shipping_mode: mode || undefined,
      });
      setItems(res.items);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load shipments.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search, mode]);

  useEffect(() => {
    loadShipments();
  }, [loadShipments]);

  return (
    <View style={styles.container}>
      <View style={styles.filterBar}>
        <View style={styles.searchWrap}>
          <Ionicons name="search-outline" size={18} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search order ID, country, city..."
            placeholderTextColor={COLORS.textLight}
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
          />
          {search ? (
            <Pressable onPress={() => setSearch("")}>
              <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
            </Pressable>
          ) : null}
        </View>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={MODES}
          keyExtractor={(item) => item || "all"}
          contentContainerStyle={styles.chipsRow}
          renderItem={({ item }) => {
            const active = mode === item;
            return (
              <Pressable
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setMode(item)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {item || "All Modes"}
                </Text>
              </Pressable>
            );
          }}
        />
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.blue} />
        </View>
      ) : (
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
                loadShipments();
              }}
            />
          }
          renderItem={({ item }) => {
            const isLate = item.delivery_status.toLowerCase().includes("late");
            return (
              <Pressable
                style={styles.card}
                onPress={() => navigation.navigate("ShipmentDetails", { shipmentId: item.id })}
              >
                <View style={styles.cardTop}>
                  <View style={styles.routeWrap}>
                    <Text style={styles.orderId}>#{item.id}</Text>
                    <Text style={styles.country}>{item.order_country}</Text>
                  </View>
                  <View style={styles.modeTag}>
                    <Ionicons name="airplane-outline" size={12} color={COLORS.blue} />
                    <Text style={styles.modeTagText}>{item.shipping_mode}</Text>
                  </View>
                </View>

                <Text style={styles.cardSub}>
                  {item.market} → {item.order_region}
                </Text>

                <View style={styles.cardBottom}>
                  <View style={[styles.statusPill, isLate ? styles.statusLate : styles.statusOk]}>
                    <Text style={[styles.statusText, isLate ? styles.statusLateText : styles.statusOkText]}>
                      {item.delivery_status}
                    </Text>
                  </View>
                  <Text style={styles.salesText}>
                    {item.days_for_shipment_scheduled}d · ${item.sales.toFixed(0)}
                  </Text>
                </View>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <Text style={styles.emptyText}>No shipments match your filter.</Text>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.bg },
  filterBar: { paddingHorizontal: 16, paddingTop: 12, gap: 10 },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  searchInput: { flex: 1, fontSize: 14, color: COLORS.text },
  chipsRow: { gap: 8, paddingBottom: 6 },
  chip: {
    backgroundColor: COLORS.surface,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  chipActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  chipText: { fontSize: 12, fontWeight: "600", color: COLORS.textMuted },
  chipTextActive: { color: "#FFFFFF" },
  errorBox: { margin: 16, backgroundColor: COLORS.redBg, borderRadius: 12, padding: 12 },
  errorText: { color: COLORS.red, fontSize: 13 },
  listContent: { padding: 16, paddingBottom: 108, gap: 12 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 15,
    gap: 8,
  },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  routeWrap: { flexDirection: "row", alignItems: "center", gap: 8 },
  orderId: { fontSize: 12, fontWeight: "700", color: COLORS.blue },
  country: { fontSize: 15, fontWeight: "700", color: COLORS.text },
  modeTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.blueBg,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  modeTagText: { fontSize: 11, fontWeight: "600", color: COLORS.blue },
  cardSub: { fontSize: 12, color: COLORS.textMuted },
  cardBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 2,
  },
  statusPill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  statusLate: { backgroundColor: COLORS.redBg },
  statusOk: { backgroundColor: COLORS.greenBg },
  statusText: { fontSize: 11, fontWeight: "700" },
  statusLateText: { color: COLORS.red },
  statusOkText: { color: COLORS.green },
  salesText: { fontSize: 13, fontWeight: "700", color: COLORS.text },
  emptyText: { textAlign: "center", color: COLORS.textMuted, marginTop: 32 },
});
