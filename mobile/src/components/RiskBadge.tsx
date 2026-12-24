import { StyleSheet, Text, View } from "react-native";
import { COLORS } from "../theme/colors";

export function RiskBadge({ risk }: { risk: string }) {
  const norm = risk.toLowerCase();
  const bg =
    norm === "high" || norm === "critical"
      ? COLORS.redBg
      : norm === "medium" || norm === "warning"
      ? COLORS.orangeBg
      : COLORS.greenBg;
  const fg =
    norm === "high" || norm === "critical"
      ? COLORS.red
      : norm === "medium" || norm === "warning"
      ? COLORS.orange
      : COLORS.green;

  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.text, { color: fg }]}>{risk.toUpperCase()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: "flex-start",
  },
  text: {
    fontSize: 11,
    fontWeight: "700",
  },
});
