import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../theme/colors";

interface StatCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  accentColor?: string;
  tintBg?: string;
  iconName?: keyof typeof Ionicons.glyphMap;
}

export function StatCard({
  label,
  value,
  sublabel,
  accentColor = COLORS.blue,
  tintBg = COLORS.blueBg,
  iconName = "analytics-outline",
}: StatCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <Text style={styles.label}>{label}</Text>
        <View style={[styles.iconBox, { backgroundColor: tintBg }]}>
          <Ionicons name={iconName} size={16} color={accentColor} />
        </View>
      </View>
      <Text style={styles.value}>{value}</Text>
      {sublabel ? <Text style={styles.sublabel}>{sublabel}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: "46%",
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 15,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textMuted,
    flex: 1,
  },
  value: {
    marginTop: 10,
    fontSize: 23,
    fontWeight: "800",
    color: COLORS.text,
  },
  sublabel: {
    marginTop: 4,
    fontSize: 11,
    color: COLORS.textLight,
  },
});
