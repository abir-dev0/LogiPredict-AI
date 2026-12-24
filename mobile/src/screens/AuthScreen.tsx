import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { API_BASE_URL } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { COLORS } from "../theme/colors";

export function AuthScreen() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const orb1 = useRef(new Animated.Value(0)).current;
  const orb2 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop1 = Animated.loop(
      Animated.sequence([
        Animated.timing(orb1, {
          toValue: 1,
          duration: 6000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(orb1, {
          toValue: 0,
          duration: 6000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    const loop2 = Animated.loop(
      Animated.sequence([
        Animated.timing(orb2, {
          toValue: 1,
          duration: 7500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(orb2, {
          toValue: 0,
          duration: 7500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    loop1.start();
    loop2.start();
    return () => {
      loop1.stop();
      loop2.stop();
    };
  }, [orb1, orb2]);

  const handleSubmit = async () => {
    setError(null);
    setLoading(true);
    try {
      if (mode === "login") {
        await login(email.trim(), password);
      } else {
        await register(email.trim(), fullName.trim(), password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.screen}>
      {/* Animated Floating Orbs in Dark Backdrop */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.orbBlue,
          {
            transform: [
              { translateX: orb1.interpolate({ inputRange: [0, 1], outputRange: [-20, 45] }) },
              { translateY: orb1.interpolate({ inputRange: [0, 1], outputRange: [0, 35] }) },
            ],
          },
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.orbSky,
          {
            transform: [
              { translateX: orb2.interpolate({ inputRange: [0, 1], outputRange: [25, -45] }) },
              { translateY: orb2.interpolate({ inputRange: [0, 1], outputRange: [10, -40] }) },
            ],
          },
        ]}
      />

      {/* Centered Dark Glass Auth Card */}
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.centerWrap}
      >
        <View style={styles.card}>
          <View style={styles.brandCenter}>
            <View style={styles.logoBadge}>
              <Ionicons name="pulse" size={24} color="#FFFFFF" />
            </View>
            <Text style={styles.title}>
              LogiPredict <Text style={styles.titleAccent}>AI</Text>
            </Text>
            <Text style={styles.subtitle}>Mobile Logistics Operations</Text>
          </View>

          <View style={styles.segmentRow}>
            <Pressable
              style={[styles.segmentBtn, mode === "login" && styles.segmentActive]}
              onPress={() => {
                setMode("login");
                setError(null);
              }}
            >
              <Text style={[styles.segmentText, mode === "login" && styles.segmentTextActive]}>
                Sign In
              </Text>
            </Pressable>
            <Pressable
              style={[styles.segmentBtn, mode === "register" && styles.segmentActive]}
              onPress={() => {
                setMode("register");
                setError(null);
              }}
            >
              <Text style={[styles.segmentText, mode === "register" && styles.segmentTextActive]}>
                Register
              </Text>
            </Pressable>
          </View>

          {error ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={16} color={COLORS.red} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          {mode === "register" ? (
            <View style={styles.inputRow}>
              <Ionicons name="person-outline" size={18} color={COLORS.textMuted} />
              <TextInput
                style={styles.input}
                placeholder="Full Name"
                placeholderTextColor={COLORS.textLight}
                value={fullName}
                onChangeText={setFullName}
                autoCapitalize="words"
              />
            </View>
          ) : null}

          <View style={styles.inputRow}>
            <Ionicons name="mail-outline" size={18} color={COLORS.textMuted} />
            <TextInput
              style={styles.input}
              placeholder="operator@logipredict.ai"
              placeholderTextColor={COLORS.textLight}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
            />
          </View>

          <View style={styles.inputRow}>
            <Ionicons name="lock-closed-outline" size={18} color={COLORS.textMuted} />
            <TextInput
              style={styles.input}
              placeholder="Password"
              placeholderTextColor={COLORS.textLight}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
          </View>

          <Pressable style={styles.submitBtn} onPress={handleSubmit} disabled={loading}>
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Text style={styles.submitText}>
                  {mode === "login" ? "Sign In" : "Create Account"}
                </Text>
                <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
              </>
            )}
          </Pressable>

          <Text style={styles.apiHint}>API: {API_BASE_URL}</Text>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.bg,
    overflow: "hidden",
  },
  orbBlue: {
    position: "absolute",
    top: -60,
    left: -50,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: "rgba(37, 99, 235, 0.35)",
  },
  orbSky: {
    position: "absolute",
    bottom: -70,
    right: -60,
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: "rgba(14, 165, 233, 0.25)",
  },
  centerWrap: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 22,
  },
  card: {
    backgroundColor: "rgba(13, 21, 40, 0.9)",
    borderRadius: 28,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
    padding: 26,
    gap: 12,
    shadowColor: "#000000",
    shadowOpacity: 0.45,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 14 },
    elevation: 12,
  },
  brandCenter: {
    alignItems: "center",
    marginBottom: 8,
    gap: 4,
  },
  logoBadge: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: COLORS.text,
  },
  titleAccent: {
    color: COLORS.blue,
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  segmentRow: {
    flexDirection: "row",
    backgroundColor: COLORS.bg,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 4,
    marginBottom: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    alignItems: "center",
    borderRadius: 999,
  },
  segmentActive: {
    backgroundColor: COLORS.navy,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textMuted,
  },
  segmentTextActive: {
    color: "#FFFFFF",
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.redBg,
    borderRadius: 14,
    padding: 12,
  },
  errorText: {
    color: COLORS.red,
    fontSize: 12,
    fontWeight: "600",
    flex: 1,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: COLORS.inputBg,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: COLORS.text,
  },
  submitBtn: {
    flexDirection: "row",
    gap: 8,
    backgroundColor: COLORS.navy,
    borderRadius: 999,
    paddingVertical: 15,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  submitText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  apiHint: {
    textAlign: "center",
    fontSize: 11,
    color: COLORS.textLight,
    marginTop: 4,
  },
});
