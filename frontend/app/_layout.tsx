import { useEffect, useState } from "react";
import { AppState, LogBox, StyleSheet, Text, View } from "react-native";
import { SplashScreen, Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import * as SystemUI from "expo-system-ui";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import { QueryClientProvider } from "@tanstack/react-query";

import { ErrorBoundary } from "@/src/components/error-boundary";
import { queryClient } from "@/src/query-client";
import { ToastProvider } from "@/src/components/toast";
import { useTheme } from "@/src/theme";
import { initDb, getDb } from "@/src/db/schema";
import { seedDemoIfEmpty } from "@/src/db/seed";
import { generateRecurring } from "@/src/db/queries";
import { syncReminders } from "@/src/lib/reminders";

// Disable logbox errors etc so that users can see the app
// and agent works as expected.
LogBox.ignoreAllLogs(true);
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const { colors } = useTheme();
  const [fontsLoaded] = useFonts({
    "PJS-400": require("../assets/fonts/PlusJakartaSans-400.ttf"),
    "PJS-500": require("../assets/fonts/PlusJakartaSans-500.ttf"),
    "PJS-600": require("../assets/fonts/PlusJakartaSans-600.ttf"),
    "PJS-700": require("../assets/fonts/PlusJakartaSans-700.ttf"),
    "PJS-800": require("../assets/fonts/PlusJakartaSans-800.ttf"),
    // Prewarm the icon font so vector icons render immediately in Expo Go on Android
    Ionicons: require("@react-native-vector-icons/ionicons/fonts/Ionicons.ttf"),
  });
  const [dbReady, setDbReady] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync("#0B1426").catch(() => {});
    (async () => {
      try {
        await initDb();
        const db = await getDb();
        await seedDemoIfEmpty(db);
        await generateRecurring(db);
        setDbReady(true);
        syncReminders();
      } catch (e) {
        setDbError(e instanceof Error ? e.message : String(e));
      }
    })();
  }, []);

  useEffect(() => {
    if (fontsLoaded && dbReady) SplashScreen.hideAsync().catch(() => {});
  }, [fontsLoaded, dbReady]);

  // When the app returns to the foreground (e.g. a new month started), create pending recurring months
  useEffect(() => {
    if (!dbReady) return;
    const sub = AppState.addEventListener("change", async (s) => {
      if (s !== "active") return;
      try {
        const created = await generateRecurring(await getDb());
        if (created > 0) queryClient.invalidateQueries();
        syncReminders();
      } catch {
        // ignore; next launch retries
      }
    });
    return () => sub.remove();
  }, [dbReady]);

  if (dbError) {
    return (
      <View style={styles.error}>
        <Text style={styles.errorTitle}>Não foi possível iniciar o banco local</Text>
        <Text style={styles.errorText}>{dbError}</Text>
      </View>
    );
  }

  if (!fontsLoaded || !dbReady) return null;

  // One app level ErrorBoundary; a render crash shows a reload screen
  // instead of a blank app. GestureHandlerRootView must wrap the whole tree
  // or any gesture/swipe/drawer screen crashes in Expo Go.
  return (
    <GestureHandlerRootView style={styles.root}>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <KeyboardProvider>
            <BottomSheetModalProvider>
              <ToastProvider>
                <StatusBar style="light" />
                <Stack
                  screenOptions={{
                    headerShown: false,
                    contentStyle: { backgroundColor: colors.surface },
                  }}
                >
                  <Stack.Screen name="(tabs)" />
                  <Stack.Screen name="dividas" options={{ presentation: "card" }} />
                  <Stack.Screen name="lancamento" options={{ presentation: "modal" }} />
                  <Stack.Screen name="divida" options={{ presentation: "modal" }} />
                </Stack>
              </ToastProvider>
            </BottomSheetModalProvider>
          </KeyboardProvider>
        </QueryClientProvider>
      </ErrorBoundary>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  error: {
    flex: 1,
    backgroundColor: "#0B1426",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  errorTitle: {
    color: "#F8FAFC",
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 8,
  },
  errorText: {
    color: "#7C8FA6",
    fontSize: 13,
    textAlign: "center",
  },
});
