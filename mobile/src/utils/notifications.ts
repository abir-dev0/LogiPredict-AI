import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function registerForPushNotificationsAsync(): Promise<{
  granted: boolean;
  expoPushToken: string | null;
}> {
  if (Platform.OS === "web") {
    return { granted: false, expoPushToken: null };
  }

  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("high-risk-alerts", {
        name: "High-Risk Shipment Alerts",
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#DC2626",
      });
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== "granted") {
      return { granted: false, expoPushToken: null };
    }

    if (!Device.isDevice) {
      return { granted: true, expoPushToken: null };
    }

    const tokenResp = await Notifications.getExpoPushTokenAsync().catch(() => null);
    return { granted: true, expoPushToken: tokenResp?.data ?? null };
  } catch {
    return { granted: false, expoPushToken: null };
  }
}

export async function triggerLocalRiskNotification(
  title: string,
  body: string
): Promise<boolean> {
  if (Platform.OS === "web") return false;
  try {
    await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: true },
      trigger: null,
    });
    return true;
  } catch {
    return false;
  }
}
