import { ActivityIndicator, Platform, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { DarkTheme, NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { AuthProvider, useAuth } from "./src/context/AuthContext";
import type { MainTabParamList, RootStackParamList } from "./src/navigation/types";
import { AuthScreen } from "./src/screens/AuthScreen";
import { HomeScreen } from "./src/screens/HomeScreen";
import { NotificationsScreen } from "./src/screens/NotificationsScreen";
import { PredictionResultScreen } from "./src/screens/PredictionResultScreen";
import { PredictScreen } from "./src/screens/PredictScreen";
import { ProfileScreen } from "./src/screens/ProfileScreen";
import { ShipmentDetailScreen } from "./src/screens/ShipmentDetailScreen";
import { ShipmentsScreen } from "./src/screens/ShipmentsScreen";
import { COLORS } from "./src/theme/colors";

const Tab = createBottomTabNavigator<MainTabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

const APP_DARK_THEME = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: COLORS.bg,
    card: COLORS.surface,
    text: COLORS.text,
    border: COLORS.border,
    primary: COLORS.navy,
  },
};

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerStyle: {
          backgroundColor: COLORS.bg,
        },
        headerShadowVisible: false,
        headerTintColor: COLORS.text,
        headerTitleStyle: {
          fontWeight: "800",
          fontSize: 19,
          color: COLORS.text,
        },
        tabBarActiveTintColor: "#FFFFFF",
        tabBarInactiveTintColor: "#64748B",
        tabBarStyle: styles.floatingTabBar,
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: "600",
          marginBottom: Platform.OS === "ios" ? 0 : 4,
        },
        tabBarIcon: ({ color, focused }) => {
          const icons: Record<
            keyof MainTabParamList,
            [keyof typeof Ionicons.glyphMap, keyof typeof Ionicons.glyphMap]
          > = {
            Home: ["grid", "grid-outline"],
            Shipments: ["cube", "cube-outline"],
            Predict: ["sparkles", "sparkles-outline"],
            Alerts: ["notifications", "notifications-outline"],
            Profile: ["person", "person-outline"],
          };
          const [activeIcon, inactiveIcon] = icons[route.name];
          return (
            <View style={[styles.iconWrap, focused && styles.iconWrapActive]}>
              <Ionicons name={focused ? activeIcon : inactiveIcon} size={19} color={color} />
            </View>
          );
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: "Overview" }} />
      <Tab.Screen name="Shipments" component={ShipmentsScreen} />
      <Tab.Screen name="Predict" component={PredictScreen} options={{ title: "Studio" }} />
      <Tab.Screen name="Alerts" component={NotificationsScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

function RootNavigator() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={COLORS.blue} />
      </View>
    );
  }

  return (
    <NavigationContainer theme={APP_DARK_THEME}>
      {user ? (
        <Stack.Navigator
          screenOptions={{
            headerStyle: { backgroundColor: COLORS.bg },
            headerShadowVisible: false,
            headerTintColor: COLORS.text,
            headerTitleStyle: { fontWeight: "700", color: COLORS.text },
          }}
        >
          <Stack.Screen
            name="MainTabs"
            component={MainTabs}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="ShipmentDetails"
            component={ShipmentDetailScreen}
            options={{ title: "Shipment Details" }}
          />
          <Stack.Screen
            name="PredictionResult"
            component={PredictionResultScreen}
            options={{ title: "Risk & SHAP Report" }}
          />
        </Stack.Navigator>
      ) : (
        <AuthScreen />
      )}
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <StatusBar style="light" />
      <RootNavigator />
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  loader: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: COLORS.bg,
  },
  floatingTabBar: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: Platform.OS === "ios" ? 22 : 14,
    height: 68,
    borderRadius: 28,
    backgroundColor: "#0D1528",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderTopWidth: 1,
    paddingTop: 8,
    paddingBottom: Platform.OS === "ios" ? 10 : 8,
    shadowColor: "#000000",
    shadowOpacity: 0.45,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  iconWrap: {
    width: 38,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrapActive: {
    backgroundColor: "#2563EB",
  },
});
